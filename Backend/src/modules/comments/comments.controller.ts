import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { addComment, deleteComment, listComments, setCommentLike } from './comments.service';
import { commentListSchema, commentParamsSchema, createCommentSchema } from './comments.validators';

// GET /api/comments?postId=…&limit=20&cursor=…: a post's comments, newest first.
export const list = async (req: Request, res: Response) => {
  const page = await listComments(req.user!.userId, parseInput(commentListSchema, req.query));
  res.status(200).json(new ApiResponse(200, page));
};

// POST /api/comments { postId, body }: comments on the post.
export const create = async (req: Request, res: Response) => {
  const comment = await addComment(req.user!.userId, parseInput(createCommentSchema, req.body));
  res.status(201).json(new ApiResponse(201, { comment }, 'Comment added'));
};

const commentIdOf = (req: Request) => parseInput(commentParamsSchema, req.params).commentId;

// DELETE /api/comments/:commentId: deletes the user's own comment.
export const remove = async (req: Request, res: Response) => {
  await deleteComment(req.user!.userId, commentIdOf(req));
  res.status(200).json(new ApiResponse(200, null, 'Comment deleted'));
};

// POST /api/comments/:commentId/like: likes the comment. Once per user; again changes nothing.
export const like = async (req: Request, res: Response) => {
  res.status(200).json(new ApiResponse(200, await setCommentLike(req.user!.userId, commentIdOf(req), true), 'Liked'));
};

// DELETE /api/comments/:commentId/like: takes the like back.
export const unlike = async (req: Request, res: Response) => {
  res.status(200).json(new ApiResponse(200, await setCommentLike(req.user!.userId, commentIdOf(req), false), 'Like removed'));
};
