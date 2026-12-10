// Drives the real frontend (APP_URL -> backend :3999 -> throwaway PostgreSQL) in headless Edge: the side menu
// (wide, medium, phone), profile pages (yours and other people's), editing your profile and photo, follow requests
// (Follow, Cancel request, Accept, Deny on profiles and on the Notifications page), and who can message whom.
// Ivy uses the browser; Jack, Kim and Leo act through the API from here.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { signUp } from '../harness/signup.mjs';

const require = createRequire(new URL('../../Backend/package.json', import.meta.url));
const sharp = require('sharp');

const HERE = join(import.meta.dirname, '..', '.tmp', 'follows-ui-test'); // browser profile and screenshots (git-ignored)
mkdirSync(HERE, { recursive: true });
const SHOTS = join(HERE, 'shots');
const FILES = join(HERE, 'files');
mkdirSync(SHOTS, { recursive: true });
mkdirSync(FILES, { recursive: true });
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const API = 'http://localhost:3999/api';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const ivyJpg = join(FILES, 'ivy.jpg');
writeFileSync(ivyJpg, await sharp({ create: { width: 600, height: 600, channels: 3, background: '#0f766e' } }).jpeg({ quality: 90 }).toBuffer());

// ---------- API helpers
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
const cookieOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
async function register(username, realName) {
  const { json, res } = await signUp(API, { username, realName, email: `${username}@example.com`, password: 'supersecret1' });
  return { cookie: cookieOf(res), userId: json.data.user.userId, username };
}
const story = (role, company, isAnonymous = false) => ({
  companyName: company,
  role,
  hiringMethod: 'referral',
  searchStartDate: '2025-09-01',
  searchEndDate: '2026-02-10',
  otherDetails: {},
  imageIds: [],
  isAnonymous,
});

// A suffix per run keeps usernames unique, so the test can run again on the same database.
const run = Date.now().toString(36).slice(-4);
const ivy = await register(`ivy.b${run}`, 'Ivy Brooks');
const jack = await register(`jack.d${run}`, 'Jack Dunn');
const kim = await register(`kim.l${run}`, 'Kim Lee');
const leo = await register(`leo.m${run}`, 'Leo Marsh');
await api('POST', '/posts', { cookie: jack.cookie, body: story('Night Shift Nurse', 'City Hospital', true) });
await api('POST', '/posts', { cookie: jack.cookie, body: story('Backend Engineer', 'Stripe') });
await api('POST', `/follows/${ivy.userId}`, { cookie: kim.cookie });
await wait(20);
await api('POST', `/follows/${ivy.userId}`, { cookie: leo.cookie });
console.log('seeded: Jack shared a story and an anonymous one; Kim, then Leo, asked to follow Ivy\n');

// ---------- Browser
const profileDir = join(HERE, 'edge-profile');
rmSync(profileDir, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9360', `--user-data-dir=${profileDir}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9360/json/list')).json();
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
// Headless Edge now and then shows a blank page after many quick reloads; one retry gets past it.
const go = async (path) => {
  for (let attempt = 0; attempt < 2; attempt++) {
    await send('Page.navigate', { url: APP + path });
    await waitFor('document.readyState === "complete"', 'page load');
    const drawn = await waitFor('document.getElementById("root")?.childElementCount > 0', 'app drawn', 6000).then(() => true, () => false);
    if (drawn) return;
    console.log('  (blank page, loading ' + path + ' again)');
    console.log('    html: ' + String(await evaluate('document.documentElement.outerHTML.slice(0, 400)')).replace(/s+/g, ' '));
    console.log('    recent errors: ' + pageErrors.slice(-3).join(' | ').slice(0, 600));
    console.log('    scripts: ' + await evaluate('JSON.stringify(performance.getEntriesByType("resource").filter((r) => /\.(tsx?|js)/.test(r.name)).slice(-3).map((r) => r.name.split("/").pop() + " " + Math.round(r.duration) + "ms " + r.responseStatus))'));
  }
};
const setFiles = async (selector, paths) => {
  const { result } = await send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(selector)})` });
  if (!result.objectId) throw new Error(`no element for ${selector}`);
  await send('DOM.setFileInputFiles', { files: paths, objectId: result.objectId });
};
const pressEscape = async () => {
  for (const type of ['keyDown', 'keyUp']) {
    await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  }
};
const key = async (keyName) => {
  const base = { key: keyName, code: keyName, windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, text: '\r', unmodifiedText: '\r' });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
};
const type = (text) => send('Input.insertText', { text });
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
await send('DOM.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
    window.__field = (labelText) => {
      const label = [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === labelText);
      return label ? document.getElementById(label.htmlFor) : null;
    };
    window.__setValue = (el, value) => {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    window.__setField = (labelText, value) => window.__setValue(window.__field(labelText), value);
    window.__button = (text, scope = document) =>
      [...scope.querySelectorAll('button, a')].find((b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text);
    window.__click = (text, scope = document) => {
      const el = window.__button(text, scope);
      if (!el) throw new Error('no button ' + text);
      el.click();
    };
    window.__nav = () => document.querySelector('nav[aria-label=Main]');
    window.__navLinks = () => [...window.__nav().querySelectorAll('a')];
    window.__badge = (href) => window.__nav().querySelector('a[href="' + href + '"] [class*=badge]')?.textContent ?? '';
    window.__profile = () => document.querySelector('main section[aria-labelledby=profile-name]');
    window.__profileText = () => window.__profile()?.innerText ?? '';
    window.__requests = () => document.querySelector('section[aria-labelledby=follow-requests-title]');
    window.__requestNames = () => [...(window.__requests()?.querySelectorAll('li') ?? [])].map((li) => li.querySelector('[class*=personName]').textContent);
    window.__article = (role) => [...document.querySelectorAll('main article')].find((a) => a.querySelector('h2')?.textContent.includes(role));
    window.__openDialog = () => [...document.querySelectorAll('dialog')].find((d) => d.open);
    window.__chatList = () => document.querySelector('aside[aria-label=Chats]');
    window.__editForm = () => document.querySelector('form[aria-label="Edit profile"]');
    // The photo button on your own profile; its accessible name is its caption (the avatar is hidden from screen readers).
    window.__photoButton = () => window.__profile()?.querySelector('button[aria-haspopup=dialog]');
    window.__photoCaption = () => window.__photoButton()?.querySelector('[class*=caption]')?.textContent ?? '';
    true;
  `,
});
await viewport(1280, 860);

try {
  await go('/login');
  await waitFor('!!document.querySelector("form")', 'login form');
  await evaluate(`__setField('Email or username', '${ivy.username}'); __setField('Password', 'supersecret1'); __click('Log in', document.querySelector('form')); true`);
  await waitFor('location.pathname === "/" && !!__article("Backend Engineer")', 'feed');

  // ---------- The side menu
  const layout = await evaluate(`(() => {
    const nav = __nav().getBoundingClientRect();
    const main = document.querySelector('main').getBoundingClientRect();
    const header = document.querySelector('header').getBoundingClientRect();
    const brand = document.querySelector('header [class*=brand]').getBoundingClientRect();
    const links = __navLinks().map((a) => a.getBoundingClientRect());
    return {
      inHeader: !!__nav().closest('header'), navLeft: Math.round(nav.left), brandLeft: Math.round(brand.left),
      besideMain: nav.right <= main.left && nav.top >= header.bottom - 1,
      stacked: links.every((r, i) => i === 0 || (r.top >= links[i - 1].bottom - 1 && Math.abs(r.left - links[0].left) < 1)),
      labels: __navLinks().map((a) => a.querySelector('span').textContent).join(),
      labelsShown: __navLinks().every((a) => a.querySelector('span').getBoundingClientRect().width > 20),
      icons: __navLinks().every((a) => a.querySelector('svg')),
    };
  })()`);
  check('the menu is on the left of the page, not in the header', !layout.inHeader && layout.besideMain, JSON.stringify(layout));
  check('it lines up with the logo', Math.abs(layout.navLeft - layout.brandLeft) <= 1, JSON.stringify(layout));
  check('its links run top to bottom: Feed, Explore, Messages, Notifications, Profile', layout.stacked && layout.labels === 'Feed,Explore,Messages,Notifications,Profile', JSON.stringify(layout));
  check('each has an icon and a visible label', layout.icons && layout.labelsShown, JSON.stringify(layout));
  check('Profile goes to your own profile', (await evaluate(`__navLinks().at(-1).getAttribute('href')`)) === `/u/${ivy.username}`);
  check('Feed is the current item', (await evaluate('__nav().querySelector("a[aria-current=page] span").textContent')) === 'Feed');
  const feedWidth = await evaluate('Math.round(__article("Backend Engineer").getBoundingClientRect().width)');
  check('the feed column is still 640px wide', feedWidth === 640, String(feedWidth));
  await waitFor('__badge("/notifications") === "2"', 'two follow requests', 8000);
  check('the Notifications badge shows 2: Kim and Leo asked to follow Ivy', true);
  check('the badge sits at the right end of the link', await evaluate(`(() => { const a = __nav().querySelector('a[href="/notifications"]').getBoundingClientRect(); const b = __nav().querySelector('a[href="/notifications"] [class*=badge]').getBoundingClientRect(); return b.right <= a.right && a.right - b.right < 24; })()`));
  await shot('01-feed-side-menu');
  const sticky = await evaluate(`(async () => {
    if (document.scrollingElement.scrollHeight < innerHeight + 600) return 'short';
    scrollTo(0, 600);
    await new Promise((r) => setTimeout(r, 200));
    const top = __nav().getBoundingClientRect().top;
    scrollTo(0, 0);
    return Math.round(top);
  })()`);
  check('the menu stays in view while the page scrolls', sticky === 'short' || (sticky >= 0 && sticky <= 40), String(sticky));

  // ---------- Accept and deny on the Notifications page
  await evaluate(`__nav().querySelector('a[href="/notifications"]').click(); true`);
  await waitFor('location.pathname === "/notifications" && !!__requests()', 'follow requests card');
  check('Notifications starts with "Follow requests 2"', (await evaluate('__requests().querySelector("h2").textContent')) === 'Follow requests 2');
  check('...Leo then Kim, newest first', (await evaluate('__requestNames().join()')) === 'Leo Marsh,Kim Lee');
  check('...each with Accept and Deny', await evaluate(`['Kim Lee', 'Leo Marsh'].every((n) => __button('Accept ' + n, __requests()) && __button('Deny ' + n, __requests()))`));
  check('...each linking to their profile', (await evaluate(`[...__requests().querySelectorAll('li a')].map((a) => a.getAttribute('href')).join()`)) === `/u/${leo.username},/u/${kim.username}`);
  check('the list below says "Kim Lee wants to follow you"', (await evaluate('document.querySelector("main").innerText')).includes('Kim Lee wants to follow you'));
  await shot('02-notifications-follow-requests');

  await evaluate(`__click('Accept Kim Lee', __requests()); true`);
  await waitFor(`__requestNames().join() === 'Leo Marsh'`, 'kim accepted');
  check('Accept takes Kim off the list', (await evaluate('__requests().querySelector("h2").textContent')) === 'Follow requests 1');
  await waitFor('__badge("/notifications") === "1"', 'badge 1', 8000);
  check('the Notifications badge drops to 1', true);
  const kimSees = (await api('GET', `/users/${ivy.username}`, { cookie: kim.cookie })).json.data.user;
  check('Kim now follows Ivy', kimSees.follow.you === 'following' && kimSees.followers === 1, JSON.stringify(kimSees));
  const kimNotes = (await api('GET', '/notifications', { cookie: kim.cookie })).json.data.notifications;
  check('Kim is told Ivy accepted', kimNotes[0]?.type === 'follow_accepted' && kimNotes[0]?.actor?.username === ivy.username, JSON.stringify(kimNotes));

  await evaluate(`__click('Deny Leo Marsh', __requests()); true`);
  await waitFor('!__requests()', 'requests card gone');
  check('Deny takes Leo off, and the card goes once nothing is waiting', true);
  await waitFor('__badge("/notifications") === ""', 'badge cleared', 8000);
  check('the Notifications badge clears', true);
  const leoSees = (await api('GET', `/users/${ivy.username}`, { cookie: leo.cookie })).json.data.user;
  check('Leo does not follow Ivy', leoSees.follow.you === 'none', JSON.stringify(leoSees));

  // ---------- Authors link to profiles; anonymous stories don't
  await evaluate(`__nav().querySelector('a[href="/"]').click(); true`);
  await waitFor('!!__article("Backend Engineer") && !!__article("Night Shift Nurse")', 'feed again');
  const author = await evaluate(`(() => { const a = __article("Backend Engineer").querySelector('a[class*=author]'); return a && { text: a.textContent, href: a.getAttribute('href') }; })()`);
  check("a story's author name links to their profile", author?.text === 'Jack Dunn' && author?.href === `/u/${jack.username}`, JSON.stringify(author));
  check('so does their photo', (await evaluate(`__article("Backend Engineer").querySelector('a[class*=avatarLink]')?.getAttribute('href')`)) === `/u/${jack.username}`);
  const anon = await evaluate(`({ links: __article("Night Shift Nurse").querySelectorAll('a[href^="/u/"]').length, text: __article("Night Shift Nurse").innerText })`);
  check('an anonymous story links to no one and names no one', anon.links === 0 && anon.text.includes('Anonymous') && !anon.text.includes('Jack'), JSON.stringify(anon));

  // ---------- Someone else's profile: follow, cancel, follow, accepted
  await evaluate(`__article("Backend Engineer").querySelector('a[class*=author]').click(); true`);
  await waitFor(`location.pathname === "/u/${jack.username}" && !!__profile()`, 'jack profile');
  const jackPage = await evaluate(`({ name: __profile().querySelector('h1').textContent, text: __profileText(), follow: !!__button('Follow', __profile()), message: !!__button('Message', __profile()), edit: !!__button('Edit profile', __profile()), photoButton: !!__profile().querySelector('button[aria-haspopup=dialog]') })`);
  check("Jack's profile: name, @username, when he joined, and counts",
    jackPage.name === 'Jack Dunn' && jackPage.text.includes(`@${jack.username}`) && /Joined [A-Z][a-z]+ \d{4}/.test(jackPage.text) && jackPage.text.includes('0 followers') && jackPage.text.includes('0 following'), JSON.stringify(jackPage));
  check('a Follow button; no Message, no Edit profile, no photo button', jackPage.follow && !jackPage.message && !jackPage.edit && !jackPage.photoButton, JSON.stringify(jackPage));
  check('it says to follow Jack to message him', jackPage.text.includes('Follow Jack to message them.'));
  check('his empty About says he has not written anything', jackPage.text.includes('Jack hasn’t written anything here yet.'));
  check('no menu item is current on someone else\'s profile', await evaluate('!__nav().querySelector("[aria-current=page]")'));

  await evaluate(`__click('Follow', __profile()); true`);
  await waitFor(`__profileText().includes('Request sent') && !!__button('Cancel request', __profile())`, 'request sent');
  check('Follow -> "Request sent" and "Cancel request"', true);
  check('...and it says Ivy can message Jack once he accepts', (await evaluate('__profileText()')).includes('You can message Jack once they accept your request.'));
  let jackRequests = (await api('GET', '/follows/requests', { cookie: jack.cookie })).json.data.requests;
  check('Jack has the request', jackRequests.length === 1 && jackRequests[0].requester.username === ivy.username, JSON.stringify(jackRequests));
  await shot('03-profile-request-sent');
  await evaluate(`__click('Cancel request', __profile()); true`);
  await waitFor(`!!__button('Follow', __profile())`, 'request taken back');
  jackRequests = (await api('GET', '/follows/requests', { cookie: jack.cookie })).json.data.requests;
  check('"Cancel request" takes it back', jackRequests.length === 0, JSON.stringify(jackRequests));
  await evaluate(`__click('Follow', __profile()); true`);
  await waitFor(`__profileText().includes('Request sent')`, 'request sent again');
  await api('POST', `/follows/requests/${ivy.userId}/accept`, { cookie: jack.cookie });
  await go(`/u/${jack.username}`);
  await waitFor(`!!__button('Unfollow', __profile())`, 'following jack');
  const followingJack = await evaluate(`({ text: __profileText(), message: !!__button('Message', __profile()) })`);
  check('after Jack accepts: "Following", "Unfollow" and a Message button', followingJack.text.includes('Following') && followingJack.message && !followingJack.text.includes('to message'), JSON.stringify(followingJack));
  check('Jack has 1 follower', followingJack.text.includes('1 follower') && !followingJack.text.includes('1 followers'), followingJack.text);
  await shot('04-profile-following');

  await evaluate(`__click('Message', __profile()); true`);
  await waitFor('location.pathname.startsWith("/messages/") && !!document.querySelector("textarea[aria-label=Message]")', 'chat with jack');
  check('Message on the profile opens a chat with Jack, with a message box', true);
  // The box ignores Enter until the chat has loaded.
  await waitFor('document.querySelector("[role=log]")?.textContent.includes("This is the start of your chat with Jack")', 'empty chat loaded');
  await evaluate('document.querySelector("textarea[aria-label=Message]").focus(); true');
  await type('Hi Jack! Your Stripe story helped me.');
  await key('Enter');
  await waitFor('document.querySelector("[role=log]").textContent.includes("Your Stripe story helped me.") && !document.querySelector("[role=log]").textContent.includes("Sending…")', 'sent to jack');
  check('Ivy can send Jack a message', true);

  // ---------- A chat Ivy can read but not answer
  const kimChat = (await api('POST', '/chat/conversations', { cookie: kim.cookie, body: { userId: ivy.userId } })).json.data.conversation.conversationId;
  await api('POST', `/chat/conversations/${kimChat}/messages`, { cookie: kim.cookie, body: { body: 'Hey Ivy, thanks for accepting!' } });
  await go(`/messages/${kimChat}`);
  await waitFor('document.querySelector("[role=log]")?.textContent.includes("thanks for accepting")', 'kim chat');
  const locked = await evaluate(`({ box: !!document.querySelector('textarea[aria-label=Message]'), text: document.querySelector('main section').innerText, link: [...document.querySelectorAll('main section a')].find((a) => a.textContent === 'View profile')?.getAttribute('href') })`);
  check("Kim follows Ivy, so Kim's message arrives; Ivy doesn't follow Kim, so there's no message box", !locked.box, JSON.stringify(locked));
  check('...instead it says why, with a link to Kim\'s profile', locked.text.includes('You can’t message Kim right now') && locked.link === `/u/${kim.username}`, JSON.stringify(locked));
  await shot('05-chat-cannot-send');
  await evaluate(`__click('View profile', document.querySelector('main section')); true`);
  await waitFor(`location.pathname === "/u/${kim.username}" && !!__profile()`, 'kim profile');
  check("Kim's profile offers Follow (she follows Ivy; Ivy doesn't follow her yet)", await evaluate(`!!__button('Follow', __profile()) && __profileText().includes('1 following')`));
  await evaluate(`__click('Follow', __profile()); true`);
  await waitFor(`__profileText().includes('Request sent')`, 'request to kim');
  await api('POST', `/follows/requests/${ivy.userId}/accept`, { cookie: kim.cookie });
  await go(`/messages/${kimChat}`);
  await waitFor('!!document.querySelector("textarea[aria-label=Message]")', 'message box for kim');
  check('once Kim accepts, the chat has a message box', !(await evaluate('document.querySelector("main section").innerText.includes("can’t message")')));

  // ---------- Answering a request on the requester's profile
  await api('POST', `/follows/${ivy.userId}`, { cookie: leo.cookie });
  await go(`/u/${leo.username}`);
  await waitFor('!!__profile()?.querySelector("[role=status]")', 'request banner');
  const banner = await evaluate(`({ text: __profile().querySelector('[role=status]').innerText, accept: !!__button('Accept Leo Marsh', __profile()), deny: !!__button('Deny Leo Marsh', __profile()) })`);
  check('Leo asked again: his profile says "Leo wants to follow you." with Accept and Deny', banner.text.includes('Leo wants to follow you.') && banner.accept && banner.deny, JSON.stringify(banner));
  await shot('06-profile-request-banner');
  await evaluate(`__click('Accept Leo Marsh', __profile()); true`);
  await waitFor('!__profile().querySelector("[role=status]")', 'banner gone');
  check('Accept on the profile works: the banner goes and Leo now follows 1', (await evaluate('__profileText()')).includes('1 following'));
  const leoNow = (await api('GET', `/users/${ivy.username}`, { cookie: leo.cookie })).json.data.user;
  check('Leo follows Ivy', leoNow.follow.you === 'following', JSON.stringify(leoNow));

  // ---------- New message: people you can't message yet
  await go('/messages');
  await waitFor('!!__chatList()', 'chat list');
  await evaluate(`__click('New message', __chatList()); true`);
  await waitFor('!!__chatList().querySelector("input[type=search]")', 'people search');
  await evaluate(`__setValue(__chatList().querySelector('input[type=search]'), '${leo.username}'); true`);
  await waitFor('__chatList().querySelectorAll("ul button").length === 1', 'leo result');
  check('people search marks Leo "Follow to message" (Ivy doesn\'t follow him)', (await evaluate('__chatList().querySelector("ul button").innerText')).includes('Follow to message'));
  await shot('07-new-message-follow-first');
  await evaluate(`__setValue(__chatList().querySelector('input[type=search]'), '${jack.username}'); true`);
  await waitFor('__chatList().querySelectorAll("ul button").length === 1 && __chatList().querySelector("ul button").innerText.includes("Jack")', 'jack result');
  check('...but not Jack, whom she follows', !(await evaluate('__chatList().querySelector("ul button").innerText')).includes('Follow to message'));
  await evaluate(`__setValue(__chatList().querySelector('input[type=search]'), '${leo.username}'); true`);
  await waitFor('__chatList().querySelectorAll("ul button").length === 1 && __chatList().querySelector("ul button").innerText.includes("Leo")', 'leo again');
  await evaluate('__chatList().querySelector("ul button").click(); true');
  await waitFor(`location.pathname === "/u/${leo.username}" && !!__profile()`, 'leo profile from search');
  check('picking Leo opens his profile, where Ivy can follow him', await evaluate(`!!__button('Follow', __profile())`));

  // ---------- Your own profile
  await evaluate(`__nav().querySelector('a[href="/u/${ivy.username}"]').click(); true`);
  await waitFor(`location.pathname === "/u/${ivy.username}" && !!__profile()`, 'own profile');
  check('Profile is now the current menu item', (await evaluate('__nav().querySelector("a[aria-current=page] span").textContent')) === 'Profile');
  const own = await evaluate(`({ text: __profileText(), edit: !!__button('Edit profile', __profile()), follow: !!__button('Follow', __profile()), message: !!__button('Message', __profile()), photo: __photoCaption(), photoName: __photoButton()?.getAttribute('aria-label') ?? null })`);
  check('your own profile has "Edit profile", and no Follow or Message', own.edit && !own.follow && !own.message, JSON.stringify(own));
  check('under your photo it says "Add a photo" (also the button name screen readers read)', own.photo === 'Add a photo' && own.photoName === null, JSON.stringify(own));
  check('counts: 2 followers (Kim, Leo) and 2 following (Jack, Kim)', own.text.includes('2 followers') && own.text.includes('2 following'), own.text);
  check('your empty About invites you to write one', own.text.includes('Tell people a little about yourself'));
  await shot('08-own-profile');

  await evaluate(`__click('Edit profile', __profile()); true`);
  await waitFor('!!__editForm()', 'edit form');
  const form = await evaluate(`({ name: __field('Name').value, location: __field('Location').value, about: __field('About').value, aboutTag: __field('About').tagName, focused: document.activeElement === __field('Name'), counter: document.getElementById(__field('About').getAttribute('aria-describedby'))?.textContent, editButton: !!__button('Edit profile', __profile()), aboutMax: __field('About').maxLength, nameMax: __field('Name').maxLength, nameRequired: __field('Name').required })`);
  check('Edit profile opens a form: Name (focused), Location, and About as a text box', form.name === 'Ivy Brooks' && form.location === '' && form.about === '' && form.aboutTag === 'TEXTAREA' && form.focused, JSON.stringify(form));
  check('About counts "0 / 500"; the name is required, up to 50; about up to 500', form.counter === '0 / 500' && form.nameRequired && form.nameMax === 50 && form.aboutMax === 500, JSON.stringify(form));
  check('the Edit profile button hides while the form is open', !form.editButton);
  await evaluate(`__setField('Name', 'Someone Else'); __click('Cancel', __editForm()); true`);
  await waitFor('!__editForm()', 'form closed');
  check('Cancel closes the form and keeps the old name', (await evaluate(`__profile().querySelector('h1').textContent`)) === 'Ivy Brooks');

  await evaluate(`__click('Edit profile', __profile()); true`);
  await waitFor('!!__editForm()', 'edit form again');
  check('opening it again starts from the saved values', (await evaluate(`__field('Name').value`)) === 'Ivy Brooks');
  const about = 'Got 40 rejections in 2025.\nKept going anyway, and landed somewhere I love.';
  await evaluate(`__setField('Name', 'Ivy Brooks-Hart'); __setField('Location', 'Lisbon, Portugal'); __setField('About', ${JSON.stringify(about)}); true`);
  check('the counter follows the text', (await evaluate(`document.getElementById(__field('About').getAttribute('aria-describedby')).textContent`)) === `${about.length} / 500`);
  await shot('09-edit-profile');
  await evaluate(`__click('Save profile', __editForm()); true`);
  await waitFor('!__editForm()', 'saved');
  const saved = await evaluate(`({ name: __profile().querySelector('h1').textContent, text: __profileText(), about: __profile().querySelector('[class*=aboutText]')?.innerText, header: document.querySelector('header [class*=who] [class*=name]')?.textContent })`);
  check('after saving: the new name, location and About show', saved.name === 'Ivy Brooks-Hart' && saved.text.includes('Lisbon, Portugal') && saved.about === about, JSON.stringify(saved));
  check('the header shows the new name straight away', saved.header === 'Ivy Brooks-Hart', JSON.stringify(saved));
  const stored = (await api('GET', `/users/${ivy.username}`, { cookie: jack.cookie })).json.data.user;
  check('others see it too', stored.realName === 'Ivy Brooks-Hart' && stored.about === about && stored.location === 'Lisbon, Portugal', JSON.stringify(stored));
  await shot('10-own-profile-saved');

  // ---------- Profile photo from the profile page
  await evaluate(`__photoButton().click(); true`);
  await waitFor('!!__openDialog()', 'photo dialog');
  check('"Add a photo" opens the profile photo dialog', (await evaluate(`__openDialog().querySelector('h2').textContent`)) === 'Profile photo');
  check('the dialog is named by its own title', await evaluate(`document.getElementById(__openDialog().getAttribute('aria-labelledby'))?.closest('dialog') === __openDialog()`));
  check('no two elements share an id', await evaluate(`(() => { const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); return ids.length === new Set(ids).size; })()`));
  await setFiles('dialog[open] input[type=file]', [ivyJpg]);
  await waitFor(`__photoCaption() === 'Change photo' && __photoButton().querySelector('img')?.naturalWidth > 0`, 'photo on the profile', 15000);
  check('after uploading, the profile shows the photo and says "Change photo"', true);
  check('the header photo changes too', await evaluate(`document.querySelector('header button[aria-label="Profile photo"] img')?.naturalWidth > 0`));
  await pressEscape();
  await waitFor('!__openDialog()', 'dialog closed');
  await shot('11-own-profile-photo');

  // ---------- Pages in the column are centered on the whole page, not just in the space beside the menu
  const columnOf = `(() => {
    const c = document.querySelector('main').firstElementChild.getBoundingClientRect();
    const n = __nav().getBoundingClientRect();
    return { center: Math.round((c.left + c.right) / 2), middle: Math.round(document.documentElement.clientWidth / 2), width: Math.round(c.width), gap: Math.round(c.left - n.right) };
  })()`;
  const offCenter = [];
  for (const width of [1920, 1536, 1440, 1366, 1280, 1100, 1000]) {
    await viewport(width, 860);
    await go('/');
    await waitFor('!!__article("Backend Engineer")', `feed at ${width}`);
    const m = await evaluate(columnOf);
    if (Math.abs(m.center - m.middle) > 1 || m.width !== 640 || m.gap < 16) offCenter.push(`${width}: ${JSON.stringify(m)}`);
  }
  check('the feed is 640px wide and centered on the page at 1920, 1536, 1440, 1366, 1280, 1100 and 1000px', offCenter.length === 0, offCenter.join(' | '));
  await viewport(1280, 860);
  await go('/');
  await waitFor('!!__article("Backend Engineer")', 'feed centered');
  await shot('17-feed-centered-1280');
  const tight = [];
  for (const width of [1257, 1181, 925, 861]) {
    await viewport(width, 860);
    await go('/');
    await waitFor('!!__article("Backend Engineer")', `feed at ${width}`);
    const m = await evaluate(columnOf);
    if (m.gap < 16 || Math.abs(m.center - m.middle) > 40 || m.width !== 640) tight.push(`${width}: ${JSON.stringify(m)}`);
  }
  check('where there is not quite room to center it, it stays beside the menu, at most 40px off the middle', tight.length === 0, tight.join(' | '));
  await viewport(1440, 860);
  const otherPages = [];
  for (const [path, ready] of [['/explore', '!!document.querySelector("form[role=search]")'], ['/notifications', '!!document.querySelector("main ul, main [class*=empty]")'], [`/u/${ivy.username}`, '!!__profile()']]) {
    await go(path);
    await waitFor(ready, `${path} at 1440`);
    const m = await evaluate(columnOf);
    if (Math.abs(m.center - m.middle) > 1) otherPages.push(`${path}: ${JSON.stringify(m)}`);
  }
  check('Explore, Notifications and profiles are centered the same way', otherPages.length === 0, otherPages.join(' | '));

  // ---------- Medium screens: icons only, and Messages keeps both panes
  await viewport(1000, 800);
  await go(`/messages/${kimChat}`);
  await waitFor('!!document.querySelector("textarea[aria-label=Message]")', 'kim chat at 1000px');
  const rail = await evaluate(`(() => {
    const nav = __nav().getBoundingClientRect();
    const list = __chatList().getBoundingClientRect();
    const chat = document.querySelector('main section').getBoundingClientRect();
    return {
      navWidth: Math.round(nav.width), navRight: nav.right, mainLeft: document.querySelector('main').getBoundingClientRect().left,
      labelsHidden: __navLinks().every((a) => a.querySelector('span').getBoundingClientRect().width <= 1),
      names: __navLinks().map((a) => a.querySelector('span').textContent).join(),
      list: Math.round(list.width), chat: Math.round(chat.width), sideBySide: chat.left >= list.right - 1,
      overflow: document.scrollingElement.scrollWidth > innerWidth,
    };
  })()`);
  check('1000px: the menu shrinks to icons, still on the left', rail.navWidth <= 80 && rail.labelsHidden && rail.navRight <= rail.mainLeft, JSON.stringify(rail));
  check('...each icon keeps its name for screen readers', rail.names === 'Feed,Explore,Messages,Notifications,Profile', JSON.stringify(rail));
  check('...and Messages shows the list and the chat side by side, the chat at least 300px wide', rail.list > 0 && rail.sideBySide && rail.chat >= 300 && !rail.overflow, JSON.stringify(rail));
  await shot('12-medium-1000-messages');
  await go(`/u/${ivy.username}`);
  await waitFor('!!__profile()', 'profile at 1000px');
  await shot('13-medium-1000-profile');
  const widths = [1440, 1280, 1181, 1180, 1100, 1081, 1080, 980, 900, 861];
  const cramped = [];
  for (const width of widths) {
    await viewport(width, 800);
    await go(`/messages/${kimChat}`);
    await waitFor('!!document.querySelector("textarea[aria-label=Message]")', `chat at ${width}`);
    const m = await evaluate(`({ chat: document.querySelector('main section').getBoundingClientRect().width, overflow: document.scrollingElement.scrollWidth > innerWidth, labelsFit: __navLinks().every((a) => a.scrollWidth <= a.clientWidth + 1) })`);
    if (m.chat < 300 || m.overflow || !m.labelsFit) cramped.push(`${width}: ${JSON.stringify(m)}`);
  }
  check('from 1440px down to 861px the chat is never squeezed under 300px, and nothing spills', cramped.length === 0, cramped.join(' | '));

  // ---------- Phones: a row of tabs, pages full width as before
  for (const [width, height] of [[390, 844], [360, 740]]) {
    await viewport(width, height, true);
    await go(`/u/${ivy.username}`);
    await waitFor('!!__profile()', `phone profile ${width}`);
    const phone = await evaluate(`(() => {
      const nav = __nav().getBoundingClientRect();
      const header = document.querySelector('header').getBoundingClientRect();
      const links = __navLinks().map((a) => a.getBoundingClientRect());
      return {
        row: links.every((r) => Math.abs(r.top - links[0].top) < 1), underHeader: nav.top >= header.bottom - 1,
        inside: links[0].left >= 0 && links.at(-1).right <= innerWidth,
        labelsFit: __navLinks().every((a) => a.scrollWidth <= a.clientWidth + 1),
        labelsShown: __navLinks().every((a) => a.querySelector('span').getBoundingClientRect().width > 10),
        overflow: document.scrollingElement.scrollWidth > innerWidth,
        widths: links.map((r) => Math.round(r.width)).join(),
      };
    })()`);
    check(`${width}px phone: five tabs in a row under the header, all labels readable, nothing spills`,
      phone.row && phone.underHeader && phone.inside && phone.labelsFit && phone.labelsShown && !phone.overflow, JSON.stringify(phone));
    await shot(`14-phone-${width}-profile`);
  }
  await viewport(390, 844, true);
  await go('/messages');
  await waitFor('!!__chatList() && __chatList().querySelectorAll("ul a").length > 0', 'phone chats');
  const edge2edge = await evaluate(`(() => { const r = __chatList().getBoundingClientRect(); return { left: r.left, right: r.right }; })()`);
  check('390px phone: Messages goes edge to edge, as before', edge2edge.left === 0 && edge2edge.right === 390, JSON.stringify(edge2edge));
  await go('/');
  await waitFor('!!__article("Backend Engineer")', 'phone feed');
  const feedLeft = await evaluate('Math.round(__article("Backend Engineer").getBoundingClientRect().left)');
  check('390px phone: the feed keeps its 12px side margins, as before', feedLeft === 12, String(feedLeft));
  await shot('15-phone-390-feed');

  // ---------- Dark mode
  await viewport(1280, 860);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await go(`/u/${jack.username}`);
  await waitFor('!!__profile()', 'dark profile');
  await shot('16-dark-profile');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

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
