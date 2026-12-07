import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { createPost, setCheer } from './posts.service';
import { createPostSchema, postParamsSchema } from './posts.validators';

// POST /api/posts: shares a hiring experience. The body fields are defined in posts.validators.ts.
export const create = async (req: Request, res: Response) => {
  const post = await createPost(req.user!.userId, parseInput(createPostSchema, req.body));
  res.status(201).json(new ApiResponse(201, { post }, 'Post created'));
};

const postIdOf = (req: Request) => parseInput(postParamsSchema, req.params).postId;

// POST /api/posts/:postId/cheer: cheers the post. A user cheers a post once; again changes nothing.
export const cheer = async (req: Request, res: Response) => {
  const result = await setCheer(req.user!.userId, postIdOf(req), true);
  res.status(200).json(new ApiResponse(200, result, 'Cheered'));
};

// DELETE /api/posts/:postId/cheer: takes the user's cheer back.
export const uncheer = async (req: Request, res: Response) => {
  const result = await setCheer(req.user!.userId, postIdOf(req), false);
  res.status(200).json(new ApiResponse(200, result, 'Cheer removed'));
};
