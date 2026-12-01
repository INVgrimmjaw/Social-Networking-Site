import type { Request, Response } from 'express';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { getProfile, removeProfileImage, searchPeople, setProfileImage, updateMyProfile } from './users.service';
import { peopleQuerySchema, profileImageSchema, updateProfileSchema, usernameParamsSchema } from './users.validators';

// GET /api/users?q=priya: people found by name or username, with whether you can message each.
// Never includes the user asking.
export const search = async (req: Request, res: Response) => {
  const users = await searchPeople(req.user!.userId, parseInput(peopleQuerySchema, req.query));
  res.status(200).json(new ApiResponse(200, { users }));
};

// GET /api/users/:username: a profile page.
export const profile = async (req: Request, res: Response) => {
  const { username } = parseInput(usernameParamsSchema, req.params);
  const user = await getProfile(req.user!.userId, username);
  res.status(200).json(new ApiResponse(200, { user }));
};

// PATCH /api/users/me { realName?, about?, location? }: edits the user's own profile.
export const updateMe = async (req: Request, res: Response) => {
  const user = await updateMyProfile(req.user!.userId, parseInput(updateProfileSchema, req.body));
  res.status(200).json(new ApiResponse(200, { user }, 'Profile updated'));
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
