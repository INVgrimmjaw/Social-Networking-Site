// Fills the THROWAWAY database (chattest on :54329) with launch-sized data, straight in SQL:
// 1,000 users, 200 companies, 6,000 posts (a third with long stories), ~35,000 follows,
// 3,000 chats with 60,000 messages, 20,000 notifications. Every user's password is "supersecret1".
import { createRequire } from 'node:module';
import pg from 'pg';

const require = createRequire(new URL('../../Backend/package.json', import.meta.url));
const bcrypt = require('bcrypt');
const hash = await bcrypt.hash('supersecret1', 10);

const client = new pg.Client({ connectionString: 'postgresql://postgres:postgres@localhost:54329/chattest' });
await client.connect();
const t0 = Date.now();
// md5 shaped into a valid version-4 UUID (the API checks IDs are real UUIDs).
await client.query("CREATE OR REPLACE FUNCTION v4(t text) RETURNS uuid AS $fn$ SELECT overlay(overlay(md5(t) placing '4' from 13) placing '8' from 17)::uuid $fn$ LANGUAGE sql IMMUTABLE");
const run = async (label, sql, params = []) => {
  const start = Date.now();
  const r = await client.query(sql, params);
  console.log(`${label.padEnd(28)} ${String(r.rowCount ?? '').padStart(7)} rows  ${Date.now() - start} ms`);
};
const uid = (expr) => `(v4('u' || (${expr}))::uuid)::text`;

const STORY = 'I applied to more companies than I can count and heard back from almost none. Every rejection taught me something, so I wrote it down, practised, and tried again. A friend referred me, the interviews finally clicked, and here I am. ';

await run('users', `
  INSERT INTO "User" ("userId", username, email, password, "realName", location, about, "createdAt", "updatedAt")
  SELECT ${uid('g')}, 'user' || lpad(g::text, 4, '0'), 'user' || g || '@example.com', $1,
         'Person ' || lpad(g::text, 4, '0'), CASE WHEN g % 3 = 0 THEN 'Pune, India' END,
         CASE WHEN g % 2 = 0 THEN 'Sharing my journey so the next person has an easier time.' END,
         now() - (g || ' hours')::interval, now()
  FROM generate_series(1, 1000) g`, [hash]);

await run('companies', `
  INSERT INTO "Company" ("companyId", name, "normalizedName")
  SELECT (v4('co' || g)::uuid)::text, 'Company ' || g, 'company ' || g FROM generate_series(1, 200) g`);

await run('contents', `
  INSERT INTO "Content" ("contentId", "companyId", "hiringMethod", "searchStartDate", "searchEndDate", role, story, "otherDetails")
  SELECT (v4('c' || g)::uuid)::text, (v4('co' || (1 + g % 200))::uuid)::text,
         (ARRAY['referral','campus_placement','off_campus','recruiter_reached_out','internship_conversion'])[1 + g % 5],
         DATE '2025-01-01' + (g % 200), DATE '2025-09-01' + (g % 120),
         (ARRAY['Software Engineer','Data Analyst','Product Designer','Backend Engineer','QA Engineer','ML Engineer'])[1 + g % 6],
         CASE WHEN g % 3 = 0 THEN repeat($1, 8) END,
         jsonb_build_object('Interview rounds', (1 + g % 6)::text, 'Applications sent', (20 + g % 300)::text)
  FROM generate_series(1, 6000) g`, [STORY]);

await run('posts', `
  INSERT INTO "Post" ("postId", "authorId", "contentId", "isAnonymous", cheers, "createdAt", "updatedAt")
  SELECT (v4('p' || g)::uuid)::text, ${uid('1 + g % 1000')}, (v4('c' || g)::uuid)::text,
         g % 7 = 0, g % 250, now() - (g || ' minutes')::interval, now()
  FROM generate_series(1, 6000) g`);

await run('follows (accepted)', `
  INSERT INTO "Follow" ("followerId", "followingId", status, "acceptedAt")
  SELECT ${uid('a')}, ${uid('1 + (a + k) % 1000')}, 'accepted', now()
  FROM generate_series(1, 1000) a, generate_series(1, 30) k`);

await run('follows (pending)', `
  INSERT INTO "Follow" ("followerId", "followingId", status)
  SELECT ${uid('a')}, ${uid('1 + (a + 500 + k) % 1000')}, 'pending'
  FROM generate_series(1, 1000) a, generate_series(1, 5) k ON CONFLICT DO NOTHING`);

await run('conversations', `
  INSERT INTO "Conversation" ("conversationId", "directKey", "lastMessageAt")
  SELECT (v4('cv' || a || ':' || k)::uuid)::text,
         least(${uid('a')}, ${uid('1 + (a + k) % 1000')}) || ':' || greatest(${uid('a')}, ${uid('1 + (a + k) % 1000')}),
         now() - (k || ' minutes')::interval
  FROM generate_series(1, 1000) a, generate_series(1, 3) k`);

await run('participants', `
  INSERT INTO "ConversationParticipant" ("conversationId", "userId", "lastReadAt")
  SELECT (v4('cv' || a || ':' || k)::uuid)::text, u, now() - interval '1 hour'
  FROM generate_series(1, 1000) a, generate_series(1, 3) k,
       LATERAL (VALUES (${uid('a')}), (${uid('1 + (a + k) % 1000')})) AS p(u)`);

await run('messages', `
  INSERT INTO "Message" ("messageId", "conversationId", "senderId", body, "createdAt")
  SELECT (v4('m' || a || ':' || k || ':' || n)::uuid)::text, (v4('cv' || a || ':' || k)::uuid)::text,
         CASE WHEN n % 2 = 0 THEN ${uid('a')} ELSE ${uid('1 + (a + k) % 1000')} END,
         'Message number ' || n || ' about interviews and offers.', now() - ((200 - n) || ' minutes')::interval
  FROM generate_series(1, 1000) a, generate_series(1, 3) k, generate_series(1, 20) n`);

await run('notifications', `
  INSERT INTO "Notification" ("notificationId", "recipientId", "actorId", type, "subjectId", data, "readAt", "occurredAt")
  SELECT (v4('n' || a || ':' || n)::uuid)::text, ${uid('a')}, ${uid('1 + (a + n) % 1000')}, 'follow_request', ${uid('1 + (a + n) % 1000')},
         '{}'::jsonb, CASE WHEN n > 5 THEN now() END, now() - (n || ' hours')::interval
  FROM generate_series(1, 1000) a, generate_series(1, 20) n`);

await run('ANALYZE', 'ANALYZE');
await client.end();
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
