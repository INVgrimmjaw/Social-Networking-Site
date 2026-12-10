// API checks for signing in with Google (POST /api/auth/google, /api/auth/google/signup) against the test backend
// (localhost:3999 -> throwaway PostgreSQL). The ID tokens are signed by harness/google.mjs with this run's test key,
// which the test backend checks like Google's: a first-time Google user picks a username before the account exists.
import pg from 'pg';
import { googleClientId, googleToken } from '../harness/google.mjs';
import { signUp } from '../harness/signup.mjs';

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

async function post(path, body) {
  const res = await fetch(`${B}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, res, json: await res.json().catch(() => null) };
}
const cookieOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const accounts = async (email) => Number((await db.query('SELECT count(*) FROM "User" WHERE email = $1', [email])).rows[0].count);

const clientId = await googleClientId(B);
const run = Date.now().toString(36).slice(-5);
const google = (name, extra = {}) => ({ clientId, sub: `g-${name}-${run}`, email: `${name}.${run}@gmail.com`, name: `${name[0].toUpperCase()}${name.slice(1)} Google`, ...extra });

try {
  // ---------- A first-time Google user: nothing is created until they pick a username
  const mia = google('mia');
  let r = await post('/auth/google', { credential: googleToken(mia) });
  check('a first-time Google sign-in asks for a username (200 with newAccount: email, name, suggestion)',
    r.status === 200 && r.json?.data?.newAccount?.email === mia.email && r.json.data.newAccount.name === mia.name && r.json.data.newAccount.suggestedUsername === `mia.${run}`, show(r));
  check('…creates no account and sets no cookies yet', (await accounts(mia.email)) === 0 && r.res.headers.getSetCookie().length === 0);

  r = await post('/auth/google/signup', { credential: googleToken(mia), username: 'no spaces allowed' });
  check('a username breaking the rules is refused', r.status === 400 && says(r, 'Username must be 3-30 characters'), show(r));
  r = await post('/auth/google/signup', { credential: googleToken(mia), username: `Mia.Picked${run}` });
  const miaUser = r.json?.data?.user;
  check('signing up with the chosen username (any case) creates the account: 201, lowercased, name from Google',
    r.status === 201 && miaUser?.username === `mia.picked${run}` && miaUser.realName === mia.name && miaUser.email === mia.email, show(r));
  check('…and logs them in', r.res.headers.getSetCookie().length === 2);
  const me = await fetch(`${B}/auth/me`, { headers: { Cookie: cookieOf(r.res) } });
  check('…so /auth/me knows them', me.status === 200 && (await me.json()).data.user.username === `mia.picked${run}`);
  check('the account has no password, so it can only sign in with Google',
    (await db.query('SELECT password, "googleId" FROM "User" WHERE email = $1', [mia.email])).rows[0]?.password === null);

  // ---------- Signing in again
  r = await post('/auth/google', { credential: googleToken(mia) });
  check('signing in with Google again logs straight in (200 with the user and cookies)',
    r.status === 200 && r.json?.data?.user?.username === `mia.picked${run}` && r.res.headers.getSetCookie().length === 2, show(r));
  r = await post('/auth/google/signup', { credential: googleToken(mia), username: `mia.other${run}` });
  check('a second sign-up for the same Google account (another tab) just logs in, without a second account',
    [200, 201].includes(r.status) && r.json?.data?.user?.username === `mia.picked${run}` && (await accounts(mia.email)) === 1, show(r));

  // ---------- Suggestions and taken usernames
  await signUp(B, { username: `noah.${run}`, email: `noah.${run}@example.com`, realName: 'Noah Email', password: 'supersecret1' });
  const noah = google('noah');
  r = await post('/auth/google', { credential: googleToken(noah) });
  check('when the name from the email is taken, the suggestion adds 4 digits', r.status === 200 && new RegExp(`^noah\\.${run}\\d{4}$`).test(r.json?.data?.newAccount?.suggestedUsername ?? ''), show(r));
  r = await post('/auth/google/signup', { credential: googleToken(noah), username: `noah.${run}` });
  check('choosing a taken username is refused (409) and creates nothing', r.status === 409 && says(r, 'Username is already taken') && (await accounts(noah.email)) === 0, show(r));
  const shortName = google('al');
  r = await post('/auth/google', { credential: googleToken({ ...shortName, email: `al@${run}.example.com` }) });
  check('a name too short from the email gets "user" in front', r.status === 200 && r.json?.data?.newAccount?.suggestedUsername === 'useral', show(r));

  // ---------- Refusals
  await signUp(B, { username: `ella.${run}`, email: `ella.${run}@gmail.com`, realName: 'Ella Email', password: 'supersecret1' });
  r = await post('/auth/google', { credential: googleToken(google('ella')) });
  check("an email that already has a password account is refused before any username is asked (409)", r.status === 409 && says(r, 'An account with this email already exists'), show(r));
  r = await post('/auth/google/signup', { credential: googleToken(google('ella')), username: `ella.google${run}` });
  check('…and at the username step too', r.status === 409 && says(r, 'An account with this email already exists'), show(r));
  r = await post('/auth/google', { credential: googleToken(google('vic', { email_verified: false })) });
  check("a Google account whose email isn't verified is refused (401)", r.status === 401 && says(r, "email isn't verified"), show(r));
  const old = Math.floor(Date.now() / 1000) - 7200;
  r = await post('/auth/google', { credential: googleToken(google('old', { iat: old, exp: old + 3600 })) });
  check('an expired token is refused (401)', r.status === 401 && says(r, 'Google sign-in failed'), show(r));
  r = await post('/auth/google', { credential: googleToken(google('other', { aud: 'someone-elses-app.apps.googleusercontent.com' })) });
  check('a token made for another app is refused (401)', r.status === 401, show(r));
  const forged = googleToken(google('forged'));
  r = await post('/auth/google', { credential: `${forged.split('.').slice(0, 2).join('.')}.${Buffer.from('not a real signature').toString('base64url')}` });
  check('a token with a forged signature is refused (401)', r.status === 401, show(r));
  r = await post('/auth/google/signup', { credential: googleToken(google('nouser')) });
  check('signing up without a username is refused', r.status === 400 && says(r, 'Username is required'), show(r));
} finally {
  await db.end();
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
