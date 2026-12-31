import { Prisma } from '../../generated/prisma/client';
import { db } from '../../prisma/db';
import { buildSearchText } from './posts.search';
import type { CheerResult, PostSearchField, PostView, PostsRepository } from './posts.types';

// Everything a PostView needs, fetched in the same query as the post. viewerId is the logged-in user
// asking: their own Cheer on the post, if there is one, says they cheered it. With no viewer, none is fetched.
const postViewInclude = (viewerId: string | undefined) =>
  ({
    author: { select: { userId: true, username: true, realName: true, userImageId: true } },
    content: { include: { company: { select: { companyId: true, name: true } } } },
    images: { orderBy: { position: 'asc' }, select: { image: { select: { imageId: true, width: true, height: true } } } },
    cheeredBy: { where: { userId: viewerId ?? { in: [] } }, select: { userId: true } },
    _count: { select: { comments: true } },
  }) satisfies Prisma.PostInclude;

type PostRow = Prisma.PostGetPayload<{ include: ReturnType<typeof postViewInclude> }>;

const toDateString = (date: Date) => date.toISOString().slice(0, 10);

const toPostView = ({ content, ...post }: PostRow): PostView => ({
  postId: post.postId,
  cheers: post.cheers,
  cheeredByYou: post.cheeredBy.length > 0,
  commentCount: post._count.comments,
  createdAt: post.createdAt,
  updatedAt: post.updatedAt,
  isAnonymous: post.isAnonymous,
  author: post.isAnonymous ? null : post.author,
  content: {
    contentId: content.contentId,
    company: content.company,
    role: content.role,
    hiringMethod: content.hiringMethod,
    hiringMethodOther: content.hiringMethodOther,
    story: content.story,
    searchStartDate: toDateString(content.searchStartDate),
    searchEndDate: toDateString(content.searchEndDate),
    otherDetails: content.otherDetails as Record<string, unknown>,
  },
  images: post.images.map(({ image }) => image),
});

// In LIKE patterns % and _ are wildcards and \ escapes them. Escaping them means a search for "50%" finds "50%".
const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

// For each part of a post a search can look in: SQL that is true when that part contains `pattern`, in any case.
// The table names are the aliases from the query in search(): p = Post, c = Content, co = Company, u = User.
const fieldContains: Record<PostSearchField, (pattern: string) => Prisma.Sql> = {
  company: (pattern) => Prisma.sql`co."name" ILIKE ${pattern}`,
  // An anonymous post never matches its author's name, or searching a name would reveal their anonymous posts.
  author: (pattern) =>
    Prisma.sql`(NOT p."isAnonymous" AND (u."username" ILIKE ${pattern} OR u."realName" ILIKE ${pattern}))`,
  // The role, hiring method, "Please specify", story and detail values, prepared as one lowercase column
  // when the post was created (posts.search.ts), so a plain LIKE on a lowercase pattern is enough.
  content: (pattern) => Prisma.sql`c."searchText" LIKE ${pattern.toLowerCase()}`,
};

// The only file in the posts module that talks to the database.
export const postsRepository: PostsRepository = {
  async create({ authorId, companyId, searchStartDate, searchEndDate, otherDetails, imageIds, isAnonymous, ...fields }) {
    // Creates the content, the post that points to it and its images in one query.
    let postId: string;
    try {
      ({ postId } = await db.post.create({
        data: {
          author: { connect: { userId: authorId } },
          isAnonymous,
          content: {
            create: {
              ...fields,
              searchText: buildSearchText({ ...fields, otherDetails }),
              company: { connect: { companyId } },
              searchStartDate: new Date(searchStartDate),
              searchEndDate: new Date(searchEndDate),
              otherDetails: otherDetails as Prisma.InputJsonObject,
            },
          },
          // Plain imageIds rather than `connect`, so an image already in a post is always caught the
          // same way: by PostImage's unique imageId, even when two posts race for it.
          images: { create: imageIds.map((imageId, position) => ({ imageId, position })) },
        },
        select: { postId: true },
      }));
    } catch (error) {
      // Every other ID in the query is new, so a duplicate can only be an image that's already in a post.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
      throw error;
    }
    // Read back separately: including the images in the create makes Prisma's pg adapter overlap queries
    // on one connection, which pg 8 warns about and pg 9 will refuse.
    return toPostView(await db.post.findUniqueOrThrow({ where: { postId }, include: postViewInclude(authorId) }));
  },

  async listNewest({ limit, cursor, onlyAnonymous = false, viewerId }) {
    // Fetching one extra row tells us whether another page exists.
    const rows = await db.post.findMany({
      where: onlyAnonymous ? { isAnonymous: true } : undefined,
      orderBy: [{ createdAt: 'desc' }, { postId: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { postId: cursor }, skip: 1 } : {}),
      include: postViewInclude(viewerId),
    });
    const page = rows.slice(0, limit);
    return {
      posts: page.map(toPostView),
      nextCursor: rows.length > limit ? page[page.length - 1]!.postId : null,
    };
  },

  async search({ words, fields, limit, cursor, viewerId }) {
    // Prisma's query builder can't look inside every value of a JSON field (otherDetails), so the
    // matching is written in SQL. It finds one page of post IDs; the posts are then loaded the usual way.
    // If you rename a table or column in schema.prisma, rename it in this SQL too.
    const everyWordMatches = Prisma.join(
      words.map((word) => {
        const pattern = `%${escapeLike(word)}%`;
        return Prisma.sql`(${Prisma.join(fields.map((field) => fieldContains[field](pattern)), ' OR ')})`;
      }),
      ' AND ',
    );
    // Same order and paging as listNewest: newest first, continuing after the cursor's post.
    const afterCursor = cursor
      ? Prisma.sql`AND (p."createdAt", p."postId") < (SELECT "createdAt", "postId" FROM "Post" WHERE "postId" = ${cursor})`
      : Prisma.empty;

    // Fetching one extra row tells us whether another page exists.
    const matches = await db.$queryRaw<{ postId: string }[]>`
      SELECT p."postId"
      FROM "Post" p
      JOIN "Content" c ON c."contentId" = p."contentId"
      JOIN "Company" co ON co."companyId" = c."companyId"
      JOIN "User" u ON u."userId" = p."authorId"
      WHERE ${everyWordMatches} ${afterCursor}
      ORDER BY p."createdAt" DESC, p."postId" DESC
      LIMIT ${limit + 1}`;

    const ids = matches.slice(0, limit).map((match) => match.postId);
    const rows = await db.post.findMany({ where: { postId: { in: ids } }, include: postViewInclude(viewerId) });
    const rowsById = new Map(rows.map((row) => [row.postId, row]));
    return {
      // Put back in the search's order.
      posts: ids.flatMap((id) => {
        const row = rowsById.get(id);
        return row ? [toPostView(row)] : [];
      }),
      nextCursor: matches.length > limit ? ids[ids.length - 1]! : null,
    };
  },

  // The user's Cheer row and the post's count change together, in one transaction, so the count always
  // matches: it moves only when a row was really added or removed.
  async setCheer(userId, postId, cheered) {
    try {
      return await db.$transaction(async (tx): Promise<CheerResult | null> => {
        // skipDuplicates: a second cheer, even one arriving at the same moment, adds no row.
        const { count: changed } = cheered
          ? await tx.cheer.createMany({ data: [{ userId, postId }], skipDuplicates: true })
          : await tx.cheer.deleteMany({ where: { userId, postId } });
        if (!changed) {
          const post = await tx.post.findUnique({ where: { postId }, select: { cheers: true } });
          return post && { cheers: post.cheers, cheeredByYou: cheered };
        }
        // In SQL, because Prisma's update would also move the post's updatedAt, and a cheer isn't an edit.
        // If you rename the table or column in schema.prisma, rename them here too.
        const [post] = await tx.$queryRaw<{ cheers: number }[]>`
          UPDATE "Post" SET "cheers" = "cheers" + ${cheered ? 1 : -1} WHERE "postId" = ${postId} RETURNING "cheers"`;
        return post ? { cheers: post.cheers, cheeredByYou: cheered } : null;
      });
    } catch (error) {
      // A cheer for a post that doesn't exist: the new row has no post to point to.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') return null;
      throw error;
    }
  },
};
