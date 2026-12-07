import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { explorePosts } from './explore.service';
import { exploreQuerySchema } from './explore.validators';

// GET /api/explore?q=google backend&by=all&limit=20&cursor=<nextCursor from the previous page>
// `by` is one of SEARCH_SCOPES in explore.options.ts and defaults to all.
export const search = async (req: Request, res: Response) => {
  const results = await explorePosts(req.user!.userId, parseInput(exploreQuerySchema, req.query));
  res.status(200).json(new ApiResponse(200, results));
};
