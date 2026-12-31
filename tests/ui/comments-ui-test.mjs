// Drives the real frontend (APP_URL -> backend :3999 -> throwaway PostgreSQL) in headless Edge through comments on
// a post card: opening them, the empty state, writing one, the count, liking it, and both lasting after a reload.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { signUp } from '../harness/signup.mjs';

const HERE = join(import.meta.dirname, '..', '.tmp', 'comments-ui-test'); // browser profile and screenshots (git-ignored)
mkdirSync(HERE, { recursive: true });
const SHOTS = join(HERE, 'shots');
mkdirSync(SHOTS, { recursive: true });
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const API = 'http://localhost:3999/api';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- A post to comment on
const run = Date.now().toString(36).slice(-5);
const account = async (username, realName) => {
  const r = await signUp(API, { username, realName, email: `${username}@example.com`, password: 'supersecret1' });
  if (r.status !== 201) throw new Error(`sign-up ${username}: ${r.status} ${r.text}`);
  return { username, realName, cookie: r.res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') };
};
const author = await account(`cm.author${run}`, 'Asha Author');
const reader = await account(`cm.reader${run}`, 'Rohit Reader');
const role = `Comment Tester ${run}`;
const posted = await fetch(`${API}/posts`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Cookie: author.cookie },
  body: JSON.stringify({ companyName: `Larkspur ${run}`, role, hiringMethod: 'referral', searchStartDate: '2026-01-05', searchEndDate: '2026-03-20' }),
});
if (posted.status !== 201) throw new Error(`post: ${posted.status}`);

// ---------- Browser
const profileDir = join(HERE, 'edge-profile-comments');
rmSync(profileDir, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9370', `--user-data-dir=${profileDir}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9370/json/list')).json();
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
    window.__card = () => [...document.querySelectorAll('main article')].find((a) => a.querySelector('h2')?.textContent === ${JSON.stringify(role)});
    window.__toggle = () => [...(window.__card()?.querySelectorAll('footer button') ?? [])].find((b) => /comments?$/.test(b.textContent.trim()));
    window.__section = () => window.__card()?.querySelector('section[aria-label=Comments]');
    window.__comments = () => [...(window.__section()?.querySelectorAll('li') ?? [])].map((li) => ({
      name: li.querySelector('a[href^="/u/"]:not([aria-hidden])')?.textContent, text: li.querySelector('p:nth-of-type(2)')?.textContent,
      like: li.querySelector('button[aria-pressed]')?.textContent.trim(), liked: li.querySelector('button[aria-pressed]')?.getAttribute('aria-pressed'),
    }));
    true;
  `,
});
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });

const typeComment = (text) => evaluate(`(() => {
  const box = __section().querySelector('textarea');
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(box, ${JSON.stringify(text)});
  box.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`);

try {
  await go('/login');
  await waitFor('!!document.querySelector("form input[type=password]")', 'login form');
  await evaluate(`__setField('Email or username', '${reader.username}'); __setField('Password', 'supersecret1'); __button('Log in', document.querySelector('form')).click(); true`);
  await waitFor(`location.pathname === '/' && !!__card()`, 'the post in the feed');

  // ---------- Opening
  check('each post card has a comments button with its count', (await evaluate('__toggle()?.textContent.trim()')) === '0 comments');
  await evaluate('__toggle().click(); true');
  await waitFor(`!!__section() && __section().textContent.includes('No comments yet')`, 'empty comments');
  check('opening it shows a box to write one and says there are none yet',
    (await evaluate(`__section().querySelector('textarea')?.getAttribute('aria-label')`)) === 'Write a comment' && (await evaluate(`__toggle().getAttribute('aria-expanded')`)) === 'true');
  check('"Post" waits until something is written', await evaluate(`__button('Post', __section()).disabled`));

  // ---------- Writing
  await typeComment('Congratulations! This gave me hope.');
  await evaluate(`__button('Post', __section()).click(); true`);
  await waitFor(`__comments().length === 1`, 'the new comment');
  let comments = await evaluate('__comments()');
  check('the comment appears at the top, with the writer\'s name', comments[0]?.name === reader.realName && comments[0].text === 'Congratulations! This gave me hope.', JSON.stringify(comments));
  check('the box empties and the count says 1 comment',
    (await evaluate(`__section().querySelector('textarea').value`)) === '' && (await evaluate('__toggle().textContent.trim()')) === '1 comment');

  // ---------- Liking
  check('a new comment has 0 likes', comments[0]?.like === '0' && comments[0].liked === 'false', JSON.stringify(comments[0]));
  await evaluate(`__section().querySelector('li button[aria-pressed]').click(); true`);
  await waitFor(`__comments()[0]?.liked === 'true' && __comments()[0]?.like === '1'`, 'liked');
  check('pressing the heart likes it: filled, 1 like', true);
  await shot('comments-open');

  // ---------- After a reload
  await go('/');
  await waitFor(`!!__toggle()`, 'feed again');
  check('after a reload the card still counts 1 comment', (await evaluate('__toggle().textContent.trim()')) === '1 comment');
  await evaluate('__toggle().click(); true');
  await waitFor(`__comments().length === 1`, 'comments again');
  comments = await evaluate('__comments()');
  check('…and the comment is still there, still liked by you', comments[0]?.like === '1' && comments[0].liked === 'true', JSON.stringify(comments));
  await evaluate(`__section().querySelector('li button[aria-pressed]').click(); true`);
  await waitFor(`__comments()[0]?.liked === 'false' && __comments()[0]?.like === '0'`, 'unliked');
  check('pressing it again takes the like back', true);

  // ---------- Deleting your own comment
  await evaluate(`__button('Delete', __section()).click(); true`);
  await waitFor(`__section().textContent.includes('Delete this comment?')`, 'delete question');
  check('Delete asks once before removing it', await evaluate(`!!__button('Cancel', __section())`));
  await evaluate(`__button('Delete', __section()).click(); true`);
  await waitFor(`__comments().length === 0`, 'comment deleted');
  check('confirming removes it, and the count goes back to 0 comments', (await evaluate('__toggle().textContent.trim()')) === '0 comments');
  await evaluate('__toggle().click(); true');
  await waitFor(`!__section()`, 'closed');
  check('the comments button closes them again', true);

  check('no errors in the browser console', pageErrors.length === 0, pageErrors.join(' | '));
} catch (error) {
  failures++;
  console.log('FAIL  ' + error.message);
  await shot('zz-comments-failure').catch(() => {});
} finally {
  ws.close();
  edge.kill();
}

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
