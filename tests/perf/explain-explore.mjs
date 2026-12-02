// EXPLAIN ANALYZE of the Explore search SQL (same shape as posts.repository.ts search) on the throwaway database.
import pg from 'pg';
const client = new pg.Client({ connectionString: 'postgresql://postgres:postgres@localhost:54329/chattest' });
await client.connect();
const words = (process.argv[2] ?? 'company 42 referral').split(' ');
const params = words.map((w) => `%${w}%`);
const field = (i) => `(
  co."name" ILIKE $${i}
  OR (NOT p."isAnonymous" AND (u."username" ILIKE $${i} OR u."realName" ILIKE $${i}))
  OR (c."role" ILIKE $${i} OR c."hiringMethod" ILIKE $${i} OR c."hiringMethodOther" ILIKE $${i} OR c."story" ILIKE $${i}
      OR EXISTS (SELECT 1 FROM jsonb_each_text(c."otherDetails") AS detail WHERE detail.value ILIKE $${i})))`;
const sql = `EXPLAIN (ANALYZE, BUFFERS) SELECT p."postId" FROM "Post" p
  JOIN "Content" c ON c."contentId" = p."contentId"
  JOIN "Company" co ON co."companyId" = c."companyId"
  JOIN "User" u ON u."userId" = p."authorId"
  WHERE ${words.map((_, i) => field(i + 1)).join(' AND ')}
  ORDER BY p."createdAt" DESC, p."postId" DESC LIMIT 21`;
const r = await client.query(sql, params);
console.log(r.rows.map((row) => row['QUERY PLAN']).join('\n'));
await client.end();
