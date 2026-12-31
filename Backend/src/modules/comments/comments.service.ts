import { ApiError } from '../../shared/http/ApiError';
import { commentsRepository } from './comments.repository';
import type { CommentLikeResult, CommentPage, CommentView } from './comments.types';
import type { CommentListQuery, CreateCommentInput } from './comments.validators';

// Comments on posts: anyone logged in can write one or like one. There are no replies.

// Adds a comment to a post, as the logged-in user.
export const addComment = async (authorId: string, { postId, body }: CreateCommentInput): Promise<CommentView> => {
  const comment = await commentsRepository.create({ postId, authorId, body });
  if (!comment) throw new ApiError(404, 'Post not found');
  return comment;
};

// A post's comments, newest first, a page at a time. An unknown post simply has none.
export const listComments = (viewerId: string, { postId, limit, cursor }: CommentListQuery): Promise<CommentPage> =>
  commentsRepository.listForPost({ postId, viewerId, limit, cursor });

// Likes a comment (liked: true), once per user, or takes the like back (false). Again changes nothing.
export const setCommentLike = async (userId: string, commentId: string, liked: boolean): Promise<CommentLikeResult> => {
  const result = await commentsRepository.setLike(userId, commentId, liked);
  if (!result) throw new ApiError(404, 'Comment not found');
  return result;
};
