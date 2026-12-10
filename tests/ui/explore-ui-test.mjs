// Drives the real frontend (APP_URL -> backend :3999 -> throwaway PostgreSQL) in headless Edge through finding
// people on the Explore page: the People choice lists accounts (including people who never posted, and people who
// only posted anonymously), links to profiles, @username, no match, and All showing the first people above stories.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { signUp } from '../harness/signup.mjs';

const HERE = join(import.meta.dirname, '..', '.tmp', 'explore-ui-test'); // browser profile and screenshots (git-ignored)
mkdirSync(HERE, { recursive: true });
const SHOTS = join(HERE, 'shots');
mkdirSync(SHOTS, { recursive: true });
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const API = 'http://localhost:3999/api';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- People to find
const run = Date.now().toString(36).slice(-5);
const surname = `Quillfeather${run}`; // shared by four people, so All has more than it shows
const account = async (username, realName) => {
  const r = await signUp(API, { username, realName, email: `${username}@example.com`, password: 'supersecret1' });
  if (r.status !== 201) throw new Error(`sign-up ${username}: ${r.status} ${r.text}`);
  return { username, realName, cookie: r.res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') };
};
const searcher = await account(`ex.searcher${run}`, `Searcher ${surname}`);
const neverPosted = await account(`ex.quiet${run}`, `Nadia ${surname}`);
const anonOnly = await account(`ex.anon${run}`, `Omar ${surname}`);
await account(`ex.third${run}`, `Priya ${surname}`);
await account(`ex.fourth${run}`, `Ravi ${surname}`);
const posted = await fetch(`${API}/posts`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Cookie: anonOnly.cookie },
  body: JSON.stringify({ companyName: `Larkspur ${run}`, role: 'Quiet Engineer', hiringMethod: 'referral', searchStartDate: '2026-01-05', searchEndDate: '2026-03-20', isAnonymous: true }),
});
if (posted.status !== 201) throw new Error(`anonymous post: ${posted.status}`);

// ---------- Browser
const profileDir = join(HERE, 'edge-profile-explore');
rmSync(profileDir, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9368', `--user-data-dir=${profileDir}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9368/json/list')).json();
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

await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
    window.__field = (labelText) => {
      const label = [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === labelText);
      return label ? document.getElementById(label.htmlFor) : null;
    };
    window.__setField = (labelText, value) => {
      const el = window.__field(labelText);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    };
    window.__button = (text, scope = document) => [...scope.querySelectorAll('button, a')].find((b) => b.textContent.trim() === text);
    // Each section of the results: its heading and, for People, the people listed (name, @username, link).
    window.__headings = () => [...document.querySelectorAll('main h2')].map((h) => h.textContent.trim());
    window.__people = () => {
      const heading = [...document.querySelectorAll('main h2')].find((h) => h.textContent.trim() === 'People');
      const list = heading?.nextElementSibling;
      return [...(list?.querySelectorAll('li a') ?? [])].map((a) => ({
        name: a.querySelector('span span')?.textContent, username: a.querySelectorAll('span span')[1]?.textContent, href: a.getAttribute('href'),
      }));
    };
    true;
  `,
});
await viewport(1280, 900);
const peopleNamed = (list) => list.map((p) => p.name).sort().join(', ');

try {
  // ---------- Log in through the page
  await go('/login');
  await waitFor('!!document.querySelector("form input[type=password]")', 'login form');
  await evaluate(`__setField('Email or username', '${searcher.username}'); __setField('Password', 'supersecret1'); __button('Log in', document.querySelector('form')).click(); true`);
  await waitFor(`location.pathname === '/'`, 'feed after logging in');

  // ---------- People: accounts, posted or not
  await go(`/explore?q=${encodeURIComponent(surname)}&by=user`);
  await waitFor(`__people().length > 0`, 'people results');
  let people = await evaluate('__people()');
  check('People lists everyone with that name: someone who never posted and someone who only posted anonymously too',
    peopleNamed(people) === [`Nadia ${surname}`, `Omar ${surname}`, `Priya ${surname}`, `Ravi ${surname}`].join(', '), JSON.stringify(people));
  check('…but not the person searching', !people.some((p) => p.username === `@${searcher.username}`));
  const nadia = people.find((p) => p.name === `Nadia ${surname}`);
  check('each person shows their @username and links to their profile', nadia?.username === `@${neverPosted.username}` && nadia.href === `/u/${neverPosted.username}`, JSON.stringify(nadia));
  check('the box says "Name or @username" and the People choice is the one pressed',
    (await evaluate(`document.querySelector('input[type=search]').placeholder`)) === 'Name or @username' && (await evaluate(`[...document.querySelectorAll('[aria-pressed=true]')].map((b) => b.textContent.trim()).join()`)) === 'People');
  await shot('explore-people');
  await evaluate(`[...document.querySelectorAll('main li a')].find((a) => a.getAttribute('href') === '/u/${neverPosted.username}').click(); true`);
  await waitFor(`location.pathname === '/u/${neverPosted.username}' && document.body.textContent.includes('Nadia ${surname}')`, 'profile page');
  check('clicking a person opens their profile', true);

  await go(`/explore?q=${encodeURIComponent('@' + neverPosted.username)}&by=user`);
  await waitFor(`__people().length > 0`, 'people results for @username');
  people = await evaluate('__people()');
  check('"@username" finds that person', people.length === 1 && people[0].name === `Nadia ${surname}`, JSON.stringify(people));

  await go(`/explore?q=${encodeURIComponent('zz' + run + 'nobody')}&by=user`);
  await waitFor(`__headings().some((h) => h.startsWith('No one matches'))`, 'no match');
  check('no match says so and offers to search everything',
    (await evaluate(`__headings().join()`)) === `No one matches “zz${run}nobody”` && (await evaluate(`!!__button('Search everything')`)), await evaluate(`__headings().join()`));

  // ---------- All: the first people above the stories
  await go(`/explore?q=${encodeURIComponent(surname)}`);
  await waitFor(`__people().length > 0 && __headings().length >= 2`, 'people and stories on All');
  people = await evaluate('__people()');
  const headings = await evaluate('__headings()');
  check('All shows a People section first, then the stories', headings[0] === 'People' && headings[1].length > 0, JSON.stringify(headings));
  check('…with the first 3 people', people.length === 3, JSON.stringify(people));
  check("…and the anonymous post isn't found by its author's name", headings.includes(`No stories match “${surname}”`), JSON.stringify(headings));
  await shot('explore-all');
  await evaluate(`__button('See all people').click(); true`);
  await waitFor(`new URLSearchParams(location.search).get('by') === 'user' && __people().length === 4`, 'all people');
  check('"See all people" switches to People with everyone', true);
  check('no errors in the browser console', pageErrors.length === 0, pageErrors.join(' | '));

  // ---------- When the server refuses or fails a search: no red error list
  // The browser answers the searches itself: first a refusal (400), as an old page would get, then a server failure.
  let answer = { code: 400, body: { success: false, statusCode: 400, message: 'Invalid request', errors: ['by must be one of: all, company, words'] } };
  listeners.set('Fetch.requestPaused', (p) =>
    send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: answer.code, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(answer.body)).toString('base64') }));
  await send('Fetch.enable', { patterns: [{ urlPattern: '*/api/explore?*' }, { urlPattern: '*/api/users?*' }] });
  const errorBox = () => evaluate(`!!document.querySelector('main [role=alert]')`);
  await go(`/explore?q=${encodeURIComponent(surname)}&by=company`);
  await waitFor(`__headings().length > 0`, 'refused stories search');
  check('a refused story search shows "No stories match", not an error list', (await evaluate('__headings().join()')) === `No stories match “${surname}”` && !(await errorBox()), await evaluate('__headings().join()'));
  await go(`/explore?q=${encodeURIComponent(surname)}&by=user`);
  await waitFor(`__headings().length > 0`, 'refused people search');
  check('a refused people search shows "No one matches", not an error list', (await evaluate('__headings().join()')) === `No one matches “${surname}”` && !(await errorBox()), await evaluate('__headings().join()'));
  answer = { code: 500, body: { success: false, statusCode: 500, message: 'Something went wrong', errors: [] } };
  await go(`/explore?q=${encodeURIComponent(surname)}&by=words`);
  await waitFor(`__headings().length > 0`, 'failed search');
  check('a failed search says it couldn\'t search just now, with Try again and no error list',
    (await evaluate('__headings().join()')) === "We couldn't search just now" && (await evaluate(`!!__button('Try again')`)) && !(await errorBox()), await evaluate('__headings().join()'));
  await shot('explore-search-failed');
  await send('Fetch.disable');
} catch (error) {
  failures++;
  console.log('FAIL  ' + error.message);
  await shot('zz-explore-failure').catch(() => {});
} finally {
  ws.close();
  edge.kill();
}

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
