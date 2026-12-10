// Drives the real frontend (APP_URL -> backend :3999 -> throwaway PostgreSQL) in headless Edge: the share form has
// one hiring method (no Applied through), "Other" shows a required "Please specify", and posts show those words
// instead of "Other" on the feed card and on the landing page's story card.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { signUp } from '../harness/signup.mjs';

const HERE = join(import.meta.dirname, '..', '.tmp', 'hiring-method-ui-test'); // browser profile and screenshots (git-ignored)
mkdirSync(HERE, { recursive: true });
const SHOTS = join(HERE, 'shots');
mkdirSync(SHOTS, { recursive: true });
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const API = 'http://localhost:3999/api';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, path, { body, cookie } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(json)}`);
  return { json, res };
}
const run = Date.now().toString(36).slice(-4);
const username = `hana.hm${run}`;
const { res: regRes } = await signUp(API, { username, realName: 'Hana Mori', email: `${username}@example.com`, password: 'supersecret1' });
const cookie = regRes.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const LONG = 'Met the founder at a local meetup then a trial day'; // 50 characters
if (LONG.length !== 50) throw new Error(`LONG is ${LONG.length} characters`);

// ---------- Browser
const profileDir = join(HERE, 'edge-profile');
rmSync(profileDir, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9363', `--user-data-dir=${profileDir}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9363/json/list')).json();
    pageWs = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
  } catch {}
  if (!pageWs) await wait(300);
}
const ws = new WebSocket(pageWs);
await new Promise((r) => (ws.onopen = r));
let nextId = 0;
const pending = new Map();
const listeners = new Map();
ws.onmessage = (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  } else if (msg.method && listeners.has(msg.method)) {
    listeners.get(msg.method)(msg.params);
  }
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++nextId;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`eval failed: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  return r.result.value;
};
const waitFor = async (expression, label, timeout = 10000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(expression).catch(() => false)) return Date.now() - start;
    await wait(120);
  }
  throw new Error(`timed out waiting for: ${label}`);
};
const viewport = (width, height, mobile = false) =>
  send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
const shot = async (name) => {
  await wait(400);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
  console.log(`  saved ${name}.png`);
};
const go = async (path) => {
  await send('Page.navigate', { url: APP + path });
  await waitFor('document.readyState === "complete"', 'page load');
};
let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? '   ' + detail : ''}`);
  if (!ok) failures++;
};
const pageErrors = [];
listeners.set('Runtime.consoleAPICalled', (p) => {
  if (p.type === 'error') pageErrors.push(p.args.map((a) => a.value ?? a.description).join(' '));
});
listeners.set('Runtime.exceptionThrown', (p) => pageErrors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text));
const posts = [];
listeners.set('Network.requestWillBeSent', (p) => {
  if (p.request.method === 'POST' && new URL(p.request.url).pathname === '/api/posts') posts.push(p.request.postData);
});

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
    window.__field = (labelText) => {
      const label = [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === labelText);
      return label ? document.getElementById(label.htmlFor) : null;
    };
    window.__setField = (labelText, value) => {
      const el = window.__field(labelText);
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    };
    window.__button = (text, scope = document) =>
      [...scope.querySelectorAll('button, a')].find((b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text);
    window.__form = () => document.querySelector('section[aria-labelledby=create-post-title] form');
    window.__labels = () => [...(window.__form()?.querySelectorAll('label') ?? [])].map((l) => l.textContent.trim());
    window.__article = (role) => [...document.querySelectorAll('main article')].find((a) => a.querySelector('h2')?.textContent === role);
    window.__facts = (role) => [...(window.__article(role)?.querySelectorAll('dl[class*=facts] > div') ?? [])].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent.trim()]);
    true;
  `,
});
await viewport(1280, 900);

try {
  await go('/login');
  await waitFor('!!document.querySelector("form input[type=password]")', 'login form');
  await evaluate(`__setField('Email or username', '${username}'); __setField('Password', 'supersecret1'); __button('Log in', document.querySelector('form')).click(); true`);
  await waitFor(`location.pathname === "/" && !!__button('Share how you got hired…')`, 'feed');
  await evaluate(`__button('Share how you got hired…').click(); true`);
  await waitFor('!!__form()', 'share form');

  // ---------- One hiring method
  const labels = await evaluate('__labels()');
  check('the form has "Hiring method" and no "Applied through"', labels.includes('Hiring method') && !labels.some((l) => /applied/i.test(l)), JSON.stringify(labels));
  check('it has a single dropdown', (await evaluate('__form().querySelectorAll("select").length')) === 1);
  const optionLabels = await evaluate('[...__field("Hiring method").options].map((o) => o.textContent)');
  check('its choices: Referral, Campus placement, Off-campus, Recruiter reached out, Internship conversion, Other',
    optionLabels.slice(1).join() === 'Referral,Campus placement,Off-campus,Recruiter reached out,Internship conversion,Other', JSON.stringify(optionLabels));
  check('no "Please specify" until "Other" is chosen', !(await evaluate('!!__field("Please specify")')));

  // ---------- "Other" -> "Please specify"
  await evaluate(`__setField('Hiring method', 'other'); true`);
  await waitFor('!!__field("Please specify")', 'please specify');
  const specify = await evaluate(`(() => {
    const input = __field('Please specify'); const select = __field('Hiring method');
    const a = select.getBoundingClientRect(); const b = input.getBoundingClientRect();
    return { required: input.required, max: input.maxLength, placeholder: input.placeholder, beside: Math.abs(a.top - b.top) < 2 && b.left > a.right };
  })()`);
  check('choosing "Other" shows "Please specify": required, up to 50 characters', specify.required && specify.max === 50, JSON.stringify(specify));
  check('...right beside the dropdown', specify.beside, JSON.stringify(specify));
  check('...with an example in it', specify.placeholder.startsWith('e.g.'), specify.placeholder);
  await evaluate(`__setField('Please specify', 'Hackathon win'); __setField('Hiring method', 'referral'); true`);
  await waitFor('!__field("Please specify")', 'please specify hidden');
  check('choosing something else hides it', true);
  await evaluate(`__setField('Hiring method', 'other'); true`);
  await waitFor('!!__field("Please specify")', 'please specify again');
  check('choosing "Other" again brings back what was typed', (await evaluate('__field("Please specify").value')) === 'Hackathon win');

  await evaluate(`
    __setField('Company', 'Lumen Labs ${run}'); __setField('Role', 'Data Scientist');
    __setField('Search started', '2025-11-03'); __setField('Search ended', '2026-02-20');
    __setField('Please specify', ''); true`);
  await shot('01-form-other-empty');
  await evaluate('__form().querySelector("button[type=submit]").click(); true');
  await wait(800);
  check('an empty "Please specify" stops sharing (the browser asks for it)', posts.length === 0 && (await evaluate('__field("Please specify").validity.valueMissing && !!__form()')));
  await evaluate(`__setField('Please specify', 'Hackathon win'); true`);
  await shot('02-form-other-filled');
  await evaluate('__form().querySelector("button[type=submit]").click(); true');
  await waitFor('!!__article("Data Scientist")', 'new post in the feed');
  const sent = JSON.parse(posts.at(-1) ?? '{}');
  check('what is sent: hiringMethod "other" with hiringMethodOther, and no appliedThrough', sent.hiringMethod === 'other' && sent.hiringMethodOther === 'Hackathon win' && !('appliedThrough' in sent), JSON.stringify(sent));
  const facts = await evaluate('__facts("Data Scientist")');
  check('the new post shows "Hiring method: Hackathon win" instead of "Other"', JSON.stringify(facts[0]) === '["Hiring method","Hackathon win"]', JSON.stringify(facts));
  check('its facts are just Hiring method and Search period', facts.map((f) => f[0]).join() === 'Hiring method,Search period', JSON.stringify(facts));
  check('nothing on the card says Applied through', !(await evaluate('/applied through/i.test(__article("Data Scientist").innerText)')));
  await evaluate('__article("Data Scientist").scrollIntoView({ block: "start" }); scrollBy(0, -20); true');
  await shot('03-feed-card-other');

  // A listed method still shows its label, and "Please specify" isn't sent with it.
  await evaluate(`__button('Share how you got hired…').click(); true`);
  await waitFor('!!__form()', 'share form again');
  check('the form opens fresh, without "Please specify"', !(await evaluate('!!__field("Please specify")')));
  await evaluate(`
    __setField('Company', 'Brightline ${run}'); __setField('Role', 'QA Analyst'); __setField('Hiring method', 'internship_conversion');
    __setField('Search started', '2025-09-01'); __setField('Search ended', '2025-12-01'); true`);
  await evaluate('__form().querySelector("button[type=submit]").click(); true');
  await waitFor('!!__article("QA Analyst")', 'second post');
  const sent2 = JSON.parse(posts.at(-1) ?? '{}');
  check('a listed method is sent without hiringMethodOther', sent2.hiringMethod === 'internship_conversion' && !('hiringMethodOther' in sent2), JSON.stringify(sent2));
  check('...and its card shows the label "Internship conversion"', JSON.stringify((await evaluate('__facts("QA Analyst")'))[0]) === '["Hiring method","Internship conversion"]');

  // ---------- Phone: "Please specify" goes under the dropdown
  await viewport(390, 844, true);
  await go('/');
  await waitFor(`!!__button('Share how you got hired…')`, 'phone feed');
  await evaluate(`__button('Share how you got hired…').click(); true`);
  await waitFor('!!__form()', 'phone form');
  await evaluate(`__setField('Hiring method', 'other'); true`);
  await waitFor('!!__field("Please specify")', 'phone please specify');
  const stacked = await evaluate(`(() => { const a = __field('Hiring method').getBoundingClientRect(); const b = __field('Please specify').getBoundingClientRect(); return { under: b.top > a.bottom, sameWidth: Math.abs(a.width - b.width) < 2, overflow: document.scrollingElement.scrollWidth > innerWidth }; })()`);
  check('390px phone: "Please specify" sits under the dropdown, the same width, nothing spills', stacked.under && stacked.sameWidth && !stacked.overflow, JSON.stringify(stacked));
  await evaluate('__field("Please specify").scrollIntoView({ block: "center" }); true');
  await shot('04-phone-form-other');

  // ---------- The landing page's story cards (logged out)
  await api('POST', '/posts', { cookie, body: { companyName: `Quietwave ${run}`, role: 'Support Engineer', hiringMethod: 'other', hiringMethodOther: 'Hackathon win', searchStartDate: '2025-08-01', searchEndDate: '2025-12-15', isAnonymous: true } });
  await api('POST', '/posts', { cookie, body: { companyName: `Farside ${run}`, role: 'Product Analyst', hiringMethod: 'other', hiringMethodOther: LONG, searchStartDate: '2025-08-01', searchEndDate: '2025-12-15', isAnonymous: true } });
  await viewport(1440, 900);
  await go('/');
  await waitFor(`!!__button('Log out')`, 'logged in feed');
  await evaluate(`__button('Log out').click(); true`);
  await waitFor('document.querySelectorAll("#stories article").length >= 2', 'landing stories');
  const tags = await evaluate(`[...document.querySelectorAll('#stories article')].slice(0, 2).map((card) => {
    const tag = card.querySelector('[class*=tag]'); const t = tag.getBoundingClientRect(); const c = card.getBoundingClientRect();
    return { role: card.querySelector('h3').textContent, text: tag.textContent, height: Math.round(t.height), inside: t.right <= c.right - 10, fits: tag.scrollWidth <= tag.clientWidth + 1, applied: /applied through/i.test(card.innerText) };
  })`);
  check('the landing story card shows the words typed for "Other" as its tag', tags[1]?.role === 'Support Engineer' && tags[1]?.text === 'Hackathon win', JSON.stringify(tags));
  check('a 50-character answer wraps inside its card', tags[0]?.text === LONG && tags[0].inside && tags[0].fits, JSON.stringify(tags[0]));
  check('a short answer stays a one-line pill', tags[1]?.height <= 24 && tags[1]?.inside, JSON.stringify(tags[1]));
  check('no story card says Applied through', tags.every((t) => !t.applied), JSON.stringify(tags));
  await evaluate('document.getElementById("stories").scrollIntoView({ block: "start" }); true');
  await shot('05-landing-cards-other');
  await viewport(390, 844, true);
  await go('/');
  await waitFor('document.querySelectorAll("#stories article").length >= 2', 'phone landing');
  const phoneTag = await evaluate(`(() => { const card = document.querySelector('#stories article'); const tag = card.querySelector('[class*=tag]'); return { inside: tag.getBoundingClientRect().right <= card.getBoundingClientRect().right - 10, overflow: document.scrollingElement.scrollWidth > innerWidth }; })()`);
  check('390px phone: the long tag still fits its card, nothing spills', phoneTag.inside && !phoneTag.overflow, JSON.stringify(phoneTag));
  await evaluate('document.querySelector("#stories article").scrollIntoView({ block: "start" }); true');
  await shot('06-phone-landing-card');

  check('no errors in the browser console', pageErrors.length === 0, pageErrors.join(' | '));
} catch (error) {
  failures++;
  console.log('FAIL  ' + error.message);
  await shot('zz-failure').catch(() => {});
} finally {
  ws.close();
  edge.kill();
}

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
