// Drives the real frontend (APP_URL -> backend :3999 -> throwaway PostgreSQL seeded with seed:stories)
// in headless Edge: the landing and stories pages, the shared look on every page, hover glows, and
// sharing a story anonymously from the feed.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { signUp } from '../harness/signup.mjs';

const HERE = join(import.meta.dirname, '..', '.tmp', 'landing-ui-test'); // browser profile and screenshots (git-ignored)
mkdirSync(HERE, { recursive: true });
const SHOTS = join(HERE, 'shots');
mkdirSync(SHOTS, { recursive: true });
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const API = 'http://localhost:3999/api';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const run = Date.now().toString(36).slice(-5);
const username = `land.user${run}`;
const registered = await signUp(API, { username, realName: 'Landing Tester', email: `${username}@example.com`, password: 'supersecret1' });
if (registered.status !== 201) throw new Error(`register failed: ${registered.status}`);

const profile = join(HERE, 'edge-profile-landing-test');
rmSync(profile, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9354', `--user-data-dir=${profile}`, '--no-first-run', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try { pageWs = (await (await fetch('http://127.0.0.1:9354/json/list')).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {}
  if (!pageWs) await wait(300);
}
const ws = new WebSocket(pageWs);
await new Promise((r) => (ws.onopen = r));
let nextId = 0;
const pending = new Map();
const pageErrors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
  else if (m.method === 'Runtime.exceptionThrown') pageErrors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') pageErrors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
};
const send = (method, params = {}) => new Promise((resolve, reject) => { const id = ++nextId; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`eval failed: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  return r.result.value;
};
const waitFor = async (expression, label, timeout = 12000) => {
  const s = Date.now();
  while (Date.now() - s < timeout) { if (await evaluate(expression).catch(() => false)) return; await wait(120); }
  throw new Error(`timed out waiting for: ${label}`);
};
const viewport = (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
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
// Moves the pointer onto an element and returns its box-shadow while hovered.
const hoverShadow = async (expression) => {
  // Aims again if the element moved before the pointer got there: on /login the Google button loads late
  // and pushes the form down by about 100px.
  for (let attempt = 0; attempt < 8; attempt++) {
    const box = await evaluate(`(() => { const el = ${expression}; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
    await wait(250);
    if (await evaluate(`(${expression}).matches(':hover')`)) break;
  }
  const shadow = await evaluate(`getComputedStyle(${expression}).boxShadow`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
  await wait(150);
  return shadow;
};
let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? '   ' + detail : ''}`);
  if (!ok) failures++;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
    window.__setField = (labelText, value) => {
      const label = [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === labelText);
      const el = document.getElementById(label.htmlFor);
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    };
    window.__find = (text, scope = document) => [...scope.querySelectorAll('a, button')].find((el) => el.textContent.trim() === text);
    window.__isLanding = () => !!document.getElementById('hero-title');
    // The page footer: the last <footer> (story cards have their own small footers).
    window.__siteFooter = () => [...document.querySelectorAll('footer')].at(-1);
    window.__contactButton = () => __find('Contact', window.__siteFooter().querySelector('nav'));
    window.__contactBox = () => window.__siteFooter().querySelector('dialog');
    window.__shared = () => ({
      logo: document.querySelector('header img')?.getAttribute('src') ?? null,
      logoLoaded: (document.querySelector('header img')?.naturalWidth ?? 0) > 0,
      footer: !!window.__siteFooter() && window.__siteFooter().innerText.includes('Made for everyone who never gave up.'),
    });
    true;
  `,
});
await viewport(1440, 900);

try {
  // ---------- The landing page
  await go('/');
  await waitFor('__isLanding() && document.querySelectorAll("#stories article").length >= 6', 'landing with stories');
  check('a logged-out visit to / shows the landing page', await evaluate('location.pathname === "/"'));
  const headline = await evaluate(`document.getElementById('hero-title').innerText.replace(/\\s+/g, ' ').trim()`);
  check('headline: "Every hard-won story deserves a stage."', headline === 'Every hard-won story deserves a stage.', headline);
  const text = await evaluate('document.body.innerText');
  check('no hiring stats (18K+, hiring companies, offers celebrated...)', !/18K\+|2,400\+|3\.1M|Hiring companies|Offers celebrated|search before the offer/i.test(text));
  check('no "offers" wording for the stories (offers wall, offers landed, view/all/explore/browse offers)',
    !/offers wall|offers landed|view all offers|all offers|explore offers|browse offers|share your offer/i.test(text), (text.match(/[^.\n]*offers[^.\n]*/gi) ?? []).join(' | '));
  const bg = await evaluate('getComputedStyle(document.body).backgroundImage');
  check('background runs black -> dark green -> green -> light green, no white', bg.includes('rgb(1, 1, 1)') && bg.includes('rgb(168, 219, 184)') && !bg.includes('rgb(255, 255, 255)'), bg.slice(0, 160));

  const nav = await evaluate(`[...document.querySelectorAll('header nav a')].map((a) => ({ text: a.textContent, target: !!document.getElementById(a.getAttribute('href').slice(1)) }))`);
  check('header links: Stories, How it works, Community, each to a section that exists',
    JSON.stringify(nav.map((n) => n.text)) === '["Stories","How it works","Community"]' && nav.every((n) => n.target), JSON.stringify(nav));

  const section = await evaluate(`(() => {
    const s = document.getElementById('stories');
    const label = [...s.querySelectorAll('*')].find((el) => el.children.length === 0 && el.textContent.trim() === 'All stories');
    return {
      eyebrow: s.querySelector('p').textContent, title: s.querySelector('h2').textContent,
      labelTag: label?.tagName, labelIsControl: !!label?.closest('button, a, [role=button]'),
      // Buttons outside the story cards (each card can have its own Read more).
      buttons: [...s.querySelectorAll('button')].filter((b) => !b.closest('article')).length,
      viewAll: __find('View all stories', s)?.getAttribute('href'),
    };
  })()`);
  check('stories section: "Stories" / "This week’s stories."', section.eyebrow === 'Stories' && section.title === 'This week’s stories.', JSON.stringify(section));
  check('"All stories" is a label, not a button, and the role filter buttons are gone', section.labelTag === 'P' && !section.labelIsControl && section.buttons === 0, JSON.stringify(section));
  const cards = await evaluate(`[...document.querySelectorAll('#stories article')].map((a) => ({ who: a.querySelector('header span span').textContent, role: a.querySelector('h3').textContent, text: a.innerText }))`);
  check('it shows the 6 newest stories from the database, all anonymous', cards.length === 6 && cards.every((c) => c.who === 'Anonymous'), JSON.stringify(cards.map((c) => c.who)));
  check('each card is built from the post: hiring method, role, company, search dates, cheers (no Applied through)',
    cards.every((c) => /Searched: .+ – .+/.test(c.text) && !/Applied through:/.test(c.text) && /\d+ cheers?/.test(c.text)), cards[0]?.text);
  check('no card shows saves', cards.every((c) => !/\bsaves?\b/i.test(c.text)), cards[0]?.text);
  check('one of them is a seeded story (Software Engineer at Northwind Labs)', cards.some((c) => c.role === 'Software Engineer' && c.text.includes('Northwind Labs')));
  const hero = await evaluate(`({ cards: document.getElementById('hero-title').closest('section').querySelectorAll('article').length, toast: document.body.textContent.includes('cheers just now') })`);
  check('the hero shows 3 real stories and no made-up "cheers just now" badge', hero.cards === 3 && !hero.toast, JSON.stringify(hero));

  const footer = await evaluate(`({
    links: [...__siteFooter().querySelectorAll('nav li > a, nav li > button')].map((el) => el.textContent),
    bottom: __siteFooter().innerText,
    socials: [...__siteFooter().querySelectorAll('nav li > a')].filter((el) => el.textContent !== 'Contact').map((el) => ({ text: el.textContent, href: el.getAttribute('href'), newTab: el.target === '_blank' })),
  })`);
  check('footer links: Contact first, then Instagram, X, YouTube (no Company heading, About or Press)', JSON.stringify(footer.links) === '["Contact","Instagram","X","YouTube"]' && !/\b(Company|About|Press)\b/.test(footer.bottom), JSON.stringify(footer));
  check('footer reads "Made for everyone who never gave up."', footer.bottom.includes('Made for everyone who never gave up.') && !footer.bottom.includes('kept applying'));
  const expectedSocials = [
    { text: 'Instagram', href: 'https://www.instagram.com/insp.yrex/', newTab: true },
    { text: 'X', href: 'https://x.com/inspyrex', newTab: true },
    { text: 'YouTube', href: 'https://www.youtube.com/channel/UCmvuvDt3Vak4pe1I8H3gwBQ', newTab: true },
  ];
  check('footer links to Instagram, X and YouTube (new tab), and no LinkedIn', JSON.stringify(footer.socials) === JSON.stringify(expectedSocials), JSON.stringify(footer.socials));

  // ---------- Logged out: Contact goes to the login page; cheering and "Read more" say a login is required
  check('Contact links to the login page, and there is no Contact box', (await evaluate(`__contactButton()?.getAttribute('href')`)) === '/login' && (await evaluate('!__contactBox()')));
  const guest = await evaluate(`(() => {
    const cards = [...document.querySelectorAll('#stories article')];
    return {
      readMore: cards.flatMap((a) => [...a.querySelectorAll('button')]).filter((b) => b.textContent === 'Read more').length,
      links: cards.flatMap((a) => [...a.querySelectorAll('a')]).map((a) => a.textContent),
      hearts: cards.map((a) => a.querySelector('footer button')).map((b) => b && { text: b.textContent.trim(), title: b.title }),
    };
  })()`);
  check('on the story cards, "Read more" and the cheers are buttons, not links to the login page',
    guest.readMore > 0 && guest.links.length === 0 && guest.hearts.length === 6 && guest.hearts.every((h) => h && /^\d+ cheers?$/.test(h.text) && h.title === 'Cheer this story'), JSON.stringify(guest));
  const loginBox = `document.querySelector('body > dialog[open]')`;
  const boxContents = () => evaluate(`(() => { const d = ${loginBox}; return d && { title: d.querySelector('h2').textContent, text: d.querySelector('p').textContent,
    links: [...d.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]), buttons: [...d.querySelectorAll('button')].map((b) => b.textContent || b.getAttribute('aria-label')) }; })()`);
  const firstStory = `document.querySelector('#stories article')`;
  const firstCheers = await evaluate(`${firstStory}.querySelector('footer button').textContent.trim()`);
  await evaluate(`${firstStory}.querySelector('footer button').click(); true`);
  await waitFor(`!!${loginBox}`, 'Login required box (cheer)');
  let box = await boxContents();
  check('pressing the cheers opens "Login required": "Log in to cheer this story. New here? Signing up is free."',
    box?.title === 'Login required' && box.text === 'Log in to cheer this story. New here? Signing up is free.', JSON.stringify(box));
  check('…with Log in (to /login), Sign up (to /register), Not now and ×',
    JSON.stringify(box?.links) === '[["Sign up","/register"],["Log in","/login"]]' && JSON.stringify(box?.buttons) === '["Close","Not now"]', JSON.stringify(box));
  await shot('landing-login-required');
  await evaluate(`__find('Not now', ${loginBox}).click(); true`);
  await waitFor(`!document.querySelector('body > dialog')`, 'box closed');
  check('"Not now" closes it, the page stays, and the count is unchanged',
    (await evaluate('location.pathname')) === '/' && (await evaluate(`${firstStory}.querySelector('footer button').textContent.trim()`)) === firstCheers);
  await evaluate(`[...${firstStory}.querySelectorAll('button')].find((b) => b.textContent === 'Read more').click(); true`);
  await waitFor(`!!${loginBox}`, 'Login required box (Read more)');
  box = await boxContents();
  check('pressing "Read more" opens it saying "Log in to read the whole story. New here? Signing up is free."',
    box?.text === 'Log in to read the whole story. New here? Signing up is free.', JSON.stringify(box));
  check('…and the story stays folded', await evaluate(`${firstStory}.querySelector('[class*=story] p').className.includes('folded')`));
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await waitFor(`!document.querySelector('body > dialog')`, 'box closed with Escape');
  check('Escape closes it too', true);

  // ---------- Hover glow on every button
  const glowing = (shadow) => shadow.includes('250, 205, 94');
  for (const [label, expression] of [
    ['Log in (header)', `__find('Log in', document.querySelector('header'))`],
    ['Share your story (header)', `__find('Share your story', document.querySelector('header'))`],
    ['Share your story (hero)', `__find('Share your story', document.getElementById('hero-title').closest('section'))`],
    ['Explore stories', `__find('Explore stories')`],
    ['View all stories', `__find('View all stories')`],
    ['Share your story — it’s free', `__find('Share your story — it’s free')`],
    ['Browse stories', `__find('Browse stories')`],
    ['header link "How it works"', `__find('How it works', document.querySelector('header'))`],
  ]) {
    const shadow = await hoverShadow(expression);
    check(`${label} glows gold on hover`, glowing(shadow), shadow);
  }

  // ---------- Every "Share your story" opens the login page (which links to creating an account)
  const shareLinks = await evaluate(`[...document.querySelectorAll('a')].filter((a) => a.textContent.trim().startsWith('Share your story')).map((a) => a.getAttribute('href'))`);
  check('every "Share your story" button goes to the login page, like Log in',
    shareLinks.length >= 3 && shareLinks.every((href) => href === '/login'), JSON.stringify(shareLinks));

  // ---------- The stories page, and the shared look on the guest pages
  await evaluate(`__find('View all stories').click(); true`);
  await waitFor(`location.pathname === '/stories' && document.querySelectorAll('main article').length >= 6`, 'stories page');
  check('"View all stories" opens the stories page with every public story', true);
  for (const path of ['/stories', '/login', '/register']) {
    await go(path);
    await waitFor('document.querySelector("header img")?.naturalWidth > 0 && !!document.querySelector("footer")', `${path} look`);
    const shared = await evaluate('__shared()');
    check(`${path}: logo in the header and the footer at the bottom`, shared.logo === '/logo.svg' && shared.logoLoaded && shared.footer, JSON.stringify(shared));
  }
  await go('/login');
  await waitFor('!!document.querySelector("form input[type=password]")', 'login form');
  const formButton = await hoverShadow(`__find('Log in', document.querySelector('form'))`);
  check('the form’s Log in button glows on hover too', glowing(formButton), formButton);

  // ---------- Logged in: every page has the same look
  await go('/explore');
  await waitFor(`location.pathname === '/login'`, 'redirect to login');
  check('pages that need an account still send visitors to /login', true);
  await evaluate(`__setField('Email or username', '${username}'); __setField('Password', 'supersecret1'); __find('Log in', document.querySelector('form')).click(); true`);
  await waitFor(`location.pathname === '/explore'`, 'back to explore after login');
  check('after logging in they go back to the page they wanted', true);
  for (const path of ['/', '/explore', '/notifications', '/messages']) {
    await go(path);
    await waitFor('document.querySelector("header img")?.naturalWidth > 0 && !!document.querySelector("footer") && !!document.querySelector("nav[aria-label=Main]")', `${path} look`);
    const shared = await evaluate('__shared()');
    check(`${path}: logo in the header and the footer at the bottom`, shared.logo === '/logo.svg' && shared.footer, JSON.stringify(shared));
  }

  // ---------- Logged in, Contact opens the message box. Its emails are printed to the test backend's log.
  await evaluate(`__contactButton().click(); true`);
  await waitFor(`__contactBox()?.open`, 'Contact box open');
  const contactBox = await evaluate(`(() => { const d = __contactBox(); return { title: d.querySelector('h2').textContent, text: d.innerText, inputs: d.querySelectorAll('input').length, typing: document.activeElement === d.querySelector('textarea'), max: d.querySelector('textarea').maxLength }; })()`);
  check('Contact opens "Contact us", asking for suggestions, with the cursor in the message box',
    contactBox.title === 'Contact us' && contactBox.text.includes('Any suggestions on how we can improve our website?') && contactBox.typing && contactBox.max === 2000, JSON.stringify(contactBox));
  check('no email field: it says replies go to their account email', contactBox.inputs === 0 && contactBox.text.includes(`reply to ${username}@example.com`), JSON.stringify(contactBox));
  await evaluate(`__setField('Your message', 'Landing test ${run}: more filters please'); __contactBox().querySelector('button[type=submit]').click(); true`);
  await waitFor(`__contactBox().innerText.includes('Thanks! Your message has been sent.')`, 'Contact message sent');
  check('sending shows "Thanks! Your message has been sent."', true);
  await evaluate(`__find('Close', __contactBox()).click(); true`);
  check('Close closes the box', !(await evaluate('__contactBox().open')));
  await evaluate(`__contactButton().click(); true`);
  check('opening it again starts a new, empty message', (await evaluate(`__contactBox().querySelector('textarea')?.value`)) === '');
  await evaluate('__contactBox().close(); true');
  const logOutGlow = await hoverShadow(`__find('Log out')`);
  check('Log out glows on hover', glowing(logOutGlow), logOutGlow);

  // ---------- Sharing a story anonymously
  await go('/');
  await waitFor(`!!__find('Share how you got hired…')`, 'feed');
  await evaluate(`__find('Share how you got hired…').click(); true`);
  await waitFor('!!document.querySelector("form input[type=checkbox]")', 'composer');
  const anonLabel = await evaluate(`document.querySelector('form input[type=checkbox]').closest('label').innerText.replace(/\\s+/g, ' ').trim()`);
  check('the form offers "Post anonymously"', anonLabel.startsWith('Post anonymously'), anonLabel);
  await evaluate(`
    __setField('Company', 'Hushwave ${run}'); __setField('Role', 'Quiet Engineer');
    document.querySelectorAll('form select')[0].value = 'referral'; document.querySelectorAll('form select')[0].dispatchEvent(new Event('change', { bubbles: true }));
    __setField('Search started', '2026-02-01'); __setField('Search ended', '2026-04-01');
    document.querySelector('form input[type=checkbox]').click(); true`);
  check('ticking it works', await evaluate(`document.querySelector('form input[type=checkbox]').checked`));
  await evaluate(`document.querySelector('form button[type=submit]').click(); true`);
  await waitFor(`[...document.querySelectorAll('main article')].some((a) => a.querySelector('h2')?.textContent === 'Quiet Engineer')`, 'anonymous story in feed');
  const mine = await evaluate(`(() => { const a = [...document.querySelectorAll('main article')].find((x) => x.querySelector('h2')?.textContent === 'Quiet Engineer'); return { author: a.querySelector('[class*=author]').textContent, meta: a.querySelector('header').innerText, message: !!__find('Message', a), name: a.innerText.includes('Landing Tester') }; })()`);
  check('the new story shows as Anonymous, with no name and no Message button', mine.author === 'Anonymous' && !mine.message && !mine.name && mine.meta.includes('Shared anonymously'), JSON.stringify(mine));

  // ---------- Cheering in the feed
  const cheerButton = `[...document.querySelectorAll('main article')].find((x) => x.querySelector('h2')?.textContent === 'Quiet Engineer')?.querySelector('footer button[aria-pressed]')`;
  const cheerState = () => evaluate(`(() => { const b = ${cheerButton}; return b && { pressed: b.getAttribute('aria-pressed'), text: b.textContent.trim(), title: b.title }; })()`);
  let cheerNow = await cheerState();
  check('each story in the feed has a cheer button: "0 cheers", not pressed, "Cheer this story"',
    cheerNow?.pressed === 'false' && cheerNow.text === '0 cheers' && cheerNow.title === 'Cheer this story', JSON.stringify(cheerNow));
  await evaluate(`${cheerButton}.click(); true`);
  await waitFor(`${cheerButton}?.getAttribute('aria-pressed') === 'true' && ${cheerButton}.textContent.trim() === '1 cheer'`, 'cheered');
  check('pressing it cheers the story: "1 cheer", pressed, "Take back your cheer"', (await cheerState())?.title === 'Take back your cheer');
  await go('/');
  await waitFor(`!!(${cheerButton})`, 'feed again');
  cheerNow = await cheerState();
  check('the cheer is saved: after reloading it is still pressed with 1 cheer', cheerNow?.pressed === 'true' && cheerNow.text === '1 cheer', JSON.stringify(cheerNow));
  await evaluate(`${cheerButton}.click(); true`);
  await waitFor(`${cheerButton}?.getAttribute('aria-pressed') === 'false' && ${cheerButton}.textContent.trim() === '0 cheers'`, 'cheer taken back');
  check('pressing it again takes the cheer back (0 cheers)', true);
  await evaluate(`__find('Log out').click(); true`);
  await waitFor(`__isLanding() && document.querySelectorAll('#stories article').length >= 6`, 'landing after logout');
  check('logging out on / shows the landing page again', true);
  check('the anonymous story is now the newest on the landing page', (await evaluate(`document.querySelector('#stories article h3').textContent`)) === 'Quiet Engineer');

  // ---------- Phone
  await viewport(390, 844, true);
  await go('/');
  await waitFor('__isLanding() && document.querySelectorAll("#stories article").length >= 6', 'phone landing');
  check('phone: no sideways scrolling', await evaluate('document.documentElement.scrollWidth <= innerWidth'));
  await shot('landing-phone-top');

  check('no errors in the page console', pageErrors.length === 0, pageErrors.join(' | '));
} catch (error) {
  failures++;
  console.log(`FAIL  ${error.message}`);
  await shot('landing-failure').catch(() => {});
} finally {
  await send('Browser.close').catch(() => {});
  ws.close();
  await wait(500);
  if (edge.exitCode === null) edge.kill();
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exitCode = failures ? 1 : 0;
