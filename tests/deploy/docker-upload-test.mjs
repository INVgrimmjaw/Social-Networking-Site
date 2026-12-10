// Uploads an image to the Docker app, prints its id; with an id argument, only checks it can still be fetched.
// Signing up needs the emailed code: run the container with EMAIL_OUTBOX_DIR=/outbox and tests/.tmp/outbox mounted
// at /outbox (-v "$PWD/.tmp/outbox:/outbox"), so signUp can read it (see harness/signup.mjs).
import { signUp } from '../harness/signup.mjs';
const API = 'http://127.0.0.1:3997/api';
const id = process.argv[2];
if (id) {
  const r = await fetch(`${API}/images/${id}`);
  console.log('fetch after recreate:', r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength, 'bytes');
  process.exit(r.ok ? 0 : 1);
}
const sharp = (await import('node:module')).createRequire(new URL('../../Backend/package.json', import.meta.url))('sharp');
const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#e07a5f' } }).png().toBuffer();
const n = Date.now();
let r = await signUp(API, { realName: 'Docker Test', username: `docker${n}`, email: `docker${n}@example.com`, password: 'docker-test-pw-123' });
console.log('register:', r.status);
const cookie = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
r = await fetch(`${API}/images`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'image/png' }, body: png });
const body = await r.json();
console.log('upload:', r.status, JSON.stringify(body.data ?? body.message));
const imageId = body.data?.imageId ?? body.data?.id;
r = await fetch(`${API}/images/${imageId}`);
console.log('fetch:', r.status, r.headers.get('content-type'));
console.log('IMAGE_ID=' + imageId);
