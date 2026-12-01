import { assertOwnsImages } from '../images';
import { usersRepository } from './users.repository';
import type { UserSummary } from './users.types';
import type { PeopleQuery, ProfileImageInput } from './users.validators';

export const findUserSummary = (userId: string): Promise<UserSummary | null> => usersRepository.findById(userId);

// "@priya" finds the username priya, the same as "priya".
export const searchPeople = (viewerId: string, { q, limit }: PeopleQuery): Promise<UserSummary[]> => {
  const text = q.replace(/^@/, '').trim();
  if (!text) return Promise.resolve([]);
  return usersRepository.search({ text, excludeUserId: viewerId, limit });
};

// Makes one of the user's own uploaded images their profile photo.
export const setProfileImage = async (userId: string, { imageId }: ProfileImageInput): Promise<UserSummary> => {
  await assertOwnsImages(userId, [imageId]);
  return usersRepository.setImage(userId, imageId);
};

// Back to showing the user's initials.
export const removeProfileImage = (userId: string): Promise<UserSummary> => usersRepository.setImage(userId, null);
