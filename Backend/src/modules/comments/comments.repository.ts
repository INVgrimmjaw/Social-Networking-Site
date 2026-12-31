import { Prisma } from '../../generated/prisma/client';
import { db } from '../../prisma/db';
import type { CommentLikeResult, CommentsRepository, CommentView } from './comments.types';

// Everything a CommentView needs, fetched with the comment. Only the viewer's own like is fetched.
const commentInclude = (viewerId: string) =>
  ({
    author: { select: { userId: true, username: true, realName: true, userImageId: true } },
    likedBy: { where: { userId: viewerId }, select: { userId: true } },
  }) satisfies Prisma.CommentInclude;

type CommentRow = Prisma.CommentGetPayload<{ include: ReturnType<typeof commentInclude> }>;

const toCommentView = ({ likedBy, authorId: _authorId, ...comment }: CommentRow): CommentView => ({
  ...comment,
  likedByYou: likedBy.length > 0,
});

// A reference to a row that doesn't exist (the post or comment): P2003, a foreign key failure.
const isMissingParent = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003';

// The only file in the comments module that talks to the database.
export const commentsRepository: CommentsRepository = {
  async create({ postId, authorId, body }) {
    try {
      const comment = await db.comment.create({ data: { postId, authorId, body }, include: commentInclude(authorId) });
      return toCommentView(comment);
    } catch (error) {
      if (isMissingParent(error)) return null;
      throw error;
    }
  },

  async listForPost({ postId, viewerId, limit, cursor }) {
    // Fetching one extra row tells us whether another page exists.
    const rows = await db.comment.findMany({
      where: { postId },
      orderBy: [{ createdAt: 'desc' }, { commentId: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { commentId: cursor }, skip: 1 } : {}),
      include: commentInclude(viewerId),
    });
    const page = rows.slice(0, limit);
    return { comments: page.map(toCommentView), nextCursor: rows.length > limit ? page[page.length - 1]!.commentId : null };
  },

  async findPostForNotice(postId) {
    const post = await db.post.findUnique({ where: { postId }, select: { authorId: true, content: { select: { role: true } } } });
    return post && { authorId: post.authorId, role: post.content.role };
  },

  async deleteOwn(commentId, authorId) {
    const { count } = await db.comment.deleteMany({ where: { commentId, authorId } });
    if (count === 1) return 'deleted';
    return (await db.comment.count({ where: { commentId } })) > 0 ? 'not_yours' : 'missing';
  },

  // The same steps as cheering a post: the like row and the count change together, and the count is changed in
  // SQL so two likes at once can't both read the old number.
  async setLike(userId, commentId, liked) {
    try {
      return await db.$transaction(async (tx): Promise<CommentLikeResult | null> => {
        const { count: changed } = liked
          ? // skipDuplicates: a second like, even one arriving at the same moment, adds no row.
            await tx.commentLike.createMany({ data: [{ userId, commentId }], skipDuplicates: true })
          : await tx.commentLike.deleteMany({ where: { userId, commentId } });
        if (!changed) {
          const comment = await tx.comment.findUnique({ where: { commentId }, select: { likes: true } });
          return comment && { likes: comment.likes, likedByYou: liked };
        }
        const [comment] = await tx.$queryRaw<{ likes: number }[]>`
          UPDATE "Comment" SET "likes" = "likes" + ${liked ? 1 : -1} WHERE "commentId" = ${commentId} RETURNING "likes"`;
        return comment ? { likes: comment.likes, likedByYou: liked } : null;
      });
    } catch (error) {
      if (isMissingParent(error)) return null;
      throw error;
    }
  },
};
