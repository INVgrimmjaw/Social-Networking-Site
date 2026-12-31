import { z } from 'zod';
import { COMMENT_MAX_LENGTH, COMMENT_PAGE } from './comments.options';

const postId = z.uuid('postId must be the ID of a post');

// POST /api/comments: the post and what the comment says, trimmed.
export const createCommentSchema = z.object({
  postId,
  body: z
    .string({ error: 'Write a comment first' })
    .trim()
    .min(1, 'Write a comment first')
    .max(COMMENT_MAX_LENGTH, `A comment can be at most ${COMMENT_MAX_LENGTH} characters`),
});

// GET /api/comments?postId=…&limit=…&cursor=…: a post's comments, newest first.
export const commentListSchema = z.object({
  postId,
  limit: z.coerce
    .number({ error: 'limit must be a number' })
    .int('limit must be a whole number')
    .min(1, `limit must be between 1 and ${COMMENT_PAGE.max}`)
    .max(COMMENT_PAGE.max, `limit must be between 1 and ${COMMENT_PAGE.max}`)
    .default(COMMENT_PAGE.size),
  cursor: z.uuid('cursor must be the nextCursor value from the previous page').optional(),
});

export const commentParamsSchema = z.object({ commentId: z.uuid('commentId must be the ID of a comment') });

export type CreateCommentInput = z.output<typeof createCommentSchema>;
export type CommentListQuery = z.output<typeof commentListSchema>;
