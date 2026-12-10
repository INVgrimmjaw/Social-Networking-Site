// Drives the real frontend (APP_URL -> backend :3999 -> throwaway PostgreSQL) in headless Edge: the story section
// on the share form (word count, 2000-word limit), the story on feed cards (Read more) and on landing cards.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { signUp } from '../harness/signup.mjs';

const HERE = join(import.meta.dirname, '..', '.tmp', 'story-ui-test'); // browser profile and screenshots (git-ignored)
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
const username = `sol.ui${run}`;
const { res: regRes } = await signUp(API, { username, realName: 'Hana Mori', email: `${username}@example.com`, password: 'supersecret1' });
const cookie = regRes.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');

// ---------- Browser
const profileDir = join(HERE, 'edge-profile-story');
rmSync(profileDir, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9364', `--user-data-dir=${profileDir}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9364/json/list')).json();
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

const words = (n) => Array.from({ length: n }, (_, i) => (i % 12 === 11 ? 'again.\n' : 'kept')).join(' ');
const setArea = (labelText, value) => evaluate(`(() => {
  const el = __field(${JSON.stringify(labelText)});
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`);
const counter = () => evaluate(`document.getElementById(__field('Your story').getAttribute('aria-describedby')).textContent`);

try {
  await go('/login');
  await waitFor('!!document.querySelector("form input[type=password]")', 'login form');
  await evaluate(`__setField('Email or username', '${username}'); __setField('Password', 'supersecret1'); __button('Log in', document.querySelector('form')).click(); true`);
  await waitFor(`location.pathname === "/" && !!__button('Share how you got hired…')`, 'feed');
  await evaluate(`__button('Share how you got hired…').click(); true`);
  await waitFor('!!__form()', 'share form');

  // ---------- The story box
  const box = await evaluate(`(() => { const el = __field('Your story'); return el && { tag: el.tagName, required: el.required, rows: el.rows, placeholder: el.placeholder }; })()`);
  check('the form has a "Your story" text box, optional', box?.tag === 'TEXTAREA' && !box.required && box.rows >= 6, JSON.stringify(box));
  check('it counts words: "Optional · 0 / 2000 words"', (await counter()) === 'Optional · 0 / 2000 words', await counter());
  await setArea('Your story', 'I applied to   ninety companies.\n\nNinety-one was the one.');
  check('the count follows the text (9 words, across spaces and line breaks)', (await counter()) === 'Optional · 9 / 2000 words', await counter());

  await evaluate(`
    __setField('Company', 'Kestrel ${run}'); __setField('Role', 'Backend Developer'); __setField('Hiring method', 'referral');
    __setField('Search started', '2025-06-01'); __setField('Search ended', '2026-01-10'); true`);
  await setArea('Your story', words(2001));
  check('over 2000 words the count says so', (await counter()) === 'Optional · 2001 / 2000 words', await counter());
  check('...in red, and the box is marked invalid', await evaluate(`__field('Your story').getAttribute('aria-invalid') === 'true' && /overLimit/.test(document.getElementById(__field('Your story').getAttribute('aria-describedby')).querySelector('span').className)`));
  await evaluate('__form().querySelector("button[type=submit]").click(); true');
  await waitFor('!!__form().querySelector("[role=alert]")', 'too long error');
  check('sharing it is refused with a clear message, and nothing is sent', posts.length === 0 && (await evaluate('__form().querySelector("[role=alert]").textContent')).includes('Please shorten it to 2000 words'), await evaluate('__form().querySelector("[role=alert]").textContent'));
  await shot('11-story-too-long');

  const story = `${words(400)}\nThe end of a long road.`;
  await setArea('Your story', story);
  await evaluate('__form().querySelector("button[type=submit]").click(); true');
  await waitFor('!!__article("Backend Developer")', 'post with story');
  const sent = JSON.parse(posts.at(-1) ?? '{}');
  check('the story is sent with the post', sent.story === story, String(sent.story).slice(0, 80));

  // ---------- On the feed: folded with "Read more"
  const card = () => `__article("Backend Developer")`;
  const folded = await evaluate(`(() => { const p = ${card()}.querySelector('[class*=story] p'); const b = __button('Read more', ${card()}); return { height: p.getBoundingClientRect().height, scroll: p.scrollHeight, button: !!b, expanded: b?.getAttribute('aria-expanded') }; })()`);
  check('a long story shows its first lines with "Read more"', folded.button && folded.expanded === 'false' && folded.scroll > folded.height + 10, JSON.stringify(folded));
  await evaluate(`${card()}.scrollIntoView({ block: 'start' }); scrollBy(0, -20); true`);
  await shot('12-feed-story-folded');
  await evaluate(`__button('Read more', ${card()}).click(); true`);
  await waitFor(`!!__button('Show less', ${card()})`, 'expanded');
  const open = await evaluate(`(() => { const p = ${card()}.querySelector('[class*=story] p'); return { text: p.textContent, full: p.scrollHeight <= p.getBoundingClientRect().height + 1 }; })()`);
  check('"Read more" shows the whole story, line breaks kept', open.full && open.text === story, JSON.stringify({ full: open.full, same: open.text === story }));
  await evaluate(`__button('Show less', ${card()}).click(); true`);
  check('"Show less" folds it again', await evaluate(`!!__button('Read more', ${card()})`));

  // A short story shows in full, with no button.
  await api('POST', '/posts', { cookie, body: { companyName: `Kestrel ${run}`, role: 'Site Reliability Intern', hiringMethod: 'internship_conversion', searchStartDate: '2025-06-01', searchEndDate: '2025-09-01', story: 'Short and sweet: the internship turned into a job.' } });
  await go('/');
  await waitFor('!!__article("Site Reliability Intern")', 'short story post');
  const short = await evaluate(`({ text: __article("Site Reliability Intern").querySelector('[class*=story] p')?.textContent, button: !!__button('Read more', __article("Site Reliability Intern")) })`);
  check('a short story shows in full, with no "Read more"', short.text === 'Short and sweet: the internship turned into a job.' && !short.button, JSON.stringify(short));

  // ---------- The landing page: the start of the story
  await api('POST', '/posts', { cookie, body: { companyName: `Kestrel ${run}`, role: 'Mobile Developer', hiringMethod: 'off_campus', searchStartDate: '2025-03-01', searchEndDate: '2025-11-01', isAnonymous: true, story: words(120) } });
  await viewport(1440, 900);
  await go('/');
  await waitFor(`!!__button('Log out')`, 'logged in');
  await evaluate(`__button('Log out').click(); true`);
  await waitFor('document.querySelectorAll("#stories article").length >= 1', 'landing');
  const excerpt = await evaluate(`(() => { const card = document.querySelector('#stories article'); const p = card.querySelector('[class*=story] p'); if (!p) return null; const lines = Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)); return { role: card.querySelector('h3').textContent, lines, clipped: p.scrollHeight > p.clientHeight }; })()`);
  check('the landing card shows the first 3 lines of the story', excerpt?.role === 'Mobile Developer' && excerpt.lines === 3 && excerpt.clipped, JSON.stringify(excerpt));
  await evaluate('document.getElementById("stories").scrollIntoView({ block: "start" }); true');
  await shot('13-landing-story-excerpt');
  const firstCard = `document.querySelector('#stories article')`;
  const landingReadMore = `[...${firstCard}.querySelectorAll('button')].find((b) => b.textContent === 'Read more')`;
  check('the landing card has a "Read more" button', await evaluate(`!!${landingReadMore}`));
  await evaluate(`${landingReadMore}.click(); true`);
  await waitFor(`!!document.querySelector('body > dialog[open]')`, 'Login required box');
  const prompt = await evaluate(`(() => { const d = document.querySelector('body > dialog[open]'); return { title: d.querySelector('h2').textContent, text: d.querySelector('p').textContent, folded: ${firstCard}.querySelector('[class*=story] p').className.includes('folded') }; })()`);
  check('clicking it says a login is required to read the whole story, instead of unfolding the card',
    prompt.title === 'Login required' && prompt.text === 'Log in to read the whole story. New here? Signing up is free.' && prompt.folded, JSON.stringify(prompt));
  await shot('14-landing-login-required');
  await evaluate(`__button('Log in', document.querySelector('body > dialog[open]')).click(); true`);
  await waitFor(`location.pathname === '/login' && !document.querySelector('dialog[open]')`, 'login page from the box');
  check('its "Log in" opens the login page', true);

  check('no errors in the browser console', pageErrors.length === 0, pageErrors.join(' | '));
} catch (error) {
  failures++;
  console.log('FAIL  ' + error.message);
  await shot('zz-story-failure').catch(() => {});
} finally {
  ws.close();
  edge.kill();
}

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
