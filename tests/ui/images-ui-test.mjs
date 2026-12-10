// Drives the real frontend (Vite :5173 -> backend :3999 -> throwaway PostgreSQL) in headless Edge:
// adding images to a post (good, wrong, damaged, slow, too many), the image grids on posts, and the
// profile photo dialog. Nina uses the browser; Omar acts through the API from here.
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { signUp } from '../harness/signup.mjs';

const require = createRequire(new URL('../../Backend/package.json', import.meta.url));
const sharp = require('sharp');

const HERE = join(import.meta.dirname, '..', '.tmp', 'images-ui-test'); // browser profile and screenshots (git-ignored)
mkdirSync(HERE, { recursive: true });
const SHOTS = join(HERE, 'shots');
const FILES = join(HERE, 'files');
mkdirSync(SHOTS, { recursive: true });
mkdirSync(FILES, { recursive: true });
const APP = process.env.APP_URL ?? 'http://localhost:5173';
const API = 'http://localhost:3999/api';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- test files
async function picture(name, width, height, color, text, format) {
  const fontSize = Math.round(Math.min(width, height) / 6);
  const svg = Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">` +
      `<circle cx="${width * 0.82}" cy="${height * 0.22}" r="${Math.min(width, height) * 0.12}" fill="rgba(255,255,255,0.35)"/>` +
      `<text x="50%" y="56%" font-family="Segoe UI, Arial" font-size="${fontSize}" font-weight="700" fill="white" text-anchor="middle">${text}</text></svg>`,
  );
  const bytes = await sharp({ create: { width, height, channels: 3, background: color } })
    .composite([{ input: svg }])
    .toFormat(format, format === 'jpeg' ? { quality: 90 } : {})
    .toBuffer();
  const path = join(FILES, name);
  writeFileSync(path, bytes);
  return path;
}
const officeJpg = await picture('offer-day.jpg', 1600, 1000, '#1d4ed8', 'Offer day', 'jpeg');
const teamPng = await picture('team.png', 1200, 900, '#15803d', 'Team', 'png');
const aPng = await picture('a.png', 800, 800, '#ea580c', 'A', 'png');
const bPng = await picture('b.png', 800, 800, '#7c3aed', 'B', 'png');
const cPng = await picture('c.png', 800, 800, '#0f766e', 'C', 'png');
const ninaJpg = await picture('nina.jpg', 600, 600, '#be185d', 'NK', 'jpeg');
const omarJpg = await picture('omar.jpg', 600, 600, '#0369a1', 'OF', 'jpeg');
const letterPng = await picture('offer-letter.png', 1080, 2000, '#334155', 'Letter', 'png');
const deskJpg = await picture('desk.jpg', 1400, 900, '#b45309', 'Desk', 'jpeg');
const viewJpg = await picture('view.jpg', 1400, 900, '#0e7490', 'View', 'jpeg');
// Noisy, so it's big enough to watch a throttled upload.
const slowJpg = join(FILES, 'slow.jpg');
writeFileSync(
  slowJpg,
  await sharp({ create: { width: 1200, height: 900, channels: 3, noise: { type: 'gaussian', mean: 120, sigma: 40 } } })
    .jpeg({ quality: 95 })
    .toBuffer(),
);
const brokenPng = join(FILES, 'broken.png');
writeFileSync(brokenPng, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('not really a picture')]));
const notesPdf = join(FILES, 'notes.pdf');
writeFileSync(notesPdf, '%PDF-1.7\n%%EOF\n');
const clipMp4 = join(FILES, 'clip.mp4');
writeFileSync(clipMp4, Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42'), Buffer.alloc(64)]));

// ---------- API helpers
async function api(method, path, { body, cookie, file } = {}) {
  const headers = { ...(cookie ? { Cookie: cookie } : {}) };
  let payload;
  if (file) {
    payload = (await import('node:fs')).readFileSync(file);
    headers['Content-Type'] = file.endsWith('.png') ? 'image/png' : 'image/jpeg';
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(API + path, { method, headers, body: payload });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(json)}`);
  return { json, res };
}
const cookieOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const run = Date.now().toString(36).slice(-5);
async function register(name, realName) {
  const username = `${name}_${run}`;
  const { json, res } = await signUp(API, { username, realName, email: `${username}@example.com`, password: 'supersecret1' });
  return { cookie: cookieOf(res), userId: json.data.user.userId, username };
}
const uploadVia = async (user, file) => (await api('POST', '/images', { cookie: user.cookie, file })).json.data.image.imageId;
const postBody = (role, company, imageIds) => ({
  companyName: company,
  role,
  hiringMethod: 'referral',
  searchStartDate: '2025-11-03',
  searchEndDate: '2026-01-20',
  otherDetails: { 'Interview rounds': '4' },
  imageIds,
});

const nina = await register('nina.k', 'Nina Kapoor');
const omar = await register('omar.f', 'Omar Farouk');
await api('PUT', '/users/me/image', { cookie: omar.cookie, body: { imageId: await uploadVia(omar, omarJpg) } });
await api('POST', '/posts', { cookie: omar.cookie, body: postBody('Product Designer', 'Figma', [await uploadVia(omar, letterPng)]) });
await api('POST', '/posts', {
  cookie: omar.cookie,
  body: postBody('Data Analyst', 'Spotify', [await uploadVia(omar, teamPng), await uploadVia(omar, officeJpg), await uploadVia(omar, deskJpg)]),
});
await api('POST', '/posts', { cookie: omar.cookie, body: postBody('QA Engineer', 'Canva', [await uploadVia(omar, deskJpg), await uploadVia(omar, viewJpg)]) });
console.log('seeded: Omar has a profile photo and posts with 1, 3 and 2 images\n');

// ---------- Browser
const profile = join(HERE, 'edge-profile');
rmSync(profile, { recursive: true, force: true });
const edge = spawn(process.env.EDGE_PATH ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--remote-debugging-port=9343', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });
let pageWs;
for (let i = 0; i < 60 && !pageWs; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9343/json/list')).json();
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
// A screenshot of one element, however tall.
const shotOf = async (name, selectorExpression) => {
  await wait(400);
  const rect = await evaluate(`(() => { const r = (${selectorExpression}).getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }; })()`);
  const pad = 12;
  const { data } = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: Math.max(0, rect.x - pad), y: Math.max(0, rect.y - pad), width: rect.width + pad * 2, height: rect.height + pad * 2, scale: 1 },
  });
  writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
  console.log(`  saved ${name}.png`);
};
const go = async (path) => {
  await send('Page.navigate', { url: APP + path });
  await waitFor('document.readyState === "complete"', 'page load');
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
const clickAt = async (x, y) => {
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  }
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
const requests = [];
listeners.set('Network.requestWillBeSent', (p) => requests.push(`${p.request.method} ${new URL(p.request.url).pathname}`));
const countRequests = (what) => requests.filter((r) => r === what).length;

await send('Page.enable');
await send('Runtime.enable');
await send('DOM.enable');
await send('Network.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `
    window.__setField = (labelText, value) => {
      const label = [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === labelText);
      const el = document.getElementById(label.htmlFor);
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
      el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
    };
    window.__button = (text, scope = document) => [...scope.querySelectorAll('button, a')].find((b) => b.textContent.trim() === text);
    window.__click = (text, scope = document) => {
      const el = window.__button(text, scope);
      if (!el) throw new Error('no button ' + text);
      el.click();
    };
    window.__tiles = () => [...document.querySelectorAll('form li[class*=tile]')].map((li) => ({
      name: li.querySelector('img')?.alt,
      loaded: li.querySelector('img')?.naturalWidth > 0,
      uploading: !!li.querySelector('[role=status]'),
      failed: /tileFailed/.test(li.className),
    }));
    window.__problems = () => [...document.querySelectorAll('form ul[role=alert] li')].map((li) => li.textContent);
    window.__submit = () => document.querySelector('form button[type=submit]');
    window.__post = (role) => [...document.querySelectorAll('article')].find((a) => a.querySelector('h2')?.textContent === role);
    window.__postImages = (role) => [...(window.__post(role)?.querySelectorAll('[class*=images] img') ?? [])].map((img) => ({
      src: img.getAttribute('src'), alt: img.alt, loaded: img.complete && img.naturalWidth > 0,
      natural: img.naturalWidth + 'x' + img.naturalHeight, box: Math.round(img.getBoundingClientRect().width) + 'x' + Math.round(img.getBoundingClientRect().height),
      href: img.closest('a')?.getAttribute('href'), target: img.closest('a')?.target,
    }));
    window.__headerAvatar = () => {
      const button = document.querySelector('header button[aria-label="Profile photo"]');
      const img = button?.querySelector('img');
      return { exists: !!button, photo: !!img, loaded: !!img && img.complete && img.naturalWidth > 0, initials: button?.querySelector('span')?.textContent ?? '' };
    };
    window.__dialog = () => document.querySelector('dialog');
    true;
  `,
});
await viewport(1280, 900);

try {
  await go('/login');
  await waitFor('!!document.querySelector("form")', 'login form');
  await evaluate(`__setField('Email or username', '${nina.username}'); __setField('Password', 'supersecret1'); __click('Log in', document.querySelector('form')); true`);
  await waitFor('location.pathname === "/" && !!__post("Data Analyst")', 'feed with Omar\'s posts');

  // ---------- Images on posts in the feed
  await waitFor('__postImages("Data Analyst").length === 3 && __postImages("Data Analyst").every((i) => i.loaded)', 'three images load', 10000);
  const three = await evaluate('__postImages("Data Analyst")');
  check('a post with 3 images shows all 3, loaded from /api/images/<id>', three.every((i) => /^\/api\/images\/[0-9a-f-]{36}$/.test(i.src)), JSON.stringify(three));
  check('each image opens full size in a new tab', three.every((i) => i.href === i.src && i.target === '_blank'));
  check('alt text says which image of how many, and whose', three[0].alt === 'Image 1 of 3 shared by Omar Farouk', three[0].alt);
  const [h0, h1] = three.map((i) => Number(i.box.split('x')[1]));
  check('with 3 images the first fills the left side (twice as tall as the others)', Math.abs(h0 - (2 * h1 + 3)) <= 2, three.map((i) => i.box).join(' '));
  const one = await evaluate('__postImages("Product Designer")');
  await waitFor('__postImages("Product Designer")[0]?.loaded', 'single image loads');
  const oneBox = (await evaluate('__postImages("Product Designer")'))[0].box.split('x').map(Number);
  check('a single tall image is shown whole within 520px height', oneBox[1] <= 521 && oneBox[1] >= 500, one[0]?.box);
  const two = await evaluate('__postImages("QA Engineer")');
  check('a post with 2 images shows them side by side', two.length === 2 && two[0].box === two[1].box, two.map((i) => i.box).join(' '));
  const omarAvatar = await evaluate(`(() => { const img = __post('Data Analyst').querySelector('header img'); return img ? { src: img.getAttribute('src'), loaded: img.naturalWidth > 0 } : null; })()`);
  check("Omar's profile photo shows on his posts", omarAvatar?.loaded && /^\/api\/images\//.test(omarAvatar.src), JSON.stringify(omarAvatar));
  await shotOf('feed-post-3-images', '__post("Data Analyst")');
  await shotOf('feed-post-1-image', '__post("Product Designer")');
  await shotOf('feed-post-2-images', '__post("QA Engineer")');

  // ---------- Adding images to a new post
  await evaluate(`__click('Share how you got hired…'); true`);
  await waitFor('!!document.querySelector("form legend") && !!__button("Add image")', 'composer with image picker');
  const legendText = await evaluate(`[...document.querySelectorAll('form legend')].map((l) => l.textContent).join(' | ')`);
  check('the form has an "Images (optional)" section', legendText.includes('Images (optional)'), legendText);
  const hint = await evaluate(`document.querySelector('form [class*=uploader] p')?.textContent.replace(/\\u00a0/g, ' ')`);
  check('it says what is allowed', hint === 'Up to 4 images: JPEG, PNG, WebP or GIF, at most 10 MB each.', hint);
  const accept = await evaluate(`document.querySelector('form input[type=file]').accept`);
  check('the file picker only offers images', accept === 'image/jpeg,image/png,image/webp,image/gif', accept);

  await setFiles('form input[type=file]', [officeJpg, notesPdf, clipMp4]);
  await waitFor('__tiles().length === 1 && __tiles()[0].loaded && !__tiles()[0].uploading', 'one image uploaded');
  const firstProblems = await evaluate('__problems()');
  check('a PDF and a video are turned away on the spot', firstProblems.length === 2 &&
    firstProblems[0] === "notes.pdf isn't an image that can be uploaded. Use JPEG, PNG, WebP or GIF." &&
    firstProblems[1] === "clip.mp4 isn't an image that can be uploaded. Use JPEG, PNG, WebP or GIF.", JSON.stringify(firstProblems));
  check('only the image was sent to the server', countRequests('POST /api/images') === 1, `${countRequests('POST /api/images')} uploads`);

  await setFiles('form input[type=file]', [brokenPng]);
  await waitFor('__tiles().length === 2 && __tiles()[1].failed', 'damaged image fails');
  const brokenProblems = await evaluate('__problems()');
  check('a damaged image is refused by the server and marked Failed', brokenProblems.includes("broken.png: This image couldn't be read. It may be damaged, so try another file."), JSON.stringify(brokenProblems));
  await shotOf('composer-failed-upload', 'document.querySelector("form").closest("section")');

  await evaluate(`
    __setField('Company', 'Atlassian'); __setField('Role', 'Frontend Engineer');
    __setField('Hiring method', 'referral');
    __setField('Search started', '2026-01-10'); __setField('Search ended', '2026-03-01'); true`);
  await evaluate('__submit().click(); true');
  await waitFor(`[...document.querySelectorAll('form [role=alert]')].some((el) => el.textContent.includes('Remove the images that failed to upload'))`, 'failed-image message');
  check('sharing with a failed image asks to remove it first, without sending the post', countRequests('POST /api/posts') === 0);

  await evaluate(`document.querySelector('form button[aria-label="Remove broken.png"]').click(); true`);
  await waitFor('__tiles().length === 1 && __problems().length === 0', 'failed image removed');
  check('removing the failed image clears its message', true);
  check('...and the "remove the failed images" warning at the top goes away too',
    !(await evaluate(`[...document.querySelectorAll('form [role=alert]')].some((el) => el.textContent.includes('Remove the images that failed'))`)));

  // A slow connection, to see the upload in progress.
  const slowBytes = statSync(slowJpg).size;
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: Math.round(slowBytes / 5) });
  await setFiles('form input[type=file]', [slowJpg]);
  await waitFor('__tiles().length === 2 && __tiles()[1].uploading', 'slow upload in progress');
  const busyButton = await evaluate('({ text: __submit().textContent.trim(), disabled: __submit().disabled })');
  check('while an image uploads it shows a spinner and the Share button waits', busyButton.text === 'Uploading images…' && busyButton.disabled, JSON.stringify(busyButton));
  await shotOf('composer-uploading', 'document.querySelector("form").closest("section")');
  await waitFor('__tiles().length === 2 && !__tiles()[1].uploading && !__tiles()[1].failed', 'slow upload finished', 30000);
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  const readyButton = await evaluate('({ text: __submit().textContent.trim(), disabled: __submit().disabled })');
  check('once uploaded, Share post is available again', readyButton.text === 'Share post' && !readyButton.disabled, JSON.stringify(readyButton));

  await setFiles('form input[type=file]', [aPng, bPng, cPng]);
  await waitFor('__tiles().length === 4 && __tiles().every((t) => !t.uploading)', 'four images');
  check('choosing 3 more with room for 2 adds 2 and says why', JSON.stringify(await evaluate('__problems()')) === '["You can add up to 4 images."]', JSON.stringify(await evaluate('__problems()')));
  check('at 4 images the Add image button goes away', !(await evaluate('!!__button("Add image")')));
  check('c.png was never uploaded', countRequests('POST /api/images') === 5, `${countRequests('POST /api/images')} uploads`);
  await shotOf('composer-4-images', 'document.querySelector("form").closest("section")');

  await evaluate('__submit().click(); true');
  await waitFor('!document.querySelector("form") && !!__post("Frontend Engineer")', 'post shared');
  await waitFor('__postImages("Frontend Engineer").length === 4 && __postImages("Frontend Engineer").every((i) => i.loaded)', 'new post images load', 10000);
  const four = await evaluate('__postImages("Frontend Engineer")');
  check('the new post is at the top of the feed with its 4 images', (await evaluate('document.querySelector("article h2").textContent')) === 'Frontend Engineer');
  check('in the order they were added (offer-day 1600x1000, slow 1200x900, a 800x800, b 800x800)',
    JSON.stringify(four.map((i) => i.natural)) === '["1600x1000","1200x900","800x800","800x800"]', JSON.stringify(four.map((i) => i.natural)));
  check('4 images make an even 2x2 grid', new Set(four.map((i) => i.box)).size === 1, four.map((i) => i.box).join(' '));
  check('the form closed and its previews were cleared', !(await evaluate('!!document.querySelector("form li[class*=tile]")')));

  // ---------- Profile photo
  const before = await evaluate('__headerAvatar()');
  check('the header avatar is a button, showing initials without a photo', before.exists && !before.photo && before.initials === 'NK', JSON.stringify(before));
  await evaluate(`document.querySelector('header button[aria-label="Profile photo"]').click(); true`);
  await waitFor('__dialog()?.open', 'profile dialog opens');
  const emptyDialog = await evaluate(`({ title: __dialog().querySelector('h2').textContent, upload: !!__button('Upload photo', __dialog()), remove: !!__button('Remove photo', __dialog()) })`);
  check('the dialog offers "Upload photo" and no "Remove photo" yet', emptyDialog.title === 'Profile photo' && emptyDialog.upload && !emptyDialog.remove, JSON.stringify(emptyDialog));
  check('focus moves into the dialog', await evaluate('__dialog().contains(document.activeElement)'));
  await shot('profile-dialog-empty');

  await setFiles('dialog input[type=file]', [notesPdf]);
  await waitFor(`!!__dialog().querySelector('[role=alert]')`, 'pdf refused in dialog');
  check('a PDF is refused in the dialog', (await evaluate(`__dialog().querySelector('[role=alert]').textContent`)).includes("notes.pdf isn't an image"));

  await setFiles('dialog input[type=file]', [ninaJpg]);
  await waitFor('__headerAvatar().loaded', 'header shows the new photo', 10000);
  const withPhoto = await evaluate(`({ change: !!__button('Change photo', __dialog()), remove: !!__button('Remove photo', __dialog()), error: !!__dialog().querySelector('[role=alert]'), preview: __dialog().querySelector('img')?.naturalWidth > 0 })`);
  check('after uploading: the photo shows, with "Change photo" and "Remove photo"', withPhoto.change && withPhoto.remove && !withPhoto.error && withPhoto.preview, JSON.stringify(withPhoto));
  check('the "Share how you got hired" prompt shows the photo too', await evaluate(`!!document.querySelector('[class*=prompt] img')`));
  await waitFor(`__post('Frontend Engineer').querySelector('header img')?.naturalWidth > 0`, 'own post shows the new photo');
  check('her own post already on screen shows the new photo without a reload', true);
  await shot('profile-dialog-photo');

  await pressEscape();
  await waitFor('!__dialog().open', 'Escape closes the dialog');
  check('Escape closes the dialog', true);
  await evaluate(`document.querySelector('header button[aria-label="Profile photo"]').click(); true`);
  await waitFor('__dialog().open', 'dialog reopens');
  await evaluate(`__click('Remove photo', __dialog()); true`);
  await waitFor('!__headerAvatar().photo && __headerAvatar().initials === "NK"', 'back to initials');
  check('"Remove photo" goes back to initials', true);
  check('...on her own post too', await evaluate(`!__post('Frontend Engineer').querySelector('header img')`));
  await clickAt(8, 450);
  await waitFor('!__dialog().open', 'clicking outside closes the dialog');
  check('clicking outside the dialog closes it', true);
  await evaluate(`document.querySelector('header button[aria-label="Profile photo"]').click(); true`);
  await waitFor('__dialog().open', 'dialog reopens');
  await setFiles('dialog input[type=file]', [ninaJpg]);
  await waitFor('__headerAvatar().loaded', 'photo again');
  await evaluate(`__dialog().querySelector('button[aria-label=Close]').click(); true`);
  await waitFor('!__dialog().open', 'Close button closes the dialog');

  await go('/');
  await waitFor('__headerAvatar().loaded && !!__post("Frontend Engineer")', 'after reload');
  check('the photo is still there after reloading', true);
  const myPostAvatar = await evaluate(`__post('Frontend Engineer').querySelector('header img')?.naturalWidth > 0`);
  check("Nina's own post shows her photo", myPostAvatar);
  await shot('feed-light-top');

  // ---------- Dark mode and phone
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await shotOf('feed-dark-post-4-images', '__post("Frontend Engineer")');
  await evaluate(`document.querySelector('header button[aria-label="Profile photo"]').click(); true`);
  await waitFor('__dialog().open', 'dialog in dark mode');
  await shot('profile-dialog-dark');
  await pressEscape();
  await evaluate(`__click('Share how you got hired…'); true`);
  await waitFor('!!__button("Add image")', 'composer in dark mode');
  await setFiles('form input[type=file]', [aPng, teamPng]);
  await waitFor('__tiles().length === 2 && __tiles().every((t) => !t.uploading)', 'dark mode tiles');
  await shotOf('composer-dark', 'document.querySelector("form").closest("section")');
  await evaluate(`__click('Cancel'); true`);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });

  await viewport(390, 844, true);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await go('/');
  await waitFor('!!__post("Frontend Engineer") && __postImages("Frontend Engineer").every((i) => i.loaded)', 'phone feed');
  check('phone: the page does not scroll sideways', await evaluate('document.scrollingElement.scrollWidth <= innerWidth'));
  await evaluate(`__post('Frontend Engineer').scrollIntoView(); true`);
  await shot('phone-post-4-images');
  await evaluate(`__click('Share how you got hired…'); true`);
  await waitFor('!!__button("Add image")', 'phone composer');
  await setFiles('form input[type=file]', [aPng, bPng, teamPng]);
  await waitFor('__tiles().length === 3 && __tiles().every((t) => !t.uploading)', 'phone tiles');
  await evaluate(`document.querySelector('form [class*=uploader]').scrollIntoView({ block: 'center' }); true`);
  check('phone: the image picker fits', await evaluate('document.scrollingElement.scrollWidth <= innerWidth'));
  await shot('phone-composer');
  await evaluate(`__click('Cancel'); true`);
  await evaluate(`scrollTo(0, 0); document.querySelector('header button[aria-label="Profile photo"]').click(); true`);
  await waitFor('__dialog().open', 'phone dialog');
  const dialogBox = await evaluate(`(() => { const r = __dialog().getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width }; })()`);
  check('phone: the dialog fits the screen', dialogBox.left >= 0 && dialogBox.right <= 390, JSON.stringify(dialogBox));
  await shot('phone-profile-dialog');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });

  check('no errors in the page console', pageErrors.length === 0, pageErrors.join(' | '));
} catch (error) {
  failures++;
  console.log(`FAIL  ${error.message}`);
  await shot('failure').catch(() => {});
} finally {
  await send('Browser.close').catch(() => {});
  ws.close();
  await wait(500);
  if (edge.exitCode === null) edge.kill();
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exitCode = failures ? 1 : 0;
