// API checks for the Contact box (POST /api/contact) against the test backend on localhost:3999. run-all.mjs
// turns it on with CONTACT_EMAIL_TO=owner@example.test and no mail server, so each email is printed to
// .tmp/backend-3999.log instead of sent; these checks read them there.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const B = 'http://localhost:3999/api';
const LOG = join(import.meta.dirname, '..', '.tmp', 'backend-3999.log');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(body) {
  const res = await fetch(`${B}/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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

// ---------- Sending, without logging in
let marker = `contact-${run}-a`;
let r = await call({ message: `  Please add a dark mode. ${marker} <b>not bold</b>\nSecond line  `, email: `  Visitor.${run}@Example.COM ` });
check('anyone can send a message, no login needed (200 "Message sent")', r.status === 200 && r.json.message === 'Message sent', show(r));
await wait(200);
let email = printedEmail(marker);
check('it is emailed to CONTACT_EMAIL_TO with the fixed subject', !!email && email.includes('To: owner@example.test') && email.includes('Subject: New message from the InspyreX Contact box'), email ?? 'not in the log');
check('their email, trimmed and lowercased, is the Reply-To and is shown in the text',
  !!email && email.includes(`Reply-To: visitor.${run}@example.com`) && email.includes(`From: visitor.${run}@example.com`), email ?? '');
check('the message is trimmed, keeps its line break, and stays plain text', !!email && email.includes(`Please add a dark mode. ${marker} <b>not bold</b>\nSecond line\n`), email ?? '');

marker = `contact-${run}-b`;
r = await call({ message: `No email. ${marker}`, email: '' });
await wait(200);
email = printedEmail(marker);
check('an empty email is fine: no Reply-To, and the text says you cannot reply',
  r.status === 200 && !!email && !email.includes('Reply-To:') && email.includes("From: no email given, so you can't reply"), `${show(r)} ${email ?? ''}`);

marker = `contact-${run}-c`;
r = await call({ message: `Email left out entirely. ${marker}` });
check('leaving the email out works too', r.status === 200, show(r));

r = await call({ message: 'x'.repeat(2000) });
check('2000 characters is allowed', r.status === 200, show(r));

// ---------- Refused
r = await call({ message: 'x'.repeat(2001) });
check('2001 characters is refused', r.status === 400 && says(r, 'Your message can be at most 2000 characters'), show(r));
r = await call({ message: '   \n  ' });
check('a blank message is refused', r.status === 400 && says(r, 'Write a message first'), show(r));
r = await call(undefined);
check('no body at all is refused', r.status === 400 && says(r, 'Write a message first'), show(r));
r = await call({ message: 42 });
check('a message that is not text is refused', r.status === 400 && says(r, 'Write a message first'), show(r));
r = await call({ message: 'hi', email: 'not-an-email' });
check('an email that is not an address is refused', r.status === 400 && says(r, 'Enter a valid email address, or leave it empty'), show(r));
r = await call({ message: 'hi', email: 'a@example.com\nBcc: everyone@example.com' });
check('an email with an extra header line in it is refused', r.status === 400, show(r));

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exitCode = failures ? 1 : 0;
