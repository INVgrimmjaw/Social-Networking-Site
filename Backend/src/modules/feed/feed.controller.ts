import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { getFeed } from './feed.service';
import { feedQuerySchema } from './feed.validators';

// GET /api/feed?limit=20&cursor=<nextCursor from the previous page>
export const show = async (req: Request, res: Response) => {
  const feed = await getFeed(parseInput(feedQuerySchema, req.query));
  res.status(200).json(new ApiResponse(200, feed));
};
