import { usersRepository } from './users.repository';
import type { UserSummary } from './users.types';
import type { PeopleQuery } from './users.validators';

export const findUserSummary = (userId: string): Promise<UserSummary | null> => usersRepository.findById(userId);

// "@priya" finds the username priya, the same as "priya".
export const searchPeople = (viewerId: string, { q, limit }: PeopleQuery): Promise<UserSummary[]> => {
  const text = q.replace(/^@/, '').trim();
  if (!text) return Promise.resolve([]);
  return usersRepository.search({ text, excludeUserId: viewerId, limit });
};
