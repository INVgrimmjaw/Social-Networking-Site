// Signing up in the tests. The backend emails a code that has to be entered before the account exists;
// run-all.mjs points its email at .tmp/outbox (EMAIL_OUTBOX_DIR), where the newest email to each address is
// <address>.json. signUp reads the code from there and finishes the sign-up, like a person would.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const OUTBOX = join(import.meta.dirname, '..', '.tmp', 'outbox');

// The newest email to this address as the backend saved it ({ to, subject, text, replyTo? }), or null.
export function lastEmailTo(address) {
  try {
    return JSON.parse(readFileSync(join(OUTBOX, `${address.toLowerCase()}.json`), 'utf8'));
  } catch {
    return null;
  }
}

// The sign-up code in the newest email to this address (it's in the subject: "123456 is your InspyreX code").
export function signupCodeFor(address) {
  const code = /\b(\d{6})\b/.exec(lastEmailTo(address)?.subject ?? '')?.[1];
  if (!code) throw new Error(`No sign-up code was emailed to ${address}`);
  return code;
}

async function post(apiBase, path, body) {
  const res = await fetch(`${apiBase}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, res, headers: res.headers, json, text };
}

// Signs up with { username, email, realName, password }: the details, then the code from the email.
// Returns the last response, { status, res, headers, json, text }. On success that's 201 with the session
// cookies and json.data.user, as sign-up returned before codes existed; on a refusal it's that response.
export async function signUp(apiBase, details) {
  const started = await post(apiBase, '/auth/register', details);
  if (started.status !== 200) return started;
  return post(apiBase, '/auth/register/verify', { signupId: started.json.data.signupId, code: signupCodeFor(details.email) });
}
