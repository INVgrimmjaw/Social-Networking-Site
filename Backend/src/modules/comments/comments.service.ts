import { ApiError } from '../../shared/http/ApiError';
import { notify } from '../notifications';
import { NOTIFICATION_PREVIEW_LENGTH } from './comments.options';
import { commentsRepository } from './comments.repository';
import type { CommentLikeResult, CommentPage, CommentView } from './comments.types';
import type { CommentListQuery, CreateCommentInput } from './comments.validators';

// Comments on posts: anyone logged in can write one, like one, and delete their own. There are no replies.

// The start of a comment for its notification, cut at a whole character (Array.from keeps emoji intact).
const previewOf = (body: string) => {
  const characters = Array.from(body);
  return characters.length > NOTIFICATION_PREVIEW_LENGTH
    ? `${characters.slice(0, NOTIFICATION_PREVIEW_LENGTH - 1).join('')}…`
    : body;
};

// Adds a comment to a post, as the logged-in user, and tells the post's author (not when they comment on their own).
export const addComment = async (authorId: string, { postId, body }: CreateCommentInput): Promise<CommentView> => {
  const comment = await commentsRepository.create({ postId, authorId, body });
  if (!comment) throw new ApiError(404, 'Post not found');

  const post = await commentsRepository.findPostForNotice(postId);
  if (post) {
    await notify({
      recipientId: post.authorId,
      actorId: authorId,
      type: 'new_comment',
      subjectId: postId,
      data: { preview: previewOf(comment.body), role: post.role },
    });
  }
  return comment;
};

// A post's comments, newest first, a page at a time. An unknown post simply has none.
export const listComments = (viewerId: string, { postId, limit, cursor }: CommentListQuery): Promise<CommentPage> =>
  commentsRepository.listForPost({ postId, viewerId, limit, cursor });

// Deletes a comment, only by the person who wrote it. Its likes go with it.
export const deleteComment = async (userId: string, commentId: string): Promise<void> => {
  const result = await commentsRepository.deleteOwn(commentId, userId);
  if (result === 'missing') throw new ApiError(404, 'Comment not found');
  if (result === 'not_yours') throw new ApiError(403, 'You can only delete your own comments');
};

// Likes a comment (liked: true), once per user, or takes the like back (false). Again changes nothing.
export const setCommentLike = async (userId: string, commentId: string, liked: boolean): Promise<CommentLikeResult> => {
  const result = await commentsRepository.setLike(userId, commentId, liked);
  if (!result) throw new ApiError(404, 'Comment not found');
  return result;
};
