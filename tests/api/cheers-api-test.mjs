// API checks for cheering (POST and DELETE /api/posts/:postId/cheer, logged-in users only) and cheeredByYou,
// against the test backend (localhost:3999 -> throwaway PostgreSQL, with the example stories seeded).
import { signUp } from '../harness/signup.mjs';
const B = 'http://localhost:3999/api';
let failures = 0;
let passes = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? '   ' + detail : ''}`);
  ok ? passes++ : failures++;
};
const section = (title) => console.log(`\n== ${title}`);
const show = (r) => `${r.status} ${r.text}`.slice(0, 300);

async function call(method, path, { body, cookie } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(B + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text, res };
}
const cookieOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const run = Date.now().toString(36).slice(-5);
async function register(name, realName) {
  const username = `${name}${run}`;
  const r = await signUp(B, { username, realName, email: `${username}@example.com`, password: 'supersecret1' });
  if (r.status !== 201) throw new Error(`register ${r.status} ${r.text}`);
  return { cookie: cookieOf(r.res), userId: r.json.data.user.userId, username };
}
const cheer = (postId, user) => call('POST', `/posts/${postId}/cheer`, { cookie: user?.cookie });
const uncheer = (postId, user) => call('DELETE', `/posts/${postId}/cheer`, { cookie: user?.cookie });
const result = (r) => r.json?.data ?? {};
// The post as it appears in someone's feed.
const inFeed = async (postId, user) => (await call('GET', '/feed?limit=50', { cookie: user.cookie })).json?.data?.posts?.find((p) => p.postId === postId);

const author = await register('cha', 'Cheer Author');
const fan = await register('chf', 'Cheer Fan');
const other = await register('cho', 'Cheer Other');

const created = await call('POST', '/posts', {
  cookie: author.cookie,
  body: { companyName: `Cheerful ${run}`, role: 'Support Engineer', hiringMethod: 'referral', searchStartDate: '2026-01-05', searchEndDate: '2026-03-20', isAnonymous: true },
});
const post = created.json?.data?.post;
if (!post) throw new Error(`creating the post failed: ${show(created)}`);
check('a new post starts with 0 cheers, not cheered by its author', post.cheers === 0 && post.cheeredByYou === false, JSON.stringify(post));

section('Login required');
let r = await cheer(post.postId);
check('cheering without logging in is refused (401)', r.status === 401, show(r));
r = await uncheer(post.postId);
check('…and so is taking a cheer back (401)', r.status === 401, show(r));
check('…and the count did not move', (await inFeed(post.postId, fan))?.cheers === 0);

section('Cheering');
r = await cheer(post.postId, fan);
check('a logged-in user cheers it: 200 with cheers 1 and cheeredByYou', r.status === 200 && result(r).cheers === 1 && result(r).cheeredByYou === true, show(r));
r = await cheer(post.postId, fan);
check('cheering again changes nothing (still 1)', r.status === 200 && result(r).cheers === 1 && result(r).cheeredByYou === true, show(r));
let seen = await inFeed(post.postId, fan);
check("in the fan's feed: 1 cheer, cheeredByYou true", seen?.cheers === 1 && seen?.cheeredByYou === true, JSON.stringify(seen));
check("a cheer isn't an edit: the post's updatedAt stays the same", seen?.updatedAt === post.updatedAt, `${post.updatedAt} -> ${seen?.updatedAt}`);
seen = await inFeed(post.postId, other);
check("in someone else's feed: 1 cheer, cheeredByYou false", seen?.cheers === 1 && seen?.cheeredByYou === false, JSON.stringify(seen));
const found = (await call('GET', `/explore?q=${encodeURIComponent(`Cheerful ${run}`)}&by=company`, { cookie: fan.cookie })).json?.data?.posts?.find((p) => p.postId === post.postId);
check('search results say cheeredByYou too', found?.cheers === 1 && found?.cheeredByYou === true, JSON.stringify(found));
const pub = (await call('GET', '/feed/public?limit=50', { cookie: fan.cookie })).json?.data?.posts?.find((p) => p.postId === post.postId);
check('the public stories feed shows the count, and cheeredByYou false (it has no viewer)', pub?.cheers === 1 && pub?.cheeredByYou === false, JSON.stringify(pub));
check("cheering an anonymous story doesn't reveal its author", !JSON.stringify(seen).includes(author.userId));

const many = await Promise.all(Array.from({ length: 6 }, () => cheer(post.postId, other)));
check('six cheers at the same moment from one user count once (2 in all)', many.every((m) => m.status === 200) && (await inFeed(post.postId, other))?.cheers === 2,
  many.map((m) => `${m.status}:${result(m).cheers}`).join(' '));

section('Taking it back');
r = await uncheer(post.postId, fan);
check('taking the cheer back: 200 with cheers 1 and cheeredByYou false', r.status === 200 && result(r).cheers === 1 && result(r).cheeredByYou === false, show(r));
r = await uncheer(post.postId, fan);
check('taking it back again changes nothing (still 1)', r.status === 200 && result(r).cheers === 1, show(r));
seen = await inFeed(post.postId, fan);
check("the fan's feed says they haven't cheered it", seen?.cheers === 1 && seen?.cheeredByYou === false, JSON.stringify(seen));
r = await cheer(post.postId, fan);
check('they can cheer it again later (2)', result(r).cheers === 2 && result(r).cheeredByYou === true, show(r));

section('Example stories');
const seeded = (await call('GET', '/feed/public?limit=50')).json?.data?.posts?.find((p) => p.content.company.name === 'Northwind Labs');
if (!seeded) throw new Error('the seeded Northwind Labs story is missing: run with the example stories seeded');
r = await cheer(seeded.postId, fan);
check(`cheering an example story adds to the count it started with (${seeded.cheers} -> ${seeded.cheers + 1})`, result(r).cheers === seeded.cheers + 1, show(r));
r = await uncheer(seeded.postId, fan);
check(`taking it back returns it to ${seeded.cheers}`, result(r).cheers === seeded.cheers, show(r));

section('Refused');
const missing = '00000000-0000-4000-8000-000000000000';
r = await cheer(missing, fan);
check('cheering a post that does not exist: 404 "Post not found"', r.status === 404 && r.text.includes('Post not found'), show(r));
r = await uncheer(missing, fan);
check('…and taking a cheer back from one: 404', r.status === 404 && r.text.includes('Post not found'), show(r));
r = await cheer('not-a-post-id', fan);
check('a postId that is not an ID: 400', r.status === 400 && r.text.includes('postId must be the ID of a post'), show(r));

console.log(`\n${passes} passed, ${failures} failed`);
process.exitCode = failures ? 1 : 0;
