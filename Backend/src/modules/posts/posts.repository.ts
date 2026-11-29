import { Prisma } from '../../generated/prisma/client';
import { db } from '../../prisma/db';
import type { PostSearchField, PostView, PostsRepository } from './posts.types';

// Everything a PostView needs, fetched in the same query as the post.
const postViewInclude = {
  author: { select: { userId: true, username: true, realName: true, userImageId: true } },
  content: { include: { company: { select: { companyId: true, name: true } } } },
} satisfies Prisma.PostInclude;

type PostRow = Prisma.PostGetPayload<{ include: typeof postViewInclude }>;

const toDateString = (date: Date) => date.toISOString().slice(0, 10);

const toPostView = ({ content, ...post }: PostRow): PostView => ({
  postId: post.postId,
  likes: post.likes,
  saves: post.saves,
  createdAt: post.createdAt,
  updatedAt: post.updatedAt,
  author: post.author,
  content: {
    contentId: content.contentId,
    company: content.company,
    role: content.role,
    hiringMethod: content.hiringMethod,
    appliedThrough: content.appliedThrough,
    searchStartDate: toDateString(content.searchStartDate),
    searchEndDate: toDateString(content.searchEndDate),
    otherDetails: content.otherDetails as Record<string, unknown>,
  },
});

// In LIKE patterns % and _ are wildcards and \ escapes them. Escaping them means a search for "50%" finds "50%".
const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

// For each part of a post a search can look in: SQL that is true when that part contains `pattern`, in any case.
// The table names are the aliases from the query in search(): p = Post, c = Content, co = Company, u = User.
const fieldContains: Record<PostSearchField, (pattern: string) => Prisma.Sql> = {
  company: (pattern) => Prisma.sql`co."name" ILIKE ${pattern}`,
  author: (pattern) => Prisma.sql`(u."username" ILIKE ${pattern} OR u."realName" ILIKE ${pattern})`,
  content: (pattern) => Prisma.sql`(
    c."role" ILIKE ${pattern}
    OR c."hiringMethod" ILIKE ${pattern}
    OR c."appliedThrough" ILIKE ${pattern}
    OR EXISTS (SELECT 1 FROM jsonb_each_text(c."otherDetails") AS detail WHERE detail.value ILIKE ${pattern})
  )`,
};

// The only file in the posts module that talks to the database.
export const postsRepository: PostsRepository = {
  async create({ authorId, companyId, searchStartDate, searchEndDate, otherDetails, ...fields }) {
    // Creates the content and the post that points to it in one query.
    const row = await db.post.create({
      data: {
        author: { connect: { userId: authorId } },
        content: {
          create: {
            ...fields,
            company: { connect: { companyId } },
            searchStartDate: new Date(searchStartDate),
            searchEndDate: new Date(searchEndDate),
            otherDetails: otherDetails as Prisma.InputJsonObject,
          },
        },
      },
      include: postViewInclude,
    });
    return toPostView(row);
  },

  async listNewest({ limit, cursor }) {
    // Fetching one extra row tells us whether another page exists.
    const rows = await db.post.findMany({
      orderBy: [{ createdAt: 'desc' }, { postId: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { postId: cursor }, skip: 1 } : {}),
      include: postViewInclude,
    });
    const page = rows.slice(0, limit);
    return {
      posts: page.map(toPostView),
      nextCursor: rows.length > limit ? page[page.length - 1]!.postId : null,
    };
  },

  async search({ words, fields, limit, cursor }) {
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
    const rows = await db.post.findMany({ where: { postId: { in: ids } }, include: postViewInclude });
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
};
