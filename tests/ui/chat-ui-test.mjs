// Drives the real frontend (Vite on :5173 -> backend on :3999, real PostgreSQL) in headless Edge over
// the DevTools protocol. Priya uses the browser; the other people act through the API from here.
// Expects the database as chat-api-test.mjs leaves it.
import { spawn } from 'node:child_process';
import { followEveryone } from '../harness/fixtures.mjs';
import { signUp } from '../harness/signup.mjs';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HERE = join(import.meta.dirname, '..', '.tmp', 'chat-ui-test'); // browser profile and screenshots (git-ignored)
mkdirSync(HERE, { recursive: true });
const SHOTS = join(HERE, 'shots');
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const API = 'http://localhost:3999/api';
mkdirSync(SHOTS, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- API helpers (the people Priya talks to)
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
const login = async (username) => cookieOf((await api('POST', '/auth/login', { username, password: 'supersecret1' })).res);
const userIdOf = async (cookie) => (await api('GET', '/auth/me', undefined, cookie)).json.data.user.userId;

const rahul = await login('rahul_dev');
const zoe = await login('zoe.m');
const pct = await login('fifty_pct');
const priyaApi = await login('priya.s');
const priyaId = await userIdOf(priyaApi);
const maya = cookieOf((await signUp(API, { username: 'maya.r', email: 'maya@example.com', realName: 'Maya Rao', password: 'supersecret1' })).res);
// Messaging needs an accepted follow; these tests are about chat, so everyone follows everyone.
await followEveryone();

const postBase = { searchStartDate: '2026-02-01', searchEndDate: '2026-05-10', hiringMethod: 'referral' };
await api('POST', '/posts', { ...postBase, companyName: 'Stripe', role: 'Platform Engineer' }, rahul);
await api('POST', '/posts', { ...postBase, companyName: 'Atlassian', role: 'Product Designer' }, priyaApi);

// 40 messages from fifty_pct, so that chat needs "Load earlier messages".
const pctChat = (await api('POST', '/chat/conversations', { userId: priyaId }, pct)).json.data.conversation.conversationId;
for (let i = 1; i <= 40; i++) {
  await api('POST', `/chat/conversations/${pctChat}/messages`, { body: `older message ${i}` }, pct);
}
const rahulChat = (await api('POST', '/chat/conversations', { userId: priyaId }, rahul)).json.data.conversation.conversationId;
const zoeChat = (await api('POST', '/chat/conversations', { userId: priyaId }, zoe)).json.data.conversation.conversationId;
console.log('seeded: 2 posts, maya, 40 messages from fifty_pct\n');

// ---------- Browser
const profile = join(HERE, 'edge-profile');
rmSync(profile, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9336', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });

let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9336/json/list')).json();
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
const key = async (keyName, modifiers = 0) => {
  const codes = { Enter: 13 };
  const base = { key: keyName, code: keyName, windowsVirtualKeyCode: codes[keyName], nativeVirtualKeyCode: codes[keyName], modifiers };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, text: '\r', unmodifiedText: '\r' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
};
const type = (text) => send('Input.insertText', { text });

const pageErrors = [];
listeners.set('Runtime.consoleAPICalled', (p) => {
  if (p.type === 'error') pageErrors.push(p.args.map((a) => a.value ?? a.description).join(' '));
});
listeners.set('Runtime.exceptionThrown', (p) => pageErrors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text));

const helpers = `
  window.__set = (selector, value) => {
    const el = document.querySelector(selector);
    if (!el) throw new Error('no element ' + selector);
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  window.__setLabeled = (labelText, value) => {
    const label = [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === labelText);
    window.__set('#' + CSS.escape(label.htmlFor), value);
  };
  window.__click = (text, scope = document) => {
    const el = [...scope.querySelectorAll('button, a')].find((b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text);
    if (!el) throw new Error('no button ' + text);
    el.click();
  };
  window.__visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  window.__sidebar = () => document.querySelector('aside[aria-label=Chats]');
  window.__log = () => document.querySelector('[role=log]');
  window.__chats = () => [...(__sidebar()?.querySelectorAll('ul a') ?? [])].map((a) => {
    const name = a.querySelector('[class*=itemName]').textContent;
    const count = a.querySelector('[class*=unread]:not([class*=itemUnread])')?.textContent ?? '';
    return count ? name + ' (' + count + ')' : name;
  });
  window.__previewOf = (name) => [...__sidebar().querySelectorAll('ul a')].find((a) => a.textContent.includes(name))?.querySelector('[class*=preview]')?.textContent;
  window.__bubbles = () => [...(__log()?.querySelectorAll('[class*=bubble]') ?? [])].map((p) =>
    [...p.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(''));
  window.__badge = () => document.querySelector('nav[aria-label=Main] a[href="/messages"] [class*=badge]')?.textContent ?? '';
  window.__threadName = () => document.querySelector('main section h2')?.textContent ?? '';
  window.__atBottom = () => { const s = __log(); return s && Math.abs(s.scrollHeight - s.scrollTop - s.clientHeight) < 4; };
  true;
`;
await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: helpers });
await viewport(1280, 860);

try {
  // ---------- Name and logo
  await go('/login');
  await waitFor('!!document.querySelector("form")', 'login form');
  check('browser tab starts with InspyreX', (await evaluate('document.title')).startsWith('InspyreX'));
  await waitFor('document.querySelector("header img")?.naturalWidth > 0', 'header logo');
  check('login screen shows the logo and the InspyreX name in the header',
    (await evaluate('document.querySelector("header").textContent')).includes('InspyreX') &&
      (await evaluate('document.querySelector("header img").getAttribute("src")')) === '/logo.svg');
  check('no favicon link (logo removed)', (await evaluate('document.querySelectorAll("link[rel~=icon]").length')) === 0);
  check('the old name is gone', !(await evaluate('document.documentElement.outerHTML')).includes('InspiredX'));
  await shot('01-login');

  await evaluate(`__setLabeled('Email or username', 'priya.s'); __setLabeled('Password', 'supersecret1'); __click('Log in', document.querySelector('form')); true`);
  await waitFor('location.pathname === "/" && document.querySelectorAll("main article").length > 0', 'feed');

  // ---------- Header
  const brand = await evaluate('(() => { const a = [...document.querySelectorAll("header a")].find((link) => !link.closest("nav")); return { text: a.textContent, logo: a.querySelector("img")?.getAttribute("src") }; })()');
  check('header brand is the logo plus InspyreX', brand.text === 'InspyreX' && brand.logo === '/logo.svg', JSON.stringify(brand));
  check('menu: Feed, Explore, Messages, Notifications, Profile, each with an icon',
    JSON.stringify(await evaluate('[...document.querySelectorAll("nav[aria-label=Main] a")].map((a) => a.querySelector("span").textContent)')) === '["Feed","Explore","Messages","Notifications","Profile"]' &&
      (await evaluate('[...document.querySelectorAll("nav[aria-label=Main] a")].every((a) => a.querySelector("svg"))')));
  await waitFor('__badge() === "2"', 'unread badge 2', 8000);
  check('Messages shows 2: the chats with Zoë and 100% Real have unread messages', true);
  check('the badge has a screen reader label', (await evaluate('document.querySelector("nav a[href=\'/messages\']").getAttribute("aria-label")')) === 'Messages, 2 unread');
  check('feed column is still the narrow one', (await evaluate('Math.round(document.querySelector("main article").getBoundingClientRect().width)')) <= 640);

  // ---------- Message button on posts
  const buttons = await evaluate(`[...document.querySelectorAll("main article")].map((a) => ({ author: a.querySelector("[class*=author]").textContent, hasButton: [...a.querySelectorAll("button")].some((b) => b.textContent.trim() === "Message") }))`);
  check('other people\'s posts have a Message button', buttons.some((b) => b.author === 'Rahul Verma' && b.hasButton), JSON.stringify(buttons));
  check('your own posts don\'t', buttons.filter((b) => b.author === 'Priya Sharma').every((b) => !b.hasButton), JSON.stringify(buttons));
  await shot('02-feed-header-and-message-button');

  await evaluate(`__click('Message', [...document.querySelectorAll("main article")].find((a) => a.textContent.includes("Platform Engineer"))); true`);
  await waitFor(`location.pathname === "/messages/${rahulChat}" && __threadName() === "Rahul Verma" && __bubbles().length > 0`, 'rahul chat');
  check('Message on Rahul\'s post opens the existing chat with Rahul', true);
  check('Messages is the current menu item', (await evaluate('document.querySelector("nav a[aria-current=page] span").textContent')) === 'Messages');
  check('the chat opens scrolled to the newest message', await evaluate('__atBottom()'));
  check('newest message is the last one sent', (await evaluate('__bubbles().at(-1)')).startsWith(`'); DROP TABLE`));
  check('HTML in a message is shown as text, not run', (await evaluate('document.querySelectorAll("[role=log] script").length')) === 0 && (await evaluate('__bubbles().at(-1)')).includes('<script>'));
  check('the chat fills the screen under the header; the site footer sits just below it',
    await evaluate('(() => { const page = document.querySelector("main").firstElementChild.getBoundingClientRect(); const footer = [...document.querySelectorAll("footer")].at(-1).getBoundingClientRect(); return scrollY === 0 && Math.abs(page.bottom - innerHeight) < 2 && footer.top >= innerHeight - 1; })()'));
  await waitFor('__chats().length === 3', 'chat list');
  const chats = await evaluate('__chats()');
  check('chat list: newest message first, with unread counts', JSON.stringify(chats) === JSON.stringify(['100% Real (40)', 'Rahul Verma', 'Zoë Müller (3)']), JSON.stringify(chats));
  await shot('03-messages-rahul');

  // ---------- Reading a chat clears its unread count
  await evaluate(`__click('Zoë Müller, 3 unread'); true`);
  await waitFor(`location.pathname === "/messages/${zoeChat}" && __bubbles().join("|") === "hey|are you there?|ping"`, 'zoe messages');
  check('opening Zoë\'s chat shows her 3 messages in order', true);
  await waitFor('JSON.stringify(__chats()) === JSON.stringify(["100% Real (40)", "Rahul Verma", "Zoë Müller"])', 'zoe count cleared', 6000);
  check('her unread count clears in the list', true);
  await waitFor('__badge() === "1"', 'badge drops to 1', 6000);
  check('the header badge drops to 1 right away', true);
  check('messages in one group share corners (grouped)', (await evaluate('__log().querySelectorAll("[data-message-id][class*=first]").length')) === 1);
  check('a day label is shown above the first message', (await evaluate('__log().querySelector("[class*=day]")?.textContent')) === 'Today');

  // ---------- Sending
  check('the message box is focused when a chat opens', await evaluate('document.activeElement === document.querySelector("textarea[aria-label=Message]")'));
  check('Send is disabled while the box is empty', await evaluate('document.querySelector("button[aria-label=Send]").disabled'));
  await type('Hi Zoë! Sorry, I was away.');
  check('Send turns on once there is text', !(await evaluate('document.querySelector("button[aria-label=Send]").disabled')));
  await key('Enter');
  await waitFor('__bubbles().at(-1) === "Hi Zoë! Sorry, I was away." && document.querySelector("textarea").value === ""', 'sent message shows');
  check('Enter sends: the message shows at once and the box clears', true);
  await waitFor('__log().querySelector("[data-message-id]:last-of-type") && !__log().textContent.includes("Sending…")', 'confirmed');
  check('the message is confirmed by the server (no "Sending…" left)', true);
  await waitFor('__chats()[0] === "Zoë Müller" && __previewOf("Zoë") === "You: Hi Zoë! Sorry, I was away."', 'list moved', 6000);
  check('Zoë moves to the top of the list with "You: …" as the preview', true);

  await type('line one');
  await key('Enter', 8); // Shift+Enter
  await type('line two');
  check('Shift+Enter adds a new line instead of sending', (await evaluate('document.querySelector("textarea").value')) === 'line one\nline two');
  check('the box grows for the second line', (await evaluate('document.querySelector("textarea").offsetHeight')) > 46);
  await key('Enter');
  await waitFor('__bubbles().at(-1) === "line one\\nline two"', 'two-line message');
  check('a two-line message keeps its line break', true);
  check('the box shrinks back after sending', (await evaluate('document.querySelector("textarea").offsetHeight')) <= 44);
  await waitFor('!__log().textContent.includes("Sending…")', 'server confirmed the two-line message');
  const fromServer = (await api('GET', `/chat/conversations/${zoeChat}/messages?limit=2`, undefined, zoe)).json.data.messages.map((m) => m.body);
  check('Zoë really received both, in order', JSON.stringify(fromServer) === JSON.stringify(['Hi Zoë! Sorry, I was away.', 'line one\nline two']), JSON.stringify(fromServer));

  // ---------- Live updates
  await api('POST', `/chat/conversations/${zoeChat}/messages`, { body: 'No worries! How did the Atlassian interviews go?' }, zoe);
  const tookMs = await waitFor('__bubbles().at(-1) === "No worries! How did the Atlassian interviews go?"', 'incoming message', 8000);
  check(`Zoë's reply appears in the open chat by itself (${(tookMs / 1000).toFixed(1)}s)`, true);
  check('and the chat stays scrolled to the bottom', await evaluate('__atBottom()'));
  await wait(1500);
  const zoeUnreadAfter = (await api('GET', '/chat/conversations', undefined, priyaApi)).json.data.conversations.find((c) => c.conversationId === zoeChat).unreadCount;
  check('a message that arrives while the chat is open is marked read', zoeUnreadAfter === 0, String(zoeUnreadAfter));

  await api('POST', `/chat/conversations/${rahulChat}/messages`, { body: 'Hey Priya, quick question about referrals' }, rahul);
  await waitFor('JSON.stringify(__chats().slice(0, 1)) === JSON.stringify(["Rahul Verma (1)"])', 'rahul unread in list', 14000);
  check('a message in another chat moves it to the top with an unread count', true);
  await waitFor('__badge() === "2"', 'badge 2', 20000);
  check('the header badge counts it too', true);
  await shot('04-messages-zoe-live');

  // ---------- Sending fails, then retry
  let failSends = true;
  listeners.set('Fetch.requestPaused', async (p) => {
    const isSend = p.request.method === 'POST' && /\/api\/chat\/conversations\/[^/]+\/messages$/.test(p.request.url);
    if (failSends && isSend) await send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'InternetDisconnected' });
    else await send('Fetch.continueRequest', { requestId: p.requestId });
  });
  await send('Fetch.enable', { patterns: [{ urlPattern: '*/api/chat/*', requestStage: 'Request' }] });
  await evaluate('document.querySelector("textarea").focus(); true');
  await type('This one will fail first');
  await key('Enter');
  await waitFor('__log().textContent.includes("Not sent.")', 'failed message');
  check('when the network drops, the message stays with "Not sent. Try again · Delete"',
    (await evaluate('__bubbles().at(-1)')) === 'This one will fail first' && (await evaluate('!!__log().querySelector("[role=alert] button")')));
  await shot('05-send-failed');
  failSends = false;
  await evaluate(`__click('Try again', __log()); true`);
  await waitFor('!__log().textContent.includes("Not sent.") && !__log().textContent.includes("Sending…") && __bubbles().at(-1) === "This one will fail first"', 'retried');
  check('Try again sends it', true);
  failSends = true;
  await type('This one gets deleted');
  await key('Enter');
  await waitFor('__log().textContent.includes("Not sent.")', 'failed again');
  await evaluate(`__click('Delete', __log()); true`);
  await waitFor('!__bubbles().includes("This one gets deleted")', 'deleted');
  check('Delete removes a message that was not sent', true);
  failSends = false;
  await send('Fetch.disable');
  const zoeSide = (await api('GET', `/chat/conversations/${zoeChat}/messages?limit=1`, undefined, zoe)).json.data.messages[0].body;
  check('the retried message arrived once; the deleted one never did', zoeSide === 'This one will fail first', zoeSide);

  // ---------- Long chat: load earlier messages
  await evaluate(`__click('100% Real, 40 unread'); true`);
  await waitFor(`location.pathname === "/messages/${pctChat}" && __bubbles().length === 30`, '30 newest of 40');
  check('a long chat opens with the newest 30 messages, scrolled to the bottom',
    (await evaluate('__bubbles()[0]')) === 'older message 11' && (await evaluate('__bubbles().at(-1)')) === 'older message 40' && (await evaluate('__atBottom()')));
  await evaluate('__log().scrollTop = 0; __log().dispatchEvent(new Event("scroll")); true');
  await wait(200);
  const topBefore = await evaluate('__log().querySelector("[data-message-id]").getBoundingClientRect().top');
  await evaluate(`__click('Load earlier messages', __log()); true`);
  await waitFor('__bubbles().length === 40', 'all 40');
  const topAfter = await evaluate(`[...__log().querySelectorAll("[data-message-id]")].find((r) => r.textContent.includes("older message 11")).getBoundingClientRect().top`);
  check('"Load earlier messages" adds the 10 older ones above', (await evaluate('__bubbles()[0]')) === 'older message 1');
  check('the message you were looking at stays in place', Math.abs(topAfter - topBefore) < 3, `${topBefore} -> ${topAfter}`);
  check('no more "Load earlier messages" at the start of the chat', !(await evaluate('__log().textContent.includes("Load earlier messages")')));
  await shot('06-long-chat-loaded-earlier');

  // ---------- New message: find someone and start a chat
  await evaluate(`__click('New message', __sidebar()); true`);
  await waitFor('!!__sidebar().querySelector("input[type=search]")', 'people search');
  check('New message shows a people search, focused', await evaluate('document.activeElement === __sidebar().querySelector("input[type=search]")'));
  await evaluate('__set("aside input[type=search]", "@MAYA"); true');
  await waitFor('__sidebar().querySelectorAll("ul button").length === 1', 'maya result');
  check('"@MAYA" finds Maya Rao', (await evaluate('__sidebar().querySelector("ul button").textContent')).includes('Maya Rao'));
  await evaluate('__set("aside input[type=search]", "nobody-by-this-name"); true');
  await waitFor('__sidebar().textContent.includes("No one matches")', 'no match');
  check('a name nobody has says so', true);
  await shot('07-new-message-search');
  await evaluate('__set("aside input[type=search]", "maya"); true');
  await waitFor('__sidebar().querySelectorAll("ul button").length === 1', 'maya again');
  await evaluate('__sidebar().querySelector("ul button").click(); true');
  await waitFor('__threadName() === "Maya Rao" && __log().textContent.includes("This is the start of your chat with Maya")', 'maya chat');
  check('picking Maya opens a new empty chat with a friendly start', true);
  check('the list comes back, and an empty chat is not in it yet', !(await evaluate('__chats().some((c) => c.startsWith("Maya"))')));
  await shot('08-new-empty-chat');
  await evaluate('document.querySelector("textarea").focus(); true');
  await type('Hi Maya, loved your post!');
  await key('Enter');
  await waitFor('__chats()[0] === "Maya Rao"', 'maya in list', 6000);
  check('after the first message, the chat with Maya appears at the top', true);
  const mayaSees = (await api('GET', '/chat/conversations', undefined, maya)).json.data.conversations;
  check('Maya has the chat, with 1 unread', mayaSees.length === 1 && mayaSees[0].unreadCount === 1 && mayaSees[0].otherUser.username === 'priya.s', JSON.stringify(mayaSees));

  // ---------- Bad addresses
  await go('/messages/00000000-0000-4000-8000-000000000000');
  await waitFor('document.querySelector("main section").textContent.includes("Chat not found")', 'not found');
  check('a chat that does not exist (or is not yours) says "Chat not found"', true);
  await go('/messages/not-a-chat');
  await waitFor('document.querySelector("main section").textContent.includes("Chat not found")', 'not found 2');
  check('a malformed chat address says "Chat not found" too', true);
  await go('/messages');
  await waitFor('document.querySelector("main section").textContent.includes("Your messages")', 'placeholder');
  check('/messages with no chat open invites you to pick or start one', true);
  await shot('09-messages-placeholder');

  // ---------- Feed and Explore still work in the narrow column
  await evaluate(`__click('Explore'); true`);
  await waitFor('location.pathname === "/explore" && !!document.querySelector("form[role=search]")', 'explore');
  check('Explore still opens, in the narrow column', (await evaluate('Math.round(document.querySelector("form[role=search]").closest("[class*=searchCard]").getBoundingClientRect().width)')) <= 642);

  // ---------- Dark mode
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await go(`/messages/${zoeChat}`);
  await waitFor('__bubbles().length > 3', 'zoe chat dark');
  await shot('10-dark-chat');
  await go('/login'); // logged in, so this goes to the feed
  await waitFor('document.querySelectorAll("main article").length > 0', 'feed dark');
  await shot('11-dark-feed');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

  // ---------- Phone
  await viewport(390, 844, true);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await go('/messages');
  check('phone emulation reports a touch screen (pointer: coarse)', !(await evaluate('matchMedia("(pointer: fine)").matches')));
  await waitFor('__chats().length >= 3', 'mobile list');
  check('phone: /messages shows only the list', (await evaluate('__visible(__sidebar())')) && !(await evaluate('__visible(document.querySelector("main section"))')));
  check('phone: the menu is a row of tabs under the brand', await evaluate('(() => { const n = document.querySelector("nav[aria-label=Main]").getBoundingClientRect(); const b = document.querySelector("header [class*=brand]").getBoundingClientRect(); return n.top >= b.bottom - 2 && n.width >= innerWidth - 60; })()'));
  check('phone: nothing sticks out sideways', await evaluate('document.scrollingElement.scrollWidth <= innerWidth'));
  await shot('12-phone-list');
  await evaluate(`[...__sidebar().querySelectorAll("ul a")].find((a) => a.textContent.includes("Zoë")).click(); true`);
  await waitFor('__bubbles().length > 3 && !__visible(__sidebar())', 'mobile chat');
  check('phone: opening a chat shows only the chat, with a back button', await evaluate('__visible(document.querySelector("a[aria-label=\'Back to chats\']"))'));
  check('phone: the message box is not focused (no keyboard popping up)', await evaluate('document.activeElement !== document.querySelector("textarea")'));
  check('phone: the chat fills the screen under the header; the footer sits below it', await evaluate('(() => { const page = document.querySelector("main").firstElementChild.getBoundingClientRect(); const footer = [...document.querySelectorAll("footer")].at(-1).getBoundingClientRect(); return scrollY === 0 && Math.abs(page.bottom - innerHeight) < 2 && footer.top >= innerHeight - 1; })()'));
  await shot('13-phone-chat');
  await evaluate(`document.querySelector("a[aria-label='Back to chats']").click(); true`);
  await waitFor('location.pathname === "/messages" && __visible(__sidebar())', 'back to list');
  check('phone: back returns to the list', true);
  await go('/');
  await waitFor('document.querySelectorAll("main article").length > 0', 'mobile feed');
  await shot('14-phone-feed');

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
