// API checks for comments on posts (GET and POST /api/comments) and liking them (POST and DELETE
// /api/comments/:commentId/like), logged-in users only, against the test backend (localhost:3999 -> throwaway
// PostgreSQL).
import { signUp } from '../harness/signup.mjs';
const B = 'http://localhost:3999/api';
let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${!ok && detail ? '   ' + detail : ''}`);
  if (!ok) failures++;
};
const show = (r) => `${r.status} ${r.text}`.slice(0, 300);
const says = (r, text) => r.text.includes(text);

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

const ada = await register('ada.cm', 'Ada Comments');
const ben = await register('ben.cm', 'Ben Comments');
const created = await call('POST', '/posts', { cookie: ada.cookie, body: { companyName: `Tallow ${run}`, role: 'Support Engineer', hiringMethod: 'referral', searchStartDate: '2026-01-05', searchEndDate: '2026-03-20' } });
const postId = created.json?.data?.post?.postId;
if (!postId) throw new Error(`post ${show(created)}`);
check('a new post has 0 comments', created.json.data.post.commentCount === 0, show(created));
const list = (cookie, query = '') => call('GET', `/comments?postId=${postId}${query}`, { cookie });
const comment = (cookie, body) => call('POST', '/comments', { cookie, body: { postId, body } });
const likeOf = (commentId, cookie, on = true) => call(on ? 'POST' : 'DELETE', `/comments/${commentId}/like`, { cookie });
const countInFeed = async (cookie) => (await call('GET', '/feed?limit=50', { cookie })).json?.data?.posts?.find((p) => p.postId === postId)?.commentCount;

// ---------- Login required
let r = await list();
check('reading comments needs a login (401)', r.status === 401, show(r));
r = await call('POST', '/comments', { body: { postId, body: 'hello' } });
check('writing a comment needs a login (401)', r.status === 401, show(r));
r = await call('POST', `/comments/00000000-0000-4000-8000-000000000000/like`);
check('liking a comment needs a login (401)', r.status === 401, show(r));

// ---------- Writing
r = await comment(ben.cookie, '  Congratulations, this is so encouraging!\nThanks for sharing.  ');
const first = r.json?.data?.comment;
check('a logged-in user can comment: 201 with the comment, trimmed, line break kept',
  r.status === 201 && first?.body === 'Congratulations, this is so encouraging!\nThanks for sharing.' && first.postId === postId, show(r));
check('…shown with its author (name, username, photo) and no likes yet',
  first?.author?.userId === ben.userId && first.author.username === ben.username && first.author.realName === ben.realName && first.likes === 0 && first.likedByYou === false, JSON.stringify(first));
await new Promise((ok) => setTimeout(ok, 15));
r = await comment(ada.cookie, 'Thank you!');
const second = r.json?.data?.comment;
check('the post author can comment on their own post', r.status === 201, show(r));
check('the post now counts 2 comments in the feed', (await countInFeed(ben.cookie)) === 2);

r = await comment(ben.cookie, '   ');
check('a blank comment is refused', r.status === 400 && says(r, 'Write a comment first'), show(r));
r = await comment(ben.cookie, 'x'.repeat(1001));
check('more than 1000 characters is refused', r.status === 400 && says(r, 'A comment can be at most 1000 characters'), show(r));
r = await comment(ben.cookie, 'x'.repeat(1000));
check('exactly 1000 characters is fine', r.status === 201, show(r));
const longId = r.json?.data?.comment?.commentId;
r = await call('POST', '/comments', { cookie: ben.cookie, body: { postId: '00000000-0000-4000-8000-000000000000', body: 'hi' } });
check('commenting on a post that does not exist: 404', r.status === 404 && says(r, 'Post not found'), show(r));
r = await call('POST', '/comments', { cookie: ben.cookie, body: { postId: 'nope', body: 'hi' } });
check('a postId that is not an ID is refused (400)', r.status === 400, show(r));
r = await call('POST', '/comments', { cookie: ben.cookie, body: { postId, body: 'hi', parentId: first?.commentId } });
check('there are no replies: a parentId is ignored and the comment belongs to the post', r.status === 201 && !('parentId' in (r.json?.data?.comment ?? {})), show(r));

// ---------- Reading
r = await list(ada.cookie);
const ids = r.json?.data?.comments?.map((c) => c.commentId) ?? [];
check('the comments come back newest first', r.status === 200 && ids.length === 4 && ids.indexOf(second.commentId) < ids.indexOf(first.commentId) && ids[1] === longId, JSON.stringify(ids));
r = await list(ada.cookie, '&limit=2');
check('they come a page at a time, with a cursor for the next', r.json?.data?.comments?.length === 2 && typeof r.json.data.nextCursor === 'string', show(r));
const rest = await list(ada.cookie, `&limit=2&cursor=${r.json.data.nextCursor}`);
check('…and the next page continues where the first stopped, ending with no cursor',
  rest.json?.data?.comments?.length === 2 && rest.json.data.nextCursor === null && !rest.json.data.comments.some((c) => r.json.data.comments.some((d) => d.commentId === c.commentId)), show(rest));
r = await list(ada.cookie, '&limit=51');
check('asking for more than 50 at once is refused', r.status === 400, show(r));

// ---------- Liking
r = await likeOf(first.commentId, ada.cookie);
check('liking a comment: 200 with 1 like, liked by you', r.status === 200 && r.json?.data?.likes === 1 && r.json.data.likedByYou === true, show(r));
r = await likeOf(first.commentId, ada.cookie);
check('liking it again changes nothing (still 1)', r.status === 200 && r.json?.data?.likes === 1, show(r));
const both = await Promise.all(Array.from({ length: 6 }, () => likeOf(first.commentId, ben.cookie)));
r = await likeOf(first.commentId, ben.cookie);
check('six likes at the same moment from one person count once (2 in all)', both.every((x) => x.status === 200) && r.json?.data?.likes === 2, show(r));
const seen = (await list(ada.cookie)).json?.data?.comments?.find((c) => c.commentId === first.commentId);
const seenByOther = (await list((await register('cy.cm', 'Cy Comments')).cookie)).json?.data?.comments?.find((c) => c.commentId === first.commentId);
check('the list shows the likes, and likedByYou for each reader', seen?.likes === 2 && seen.likedByYou === true && seenByOther?.likes === 2 && seenByOther.likedByYou === false);
r = await likeOf(first.commentId, ada.cookie, false);
check('taking the like back: 1 like, not liked by you', r.status === 200 && r.json?.data?.likes === 1 && r.json.data.likedByYou === false, show(r));
r = await likeOf(first.commentId, ada.cookie, false);
check('taking it back again changes nothing', r.status === 200 && r.json?.data?.likes === 1, show(r));
r = await likeOf('00000000-0000-4000-8000-000000000000', ada.cookie);
check('liking a comment that does not exist: 404', r.status === 404 && says(r, 'Comment not found'), show(r));
r = await likeOf('nope', ada.cookie);
check('a commentId that is not an ID is refused (400)', r.status === 400, show(r));

// ---------- The story's author is told
const notices = async (user) => (await call('GET', '/notifications?limit=50', { cookie: user.cookie })).json?.data?.notifications ?? [];
let adaNotice = (await notices(ada)).find((n) => n.type === 'new_comment' && n.subjectId === postId);
check("the story's author gets one notification for comments on it, naming the latest commenter",
  !!adaNotice && adaNotice.actor?.userId === ben.userId && adaNotice.data?.role === 'Support Engineer', JSON.stringify(adaNotice));
check('…grouped: it counts the comments others left (Ben left 3)', adaNotice?.eventCount === 3, JSON.stringify(adaNotice));
check('…with a short preview of the newest one', adaNotice?.data?.preview === 'hi', JSON.stringify(adaNotice?.data));
check('commenting on your own story notifies nobody', !(await notices(ben)).some((n) => n.type === 'new_comment'));

// ---------- Deleting
r = await call('DELETE', `/comments/${first.commentId}`, { cookie: ada.cookie });
check("someone else's comment can't be deleted (403), not even by the story's author", r.status === 403 && says(r, 'You can only delete your own comments'), show(r));
r = await call('DELETE', `/comments/${first.commentId}`);
check('deleting needs a login (401)', r.status === 401, show(r));
const before = await countInFeed(ben.cookie);
r = await call('DELETE', `/comments/${first.commentId}`, { cookie: ben.cookie });
check('the writer can delete their own comment (200)', r.status === 200 && says(r, 'Comment deleted'), show(r));
check('…it is gone from the list, likes and all, and the count drops by one',
  !(await list(ada.cookie)).json?.data?.comments?.some((c) => c.commentId === first.commentId) && (await countInFeed(ben.cookie)) === before - 1);
r = await call('DELETE', `/comments/${first.commentId}`, { cookie: ben.cookie });
check('deleting it again: 404', r.status === 404 && says(r, 'Comment not found'), show(r));
r = await likeOf(first.commentId, ada.cookie);
check('a deleted comment can no longer be liked (404)', r.status === 404, show(r));

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
