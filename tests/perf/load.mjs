// Load test against the test backend (BASE, default http://localhost:3999/api) after seed-volume.mjs:
// logs in as 100 different users, then hits each endpoint with CONCURRENCY requests in flight for SECONDS,
// each request as a random one of those users. Prints p50 / p95 / p99 latency and throughput.
const BASE = process.env.BASE ?? 'http://localhost:3999/api';
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 50);
const SECONDS = Number(process.env.SECONDS ?? 6);
const ONLY = process.env.ONLY;

const users = [];
for (let i = 1; i <= 100; i++) {
  const username = `user${String(i * 7).padStart(4, '0')}`;
  const res = await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password: 'supersecret1' }) });
  if (!res.ok) throw new Error(`login ${username}: ${res.status} ${await res.text()}`);
  const json = await res.json();
  users.push({ username, userId: json.data.user.userId, cookie: res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') });
}
console.log(`logged in ${users.length} users\n`);
const pick = () => users[Math.floor(Math.random() * users.length)];

// One chat per test user, to read and write.
for (const u of users) {
  const r = await (await fetch(`${BASE}/chat/conversations`, { headers: { Cookie: u.cookie } })).json();
  u.chatId = r.data.conversations[0]?.conversationId;
  // A chat this user may send in (they follow the other person).
  u.sendChatId = r.data.conversations.find((c) => c.canSend)?.conversationId ?? u.chatId;
}

const cases = [
  ['GET  /auth/me', () => ['GET', '/auth/me']],
  ['GET  /feed', () => ['GET', '/feed?limit=20']],
  ['GET  /feed/public', () => ['GET', '/feed/public?limit=20']],
  ['GET  /explore (one word)', () => ['GET', '/explore?q=engineer&by=all']],
  ['GET  /explore (two words)', () => ['GET', `/explore?q=${encodeURIComponent('company 42 referral')}&by=all`]],
  ['GET  /explore (person)', () => ['GET', '/explore?q=person&by=user']],
  ['GET  /users?q= (people)', () => ['GET', '/users?q=person%2001']],
  ['GET  /users/:username', () => ['GET', `/users/user${String(1 + Math.floor(Math.random() * 1000)).padStart(4, '0')}`]],
  ['GET  /notifications', () => ['GET', '/notifications?limit=20']],
  ['GET  /notifications/unread', () => ['GET', '/notifications/unread']],
  ['GET  /chat/unread', () => ['GET', '/chat/unread']],
  ['GET  /chat/conversations', () => ['GET', '/chat/conversations']],
  ['GET  /chat/.../messages', (u) => ['GET', `/chat/conversations/${u.chatId}/messages?limit=30`]],
  ['GET  /follows/requests', () => ['GET', '/follows/requests']],
  ['POST /chat/.../messages', (u) => ['POST', `/chat/conversations/${u.sendChatId}/messages`, { body: 'Load test hello' }]],
  ['POST /posts', () => ['POST', '/posts', { companyName: `Load Co ${Math.floor(Math.random() * 50)}`, role: 'Engineer', hiringMethod: 'referral', searchStartDate: '2025-01-01', searchEndDate: '2025-06-01', story: 'A short story for the load test.' }]],
];

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
const rows = [];
for (const [label, make] of cases) {
  if (ONLY && !label.includes(ONLY)) continue;
  const times = [];
  let errors = 0;
  let lastError = '';
  const end = Date.now() + SECONDS * 1000;
  const worker = async () => {
    while (Date.now() < end) {
      const u = pick();
      const [method, path, body] = make(u);
      const start = performance.now();
      try {
        const res = await fetch(BASE + path, { method, headers: { Cookie: u.cookie, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
        await res.arrayBuffer();
        if (!res.ok) { errors++; lastError = `${res.status}`; }
      } catch (e) { errors++; lastError = e.message; }
      times.push(performance.now() - start);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  times.sort((a, b) => a - b);
  const row = { label, n: times.length, rps: Math.round(times.length / SECONDS), p50: pct(times, 50), p95: pct(times, 95), p99: pct(times, 99), errors, lastError };
  rows.push(row);
  console.log(`${label.padEnd(28)} ${String(row.rps).padStart(5)} req/s   p50 ${row.p50.toFixed(0).padStart(5)} ms   p95 ${row.p95.toFixed(0).padStart(5)} ms   p99 ${row.p99.toFixed(0).padStart(5)} ms${errors ? `   errors ${errors} (${lastError})` : ''}`);
}
