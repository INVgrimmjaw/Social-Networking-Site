import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { createPost } from './posts.service';
import { createPostSchema } from './posts.validators';

// POST /api/posts: shares a hiring experience. The body fields are defined in posts.validators.ts.
export const create = async (req: Request, res: Response) => {
  const post = await createPost(req.user!.userId, parseInput(createPostSchema, req.body));
  res.status(201).json(new ApiResponse(201, { post }, 'Post created'));
};
