// API checks for the single hiring method: Applied through is gone, and "Other" needs "Please specify"
// (hiringMethodOther). Runs against the test backend on localhost:3999 (throwaway database).
import { signUp } from '../harness/signup.mjs';
const B = 'http://localhost:3999/api';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(method, path, body, cookie) {
  const res = await fetch(B + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null), res };
}

let failures = 0;
function check(label, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? '   ' + detail : ''}`);
  if (!ok) failures++;
}
const show = (r) => `${r.status} ${JSON.stringify(r.json)}`;

for (let i = 0; i < 60; i++) {
  try { await fetch(B + '/auth/providers'); break; } catch { await wait(500); }
}

const run = Date.now().toString(36).slice(-4);
const reg = await signUp(B, { username: `ivo.hm${run}`, email: `ivo.hm${run}@example.com`, realName: 'Ivo Hiring', password: 'supersecret1' });
if (reg.status !== 201) throw new Error(`register failed ${show(reg)}`);
const cookie = reg.res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');

const base = { companyName: `Tidewater ${run}`, role: 'Data Engineer', searchStartDate: '2025-10-01', searchEndDate: '2026-01-15' };
const create = (fields) => call('POST', '/posts', { ...base, ...fields }, cookie);
const says = (r, text) => JSON.stringify(r.json).includes(text);

// ---------- One hiring method, no Applied through
let r = await create({ hiringMethod: 'referral' });
const plain = r.json?.data?.post;
check('a post with a listed hiring method is created', r.status === 201, show(r));
check('...it has hiringMethodOther null and no appliedThrough', plain?.content.hiringMethodOther === null && !('appliedThrough' in (plain?.content ?? {})), show(r));
r = await create({ hiringMethod: 'referral', appliedThrough: 'linkedin' });
check('an old client still sending appliedThrough works; it is neither stored nor returned', r.status === 201 && !('appliedThrough' in r.json.data.post.content), show(r));
r = await create({ hiringMethod: 'linkedin' });
check('"linkedin" (an old Applied through choice) is not a hiring method -> 400', r.status === 400, show(r));
r = await create({});
check('the hiring method is still required -> 400', r.status === 400, show(r));

// ---------- "Other" needs "Please specify"
r = await create({ hiringMethod: 'other' });
check('"Other" without "Please specify" -> 400 "Please specify the hiring method"', r.status === 400 && says(r, 'Please specify the hiring method'), show(r));
r = await create({ hiringMethod: 'other', hiringMethodOther: '    ' });
check('"Other" with only spaces -> 400', r.status === 400 && says(r, 'Please specify the hiring method'), show(r));
r = await create({ hiringMethod: 'other', hiringMethodOther: 'x'.repeat(51) });
check('"Please specify" over 50 characters -> 400', r.status === 400 && says(r, '50 characters'), show(r));
r = await create({ hiringMethod: 'other', hiringMethodOther: 7 });
check('"Please specify" that is not text -> 400', r.status === 400, show(r));

r = await create({ hiringMethod: 'other', hiringMethodOther: '  Hackathon win  ' });
const other = r.json?.data?.post;
check('"Other" with "Hackathon win" is created, trimmed', r.status === 201 && other?.content.hiringMethod === 'other' && other?.content.hiringMethodOther === 'Hackathon win', show(r));
r = await create({ hiringMethod: 'other', hiringMethodOther: 'y'.repeat(50) });
check('exactly 50 characters is fine', r.status === 201 && r.json.data.post.content.hiringMethodOther.length === 50, show(r));
r = await create({ hiringMethod: 'off_campus', hiringMethodOther: `zebracorn${run} plan` });
check('"Please specify" sent with another hiring method is dropped', r.status === 201 && r.json.data.post.content.hiringMethodOther === null, show(r));

// ---------- Reading and searching
r = await call('GET', '/feed?limit=20', undefined, cookie);
const inFeed = r.json?.data?.posts?.find((p) => p.postId === other?.postId);
check('the feed returns the post with its words', inFeed?.content.hiringMethodOther === 'Hackathon win', show(r));
check('no post in the feed has appliedThrough', (r.json?.data?.posts ?? []).every((p) => !('appliedThrough' in p.content)));
r = await call('GET', `/explore?q=${encodeURIComponent(`hackathon tidewater ${run}`)}&by=all`, undefined, cookie);
check('Explore finds it by what was typed for "Other"', r.status === 200 && (r.json?.data?.posts ?? []).some((p) => p.postId === other?.postId), show(r));
r = await call('GET', `/explore?q=${encodeURIComponent(`zebracorn${run}`)}&by=words`, undefined, cookie);
check('...but not by words that were dropped', r.status === 200 && (r.json?.data?.posts ?? []).length === 0, show(r));

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
