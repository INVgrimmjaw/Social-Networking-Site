// Drives the real frontend (APP_URL -> backend :3999 -> throwaway PostgreSQL) in headless Edge through a first-time
// "Continue with Google": the "Choose your username" step, a taken username, Cancel, creating the account, and
// signing in again. Google's script is replaced with a stand-in that hands the page an ID token signed by
// harness/google.mjs, as Google's button would after the person picks their account.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { googleClientId, googleToken } from '../harness/google.mjs';
import { signUp } from '../harness/signup.mjs';

const HERE = join(import.meta.dirname, '..', '.tmp', 'google-ui-test'); // browser profile and screenshots (git-ignored)
mkdirSync(HERE, { recursive: true });
const SHOTS = join(HERE, 'shots');
mkdirSync(SHOTS, { recursive: true });
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const API = 'http://localhost:3999/api';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const run = Date.now().toString(36).slice(-5);
const clientId = await googleClientId(API);
const zara = { clientId, sub: `g-zara-${run}`, email: `zara.${run}@gmail.com`, name: 'Zara Google' };
const taken = `zara.taken${run}`;
await signUp(API, { username: taken, email: `${taken}@example.com`, realName: 'Someone Else', password: 'supersecret1' });

// Google's sign-in script, as far as the page uses it: it remembers the page's callback so the test can "sign in".
const FAKE_GOOGLE_SCRIPT = `
  window.google = { accounts: { id: {
    initialize(options) { window.__googleCallback = options.callback; },
    renderButton(parent) { const b = document.createElement('div'); b.textContent = 'Continue with Google'; parent.appendChild(b); },
  } } };`;

// ---------- Browser
const profileDir = join(HERE, 'edge-profile-google');
rmSync(profileDir, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9369', `--user-data-dir=${profileDir}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9369/json/list')).json();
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
listeners.set('Fetch.requestPaused', (p) =>
  send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }], body: Buffer.from(FAKE_GOOGLE_SCRIPT).toString('base64') }));

await send('Page.enable');
await send('Runtime.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: 'https://accounts.google.com/gsi/client*' }] });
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
    window.__button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
    window.__heading = () => document.querySelector('main h1')?.textContent.trim();
    window.__alert = () => document.querySelector('[role=alert]')?.textContent.trim() ?? '';
    true;
  `,
});
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

// "Continue with Google" on the page that's open, as the person whose token this is.
const signInWithGoogle = async (who) => {
  await waitFor('typeof window.__googleCallback === "function"', "Google's script on the page");
  await evaluate(`window.__googleCallback({ credential: ${JSON.stringify(googleToken(who))} }); true`);
};

try {
  // ---------- First time: choose a username
  await go('/login');
  await signInWithGoogle(zara);
  await waitFor(`__heading() === 'Choose your username'`, 'username step');
  const subtitle = await evaluate(`document.querySelector('main h1').nextElementSibling.textContent`);
  check('a first-time Google sign-in asks "Choose your username", saying which Google account it is',
    subtitle === `You're signing up with Google as ${zara.email}. Your username is how people find you, as @username.`, subtitle);
  check('…with a suggestion from the email filled in', (await evaluate(`__field('Username').value`)) === `zara.${run}`, await evaluate(`__field('Username').value`));
  await shot('google-choose-username');

  await evaluate(`__setField('Username', ${JSON.stringify(taken)})`);
  await evaluate(`__button('Create account').click(); true`);
  await waitFor(`__alert().length > 0`, 'taken message');
  check('a taken username says so, and the step stays', (await evaluate('__alert()')).includes('Username is already taken') && (await evaluate('__heading()')) === 'Choose your username', await evaluate('__alert()'));

  await evaluate(`__button('Cancel').click(); true`);
  await waitFor(`__heading() === 'Log in'`, 'login page after Cancel');
  check('Cancel goes back to the login page, with no account made', true);

  await signInWithGoogle(zara);
  await waitFor(`__heading() === 'Choose your username'`, 'username step again');
  const chosen = `zara.picked${run}`;
  await evaluate(`__setField('Username', ${JSON.stringify(chosen)})`);
  await evaluate(`__button('Create account').click(); true`);
  await waitFor(`location.pathname === '/' && document.body.textContent.includes('@${chosen}')`, 'feed as the new user');
  check('choosing a free username creates the account and opens the feed, logged in as @' + chosen, true);

  // ---------- Next time: straight in
  await evaluate(`__button('Log out').click(); true`);
  await waitFor(`!document.body.textContent.includes('@${chosen}')`, 'logged out');
  await go('/login');
  await signInWithGoogle(zara);
  await waitFor(`location.pathname === '/' && document.body.textContent.includes('@${chosen}')`, 'feed again');
  check('signing in with Google again goes straight to the feed, no username step', true);

  // ---------- From the sign-up page too
  await evaluate(`__button('Log out').click(); true`);
  await waitFor(`!document.body.textContent.includes('@${chosen}')`, 'logged out again');
  await go('/register');
  await signInWithGoogle({ clientId, sub: `g-yuki-${run}`, email: `yuki.${run}@gmail.com`, name: 'Yuki Google' });
  await waitFor(`__heading() === 'Choose your username'`, 'username step from sign-up');
  check('"Continue with Google" on the sign-up page asks for a username too', (await evaluate(`__field('Username').value`)) === `yuki.${run}`);

  check('no errors in the browser console', pageErrors.length === 0, pageErrors.join(' | '));
} catch (error) {
  failures++;
  console.log('FAIL  ' + error.message);
  await shot('zz-google-failure').catch(() => {});
} finally {
  ws.close();
  edge.kill();
}

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
