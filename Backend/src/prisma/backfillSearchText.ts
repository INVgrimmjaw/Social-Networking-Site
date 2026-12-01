// Fills in Content.searchText for posts created before it existed (it starts empty), using the same
// rule as new posts (modules/posts/posts.search.ts). Run once after deploying: `npm run db:backfill-search`.
// Safe to run again: it only touches posts whose searchText is still empty, a batch at a time.
import { buildSearchText } from '../modules/posts';
import { db } from './db';

const BATCH = 500;

// Goes through posts with empty search text, BATCH at a time, until none are left.
async function backfill() {
  let total = 0;
  for (;;) {
    const rows = await db.content.findMany({
      where: { searchText: '' },
      take: BATCH,
      select: { contentId: true, role: true, hiringMethod: true, hiringMethodOther: true, story: true, otherDetails: true },
    });
    if (rows.length === 0) break;
    await db.$transaction(
      rows.map(({ contentId, otherDetails, ...fields }) =>
        db.content.update({
          where: { contentId },
          data: { searchText: buildSearchText({ ...fields, otherDetails: otherDetails as Record<string, unknown> }) || ' ' },
        }),
      ),
    );
    total += rows.length;
    console.log(`  ${total} posts done`);
  }
  console.log(`Search text filled in for ${total} posts.`);
}

backfill()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
