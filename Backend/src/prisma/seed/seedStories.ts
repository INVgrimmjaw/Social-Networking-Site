// Puts the example stories from stories.ts into the database, all anonymous, each under its made-up author.
// Run it from Backend/ with `npm run seed:stories`. Running it again replaces the example stories with what
// stories.ts says now (so their cheers start over from the counts there); nobody else's posts are touched.
import { Prisma } from '../../generated/prisma/client';
import { findOrCreateCompany } from '../../modules/companies';
import { buildSearchText } from '../../modules/posts';
import { db } from '../db';
import { RETIRED_SEED_AUTHORS, SEED_STORIES, type SeedAuthor } from './stories';

const HOUR_MS = 3_600_000;

// Matches only an account this script made: the same username and email, and no way to log in. A real
// person who happens to have one of these usernames or emails is never touched.
const seedAccount = ({ username, email }: Pick<SeedAuthor, 'username' | 'email'>) =>
  ({ username, email, password: null, googleId: null }) satisfies Prisma.UserWhereInput;

// Deletes the author's posts. A post goes with its content, but not the other way round, so delete the content.
const deleteStoriesBy = async (author: Pick<SeedAuthor, 'username' | 'email'>) =>
  (await db.content.deleteMany({ where: { post: { is: { author: { is: seedAccount(author) } } } } })).count;

// The made-up author's account, created the first time. No password and no Google ID: nobody can log in as it.
async function findOrCreateAuthor(author: SeedAuthor) {
  const existing = await db.user.findFirst({ where: seedAccount(author), select: { userId: true } });
  if (existing) return db.user.update({ where: existing, data: { realName: author.realName }, select: { userId: true } });
  try {
    return await db.user.create({ data: { ...author, password: null }, select: { userId: true } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new Error(`@${author.username} or ${author.email} already belongs to another account. Change this author in stories.ts.`);
    }
    throw error;
  }
}

// Removes the retired accounts; makes sure every author in stories.ts exists and deletes their old stories;
// then adds every story, dated postedHoursAgo hours back so they appear in a natural order.
async function seedStories() {
  let removed = 0;
  for (const author of RETIRED_SEED_AUTHORS) {
    removed += await deleteStoriesBy(author);
    await db.user.deleteMany({ where: seedAccount(author) });
  }

  // userId by username. All the old stories go before any are added, so an author can have several.
  const authorIds = new Map<string, string>();
  for (const { author } of SEED_STORIES) {
    if (authorIds.has(author.username)) continue;
    authorIds.set(author.username, (await findOrCreateAuthor(author)).userId);
    removed += await deleteStoriesBy(author);
  }

  const now = Date.now();
  for (const story of SEED_STORIES) {
    const company = await findOrCreateCompany(story.companyName);
    await db.post.create({
      data: {
        author: { connect: { userId: authorIds.get(story.author.username)! } },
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

  console.log(`Seeded ${SEED_STORIES.length} anonymous stories by made-up authors (replaced ${removed}).`);
}

seedStories()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
