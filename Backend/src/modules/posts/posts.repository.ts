import type { Prisma } from '../../generated/prisma/client';
import { db } from '../../prisma/db';
import type { PostView, PostsRepository } from './posts.types';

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
};
