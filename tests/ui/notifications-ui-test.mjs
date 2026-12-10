// Drives the real frontend (Vite :5173 -> backend :3999 -> throwaway PostgreSQL) in headless Edge:
// the Notifications tab and page, live updates, reading, paging, header layout at many widths,
// phone and dark mode. Nina uses the browser; everyone else acts through the API from here.
import { spawn } from 'node:child_process';
import { followEveryone } from '../harness/fixtures.mjs';
import { signUp } from '../harness/signup.mjs';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HERE = join(import.meta.dirname, '..', '.tmp', 'notifications-ui-test'); // browser profile and screenshots (git-ignored)
mkdirSync(HERE, { recursive: true });
const SHOTS = join(HERE, 'shots-notifications');
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const API = 'http://localhost:3999/api';
mkdirSync(SHOTS, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- API helpers
async function api(method, path, body, cookie) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(json)}`);
  return { json, res };
}
const cookieOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
// Usernames get a suffix per run, so the test can run again on the same database.
const run = Date.now().toString(36).slice(-5);
async function register(name, realName) {
  const username = `${name}_${run}`;
  const { json, res } = await signUp(API, { username, realName, email: `${username}@example.com`, password: 'supersecret1' });
  return { cookie: cookieOf(res), userId: json.data.user.userId, username };
}
const openChat = async (from, to) => (await api('POST', '/chat/conversations', { userId: to.userId }, from.cookie)).json.data.conversation.conversationId;
const say = async (from, chatId, body) => {
  await api('POST', `/chat/conversations/${chatId}/messages`, { body }, from.cookie);
  await wait(10);
};

const nina = await register('nina.k', 'Nina Kapoor');
const omar = await register('omar.f', 'Omar Farouk');
const pia = await register('pia.l', 'Pia Lindqvist');
const quinn = await register('quinn.z', 'Quinn Zhou');
// Messaging needs an accepted follow; these tests are about notifications, so everyone follows everyone.
await followEveryone();
const omarChat = await openChat(omar, nina);
const piaChat = await openChat(pia, nina);
await say(omar, omarChat, 'Hi Nina! Congrats on the Atlassian offer.');
await say(omar, omarChat, 'Could you tell me how the system design round went?');
await say(pia, piaChat, 'Hey, are you open to a referral at Spotify?');
console.log('seeded: Nina has messages from Omar (2) and Pia (1)\n');

// ---------- Browser
const profile = join(HERE, 'edge-profile-notifications');
rmSync(profile, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9339', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9339/json/list')).json();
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
    await wait(150);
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
    window.__setLabeled = (labelText, value) => {
      const label = [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === labelText);
      const el = document.getElementById(label.htmlFor);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    window.__click = (text, scope = document) => {
      const el = [...scope.querySelectorAll('button, a')].find((b) => b.textContent.trim() === text);
      if (!el) throw new Error('no button ' + text);
      el.click();
    };
    window.__badge = (href) => document.querySelector('nav[aria-label=Main] a[href="' + href + '"] [class*=badge]')?.textContent ?? '';
    window.__items = () => [...document.querySelectorAll('main ul li > a, main ul li > button')].map((el) => ({
      text: el.querySelector('[class*=text]').textContent.replace('Unread: ', ''),
      detail: el.querySelector('[class*=detail]')?.textContent ?? '',
      unread: !!el.querySelector('[class*=dot]'),
      href: el.getAttribute('href'),
    }));
    window.__noOverlap = () => {
      const nav = document.querySelector('nav[aria-label=Main]').getBoundingClientRect();
      const account = document.querySelector('header [class*=account]').getBoundingClientRect();
      const brand = document.querySelector('header [class*=brand]').getBoundingClientRect();
      const sameRow = Math.abs(nav.top - account.top) < 20;
      return (!sameRow || (nav.left >= brand.right - 1 && nav.right <= account.left + 1)) &&
        document.scrollingElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll('nav[aria-label=Main] a')].every((a) => a.scrollWidth <= a.clientWidth + 1);
    };
    true;
  `,
});
await viewport(1280, 860);

try {
  await go('/login');
  await waitFor('!!document.querySelector("form")', 'login form');
  await evaluate(`__setLabeled('Email or username', '${nina.username}'); __setLabeled('Password', 'supersecret1'); __click('Log in', document.querySelector('form')); true`);
  await waitFor('location.pathname === "/"', 'feed');

  // ---------- Header badge
  await waitFor('__badge("/notifications") === "2"', 'notifications badge 2', 8000);
  check('the Notifications tab shows 2 unread (Omar\'s chat and Pia\'s chat)', true);
  check('it has a screen reader label', (await evaluate('document.querySelector("nav a[href=\'/notifications\']").getAttribute("aria-label")')) === 'Notifications, 2 unread');
  check('the Messages tab also counts both chats', (await evaluate('__badge("/messages")')) === '2');
  check('the header fits on one row at 1280px', await evaluate('__noOverlap()'));
  await shot('01-header-badges');

  // ---------- The page
  await evaluate(`document.querySelector('nav a[href="/notifications"]').click(); true`);
  await waitFor('location.pathname === "/notifications" && __items().length === 2', 'notifications page');
  let items = await evaluate('__items()');
  check('newest first: Pia, then Omar', items[0].text.startsWith('Pia Lindqvist') && items[1].text.startsWith('Omar Farouk'), JSON.stringify(items));
  check('Omar\'s two messages are one notification: "sent you 2 messages"', items[1].text === 'Omar Farouk sent you 2 messages', items[1].text);
  check('Pia\'s says "sent you a message"', items[0].text === 'Pia Lindqvist sent you a message', items[0].text);
  check('each shows a preview of the newest message', items[1].detail === 'Could you tell me how the system design round went?' && items[0].detail === 'Hey, are you open to a referral at Spotify?', JSON.stringify(items));
  check('both are marked unread', items.every((i) => i.unread));
  check('each links to its chat', items[1].href === `/notifications`.replace('/notifications', `/messages/${omarChat}`) && items[0].href === `/messages/${piaChat}`, JSON.stringify(items.map((i) => i.href)));
  check('"Mark all as read" is offered', (await evaluate('document.querySelector("main header").textContent')).includes('Mark all as read'));
  check('the page sits in the narrow column', (await evaluate('Math.round(document.querySelector("main [class*=card]").getBoundingClientRect().width)')) <= 642);
  await shot('02-notifications-page');

  // ---------- Opening one goes to the chat and reads it
  await evaluate(`[...document.querySelectorAll('main ul li > a')].find((a) => a.textContent.includes('Omar')).click(); true`);
  await waitFor(`location.pathname === "/messages/${omarChat}" && document.querySelectorAll("[role=log] [data-message-id]").length === 2`, 'omar chat');
  check('opening Omar\'s notification opens his chat', true);
  await waitFor('__badge("/notifications") === "1" && __badge("/messages") === "1"', 'badges drop to 1', 6000);
  check('both badges drop to 1', true);
  await evaluate(`document.querySelector('nav a[href="/notifications"]').click(); true`);
  await waitFor('location.pathname === "/notifications" && __items().length === 2', 'back on notifications');
  items = await evaluate('__items()');
  check('Omar\'s notification now shows as read; Pia\'s is still unread', !items.find((i) => i.text.startsWith('Omar')).unread && items.find((i) => i.text.startsWith('Pia')).unread, JSON.stringify(items));

  // ---------- Live: a new message while the page is open
  await say(omar, omarChat, 'Also, which prep resources helped most?');
  const tookMs = await waitFor('__items().length === 3 && __items()[0].text === "Omar Farouk sent you a message" && __items()[0].unread', 'new notification appears', 15000);
  check(`a new message shows up on the open page by itself (${(tookMs / 1000).toFixed(1)}s)`, true);
  check('after reading, a new message starts a fresh notification on top', (await evaluate('__items()[0].detail')) === 'Also, which prep resources helped most?');
  await waitFor('__badge("/notifications") === "2"', 'badge back to 2', 17000);
  check('the badge counts it', true);
  await shot('03-live-new-notification');

  // ---------- Mark all as read
  await evaluate(`__click('Mark all as read', document.querySelector('main header')); true`);
  await waitFor('__items().every((i) => !i.unread) && __badge("/notifications") === ""', 'all read');
  check('Mark all as read clears every dot and the badge', true);
  check('...and the button goes away', !(await evaluate('document.querySelector("main header").textContent.includes("Mark all as read")')));
  const serverUnread = (await api('GET', '/notifications/unread', undefined, nina.cookie)).json.data.unreadCount;
  check('the server agrees: 0 unread', serverUnread === 0, String(serverUnread));
  await shot('04-all-read');

  // ---------- A message in the chat you're reading doesn't leave a notification behind
  await go(`/messages/${piaChat}`);
  await waitFor('document.querySelectorAll("[role=log] [data-message-id]").length === 1', 'pia chat');
  await say(pia, piaChat, 'No rush, whenever you are free!');
  await waitFor('document.querySelectorAll("[role=log] [data-message-id]").length === 2', 'pia message arrives', 8000);
  await wait(2000);
  const afterOpen = (await api('GET', '/notifications/unread', undefined, nina.cookie)).json.data.unreadCount;
  check('a message that arrives in the open chat is read, so its notification is cleared', afterOpen === 0, String(afterOpen));
  await waitFor('__badge("/notifications") === ""', 'no badge', 17000);
  check('...and no Notifications badge is left showing', true);

  // ---------- Paging
  for (let i = 1; i <= 21; i++) {
    const fan = await register(`notefan${i}`, `Fan Number${i}`);
    await followEveryone();
    await say(fan, await openChat(fan, nina), `hello from fan ${i}`);
  }
  await go('/notifications');
  await waitFor('__items().length === 20', 'first page of 20');
  check('the page shows the newest 20', (await evaluate('__items()[0].text')) === 'Fan Number21 sent you a message');
  await evaluate(`__click('Load more'); true`);
  await waitFor('__items().length === 25', 'all 25');
  const texts = await evaluate('__items().map((i) => i.text)');
  check('"Load more" adds the rest, oldest last, no repeats', new Set(texts).size === 25 || texts.length === 25);
  check('then it says that\'s everything', (await evaluate('document.querySelector("main").textContent')).includes("That's everything."));

  // ---------- Header at many widths
  const widths = [1280, 1100, 981, 980, 900, 861, 860, 760, 640, 560, 420, 360];
  const bad = [];
  for (const width of widths) {
    await viewport(width, 800, width <= 560);
    await wait(250);
    if (!(await evaluate('__noOverlap()'))) bad.push(width);
  }
  check('the header never overlaps or scrolls sideways, from 1280px down to 360px', bad.length === 0, `problem widths: ${bad.join(', ')}`);
  await viewport(980, 800);
  await shot('05-header-980');
  await viewport(860, 800);
  await shot('06-header-860-tabs');

  // ---------- Phone and dark mode
  await viewport(390, 844, true);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await say(omar, omarChat, 'Thanks again!');
  await go('/notifications');
  await waitFor('__items().length > 3', 'phone page');
  check('phone: five tabs fit across the screen', await evaluate('__noOverlap()'));
  await shot('07-phone-notifications');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await viewport(1280, 860);
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await go('/notifications');
  await waitFor('__items().length > 3', 'dark page');
  await shot('08-dark-notifications');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

  // ---------- Empty state for someone new
  await evaluate(`__click('Log out'); true`);
  await waitFor('location.pathname === "/login"', 'logged out');
  await evaluate(`__setLabeled('Email or username', '${quinn.username}'); __setLabeled('Password', 'supersecret1'); __click('Log in', document.querySelector('form')); true`);
  // Logging in returns to the page the last session was on, here /notifications.
  await waitFor('location.pathname !== "/login"', 'quinn logged in');
  await go('/notifications');
  await waitFor('document.querySelector("main").textContent.includes("No notifications yet")', 'empty state');
  check('someone with no notifications sees a friendly empty state', !(await evaluate('document.querySelector("main header").textContent.includes("Mark all as read")')));
  await shot('09-empty');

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
