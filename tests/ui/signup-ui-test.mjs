// Drives the real frontend (APP_URL -> backend :3999 -> throwaway PostgreSQL) in headless Edge through signing up
// with an email code: the form, the "Check your email" step, a wrong code, a reload, going back, and the right
// code logging the new user in. The codes are read from .tmp/outbox (see harness/signup.mjs).
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { signupCodeFor } from '../harness/signup.mjs';

const HERE = join(import.meta.dirname, '..', '.tmp', 'signup-ui-test'); // browser profile and screenshots (git-ignored)
mkdirSync(HERE, { recursive: true });
const SHOTS = join(HERE, 'shots');
mkdirSync(SHOTS, { recursive: true });
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const run = Date.now().toString(36).slice(-5);
const person = { realName: 'Nia Okoro', username: `nia.ui${run}`, email: `nia.ui${run}@example.com`, password: 'supersecret1' };

// ---------- Browser
const profileDir = join(HERE, 'edge-profile-signup');
rmSync(profileDir, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9367', `--user-data-dir=${profileDir}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9367/json/list')).json();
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
    window.__button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
    window.__buttonStarting = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(text));
    window.__heading = () => document.querySelector('main h1')?.textContent.trim();
    window.__alert = () => document.querySelector('[role=alert]')?.textContent.trim() ?? '';
    true;
  `,
});
await viewport(1280, 900);

const fillForm = () =>
  evaluate(`__setField('Real name', ${JSON.stringify(person.realName)}) && __setField('Username', ${JSON.stringify(person.username)})
    && __setField('Email', ${JSON.stringify(person.email)}) && __setField('Password', ${JSON.stringify(person.password)})`);
const submit = (text) => evaluate(`__button(${JSON.stringify(text)}).click(); true`);

try {
  // ---------- The form, then the code step
  await go('/register');
  await waitFor(`__heading() === 'Create your account'`, 'sign-up form');

  // ---------- A detail the server refuses: one plain line, no box with a heading and a list
  await fillForm();
  await evaluate(`__setField('Username', 'L 101')`);
  await submit('Create account');
  await waitFor(`__alert().length > 0`, 'username refused');
  const refused = await evaluate(`(() => { const a = document.querySelector('[role=alert]'); return { text: a.textContent.trim(), lists: a.querySelectorAll('ul, li').length, background: getComputedStyle(a).backgroundColor }; })()`);
  check('a refused username is said in one plain line, with no "Please fix the following" box or list',
    refused.text === 'Username must be 3-30 characters: letters, numbers, _ or .' && refused.lists === 0 && refused.background === 'rgba(0, 0, 0, 0)', JSON.stringify(refused));
  await shot('signup-refused-username');

  await fillForm();
  await submit('Create account');
  await waitFor(`__heading() === 'Check your email'`, 'code step');
  const subtitle = await evaluate(`document.querySelector('main h1').nextElementSibling.textContent`);
  check('after the form, "Check your email" says where the 6-digit code went',
    subtitle === `We sent a 6-digit code to ${person.email}. Enter it to create your account.`, subtitle);
  const field = await evaluate(`(() => { const f = __field('Code'); return f && { mode: f.inputMode, auto: f.autocomplete, focused: document.activeElement === f }; })()`);
  check('the Code field asks for numbers, lets phones offer the code from the email, and has the focus',
    field?.mode === 'numeric' && field.auto === 'one-time-code' && field.focused, JSON.stringify(field));
  const resend = await evaluate(`(() => { const b = __buttonStarting('Send a new code'); return b && { text: b.textContent.trim(), disabled: b.disabled }; })()`);
  check('"Send a new code" waits, counting down the seconds', !!resend && /^Send a new code in \d+s$/.test(resend.text) && resend.disabled, JSON.stringify(resend));
  check('"Back to sign-up" is there', await evaluate(`!!__button('Back to sign-up')`));
  check('the page stays inside a phone screen too', await (async () => {
    await viewport(390, 844, true);
    await wait(300);
    const fits = await evaluate('document.documentElement.scrollWidth <= window.innerWidth');
    await shot('signup-code-phone');
    await viewport(1280, 900);
    return fits;
  })());
  await shot('signup-code');

  // ---------- A wrong code, then a reload
  const firstCode = signupCodeFor(person.email);
  await evaluate(`__setField('Code', ${JSON.stringify(firstCode === '000000' ? '111111' : '000000')})`);
  await submit('Create account');
  await waitFor(`__alert().length > 0`, 'error');
  check('a wrong code shows the error and how many tries are left', (await evaluate('__alert()')) === "That code isn't right. 4 tries left.", await evaluate('__alert()'));
  await go('/register');
  await waitFor(`__heading() === 'Check your email'`, 'code step after reload');
  check('reloading the page keeps the code step (and the address)', (await evaluate(`document.querySelector('main h1').nextElementSibling.textContent`)).includes(person.email));

  // ---------- Back to the form, and a new sign-up
  await submit('Back to sign-up');
  await waitFor(`__heading() === 'Create your account'`, 'form again');
  check('"Back to sign-up" returns to the form', true);
  await fillForm();
  await submit('Create account');
  await waitFor(`__heading() === 'Check your email'`, 'code step again');
  const code = signupCodeFor(person.email);
  await evaluate(`__setField('Code', ${JSON.stringify(`${code.slice(0, 3)} ${code.slice(3)}`)})`);
  check('typing or pasting "123 456" keeps just the digits', (await evaluate(`__field('Code').value`)) === code);

  // ---------- The right code logs the new user in
  await submit('Create account');
  await waitFor(`location.pathname === '/' && !!document.querySelector('main h1') && __heading() === 'Latest stories'`, 'feed after sign-up');
  check('the right code creates the account and opens the feed, logged in', true);
  check('…and the waiting sign-up is forgotten in this tab', (await evaluate(`sessionStorage.getItem('inspyrex.pendingSignup')`)) === null);
  await shot('signup-done');

  check('no errors in the browser console', pageErrors.length === 0, pageErrors.join(' | '));
} catch (error) {
  failures++;
  console.log('FAIL  ' + error.message);
  await shot('zz-signup-failure').catch(() => {});
} finally {
  ws.close();
  edge.kill();
}

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
