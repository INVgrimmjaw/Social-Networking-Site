// API checks for anonymous stories, the public stories feed, cheers and the seeded stories,
// against the test backend (localhost:3999 -> throwaway PostgreSQL, seeded with seed:stories).
// Cheering itself is checked in cheers-api-test.
import { signUp } from '../harness/signup.mjs';
const B = 'http://localhost:3999/api';
let failures = 0;
let passes = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? '   ' + detail : ''}`);
  ok ? passes++ : failures++;
};
const section = (title) => console.log(`\n== ${title}`);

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
  return { cookie: cookieOf(r.res), userId: r.json.data.user.userId, username, realName };
}
const postBody = (extra) => ({
  companyName: `Quietwave ${run}`,
  role: 'Platform Engineer',
  hiringMethod: 'referral',
  searchStartDate: '2026-01-05',
  searchEndDate: '2026-03-20',
  otherDetails: { 'Interview rounds': '4' },
  ...extra,
});

const alice = await register('alicea', 'Alicia Secretname');
const bob = await register('bobb', 'Bob Reader');

section('Posting anonymously');
const named = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({}) });
const namedPost = named.json?.data?.post;
check('a normal post shows its author', named.status === 201 && namedPost?.author?.userId === alice.userId && namedPost?.isAnonymous === false, named.text.slice(0, 200));
check('posts have cheers (not likes)', namedPost?.cheers === 0 && !('likes' in (namedPost ?? {})), JSON.stringify(Object.keys(namedPost ?? {})));
const anon = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({ isAnonymous: true, role: 'Anonymous Platform Engineer' }) });
const anonPost = anon.json?.data?.post;
check('an anonymous post comes back with isAnonymous and no author', anon.status === 201 && anonPost?.isAnonymous === true && anonPost?.author === null, anon.text.slice(0, 200));
check("the response doesn't contain the author's id, name or username anywhere",
  !anon.text.includes(alice.userId) && !anon.text.includes(alice.username) && !anon.text.includes('Secretname'));
const badFlag = await call('POST', '/posts', { cookie: alice.cookie, body: postBody({ isAnonymous: 'yes' }) });
check(`isAnonymous that isn't true/false -> 400 ${JSON.stringify(badFlag.json?.errors)}`, badFlag.status === 400);

section('What other people see');
const feed = await call('GET', '/feed?limit=50', { cookie: bob.cookie });
const anonInFeed = feed.json?.data?.posts?.find((p) => p.postId === anonPost?.postId);
const namedInFeed = feed.json?.data?.posts?.find((p) => p.postId === namedPost?.postId);
check('in the feed the anonymous post has no author', anonInFeed && anonInFeed.author === null && anonInFeed.isAnonymous === true, JSON.stringify(anonInFeed?.author));
check('…while the normal post still shows Alicia', namedInFeed?.author?.realName === 'Alicia Secretname');
check("the feed never pairs Alicia's id with the anonymous post", !JSON.stringify(anonInFeed).includes(alice.userId));

const byAuthor = await call('GET', `/explore?q=${encodeURIComponent('Secretname')}&by=all`, { cookie: bob.cookie });
const authorIds = byAuthor.json?.data?.posts?.map((p) => p.postId) ?? [];
check("searching Alicia's name finds her normal post but not her anonymous one", authorIds.includes(namedPost?.postId) && !authorIds.includes(anonPost?.postId), JSON.stringify(authorIds));
const oldScope = await call('GET', `/explore?q=${encodeURIComponent('Secretname')}&by=user`, { cookie: bob.cookie });
const oldScopeIds = oldScope.json?.data?.posts?.map((p) => p.postId) ?? [];
check('an old or unknown "by" (a page from before a deploy) searches everything instead of failing, still without the anonymous post',
  oldScope.status === 200 && oldScopeIds.includes(namedPost?.postId) && !oldScopeIds.includes(anonPost?.postId), `${oldScope.status} ${JSON.stringify(oldScopeIds)}`);
const byUsername = await call('GET', `/explore?q=${alice.username}&by=all`, { cookie: bob.cookie });
check("searching her username everywhere doesn't reveal the anonymous post", !(byUsername.json?.data?.posts ?? []).some((p) => p.postId === anonPost?.postId));
const byContent = await call('GET', `/explore?q=${encodeURIComponent('Anonymous Platform')}&by=words`, { cookie: bob.cookie });
check('the anonymous post can still be found by what it says', (byContent.json?.data?.posts ?? []).some((p) => p.postId === anonPost?.postId && p.author === null));

section('The public stories feed (no login)');
const pub = await call('GET', '/feed/public?limit=50');
const pubPosts = pub.json?.data?.posts ?? [];
check('GET /api/feed/public works without logging in', pub.status === 200, String(pub.status));
check('it only has anonymous stories, none with an author', pubPosts.length > 0 && pubPosts.every((p) => p.isAnonymous === true && p.author === null), JSON.stringify(pubPosts.map((p) => p.isAnonymous)));
check("it includes Alicia's anonymous post and not her normal one", pubPosts.some((p) => p.postId === anonPost?.postId) && !pubPosts.some((p) => p.postId === namedPost?.postId));
check('no user ids, usernames or names anywhere in it', !pub.text.includes(alice.userId) && !pub.text.includes(alice.username) && !/"username"|"realName"|"userId"/.test(pub.text));
const seeded = pubPosts.filter((p) => ['Northwind Labs', 'Brightpath AI', 'Cloudnest', 'Pixelcraft Studio', 'Ledgerly', 'Medisync Health'].includes(p.content.company.name));
check('the 6 seeded stories are there, exactly once each (seeding twice replaced them)', seeded.length === 6 && new Set(seeded.map((p) => p.content.company.name)).size === 6, `${seeded.length} seeded`);
check('seeded stories start with 40-80 cheers (the counts in stories.ts)', seeded.every((p) => p.cheers >= 40 && p.cheers <= 80), JSON.stringify(seeded.map((p) => p.cheers)));
const longOnes = seeded.filter((p) => (p.content.story ?? '').split(/\s+/).filter(Boolean).length >= 400);
check('5 of the seeded stories have a long written story (400+ words, under 2000)', longOnes.length === 5 && longOnes.every((p) => p.content.story.split(/\s+/).length <= 2000), `${longOnes.length} long`);
check('the seeded "Other" story says what it was ("Design challenge")', seeded.some((p) => p.content.hiringMethod === 'other' && p.content.hiringMethodOther === 'Design challenge'));
const SEED_AUTHORS = ['rohan.verma', 'meera.iyer', 'daniel.brooks', 'sana.qureshi', 'kiran.rao', 'grace.thomas'];
const people = await Promise.all(SEED_AUTHORS.map((username) => call('GET', `/users?q=${username}`, { cookie: bob.cookie })));
check('the 6 made-up authors have accounts (one per story)',
  people.every((p, i) => (p.json?.data?.users ?? []).filter((u) => u.username === SEED_AUTHORS[i]).length === 1), people.map((p) => p.text.slice(0, 80)).join(' | '));
const logins = await Promise.all(SEED_AUTHORS.map((username) => call('POST', '/auth/login', { body: { username, password: 'supersecret1' } })));
check('nobody can log in as them (401 for each)', logins.every((l) => l.status === 401), logins.map((l) => l.status).join(' '));
const retired = await call('GET', '/users?q=inspyrex_stories', { cookie: bob.cookie });
check('seeding deleted the old example-stories account (inspyrex_stories)', retired.status === 200 && (retired.json?.data?.users ?? []).length === 0, retired.text.slice(0, 200));
check('posts have no saves any more', pubPosts.every((p) => !('saves' in p)), JSON.stringify(Object.keys(pubPosts[0] ?? {})));
const page1 = await call('GET', '/feed/public?limit=2');
const page2 = await call('GET', `/feed/public?limit=2&cursor=${page1.json?.data?.nextCursor}`);
const ids1 = page1.json?.data?.posts?.map((p) => p.postId) ?? [];
const ids2 = page2.json?.data?.posts?.map((p) => p.postId) ?? [];
check('it pages with nextCursor, newest first, without repeats', ids1.length === 2 && ids2.length === 2 && !ids2.some((id) => ids1.includes(id)), JSON.stringify([ids1, ids2]));
const badLimit = await call('GET', '/feed/public?limit=500');
check('limit is still checked (500 -> 400)', badLimit.status === 400);
const privateFeed = await call('GET', '/feed');
check('the full feed still needs a login (401)', privateFeed.status === 401);

console.log(`\n${passes} passed, ${failures} failed`);
process.exitCode = failures ? 1 : 0;
