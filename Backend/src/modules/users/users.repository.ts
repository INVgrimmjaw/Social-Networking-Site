import { db } from '../../prisma/db';
import type { UserSummary, UsersRepository } from './users.types';

const summarySelect = { userId: true, username: true, realName: true, userImageId: true } as const;

// Prisma's `contains` passes % and _ through as LIKE wildcards, so "%" would match everyone.
// Escaping them (and the \ that escapes) makes them match literally.
const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

// The only file in the users module that talks to the database.
export const usersRepository: UsersRepository = {
  findById(userId): Promise<UserSummary | null> {
    return db.user.findUnique({ where: { userId }, select: summarySelect });
  },

  search({ text, excludeUserId, limit }) {
    const pattern = escapeLike(text);
    return db.user.findMany({
      where: {
        userId: { not: excludeUserId },
        OR: [
          { username: { contains: pattern, mode: 'insensitive' } },
          { realName: { contains: pattern, mode: 'insensitive' } },
        ],
      },
      orderBy: { username: 'asc' },
      take: limit,
      select: summarySelect,
    });
  },

  setImage(userId, imageId) {
    return db.user.update({ where: { userId }, data: { userImageId: imageId }, select: summarySelect });
  },
};
