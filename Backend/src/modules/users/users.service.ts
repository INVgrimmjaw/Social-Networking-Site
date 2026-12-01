import { ApiError } from '../../shared/http/ApiError';
import { canMessage, countFollows, getFollowRelation, whoCanBeMessagedBy } from '../follows';
import { assertOwnsImages } from '../images';
import { usersRepository } from './users.repository';
import type { PersonResult, UserProfile, UserSummary } from './users.types';
import type { PeopleQuery, ProfileImageInput, UpdateProfileInput } from './users.validators';

// Someone's public summary (name, username, photo), or null if there's no such user. Used by other modules.
export const findUserSummary = (userId: string): Promise<UserSummary | null> => usersRepository.findById(userId);

// "@priya" finds the username priya, the same as "priya".
export const searchPeople = async (viewerId: string, { q, limit }: PeopleQuery): Promise<PersonResult[]> => {
  const text = q.replace(/^@/, '').trim();
  if (!text) return [];
  const people = await usersRepository.search({ text, excludeUserId: viewerId, limit });
  const allowed = await whoCanBeMessagedBy(viewerId, people.map((person) => person.userId));
  return people.map((person) => ({ ...person, canMessage: allowed.has(person.userId) }));
};

// Someone's profile page, as the viewer sees it.
export const getProfile = async (viewerId: string, username: string): Promise<UserProfile> => {
  const user = await usersRepository.findProfile(username);
  if (!user) throw new ApiError(404, 'User not found');
  const isYou = user.userId === viewerId;
  const [counts, follow, messageable] = await Promise.all([
    countFollows(user.userId),
    isYou ? Promise.resolve({ you: 'none', them: 'none' } as const) : getFollowRelation(viewerId, user.userId),
    isYou ? Promise.resolve(false) : canMessage(viewerId, user.userId),
  ]);
  return { ...user, ...counts, isYou, follow, canMessage: messageable };
};

// Changes the user's own name, about or location, and returns their updated profile.
export const updateMyProfile = async (userId: string, changes: UpdateProfileInput): Promise<UserProfile> => {
  const username = await usersRepository.updateProfile(userId, changes);
  return getProfile(userId, username);
};

// Makes one of the user's own uploaded images their profile photo.
export const setProfileImage = async (userId: string, { imageId }: ProfileImageInput): Promise<UserSummary> => {
  await assertOwnsImages(userId, [imageId]);
  return usersRepository.setImage(userId, imageId);
};

// Back to showing the user's initials.
export const removeProfileImage = (userId: string): Promise<UserSummary> => usersRepository.setImage(userId, null);
