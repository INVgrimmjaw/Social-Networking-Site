// API checks for the story section (content.story, up to 2000 words) against the test backend on localhost:3999.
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
const show = (r) => `${r.status} ${JSON.stringify(r.json)}`.slice(0, 400);
const says = (r, text) => JSON.stringify(r.json).includes(text);

for (let i = 0; i < 60; i++) {
  try { await fetch(B + '/auth/providers'); break; } catch { await wait(500); }
}

const run = Date.now().toString(36).slice(-4);
const reg = await signUp(B, { username: `sol.st${run}`, email: `sol.st${run}@example.com`, realName: 'Sol Story', password: 'supersecret1' });
if (reg.status !== 201) throw new Error(`register failed ${show(reg)}`);
const cookie = reg.res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');

const base = { companyName: `Tidewater ${run}`, role: 'Data Engineer', hiringMethod: 'referral', searchStartDate: '2025-10-01', searchEndDate: '2026-01-15' };
const create = (fields) => call('POST', '/posts', { ...base, ...fields }, cookie);
const words = (n) => Array.from({ length: n }, () => 'grit').join(' ');

let r = await create({});
check('a post without a story is fine; story is null', r.status === 201 && r.json.data.post.content.story === null, show(r));
r = await create({ story: '   \n  ' });
check('a blank story is stored as no story (null)', r.status === 201 && r.json.data.post.content.story === null, show(r));
const text = '  Two years of rejections.\n\nThen one cold email changed everything. <b>Not bold</b>  ';
r = await create({ story: text });
const withStory = r.json?.data?.post;
check('a story is saved trimmed, keeping its line breaks, as plain text', r.status === 201 && withStory.content.story === text.trim(), show(r));
r = await create({ story: words(2000) });
check('exactly 2000 words is fine', r.status === 201 && r.json.data.post.content.story.split(' ').length === 2000, String(r.status));
r = await create({ story: words(2001) });
check('2001 words -> 400 "at most 2000 words"', r.status === 400 && says(r, 'at most 2000 words'), show(r));
r = await create({ story: `${words(1999)}\n\n\t grit` });
check('words are counted across line breaks and tabs (2000 -> fine)', r.status === 201, show(r));
r = await create({ story: 'x'.repeat(20001) });
check('over 20,000 characters (one giant "word") -> 400', r.status === 400 && says(r, '20000 characters'), show(r));
r = await create({ story: 42 });
check('a story that is not text -> 400', r.status === 400, show(r));

r = await call('GET', '/feed?limit=10', undefined, cookie);
check('the feed returns the story', (r.json?.data?.posts ?? []).some((p) => p.postId === withStory?.postId && p.content.story === text.trim()));
r = await call('GET', `/explore?q=${encodeURIComponent(`cold email tidewater ${run}`)}&by=all`, undefined, cookie);
check('Explore finds a post by words in its story', (r.json?.data?.posts ?? []).some((p) => p.postId === withStory?.postId), show(r));

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
