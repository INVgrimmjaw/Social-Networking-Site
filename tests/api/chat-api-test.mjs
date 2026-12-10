// End-to-end checks for /api/users and /api/chat against the backend on localhost:3999 (fresh database).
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

const priya = await register({ username: 'priya.s', email: 'priya@example.com', realName: 'Priya Sharma' });
const rahul = await register({ username: 'rahul_dev', email: 'rahul@example.com', realName: 'Rahul Verma' });
const zoe = await register({ username: 'zoe.m', email: 'zoe@example.com', realName: 'Zoë Müller' });
const pct = await register({ username: 'fifty_pct', email: 'pct@example.com', realName: '100% Real' });
// Messaging needs an accepted follow; these tests are about chat, so everyone follows everyone.
await followEveryone();

// ---------- People search
let r = await call('GET', '/users?q=priya');
check('people search needs login', r.status === 401);
r = await call('GET', '/users?q=', undefined, priya.cookie);
check('people search: empty q -> 400', r.status === 400);
r = await call('GET', '/users?q=ra', undefined, priya.cookie);
check('people search "ra" finds Rahul', r.status === 200 && r.json.data.users.some((u) => u.username === 'rahul_dev'), show(r));
r = await call('GET', '/users?q=PRIYA', undefined, priya.cookie);
check('people search never returns yourself', r.status === 200 && r.json.data.users.length === 0, show(r));
r = await call('GET', '/users?q=@zoe', undefined, priya.cookie);
check('people search "@zoe" finds zoe.m', r.json.data.users.map((u) => u.username).join() === 'zoe.m', show(r));
r = await call('GET', '/users?q=müller', undefined, priya.cookie);
check('people search is case-insensitive for non-English letters', r.json.data.users.length === 1, show(r));
r = await call('GET', '/users?q=rahul', undefined, priya.cookie);
check('people search shows no email', r.json.data.users[0] && !('email' in r.json.data.users[0]), show(r));
r = await call('GET', '/users?q=%25', undefined, priya.cookie);
check('people search "%" matches only a literal %', r.json.data.users.map((u) => u.username).join() === 'fifty_pct', show(r));
r = await call('GET', '/users?q=_', undefined, priya.cookie);
check('people search "_" matches only a literal _', r.json.data.users.map((u) => u.username).sort().join() === 'fifty_pct,rahul_dev', show(r));

// ---------- Starting a chat
r = await call('POST', '/chat/conversations', { userId: rahul.user.userId });
check('start chat needs login', r.status === 401);
r = await call('POST', '/chat/conversations', { userId: 'nope' }, priya.cookie);
check('start chat: bad userId -> 400', r.status === 400, show(r));
r = await call('POST', '/chat/conversations', { userId: priya.user.userId }, priya.cookie);
check('start chat with yourself -> 400', r.status === 400, show(r));
r = await call('POST', '/chat/conversations', { userId: '00000000-0000-4000-8000-000000000000' }, priya.cookie);
check('start chat with unknown user -> 404', r.status === 404, show(r));

r = await call('POST', '/chat/conversations', { userId: rahul.user.userId }, priya.cookie);
check('priya starts a chat with rahul', r.status === 200 && r.json.data.conversation.otherUser.username === 'rahul_dev', show(r));
const chatId = r.json.data.conversation.conversationId;
check('new chat has no messages yet', r.json.data.conversation.lastMessage === null && r.json.data.conversation.unreadCount === 0);

r = await call('POST', '/chat/conversations', { userId: priya.user.userId }, rahul.cookie);
check('rahul opening a chat with priya gets the same chat', r.json.data.conversation.conversationId === chatId, show(r));
check('...and sees priya as the other person', r.json.data.conversation.otherUser.username === 'priya.s');

const both = await Promise.all([
  call('POST', '/chat/conversations', { userId: zoe.user.userId }, priya.cookie),
  call('POST', '/chat/conversations', { userId: priya.user.userId }, zoe.cookie),
]);
check('opening the same chat at the same moment gives one chat',
  both.every((x) => x.status === 200) && both[0].json.data.conversation.conversationId === both[1].json.data.conversation.conversationId,
  both.map(show).join(' | '));
const zoeChatId = both[0].json.data.conversation.conversationId;

const storm = await Promise.all(
  Array.from({ length: 8 }, (_, i) =>
    i % 2
      ? call('POST', '/chat/conversations', { userId: zoe.user.userId }, rahul.cookie)
      : call('POST', '/chat/conversations', { userId: rahul.user.userId }, zoe.cookie),
  ),
);
const stormIds = new Set(storm.map((x) => x.json?.data?.conversation?.conversationId));
check('8 opens at once from both sides: all succeed with one chat',
  storm.every((x) => x.status === 200) && stormIds.size === 1, storm.map((x) => x.status).join(','));

r = await call('GET', '/chat/conversations', undefined, priya.cookie);
check('chats without messages stay out of the list', r.status === 200 && r.json.data.conversations.length === 0, show(r));

// ---------- Messages
r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: '   ' }, priya.cookie);
check('blank message -> 400', r.status === 400, show(r));
r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: 'x'.repeat(2001) }, priya.cookie);
check('2001-character message -> 400', r.status === 400, show(r));
r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: 'x'.repeat(2000) }, priya.cookie);
check('2000-character message is fine', r.status === 201, show(r));
r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: 'hi' }, zoe.cookie);
check('someone outside the chat cannot send -> 404', r.status === 404, show(r));
r = await call('POST', `/chat/conversations/not-a-uuid/messages`, { body: 'hi' }, priya.cookie);
check('bad chat id -> 400', r.status === 400, show(r));

const sent = [];
for (let i = 1; i <= 7; i++) {
  const from = i % 2 ? rahul : priya;
  r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: `  message ${i}\nline two  ` }, from.cookie);
  sent.push(r.json?.data?.message);
  await wait(5);
}
check('messages are sent with 201', r.status === 201);
check('message text is trimmed but keeps inner new lines', sent[0].body === 'message 1\nline two', JSON.stringify(sent[0].body));

r = await call('GET', `/chat/conversations/${chatId}/messages`, undefined, zoe.cookie);
check('someone outside the chat cannot read -> 404', r.status === 404, show(r));
r = await call('GET', `/chat/conversations/${chatId}`, undefined, zoe.cookie);
check('someone outside the chat cannot open it -> 404', r.status === 404, show(r));

r = await call('GET', `/chat/conversations/${chatId}/messages?limit=3`, undefined, priya.cookie);
const bodies = (x) => x.json.data.messages.map((m) => m.body.split('\n')[0]);
check('newest page: last 3, oldest first', bodies(r).join() === 'message 5,message 6,message 7' && r.json.data.hasMore === true, show(r));
r = await call('GET', `/chat/conversations/${chatId}/messages?limit=3&before=${sent[4].messageId}`, undefined, priya.cookie);
check('before: the 3 older ones', bodies(r).join() === 'message 2,message 3,message 4' && r.json.data.hasMore === true, show(r));
r = await call('GET', `/chat/conversations/${chatId}/messages?limit=3&before=${sent[1].messageId}`, undefined, priya.cookie);
check('before: reaches the start', r.json.data.messages.length === 2 && r.json.data.hasMore === false, show(r));
r = await call('GET', `/chat/conversations/${chatId}/messages?limit=3&after=${sent[2].messageId}`, undefined, priya.cookie);
check('after: the next 3 newer ones', bodies(r).join() === 'message 4,message 5,message 6' && r.json.data.hasMore === true, show(r));
r = await call('GET', `/chat/conversations/${chatId}/messages?after=${sent[6].messageId}`, undefined, priya.cookie);
check('after the newest: nothing new', r.json.data.messages.length === 0 && r.json.data.hasMore === false, show(r));
r = await call('GET', `/chat/conversations/${chatId}/messages?after=${sent[1].messageId}&before=${sent[3].messageId}`, undefined, priya.cookie);
check('before and after together -> 400', r.status === 400, show(r));
r = await call('GET', `/chat/conversations/${chatId}/messages?limit=101`, undefined, priya.cookie);
check('limit 101 -> 400', r.status === 400, show(r));

// ---------- Chat list and unread counts
// Order: 2000-char (priya), 1 rahul, 2 priya, 3 rahul, 4 priya, 5 rahul, 6 priya, 7 rahul.
r = await call('GET', '/chat/conversations', undefined, priya.cookie);
let c = r.json.data.conversations;
check('priya now has the chat in her list', c.length === 1 && c[0].conversationId === chatId, show(r));
check('list shows the last message', c[0].lastMessage.body.startsWith('message 7'));
check('priya has 1 unread (rahul\'s message 7 came after her reply)', c[0].unreadCount === 1, JSON.stringify(c[0]));
r = await call('GET', '/chat/conversations', undefined, rahul.cookie);
check('rahul has 0 unread (he sent the last message)', r.json.data.conversations[0].unreadCount === 0, show(r));

r = await call('GET', '/chat/unread', undefined, priya.cookie);
check('priya: 1 chat with unread messages', r.json.data.unreadConversations === 1, show(r));

r = await call('POST', `/chat/conversations/${chatId}/read`, { messageId: sent[6].messageId }, zoe.cookie);
check('someone outside the chat cannot mark it read -> 404', r.status === 404, show(r));
r = await call('POST', `/chat/conversations/${chatId}/read`, { messageId: '00000000-0000-4000-8000-000000000000' }, priya.cookie);
check('mark read with a message from nowhere -> 404', r.status === 404, show(r));
r = await call('POST', `/chat/conversations/${chatId}/read`, { messageId: sent[6].messageId }, priya.cookie);
check('priya marks the chat read', r.status === 200, show(r));
r = await call('GET', '/chat/unread', undefined, priya.cookie);
check('priya: 0 unread now', r.json.data.unreadConversations === 0, show(r));
r = await call('POST', `/chat/conversations/${chatId}/read`, { messageId: sent[0].messageId }, priya.cookie);
r = await call('GET', '/chat/unread', undefined, priya.cookie);
check('marking an older message read does not make newer ones unread again', r.json.data.unreadConversations === 0, show(r));

// Zoe sends priya three messages: two unread chats would be... one chat with 3 unread.
for (const text of ['hey', 'are you there?', 'ping']) {
  await call('POST', `/chat/conversations/${zoeChatId}/messages`, { body: text }, zoe.cookie);
  await wait(5);
}
r = await call('GET', '/chat/conversations', undefined, priya.cookie);
c = r.json.data.conversations;
check('newest chat first', c.map((x) => x.otherUser.username).join() === 'zoe.m,rahul_dev', show(r));
check('zoe chat shows 3 unread', c[0].unreadCount === 3, JSON.stringify(c[0]));
r = await call('GET', `/chat/conversations/${zoeChatId}`, undefined, priya.cookie);
check('single chat also has the unread count', r.json.data.conversation.unreadCount === 3, show(r));
await call('POST', `/chat/conversations/${chatId}/messages`, { body: 'one more' }, rahul.cookie);
r = await call('GET', '/chat/unread', undefined, priya.cookie);
check('two chats with unread messages', r.json.data.unreadConversations === 2, show(r));
r = await call('GET', '/chat/conversations', undefined, priya.cookie);
check('rahul chat moves to the top after his new message', r.json.data.conversations[0].otherUser.username === 'rahul_dev', show(r));

// ---------- Injection-looking text is stored and returned as plain text
const nasty = `'); DROP TABLE "Message"; -- <script>alert(1)</script>`;
r = await call('POST', `/chat/conversations/${chatId}/messages`, { body: nasty }, priya.cookie);
check('message with SQL and HTML is stored as text', r.status === 201 && r.json.data.message.body === nasty, show(r));
r = await call('GET', `/chat/conversations/${chatId}/messages?limit=1`, undefined, rahul.cookie);
check('...and comes back unchanged', r.json.data.messages[0].body === nasty, show(r));

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exitCode = failures ? 1 : 0;
