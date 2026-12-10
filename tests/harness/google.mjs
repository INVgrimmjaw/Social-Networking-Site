// "Sign in with Google" in the tests, without Google: signs ID tokens like the ones Google's button gives the
// browser, with this run's private key (run-all.mjs makes the key pair and gives the test backend the public half
// as GOOGLE_TEST_SIGNING_KEY). The backend checks them exactly as it checks Google's, against that key instead.
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const privateKey = () => readFileSync(join(import.meta.dirname, '..', '.tmp', 'google-test-key.pem'), 'utf8');
const base64url = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');

// The Google client ID the backend expects tokens for (its GOOGLE_CLIENT_ID, from Backend/src/.env).
export async function googleClientId(apiBase) {
  const providers = await (await fetch(`${apiBase}/auth/providers`)).json();
  const clientId = providers?.data?.google?.clientId;
  if (!clientId) throw new Error('Google sign-in is off on the test backend: set GOOGLE_CLIENT_ID in Backend/src/.env');
  return clientId;
}

// An ID token for this Google account. `sub` is Google's permanent ID for it.
// Overrides change any claim, such as { email_verified: false } or an old exp, to test refusals.
export function googleToken({ clientId, sub, email, name, ...overrides }) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', kid: 'test', typ: 'JWT' };
  const claims = { iss: 'https://accounts.google.com', aud: clientId, sub, email, email_verified: true, name, iat: now, exp: now + 3600, ...overrides };
  const unsigned = `${base64url(header)}.${base64url(claims)}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(privateKey()).toString('base64url');
  return `${unsigned}.${signature}`;
}
