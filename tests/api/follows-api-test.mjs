// End-to-end checks for follow requests (/api/follows), the messaging rule, and profiles (/api/users/:username,
// PATCH /api/users/me) against the backend on localhost:3999 (throwaway database).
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

async function register(user) {
  const r = await signUp(B, { password: 'supersecret1', ...user });
  if (r.status !== 201) throw new Error(`register failed ${show(r)}`);
  return { cookie: r.res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '), user: r.json.data.user };
}

const lena = await register({ username: 'lena.k', email: 'lena@example.com', realName: 'Lena Kovac' });
const marco = await register({ username: 'marco.p', email: 'marco@example.com', realName: 'Marco Pinto' });
const sana = await register({ username: 'sana.r', email: 'sana@example.com', realName: 'Sana Rafi' });
const tom = await register({ username: 'tom.w', email: 'tom@example.com', realName: 'Tom Walsh' });
const id = (who) => who.user.userId;

const notifications = async (who) => (await call('GET', '/notifications?limit=50', undefined, who.cookie)).json.data.notifications;
const unreadCount = async (who) => (await call('GET', '/notifications/unread', undefined, who.cookie)).json.data.unreadCount;
const profile = async (viewer, username) => (await call('GET', `/users/${username}`, undefined, viewer.cookie)).json?.data?.user;
const requestsOf = async (who) => (await call('GET', '/follows/requests', undefined, who.cookie)).json.data.requests;
const followRequestsFrom = (list, requester) => list.filter((n) => n.type === 'follow_request' && n.subjectId === id(requester));

// ---------- Asking to follow
let r = await call('POST', `/follows/${id(marco)}`);
check('following needs login', r.status === 401, show(r));
r = await call('GET', '/follows/requests');
check('the request list needs login', r.status === 401, show(r));
r = await call('POST', '/follows/not-a-user-id', undefined, lena.cookie);
check('a malformed user ID -> 400', r.status === 400, show(r));
r = await call('POST', `/follows/${id(lena)}`, undefined, lena.cookie);
check("you can't follow yourself -> 400", r.status === 400 && r.json.message === "You can't follow yourself", show(r));
r = await call('POST', '/follows/00000000-0000-4000-8000-000000000000', undefined, lena.cookie);
check('following someone who does not exist -> 404', r.status === 404 && r.json.message === 'User not found', show(r));

r = await call('POST', `/follows/${id(marco)}`, undefined, lena.cookie);
check('Lena asks to follow Marco: the state is "requested"', r.status === 200 && r.json.data.state === 'requested', show(r));
r = await call('POST', `/follows/${id(marco)}`, undefined, lena.cookie);
check('asking again changes nothing', r.status === 200 && r.json.data.state === 'requested', show(r));

let marcoNotes = await notifications(marco);
let asks = followRequestsFrom(marcoNotes, lena);
check('Marco gets one "follow_request" notification (not two)', asks.length === 1, JSON.stringify(marcoNotes));
check('...from Lena, unread', asks[0]?.actor?.username === 'lena.k' && asks[0]?.read === false, JSON.stringify(asks[0]));
check('the notification shows no email', asks[0] && !('email' in asks[0].actor), JSON.stringify(asks[0]));

let list = await requestsOf(marco);
check("Marco's waiting requests: Lena", list.length === 1 && list[0].requester.username === 'lena.k' && list[0].requester.realName === 'Lena Kovac' && !!list[0].requestedAt, JSON.stringify(list));
check('the request shows no email', list[0] && !('email' in list[0].requester), JSON.stringify(list));
check('Lena has no waiting requests', (await requestsOf(lena)).length === 0);

let p = await profile(lena, 'marco.p');
check("Lena sees Marco's profile: request sent, can't message yet, no followers", p.follow.you === 'requested' && p.follow.them === 'none' && p.canMessage === false && p.followers === 0, JSON.stringify(p));
p = await profile(marco, 'lena.k');
check("Marco sees Lena's profile: she asked to follow him", p.follow.you === 'none' && p.follow.them === 'requested', JSON.stringify(p));

// ---------- Messaging needs an accepted follow
r = await call('POST', '/chat/conversations', { userId: id(marco) }, lena.cookie);
check('Lena cannot start a chat with Marco before he accepts -> 403', r.status === 403 && r.json.message.startsWith('You can only message people you follow'), show(r));
r = await call('GET', '/users?q=marco', undefined, lena.cookie);
check('people search says Lena cannot message Marco yet', r.json.data.users.find((u) => u.username === 'marco.p')?.canMessage === false, show(r));

// ---------- Deny
const unreadBeforeDeny = await unreadCount(marco);
r = await call('POST', `/follows/requests/${id(lena)}/deny`, undefined, marco.cookie);
check('Marco denies the request', r.status === 200, show(r));
check('the request is gone from his list', (await requestsOf(marco)).length === 0);
check('his notification about it is marked read', (await unreadCount(marco)) === unreadBeforeDeny - 1 && followRequestsFrom(await notifications(marco), lena).every((n) => n.read));
check('Lena is back to "not following"', (await profile(lena, 'marco.p')).follow.you === 'none');
check('Lena is not told she was denied', (await notifications(lena)).length === 0, JSON.stringify(await notifications(lena)));
r = await call('POST', `/follows/requests/${id(lena)}/deny`, undefined, marco.cookie);
check('denying again -> 404', r.status === 404 && r.json.message === 'Follow request not found', show(r));
r = await call('POST', `/follows/requests/${id(lena)}/accept`, undefined, marco.cookie);
check('accepting a request that is not there -> 404', r.status === 404, show(r));
r = await call('POST', '/follows/requests/nope/accept', undefined, marco.cookie);
check('a malformed requester ID -> 400', r.status === 400, show(r));

// ---------- Ask again, then accept
r = await call('POST', `/follows/${id(marco)}`, undefined, lena.cookie);
check('Lena can ask again after being denied', r.json.data.state === 'requested', show(r));
check('Marco gets a new unread notification for it', followRequestsFrom(await notifications(marco), lena).some((n) => !n.read));
r = await call('POST', `/follows/requests/${id(lena)}/accept`, undefined, marco.cookie);
check('Marco accepts', r.status === 200, show(r));
check("Marco's request notification is marked read", followRequestsFrom(await notifications(marco), lena).every((n) => n.read));
const lenaNotes = await notifications(lena);
check('Lena gets a "follow_accepted" notification from Marco', lenaNotes.length === 1 && lenaNotes[0].type === 'follow_accepted' && lenaNotes[0].actor.username === 'marco.p' && !lenaNotes[0].read, JSON.stringify(lenaNotes));
r = await call('POST', `/follows/requests/${id(lena)}/accept`, undefined, marco.cookie);
check('accepting twice -> 404 (nothing waiting)', r.status === 404, show(r));
r = await call('POST', `/follows/${id(marco)}`, undefined, lena.cookie);
check('following again now says "following", and Marco is not notified again', r.json.data.state === 'following' && followRequestsFrom(await notifications(marco), lena).length === 2, show(r));

p = await profile(lena, 'marco.p');
check('Lena now follows Marco and can message him', p.follow.you === 'following' && p.canMessage === true && p.followers === 1 && p.following === 0, JSON.stringify(p));
p = await profile(marco, 'lena.k');
check("Marco doesn't follow Lena back, so he can't message her", p.follow.you === 'none' && p.follow.them === 'following' && p.canMessage === false && p.following === 1, JSON.stringify(p));
r = await call('GET', '/users?q=marco', undefined, lena.cookie);
check('people search now says Lena can message Marco', r.json.data.users.find((u) => u.username === 'marco.p')?.canMessage === true, show(r));

// ---------- Chatting: only the one who follows can send
r = await call('POST', '/chat/conversations', { userId: id(marco) }, lena.cookie);
check('Lena starts a chat with Marco', (r.status === 200 || r.status === 201) && r.json.data.conversation.canSend === true, show(r));
const chatId = r.json.data.conversation.conversationId;
r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: 'Hi Marco! Loved your story.' }, lena.cookie);
check('Lena sends a message', r.status === 201, show(r));
r = await call('GET', '/chat/conversations', undefined, marco.cookie);
check("Marco has the chat, but can't send in it (he doesn't follow Lena)", r.json.data.conversations.length === 1 && r.json.data.conversations[0].canSend === false, show(r));
r = await call('GET', `/chat/conversations/${chatId}`, undefined, marco.cookie);
check('...the single chat says so too', r.json.data.conversation.canSend === false, show(r));
r = await call('GET', `/chat/conversations/${chatId}/messages`, undefined, marco.cookie);
check('...but he can read it', r.status === 200 && r.json.data.messages.some((m) => m.body === 'Hi Marco! Loved your story.'), show(r));
r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: 'Thanks!' }, marco.cookie);
check('Marco replying -> 403', r.status === 403, show(r));
r = await call('POST', '/chat/conversations', { userId: id(lena) }, marco.cookie);
check('Marco starting a chat with Lena -> 403', r.status === 403, show(r));

await call('POST', `/follows/${id(lena)}`, undefined, marco.cookie);
await call('POST', `/follows/requests/${id(marco)}/accept`, undefined, lena.cookie);
r = await call('GET', `/chat/conversations/${chatId}`, undefined, marco.cookie);
check('once Lena accepts Marco, he can send too', r.json.data.conversation.canSend === true, show(r));
r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: 'Thanks!' }, marco.cookie);
check('Marco replies', r.status === 201, show(r));

// ---------- Unfollow
r = await call('DELETE', `/follows/${id(marco)}`, undefined, lena.cookie);
check('Lena unfollows Marco', r.status === 200 && r.json.data.state === 'none', show(r));
r = await call('GET', `/chat/conversations/${chatId}`, undefined, lena.cookie);
check("now Lena can't send in the chat", r.json.data.conversation.canSend === false, show(r));
r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: 'one more' }, lena.cookie);
check('...and sending -> 403', r.status === 403, show(r));
r = await call('GET', `/chat/conversations/${chatId}/messages`, undefined, lena.cookie);
check('...but the chat is still there to read', r.status === 200 && r.json.data.messages.length === 2, show(r));
r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: 'Still here!' }, marco.cookie);
check('Marco still follows Lena, so he can still send', r.status === 201, show(r));
p = await profile(marco, 'marco.p');
check("Marco's followers drop to 0", p.followers === 0 && p.following === 1, JSON.stringify(p));
r = await call('DELETE', `/follows/${id(sana)}`, undefined, lena.cookie);
check('unfollowing someone you never followed is fine', r.status === 200 && r.json.data.state === 'none', show(r));

// ---------- Taking back a request
const tomUnread = await unreadCount(tom);
await call('POST', `/follows/${id(tom)}`, undefined, lena.cookie);
await wait(20);
await call('POST', `/follows/${id(tom)}`, undefined, sana.cookie);
list = await requestsOf(tom);
check('requests are newest first', list.map((x) => x.requester.username).join() === 'sana.r,lena.k', JSON.stringify(list));
check('Tom has 2 new unread notifications', (await unreadCount(tom)) === tomUnread + 2);
r = await call('DELETE', `/follows/${id(tom)}`, undefined, sana.cookie);
check('Sana takes back her request', r.status === 200 && r.json.data.state === 'none', show(r));
check("it leaves Tom's list", (await requestsOf(tom)).map((x) => x.requester.username).join() === 'lena.k');
check('and its notification is marked read', (await unreadCount(tom)) === tomUnread + 1 && followRequestsFrom(await notifications(tom), sana).every((n) => n.read));
r = await call('POST', `/follows/requests/${id(sana)}/accept`, undefined, tom.cookie);
check('accepting a request that was taken back -> 404', r.status === 404, show(r));
p = await profile(tom, 'tom.w');
check('pending requests do not count as followers', p.followers === 0, JSON.stringify(p));

// ---------- Profiles
r = await call('GET', '/users/marco.p');
check('profiles need login', r.status === 401, show(r));
r = await call('GET', '/users/marco.p', undefined, sana.cookie);
const m = r.json?.data?.user;
check('a profile has the name, username, photo, about, location, join date and counts', r.status === 200 &&
  m.userId === id(marco) && m.username === 'marco.p' && m.realName === 'Marco Pinto' && m.userImageId === null &&
  m.about === null && m.location === null && !Number.isNaN(Date.parse(m.joinedAt)) && m.followers === 0 && m.following === 1, show(r));
check('...and how the viewer relates to them', m.isYou === false && m.follow.you === 'none' && m.follow.them === 'none' && m.canMessage === false, show(r));
check('...and no email or password', !('email' in m) && !('password' in m), show(r));
r = await call('GET', '/users/MARCO.P', undefined, sana.cookie);
check('usernames are not case-sensitive', r.status === 200 && r.json.data.user.username === 'marco.p', show(r));
r = await call('GET', '/users/no_such_person', undefined, sana.cookie);
check('a username nobody has -> 404', r.status === 404 && r.json.message === 'User not found', show(r));
r = await call('GET', `/users/${encodeURIComponent('bad name!')}`, undefined, sana.cookie);
check('something that cannot be a username -> 400', r.status === 400, show(r));
p = await profile(lena, 'lena.k');
check('your own profile: isYou, and no follow or message buttons apply', p.isYou === true && p.canMessage === false && p.follow.you === 'none' && p.follow.them === 'none', JSON.stringify(p));

// ---------- Editing your profile
r = await call('PATCH', '/users/me', { about: 'hi' });
check('editing needs login', r.status === 401, show(r));
r = await call('PATCH', '/users/me', {}, lena.cookie);
check('nothing to change -> 400', r.status === 400, show(r));
r = await call('PATCH', '/users/me', { username: 'taken.over' }, lena.cookie);
check('the username cannot be changed here (ignored, so nothing to change -> 400)', r.status === 400, show(r));
r = await call('PATCH', '/users/me', { realName: '   ' }, lena.cookie);
check('a blank name -> 400 "Name is required"', r.status === 400 && JSON.stringify(r.json).includes('Name is required'), show(r));
r = await call('PATCH', '/users/me', { realName: 'x'.repeat(51) }, lena.cookie);
check('a name over 50 characters -> 400', r.status === 400, show(r));
r = await call('PATCH', '/users/me', { about: 'x'.repeat(501) }, lena.cookie);
check('an about over 500 characters -> 400', r.status === 400 && JSON.stringify(r.json).includes('500'), show(r));
r = await call('PATCH', '/users/me', { location: 'x'.repeat(101) }, lena.cookie);
check('a location over 100 characters -> 400', r.status === 400, show(r));
r = await call('PATCH', '/users/me', { about: 5 }, lena.cookie);
check('an about that is not text -> 400', r.status === 400, show(r));

const about = 'Dropped out, kept building.\nThree rejections later, I shipped my first app. <b>Still learning.</b>';
r = await call('PATCH', '/users/me', { realName: '  Lena Kovač ', about: `  ${about}  `, location: ' Zagreb, Croatia ', username: 'taken.over' }, lena.cookie);
const edited = r.json?.data?.user;
check('Lena saves her name, about and location (trimmed)', r.status === 200 && edited.realName === 'Lena Kovač' && edited.about === about && edited.location === 'Zagreb, Croatia', show(r));
check('...the response is her updated profile', edited?.isYou === true && edited?.username === 'lena.k', show(r));
check('...and her username did not change', (await call('GET', '/users/taken.over', undefined, lena.cookie)).status === 404);
r = await call('PATCH', '/users/me', { about: 'x'.repeat(500) }, lena.cookie);
check('exactly 500 characters is fine', r.status === 200 && r.json.data.user.about.length === 500, show(r));
await call('PATCH', '/users/me', { about }, lena.cookie);
p = await profile(marco, 'lena.k');
check('others see the new about and location; HTML stays plain text', p.about === about && p.location === 'Zagreb, Croatia' && p.realName === 'Lena Kovač', JSON.stringify(p));
r = await call('GET', '/auth/me', undefined, lena.cookie);
check('her account (/auth/me) has the new name and location', r.json.data.user.realName === 'Lena Kovač' && r.json.data.user.location === 'Zagreb, Croatia', show(r));
r = await call('PATCH', '/users/me', { about: '   ' }, lena.cookie);
check('a blank about removes it; the location stays', r.status === 200 && r.json.data.user.about === null && r.json.data.user.location === 'Zagreb, Croatia', show(r));
r = await call('PATCH', '/users/me', { location: null }, lena.cookie);
check('location null removes it', r.status === 200 && r.json.data.user.location === null, show(r));
r = await call('GET', '/users?q=kovač', undefined, marco.cookie);
check('people search finds her by the new name', r.json.data.users.some((u) => u.username === 'lena.k'), show(r));

// ---------- Profile photo is still set through /users/me/image (tested in the images suite); the profile shows it
r = await call('GET', '/users/lena.k', undefined, marco.cookie);
check('profile has a userImageId field for the photo', 'userImageId' in r.json.data.user, show(r));

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
