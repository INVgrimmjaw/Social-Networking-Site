import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { removeProfileImage, searchPeople, setProfileImage } from './users.service';
import { peopleQuerySchema, profileImageSchema } from './users.validators';

// GET /api/users?q=priya: people to start a chat with. Never includes the user asking.
export const search = async (req: Request, res: Response) => {
  const users = await searchPeople(req.user!.userId, parseInput(peopleQuerySchema, req.query));
  res.status(200).json(new ApiResponse(200, { users }));
};

// PUT /api/users/me/image: body { imageId } of an image the user uploaded (POST /api/images) becomes their profile photo.
export const setMyImage = async (req: Request, res: Response) => {
  const user = await setProfileImage(req.user!.userId, parseInput(profileImageSchema, req.body));
  res.status(200).json(new ApiResponse(200, { user }, 'Profile photo updated'));
};

// DELETE /api/users/me/image: removes the profile photo.
export const removeMyImage = async (req: Request, res: Response) => {
  const user = await removeProfileImage(req.user!.userId);
  res.status(200).json(new ApiResponse(200, { user }, 'Profile photo removed'));
};
