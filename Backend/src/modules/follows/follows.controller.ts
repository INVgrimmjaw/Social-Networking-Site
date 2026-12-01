import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { acceptFollowRequest, denyFollowRequest, listFollowRequests, requestFollow, unfollow } from './follows.service';
import { followParamsSchema } from './follows.validators';

const userIdOf = (req: Request) => parseInput(followParamsSchema, req.params).userId;

// POST /api/follows/:userId: asks to follow that user. Responds with { state }: 'requested', or
// 'following' if they had already accepted.
export const follow = async (req: Request, res: Response) => {
  const state = await requestFollow(req.user!.userId, userIdOf(req));
  res.status(200).json(new ApiResponse(200, { state }, 'Follow request sent'));
};

// DELETE /api/follows/:userId: unfollows, or takes back a request.
export const remove = async (req: Request, res: Response) => {
  await unfollow(req.user!.userId, userIdOf(req));
  res.status(200).json(new ApiResponse(200, { state: 'none' }, 'Unfollowed'));
};

// GET /api/follows/requests: requests waiting for the user to accept or deny, newest first.
export const requests = async (req: Request, res: Response) => {
  const list = await listFollowRequests(req.user!.userId);
  res.status(200).json(new ApiResponse(200, { requests: list }));
};

// POST /api/follows/requests/:userId/accept
export const accept = async (req: Request, res: Response) => {
  await acceptFollowRequest(req.user!.userId, userIdOf(req));
  res.status(200).json(new ApiResponse(200, null, 'Follow request accepted'));
};

// POST /api/follows/requests/:userId/deny
export const deny = async (req: Request, res: Response) => {
  await denyFollowRequest(req.user!.userId, userIdOf(req));
  res.status(200).json(new ApiResponse(200, null, 'Follow request denied'));
};
