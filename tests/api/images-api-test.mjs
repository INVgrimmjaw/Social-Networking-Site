// API checks for image uploads, post images and profile photos, against the test backend
// (localhost:3999 -> throwaway PostgreSQL, uploads in ./uploads). Registers its own users.
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';

const require = createRequire(new URL('../../Backend/package.json', import.meta.url));
const sharp = require('sharp');

import { signUp } from '../harness/signup.mjs';
const B = 'http://localhost:3999/api';
const TEST_UPLOADS = join(process.env.TEST_UPLOADS_DIR ?? join(import.meta.dirname, '..', '.tmp', 'uploads'), 'images');
const PROJECT_UPLOADS = join(import.meta.dirname, '..', '..', 'Backend', 'uploads');

let failures = 0;
let passes = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? '   ' + detail : ''}`);
  ok ? passes++ : failures++;
};
const section = (title) => console.log(`\n== ${title}`);

async function call(method, path, { body, cookie, raw, contentType } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  let payload;
  if (raw !== undefined) {
    payload = raw;
    if (contentType !== null) headers['Content-Type'] = contentType ?? 'application/octet-stream';
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(B + path, { method, headers, body: payload });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, json, res };
}
const upload = (cookie, raw, contentType = 'image/png') => call('POST', '/images', { cookie, raw, contentType });
const cookieOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');

const run = Date.now().toString(36).slice(-5);
async function register(name, realName) {
  const username = `${name}_${run}`;
  const { json, res, status } = await signUp(B, { username, realName, email: `${username}@example.com`, password: 'supersecret1' });
  if (status !== 201) throw new Error(`register ${status} ${JSON.stringify(json)}`);
  return { cookie: cookieOf(res), userId: json.data.user.userId, username };
}

// ---------- test files
const solid = (width, height, color = '#3366cc') => sharp({ create: { width, height, channels: 3, background: color } });
const png = await solid(300, 200).png().toBuffer();
const tinyPng = await solid(16, 16, '#22aa55').png().toBuffer();
// A phone photo stored sideways with "turn 90° clockwise" in its EXIF, plus EXIF text that must not survive.
const sidewaysJpeg = await solid(400, 200)
  .jpeg()
  .withMetadata({ orientation: 6 })
  .withExif({ IFD0: { Artist: 'secret artist', Copyright: 'secret copyright' } })
  .toBuffer();
const bigJpeg = await solid(4000, 3000, '#aa3355').jpeg({ quality: 70 }).toBuffer();
const tallScreenshot = await solid(1080, 3000, '#eeeeee').png().toBuffer();
const frames = await Promise.all(['#ff0000', '#00ff00', '#0000ff'].map((c) => solid(60, 40, c).png().toBuffer()));
const animatedGif = await sharp(frames, { join: { animated: true } }).gif({ delay: 200 }).toBuffer();
const animatedWebp = await sharp(frames, { join: { animated: true } }).webp().toBuffer();
const pdf = Buffer.from('%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n');
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42'), Buffer.alloc(64)]);
const heic = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypheic'), Buffer.alloc(64)]);
const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const brokenJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);
const truncatedPng = png.subarray(0, 60);
const tooBig = Buffer.concat([png.subarray(0, 8), Buffer.alloc(10 * 1024 * 1024 + 1)]);
// A tiny PNG whose header claims 20000x20000 pixels: must be refused before decoding.
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(20000, 0);
ihdr.writeUInt32BE(20000, 4);
ihdr.set([8, 2, 0, 0, 0], 8);
const pixelBomb = Buffer.concat([png.subarray(0, 8), chunk('IHDR', ihdr), chunk('IDAT', Buffer.alloc(0)), chunk('IEND', Buffer.alloc(0))]);

const alice = await register('alice.i', 'Alice Imageson');
const bob = await register('bob.i', 'Bob Pictures');

section('Uploading');
check('upload without logging in is refused (401)', (await upload(undefined, png)).status === 401);

const r1 = await upload(alice.cookie, png);
const pngImage = r1.json?.data?.image;
check('PNG upload -> 201 with imageId, width, height', r1.status === 201 && pngImage?.imageId && pngImage.width === 300 && pngImage.height === 200, JSON.stringify(r1.json));
check('response holds only imageId, width, height (no owner or storage details)', JSON.stringify(Object.keys(pngImage ?? {}).sort()) === '["height","imageId","width"]', JSON.stringify(pngImage));

const r2 = await upload(alice.cookie, sidewaysJpeg, 'image/jpeg');
const jpegImage = r2.json?.data?.image;
check('sideways phone photo is turned upright (400x200 tagged 90° -> 200x400)', r2.status === 201 && jpegImage?.width === 200 && jpegImage?.height === 400, JSON.stringify(r2.json));

const r3 = await upload(alice.cookie, bigJpeg, 'image/jpeg');
check('4000x3000 photo is scaled down to 2560x1920', r3.json?.data?.image?.width === 2560 && r3.json?.data?.image?.height === 1920, JSON.stringify(r3.json?.data));
const r4 = await upload(alice.cookie, tallScreenshot);
check('1080x3000 screenshot keeps its shape (922x2560)', r4.json?.data?.image?.width === 922 && r4.json?.data?.image?.height === 2560, JSON.stringify(r4.json?.data));
const r5 = await upload(alice.cookie, tinyPng);
check('16x16 image is not enlarged', r5.json?.data?.image?.width === 16 && r5.json?.data?.image?.height === 16, JSON.stringify(r5.json?.data));
const r6 = await upload(alice.cookie, animatedGif, 'image/gif');
const gifImage = r6.json?.data?.image;
check('animated GIF accepted, size is one frame (60x40)', r6.status === 201 && gifImage?.width === 60 && gifImage?.height === 40, JSON.stringify(r6.json));
const r7 = await upload(alice.cookie, animatedWebp, 'image/webp');
const webpImage = r7.json?.data?.image;
check('animated WebP accepted (60x40)', r7.status === 201 && webpImage?.width === 60 && webpImage?.height === 40, JSON.stringify(r7.json));
const r8 = await upload(alice.cookie, png, 'application/pdf');
check('a real PNG sent with a wrong Content-Type is still accepted (content decides)', r8.status === 201, JSON.stringify(r8.json));

section('Refusing anything that is not an image');
for (const [label, bytes, type] of [
  ['PDF', pdf, 'application/pdf'],
  ['PDF dressed up as image/png', pdf, 'image/png'],
  ['MP4 video', mp4, 'video/mp4'],
  ['HEIC photo', heic, 'image/heic'],
  ['SVG with a script', svg, 'image/svg+xml'],
  ['plain text', Buffer.from('hello there'), 'text/plain'],
]) {
  const r = await upload(alice.cookie, bytes, type);
  check(`${label} -> 415 "${r.json?.message}"`, r.status === 415 && /Only images can be uploaded: JPEG, PNG, WebP or GIF/.test(r.json?.message ?? ''), `${r.status} ${JSON.stringify(r.json)}`);
}
const empty = await upload(alice.cookie, Buffer.alloc(0));
check(`empty body -> 400 "${empty.json?.message}"`, empty.status === 400 && empty.json?.message === 'Choose an image to upload', `${empty.status} ${JSON.stringify(empty.json)}`);
const noBody = await call('POST', '/images', { cookie: alice.cookie });
check(`no body at all -> 400 "${noBody.json?.message}"`, noBody.status === 400, `${noBody.status} ${JSON.stringify(noBody.json)}`);
const jsonBody = await call('POST', '/images', { cookie: alice.cookie, body: { image: 'data:image/png;base64,AAAA' } });
check(`JSON instead of a file -> 400 "${jsonBody.json?.message}"`, jsonBody.status === 400, `${jsonBody.status} ${JSON.stringify(jsonBody.json)}`);
const big = await upload(alice.cookie, tooBig);
check(`over 10 MB -> 413 "${big.json?.message}"`, big.status === 413 && big.json?.message === 'Images can be at most 10 MB', `${big.status} ${JSON.stringify(big.json)}`);
const broken = await upload(alice.cookie, brokenJpeg, 'image/jpeg');
check(`damaged JPEG -> 400 "${broken.json?.message}"`, broken.status === 400 && /couldn't be read/.test(broken.json?.message ?? ''), `${broken.status} ${JSON.stringify(broken.json)}`);
const truncated = await upload(alice.cookie, truncatedPng);
check('cut-off PNG -> 400', truncated.status === 400, `${truncated.status} ${JSON.stringify(truncated.json)}`);
const bomb = await upload(alice.cookie, pixelBomb);
check(`tiny file claiming 20000x20000 pixels -> 413 "${bomb.json?.message}"`, bomb.status === 413 && /too many pixels/.test(bomb.json?.message ?? ''), `${bomb.status} ${JSON.stringify(bomb.json)}`);

section('Serving');
const served = await fetch(`${B}/images/${pngImage.imageId}`);
const servedBytes = Buffer.from(await served.arrayBuffer());
check('GET /api/images/:id works without logging in (200)', served.status === 200);
check('served as image/png', served.headers.get('content-type') === 'image/png', served.headers.get('content-type'));
check('cached for good', served.headers.get('cache-control') === 'public, max-age=31536000, immutable', served.headers.get('cache-control'));
check('nosniff + locked-down CSP', served.headers.get('x-content-type-options') === 'nosniff' && /default-src 'none'; sandbox/.test(served.headers.get('content-security-policy') ?? ''));
check('Content-Length matches the bytes', Number(served.headers.get('content-length')) === servedBytes.length);
const servedMeta = await sharp(servedBytes).metadata();
check('served PNG decodes at 300x200', servedMeta.format === 'png' && servedMeta.width === 300 && servedMeta.height === 200);

const servedJpeg = Buffer.from(await (await fetch(`${B}/images/${jpegImage.imageId}`)).arrayBuffer());
const jm = await sharp(servedJpeg).metadata();
const inputHadExif = (await sharp(sidewaysJpeg).metadata()).exif?.includes('secret artist');
check('the uploaded photo had EXIF text in it', inputHadExif === true);
check('stored photo has no EXIF, no orientation flag, and is upright', !jm.exif && !jm.orientation && jm.width === 200 && jm.height === 400, JSON.stringify({ exif: jm.exif?.length, o: jm.orientation, w: jm.width, h: jm.height }));
check('stored photo bytes do not contain the EXIF text', !servedJpeg.includes('secret artist'));

const servedGif = Buffer.from(await (await fetch(`${B}/images/${gifImage.imageId}`)).arrayBuffer());
const gm = await sharp(servedGif, { animated: true }).metadata();
check('stored GIF is still animated (3 frames)', gm.pages === 3, `pages ${gm.pages}`);
const servedWebp = Buffer.from(await (await fetch(`${B}/images/${webpImage.imageId}`)).arrayBuffer());
const wm = await sharp(servedWebp, { animated: true }).metadata();
check('stored WebP is still animated (3 frames)', wm.pages === 3, `pages ${wm.pages}`);

const missing = await call('GET', '/images/00000000-0000-4000-8000-000000000000');
check('unknown image ID -> 404', missing.status === 404, String(missing.status));
const malformed = await call('GET', '/images/..%2F..%2Fpackage.json');
check('malformed image ID -> 400', malformed.status === 400, String(malformed.status));

const files = existsSync(TEST_UPLOADS) ? readdirSync(TEST_UPLOADS) : [];
check('files landed in UPLOADS_DIR/images, named <imageId>.<ext>', files.includes(`${pngImage.imageId}.png`) && files.includes(`${jpegImage.imageId}.jpg`) && files.includes(`${gifImage.imageId}.gif`), files.join(', '));
check('refused uploads left no files behind (8 accepted -> 8 files)', files.length === 8, `${files.length} files`);
check("nothing was written to the project's own Backend/uploads", !existsSync(PROJECT_UPLOADS));

section('Images in posts');
const postBody = (extra) => ({
  companyName: 'Acme Images',
  role: 'Photo Engineer',
  hiringMethod: 'referral',
  searchStartDate: '2026-01-05',
  searchEndDate: '2026-02-20',
  ...extra,
});
const p1 = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({ imageIds: [gifImage.imageId, pngImage.imageId] }) });
const post1 = p1.json?.data?.post;
check('post with 2 images -> 201', p1.status === 201, JSON.stringify(p1.json));
check('post.images keep the chosen order with sizes', JSON.stringify(post1?.images) === JSON.stringify([gifImage, pngImage]), JSON.stringify(post1?.images));
const p0 = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({}) });
check('post without images still works, images: []', p0.status === 201 && JSON.stringify(p0.json?.data?.post?.images) === '[]', JSON.stringify(p0.json));

const feed = await call('GET', '/feed?limit=10', { cookie: bob.cookie });
const inFeed = feed.json?.data?.posts?.find((p) => p.postId === post1?.postId);
check('the feed shows the post with its images', JSON.stringify(inFeed?.images) === JSON.stringify([gifImage, pngImage]), JSON.stringify(inFeed?.images));
const explore = await call('GET', `/explore?q=${encodeURIComponent('Acme Images')}&by=company`, { cookie: bob.cookie });
const inExplore = explore.json?.data?.posts?.find((p) => p.postId === post1?.postId);
check('explore search shows the images too', JSON.stringify(inExplore?.images) === JSON.stringify([gifImage, pngImage]), `${explore.status} ${JSON.stringify(explore.json).slice(0, 300)}`);

const bobImage = (await upload(bob.cookie, tinyPng)).json?.data?.image;
const steal = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({ imageIds: [bobImage.imageId] }) });
check(`someone else's image -> 400 "${steal.json?.message}"`, steal.status === 400, `${steal.status} ${JSON.stringify(steal.json)}`);
const ghost = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({ imageIds: ['00000000-0000-4000-8000-000000000000'] }) });
check('unknown image ID -> 400', ghost.status === 400, `${ghost.status} ${JSON.stringify(ghost.json)}`);
const dupe = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({ imageIds: [webpImage.imageId, webpImage.imageId] }) });
check(`same image twice -> 400 ${JSON.stringify(dupe.json?.errors)}`, dupe.status === 400, `${dupe.status} ${JSON.stringify(dupe.json)}`);
const five = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({ imageIds: Array.from({ length: 5 }, () => crypto.randomUUID()) }) });
check(`5 images -> 400 ${JSON.stringify(five.json?.errors)}`, five.status === 400 && five.json?.errors?.includes('A post can have at most 4 images'), `${five.status} ${JSON.stringify(five.json)}`);
const notIds = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({ imageIds: 'abc' }) });
check('imageIds that is not a list -> 400', notIds.status === 400, `${notIds.status} ${JSON.stringify(notIds.json)}`);
const reuse = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({ imageIds: [pngImage.imageId] }) });
check(`image already in another post -> 409 "${reuse.json?.message}"`, reuse.status === 409, `${reuse.status} ${JSON.stringify(reuse.json)}`);

const fresh = (await upload(alice.cookie, png)).json?.data?.image;
const race = await Promise.all([1, 2].map(() => call('POST', '/posts', { cookie: alice.cookie, body: postBody({ imageIds: [fresh.imageId] }) })));
const statuses = race.map((r) => r.status).sort();
check('two posts racing for one image -> one 201, one 409, no 500', JSON.stringify(statuses) === '[201,409]', JSON.stringify(statuses));

section('Profile photos');
const set = await call('PUT', '/users/me/image', { cookie: alice.cookie, body: { imageId: jpegImage.imageId } });
check('PUT /users/me/image with an own image -> 200', set.status === 200 && set.json?.data?.user?.userImageId === jpegImage.imageId, JSON.stringify(set.json));
const me = await call('GET', '/auth/me', { cookie: alice.cookie });
check('/auth/me shows the new photo', me.json?.data?.user?.userImageId === jpegImage.imageId);
const people = await call('GET', `/users?q=${alice.username}`, { cookie: bob.cookie });
check('others see it in people search', people.json?.data?.users?.[0]?.userImageId === jpegImage.imageId, JSON.stringify(people.json?.data));
const feedAfter = await call('GET', '/feed?limit=10', { cookie: bob.cookie });
check("Alice's posts show her photo", feedAfter.json?.data?.posts?.find((p) => p.postId === post1?.postId)?.author?.userImageId === jpegImage.imageId);
const setOther = await call('PUT', '/users/me/image', { cookie: alice.cookie, body: { imageId: bobImage.imageId } });
check(`someone else's image as profile photo -> 400 "${setOther.json?.message}"`, setOther.status === 400, `${setOther.status} ${JSON.stringify(setOther.json)}`);
const setBad = await call('PUT', '/users/me/image', { cookie: alice.cookie, body: { imageId: 'nope' } });
check('invalid imageId -> 400', setBad.status === 400, `${setBad.status} ${JSON.stringify(setBad.json)}`);
const setAnon = await call('PUT', '/users/me/image', { body: { imageId: jpegImage.imageId } });
check('without logging in -> 401', setAnon.status === 401);
const stillSet = await call('GET', '/auth/me', { cookie: alice.cookie });
check('refused changes left the photo as it was', stillSet.json?.data?.user?.userImageId === jpegImage.imageId);
const del = await call('DELETE', '/users/me/image', { cookie: alice.cookie });
check('DELETE /users/me/image -> 200, photo removed', del.status === 200 && del.json?.data?.user?.userImageId === null, JSON.stringify(del.json));
const meAfter = await call('GET', '/auth/me', { cookie: alice.cookie });
check('/auth/me shows no photo', meAfter.json?.data?.user?.userImageId === null);
const usedInPost = await call('PUT', '/users/me/image', { cookie: alice.cookie, body: { imageId: pngImage.imageId } });
check('an image from a post can also be the profile photo', usedInPost.status === 200);

console.log(`\n${passes} passed, ${failures} failed`);
process.exitCode = failures ? 1 : 0;
