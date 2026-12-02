// Test fixtures written straight into the throwaway database (chattest on :54329), skipping the API and the
// notifications it sends. For tests about something else that need people to follow each other, now that
// messaging requires an accepted follow. The follows suite tests the real request/accept flow through the API.
import pg from 'pg';

const URL = 'postgresql://postgres:postgres@localhost:54329/chattest';

// Every user in the database follows every other one (accepted). Safe to run again.
export async function followEveryone() {
  const client = new pg.Client({ connectionString: URL });
  await client.connect();
  try {
    await client.query(`
      INSERT INTO "Follow" ("followerId", "followingId", "status", "acceptedAt")
      SELECT a."userId", b."userId", 'accepted', now()
      FROM "User" a CROSS JOIN "User" b
      WHERE a."userId" <> b."userId"
      ON CONFLICT DO NOTHING`);
  } finally {
    await client.end();
  }
}
