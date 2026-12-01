// Puts the example stories from stories.ts into the database, all anonymous.
// Run it from Backend/ with `npm run seed:stories`. Running it again replaces the example stories
// with what stories.ts says now; nobody else's posts are touched.
import { findOrCreateCompany } from '../../modules/companies';
import { buildSearchText } from '../../modules/posts';
import { db } from '../db';
import { SEED_AUTHOR, SEED_STORIES } from './stories';

const HOUR_MS = 3_600_000;

// Makes sure the example-stories account exists, deletes its old stories, then adds every story in
// stories.ts, dated postedHoursAgo hours back so they appear in a natural order.
async function seedStories() {
  // No password and no Google ID, so nobody can log in as this account.
  const author = await db.user.upsert({
    where: { username: SEED_AUTHOR.username },
    update: {},
    create: { ...SEED_AUTHOR, password: null },
  });

  // Start over: deleting a post's content deletes the post with it.
  const { count: removed } = await db.content.deleteMany({ where: { post: { is: { authorId: author.userId } } } });

  const now = Date.now();
  for (const story of SEED_STORIES) {
    const company = await findOrCreateCompany(story.companyName);
    await db.post.create({
      data: {
        author: { connect: { userId: author.userId } },
        isAnonymous: true,
        cheers: story.cheers,
        createdAt: new Date(now - story.postedHoursAgo * HOUR_MS),
        content: {
          create: {
            company: { connect: { companyId: company.companyId } },
            role: story.role,
            hiringMethod: story.hiringMethod,
            hiringMethodOther: story.hiringMethodOther ?? null,
            story: story.story ?? null,
            searchText: buildSearchText({
              role: story.role,
              hiringMethod: story.hiringMethod,
              hiringMethodOther: story.hiringMethodOther ?? null,
              story: story.story ?? null,
              otherDetails: story.otherDetails,
            }),
            searchStartDate: new Date(story.searchStartDate),
            searchEndDate: new Date(story.searchEndDate),
            otherDetails: story.otherDetails,
          },
        },
      },
    });
  }

  console.log(`Seeded ${SEED_STORIES.length} anonymous stories (replaced ${removed}).`);
}

seedStories()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
