// End-to-end checks for /api/notifications and how chat feeds it, against the backend on
// localhost:3999 (fresh real PostgreSQL). Run after chat-api-test.mjs: it registers its own users.
import { followEveryone } from '../harness/fixtures.mjs';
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
const ana = await register({ username: 'ana.n', email: 'ana@example.com', realName: 'Ana Nunes' });
const ben = await register({ username: 'ben.n', email: 'ben@example.com', realName: 'Ben Okafor' });
const cy = await register({ username: 'cy.n', email: 'cy@example.com', realName: 'Cy Tran' });
// Messaging needs an accepted follow; these tests are about notifications, so everyone follows everyone.
await followEveryone();

const notes = async (who, query = '') => (await call('GET', `/notifications${query}`, undefined, who.cookie)).json.data;
const unread = async (who) => (await call('GET', '/notifications/unread', undefined, who.cookie)).json.data.unreadCount;
const openChat = async (from, to) =>
  (await call('POST', '/chat/conversations', { userId: to.user.userId }, from.cookie)).json.data.conversation.conversationId;
const say = async (from, chatId, body) => {
  const r = await call('POST', `/chat/conversations/${chatId}/messages`, { body }, from.cookie);
  if (r.status !== 201) throw new Error(`send failed ${show(r)}`);
  await wait(5);
  return r.json.data.message;
};

// ---------- Access
let r = await call('GET', '/notifications');
check('notifications need login', r.status === 401);
r = await call('GET', '/notifications/unread');
check('unread count needs login', r.status === 401);
check('a new user has no notifications', (await notes(ana)).notifications.length === 0 && (await unread(ana)) === 0);

// ---------- A message creates one notification
const benChat = await openChat(ben, ana);
check('opening a chat alone notifies nobody', (await unread(ana)) === 0);
await say(ben, benChat, 'Hi Ana! Saw your post about Stripe.');
let list = (await notes(ana)).notifications;
check('Ben\'s message gives Ana one unread notification', list.length === 1 && (await unread(ana)) === 1, JSON.stringify(list));
const first = list[0];
check('it says who, what and where', first.type === 'new_message' && first.actor?.username === 'ben.n' && first.subjectId === benChat && first.read === false && first.eventCount === 1, JSON.stringify(first));
check('it carries a preview of the message', first.data.preview === 'Hi Ana! Saw your post about Stripe.', JSON.stringify(first.data));
check('it shows no private account details of the sender', !('email' in first.actor), JSON.stringify(first.actor));
check('the sender gets nothing about their own message', (await unread(ben)) === 0);

// ---------- More messages update the same notification while it's unread
await say(ben, benChat, 'Quick question about the interviews');
await say(ben, benChat, 'How many rounds were there?');
list = (await notes(ana)).notifications;
check('more messages update the one notification instead of adding more',
  list.length === 1 && list[0].notificationId === first.notificationId && list[0].eventCount === 3, JSON.stringify(list));
check('the preview becomes the newest message', list[0].data.preview === 'How many rounds were there?');
check('the unread count counts notifications, not messages', (await unread(ana)) === 1);

// ---------- Reading the chat clears it
const lastFromBen = (await call('GET', `/chat/conversations/${benChat}/messages?limit=1`, undefined, ana.cookie)).json.data.messages[0];
r = await call('POST', `/chat/conversations/${benChat}/read`, { messageId: lastFromBen.messageId }, ana.cookie);
check('Ana reads the chat', r.status === 200, show(r));
list = (await notes(ana)).notifications;
check('reading the chat marks its notification read', list[0].read === true && (await unread(ana)) === 0, JSON.stringify(list));

// ---------- After reading, the next message starts a new notification
await say(ben, benChat, 'Also, did you negotiate the offer?');
list = (await notes(ana)).notifications;
check('a message after reading starts a new notification', list.length === 2 && list[0].notificationId !== first.notificationId && list[0].eventCount === 1 && list[0].read === false, JSON.stringify(list));
check('the old one stays read underneath it', list[1].notificationId === first.notificationId && list[1].read === true);

// ---------- Replying clears your own notification about that chat
await say(ana, benChat, 'Yes! Happy to share.');
check('replying in the chat clears Ana\'s notification about it', (await unread(ana)) === 0);
check('...and gives Ben one about her reply', (await unread(ben)) === 1);

// ---------- Separate chats get separate notifications, newest first
const cyChat = await openChat(cy, ana);
await say(cy, cyChat, 'Hey Ana, are you hiring?');
await say(ben, benChat, 'Thanks!');
list = (await notes(ana)).notifications;
check('two chats, two unread notifications, newest first',
  (await unread(ana)) === 2 && list[0].actor.username === 'ben.n' && list[1].actor.username === 'cy.n', JSON.stringify(list.map((n) => [n.actor?.username, n.read])));

// ---------- Marking one read
r = await call('POST', `/notifications/${list[1].notificationId}/read`, undefined, ana.cookie);
check('Ana marks Cy\'s notification read', r.status === 200, show(r));
check('one unread left', (await unread(ana)) === 1);
r = await call('POST', `/notifications/${list[1].notificationId}/read`, undefined, ana.cookie);
check('marking it read again is fine', r.status === 200, show(r));
r = await call('POST', `/notifications/${list[0].notificationId}/read`, undefined, cy.cookie);
check('someone else cannot mark Ana\'s notification read -> 404', r.status === 404, show(r));
check('...and it stays unread', (await unread(ana)) === 1);
r = await call('POST', '/notifications/not-an-id/read', undefined, ana.cookie);
check('a malformed ID -> 400', r.status === 400, show(r));
r = await call('POST', '/notifications/00000000-0000-4000-8000-000000000000/read', undefined, ana.cookie);
check('an unknown ID -> 404', r.status === 404, show(r));

// ---------- Mark all read
await say(ana, cyChat, 'Not right now, sorry!'); // gives Cy an unread notification of his own
r = await call('POST', '/notifications/read-all', undefined, ana.cookie);
check('mark all read', r.status === 200 && (await unread(ana)) === 0, show(r));
check('every notification shows as read', (await notes(ana)).notifications.every((n) => n.read));
check('it only affected Ana: Cy still has his unread one', (await unread(cy)) === 1);

// ---------- Many messages at once still make one notification
const burst = await Promise.all(Array.from({ length: 8 }, (_, i) =>
  call('POST', `/chat/conversations/${cyChat}/messages`, { body: `burst ${i}` }, cy.cookie)));
check('8 messages sent at the same moment all succeed', burst.every((x) => x.status === 201), burst.map((x) => x.status).join(','));
list = (await notes(ana)).notifications.filter((n) => !n.read);
check('...and make exactly one unread notification counting all 8', list.length === 1 && list[0].eventCount === 8, JSON.stringify(list));

// ---------- Paging
const fans = [];
for (let i = 1; i <= 5; i++) {
  const fan = await register({ username: `fan${i}`, email: `fan${i}@example.com`, realName: `Fan Number${i}` });
  await followEveryone();
  const chatId = await openChat(fan, ana);
  await say(fan, chatId, `hello from fan ${i}`);
  fans.push(fan);
}
const all = (await notes(ana, '?limit=50')).notifications;
const seen = [];
let cursor = null;
let pages = 0;
do {
  const page = await notes(ana, `?limit=3${cursor ? `&cursor=${cursor}` : ''}`);
  seen.push(...page.notifications.map((n) => n.notificationId));
  cursor = page.nextCursor;
  pages++;
} while (cursor && pages < 20);
check('paging 3 at a time returns every notification once, in order',
  JSON.stringify(seen) === JSON.stringify(all.map((n) => n.notificationId)) && new Set(seen).size === seen.length, `${seen.length} vs ${all.length}`);
r = await call('GET', '/notifications?limit=51', undefined, ana.cookie);
check('limit 51 -> 400', r.status === 400, show(r));
r = await call('GET', '/notifications?cursor=abc', undefined, ana.cookie);
check('bad cursor -> 400', r.status === 400, show(r));

// ---------- A long message's preview is cut at a whole character
const longBody = '🙂'.repeat(150);
await say(ben, benChat, longBody);
const benNote = (await notes(ana)).notifications.find((n) => n.subjectId === benChat && !n.read);
const preview = benNote?.data.preview ?? '';
check('a long message is shortened to 140 characters ending in …', Array.from(preview).length === 140 && preview.endsWith('…') && !preview.includes('�'), `${Array.from(preview).length}`);

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
