// API checks for signing up with an email code (POST /api/auth/register, /register/verify, /register/resend)
// against the test backend (localhost:3999 -> throwaway PostgreSQL). Emails land in .tmp/outbox (see
// harness/signup.mjs). Waiting out a code or a sign-up would take minutes, so those checks move the stored
// times back in the throwaway database instead.
import pg from 'pg';
import { lastEmailTo, signupCodeFor } from '../harness/signup.mjs';

const B = 'http://localhost:3999/api';
const db = new pg.Client({ connectionString: 'postgresql://postgres:postgres@localhost:54329/chattest' });
await db.connect();

let failures = 0;
function check(label, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? '   ' + detail : ''}`);
  if (!ok) failures++;
}
const show = (r) => `${r.status} ${JSON.stringify(r.json)}`.slice(0, 400);
const says = (r, text) => JSON.stringify(r.json ?? '').includes(text);

async function post(path, body, cookie) {
  const res = await fetch(`${B}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  });
  return { status: res.status, res, json: await res.json().catch(() => null) };
}
const cookieOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');

const run = Date.now().toString(36).slice(-5);
const person = (name, extra = {}) => ({ username: `${name}${run}`, email: `${name}${run}@example.com`, realName: 'Sign Up Tester', password: 'supersecret1', ...extra });
const start = (details) => post('/auth/register', details);
const verify = (signupId, code) => post('/auth/register/verify', { signupId, code });
const resend = (signupId) => post('/auth/register/resend', { signupId });
const signupRow = async (signupId) => (await db.query('SELECT * FROM "PendingSignup" WHERE "signupId" = $1', [signupId])).rows[0];
// Moves a sign-up's stored times back, as if that much time had passed.
const ageSignup = (signupId, column, seconds) =>
  db.query(`UPDATE "PendingSignup" SET "${column}" = "${column}" - make_interval(secs => $2) WHERE "signupId" = $1`, [signupId, seconds]);
const wrongCodeFor = (code) => (code === '000000' ? '111111' : '000000');

try {
  // ---------- Step 1: details in, code out, no account yet
  const ana = person('ana.su', { email: `Ana.SU${run}@Example.com` });
  let r = await start(ana);
  const anaEmail = ana.email.toLowerCase();
  check('sign-up answers 200 with a signupId, the address and the wait before a new code', r.status === 200 && /^[0-9a-f-]{36}$/.test(r.json?.data?.signupId ?? '') && r.json.data.email === anaEmail && r.json.data.resendAfterSeconds === 60, show(r));
  check('…sets no cookies: nobody is logged in yet', r.res.headers.getSetCookie().length === 0);
  const anaSignup = r.json.data.signupId;
  const email = lastEmailTo(anaEmail);
  const anaCode = signupCodeFor(anaEmail);
  check('a code is emailed to the address: 6 digits in the subject and the text', /^\d{6}$/.test(anaCode) && email.subject === `${anaCode} is your InspyreX code` && email.text.includes(`\n${anaCode}\n`), JSON.stringify(email));
  check('…the email says how long the code works and that no account exists without it', email.text.includes('works for 10 minutes') && email.text.includes('No account is made without this code'));
  check('the code is not in the API response', !JSON.stringify(r.json).includes(anaCode));
  const row = await signupRow(anaSignup);
  check('the database keeps only a hash of the code and of the password', row.codeHash.length === 64 && row.codeHash !== anaCode && row.password.startsWith('$2') && row.password !== ana.password);
  r = await post('/auth/login', { email: anaEmail, password: ana.password });
  check('no account exists before the code: logging in is refused (401)', r.status === 401, show(r));

  // ---------- Wrong and malformed codes
  r = await verify(anaSignup, wrongCodeFor(anaCode));
  check('a wrong code is refused and says how many tries are left (400, 4 left)', r.status === 400 && says(r, "That code isn't right. 4 tries left."), show(r));
  r = await verify(anaSignup, '12ab56');
  check('a code that is not 6 digits is refused before it counts as a try', r.status === 400 && says(r, 'The code is the 6 digits in the email'), show(r));
  r = await verify('not-an-id', anaCode);
  check('a signupId that is not an ID is refused', r.status === 400 && says(r, 'signupId must be the ID the sign-up step returned'), show(r));
  r = await verify('00000000-0000-4000-8000-000000000000', anaCode);
  check('an unknown sign-up says it has expired', r.status === 400 && says(r, 'This sign-up has expired. Please sign up again.'), show(r));

  // ---------- A second sign-up for the same address doesn't take over the first
  r = await start({ ...ana, username: `ana.two${run}`, password: 'otherpassword1' });
  const anaSecond = r.json?.data?.signupId;
  const secondCode = signupCodeFor(anaEmail);
  check('someone else can start a sign-up with the same address (its own row and code)', r.status === 200 && anaSecond && anaSecond !== anaSignup, show(r));
  r = await verify(anaSignup, secondCode === anaCode ? wrongCodeFor(anaCode) : secondCode);
  check("…and the other sign-up's code doesn't work on the first one", r.status === 400, show(r));

  // ---------- Step 2: the right code makes the account and logs in
  r = await verify(anaSignup, `${anaCode.slice(0, 3)} ${anaCode.slice(3)}`);
  const anaCookie = cookieOf(r.res);
  check('the right code (spaces ignored) creates the account: 201 with the user', r.status === 201 && r.json.data.user.username === ana.username && r.json.data.user.email === anaEmail, show(r));
  check('…and logs them in (both session cookies)', r.res.headers.getSetCookie().length === 2);
  const me = await fetch(`${B}/auth/me`, { headers: { Cookie: anaCookie } });
  check('…so /auth/me knows them', me.status === 200 && (await me.json()).data.user.username === ana.username);
  check('…with the password from their own sign-up, not the later one', (await post('/auth/login', { email: anaEmail, password: ana.password })).status === 200 && (await post('/auth/login', { email: anaEmail, password: 'otherpassword1' })).status === 401);
  r = await verify(anaSignup, anaCode);
  check('the same code cannot be used twice', r.status === 400 && says(r, 'This sign-up has expired'), show(r));
  r = await verify(anaSecond, secondCode);
  check('the other open sign-up for that address is gone once one became an account', r.status === 400 && says(r, 'This sign-up has expired'), show(r));
  check('…no sign-ups are left for that address', Number((await db.query('SELECT count(*) FROM "PendingSignup" WHERE email = $1', [anaEmail])).rows[0].count) === 0);

  // ---------- Taken details
  r = await start({ ...person('ana.new'), email: anaEmail });
  check('signing up with an email that has an account is refused (409)', r.status === 409 && says(r, 'Email is already registered'), show(r));
  r = await start({ ...person('ana.new'), username: ana.username });
  check('…and with a taken username (409)', r.status === 409 && says(r, 'Username is already taken'), show(r));
  r = await start({ ...person('short'), password: 'short' });
  check('the usual field checks still apply (a short password is refused)', r.status === 400 && says(r, 'Password must be at least 8 characters'), show(r));
  const shared = `shared${run}`;
  const first = await start(person('first', { username: shared }));
  const second = await start(person('second', { username: shared }));
  check('two sign-ups can wait with the same username', first.status === 200 && second.status === 200);
  r = await verify(first.json.data.signupId, signupCodeFor(person('first').email));
  check('…the first to enter its code gets it', r.status === 201, show(r));
  r = await verify(second.json.data.signupId, signupCodeFor(person('second').email));
  check('…the other is told it was taken meanwhile (409)', r.status === 409 && says(r, 'That email or username was taken while you were signing up'), show(r));

  // ---------- Too many wrong codes, then a new code
  const ben = person('ben.su');
  r = await start(ben);
  const benSignup = r.json.data.signupId;
  const benCode = signupCodeFor(ben.email);
  for (let i = 0; i < 4; i++) await verify(benSignup, wrongCodeFor(benCode));
  r = await verify(benSignup, wrongCodeFor(benCode));
  check('the 5th wrong code says to send a new one', r.status === 400 && says(r, "That code isn't right. Send a new code."), show(r));
  r = await verify(benSignup, benCode);
  check('after 5 wrong codes even the right one is refused', r.status === 400 && says(r, 'Too many wrong codes. Send a new code.'), show(r));
  r = await resend(benSignup);
  check('a new code cannot be sent within 60 seconds (429, says how long to wait)', r.status === 429 && /Please wait \d+ seconds before asking for a new code/.test(r.json?.message ?? ''), show(r));
  await ageSignup(benSignup, 'codeSentAt', 61);
  r = await resend(benSignup);
  const benNewCode = signupCodeFor(ben.email);
  check('after 60 seconds a new code is sent (200, with the next wait)', r.status === 200 && r.json.data.resendAfterSeconds === 60, show(r));
  check('…it is a fresh code, and the tries start over', (await signupRow(benSignup)).attempts === 0 && (await signupRow(benSignup)).codesSent === 2);
  if (benNewCode !== benCode) {
    r = await verify(benSignup, benCode);
    check('…the old code no longer works', r.status === 400 && says(r, "That code isn't right"), show(r));
  }
  r = await verify(benSignup, benNewCode);
  check('…and the new code creates the account', r.status === 201, show(r));

  // ---------- Codes and sign-ups run out of time
  const cy = person('cy.su');
  r = await start(cy);
  const cySignup = r.json.data.signupId;
  await ageSignup(cySignup, 'codeSentAt', 10 * 60 + 1);
  r = await verify(cySignup, signupCodeFor(cy.email));
  check('a code older than 10 minutes is refused', r.status === 400 && says(r, 'This code has expired. Send a new code.'), show(r));
  await ageSignup(cySignup, 'createdAt', 60 * 60 + 1);
  r = await resend(cySignup);
  check('a sign-up older than an hour is over: no new code', r.status === 400 && says(r, 'This sign-up has expired. Please sign up again.'), show(r));
  await start(person('cleanup'));
  check('…and expired sign-ups are removed when someone signs up', !(await signupRow(cySignup)));

  // ---------- Limits on codes and on one inbox
  const dee = person('dee.su');
  r = await start(dee);
  const deeSignup = r.json.data.signupId;
  await db.query('UPDATE "PendingSignup" SET "codesSent" = 5 WHERE "signupId" = $1', [deeSignup]);
  await ageSignup(deeSignup, 'codeSentAt', 61);
  r = await resend(deeSignup);
  check('one sign-up can be sent at most 5 codes', r.status === 429 && says(r, 'Too many codes sent for this sign-up'), show(r));
  const eve = person('eve.su');
  const open = [];
  for (let i = 0; i < 3; i++) open.push((await start({ ...eve, username: `eve${i}${run}` })).status);
  r = await start({ ...eve, username: `eve3${run}` });
  check('one address can have 3 unfinished sign-ups; the 4th is refused (429)', open.every((s) => s === 200) && r.status === 429 && says(r, 'Too many sign-ups for this email right now'), `${open} ${show(r)}`);

  // ---------- Only one request can finish a sign-up
  const fay = person('fay.su');
  r = await start(fay);
  const fayCode = signupCodeFor(fay.email);
  const both = await Promise.all([verify(r.json.data.signupId, fayCode), verify(r.json.data.signupId, fayCode)]);
  const accounts = Number((await db.query('SELECT count(*) FROM "User" WHERE email = $1', [fay.email])).rows[0].count);
  check('the right code sent twice at once makes one account (one 201)', both.filter((x) => x.status === 201).length === 1 && accounts === 1, both.map(show).join(' | '));
} finally {
  await db.end();
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
