// API checks for the Contact box (POST /api/contact, logged-in users only) against the test backend on
// localhost:3999. run-all.mjs turns it on with CONTACT_EMAIL_TO=owner@example.test and no mail server, so each
// email is printed to .tmp/backend-3999.log instead of sent; these checks read them there. The daily limit
// (5 per user) needs rate limits on, so production-test checks it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const B = 'http://localhost:3999/api';
const LOG = join(import.meta.dirname, '..', '.tmp', 'backend-3999.log');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(body, cookie) {
  const res = await fetch(`${B}/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

let failures = 0;
function check(label, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? '   ' + detail : ''}`);
  if (!ok) failures++;
}
const show = (r) => `${r.status} ${JSON.stringify(r.json)}`.slice(0, 400);
const says = (r, text) => JSON.stringify(r.json).includes(text);

// The printed email whose text contains `marker`, or null.
const printedEmail = (marker) => {
  const emails = readFileSync(LOG, 'utf8').split('--- Email (printed here').slice(1);
  const email = emails.find((e) => e.includes(marker));
  return email ? email.slice(0, email.indexOf('--- End of email')) : null;
};

for (let i = 0; i < 60; i++) {
  try { await fetch(`${B}/health`); break; } catch { await wait(500); }
}

const run = Date.now().toString(36).slice(-5);
const username = `ct.${run}`;
const reg = await fetch(`${B}/auth/register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, email: `${username}@example.com`, realName: 'Contact Tester', password: 'supersecret1' }),
});
if (reg.status !== 201) throw new Error(`register failed: ${reg.status}`);
const cookie = reg.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');

// ---------- Login required
let r = await call({ message: `Not logged in ${run}` });
check('without logging in, sending is refused (401)', r.status === 401, show(r));
await wait(200);
check('…and nothing is emailed', printedEmail(`Not logged in ${run}`) === null);

// ---------- Sending
let marker = `contact-${run}-a`;
r = await call({ message: `  Please add a dark mode. ${marker} <b>not bold</b>\nSecond line  `, email: 'someone.else@example.com' }, cookie);
check('a logged-in user can send a message (200 "Message sent")', r.status === 200 && r.json.message === 'Message sent', show(r));
await wait(200);
const email = printedEmail(marker);
check('it is emailed to CONTACT_EMAIL_TO with the fixed subject', !!email && email.includes('To: owner@example.test') && email.includes('Subject: New message from the InspyreX Contact box'), email ?? 'not in the log');
check('the email says who sent it: name, @username and account email',
  !!email && email.includes(`From: Contact Tester (@${username})`) && email.includes(`Email: ${username}@example.com`), email ?? '');
check('replies go to their account email; an email field in the request is ignored',
  !!email && email.includes(`Reply-To: ${username}@example.com`) && !email.includes('someone.else@example.com'), email ?? '');
check('the message is trimmed, keeps its line break, and stays plain text', !!email && email.includes(`Please add a dark mode. ${marker} <b>not bold</b>\nSecond line\n`), email ?? '');

r = await call({ message: 'x'.repeat(2000) }, cookie);
check('2000 characters is allowed', r.status === 200, show(r));

// ---------- Refused
r = await call({ message: 'x'.repeat(2001) }, cookie);
check('2001 characters is refused', r.status === 400 && says(r, 'Your message can be at most 2000 characters'), show(r));
r = await call({ message: '   \n  ' }, cookie);
check('a blank message is refused', r.status === 400 && says(r, 'Write a message first'), show(r));
r = await call(undefined, cookie);
check('no body at all is refused', r.status === 400 && says(r, 'Write a message first'), show(r));
r = await call({ message: 42 }, cookie);
check('a message that is not text is refused', r.status === 400 && says(r, 'Write a message first'), show(r));

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exitCode = failures ? 1 : 0;
