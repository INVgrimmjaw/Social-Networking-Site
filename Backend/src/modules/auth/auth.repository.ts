import { Prisma } from '../../generated/prisma/client';
import { db } from '../../prisma/db';
import type { AuthRepository } from './auth.types';

// The only file in the auth module that talks to the database.
export const authRepository: AuthRepository = {
  async findTakenField(email, username) {
    const existing = await db.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { email: true },
    });
    if (!existing) return null;
    return existing.email === email ? 'email' : 'username';
  },

  async createUser(user) {
    try {
      return await db.user.create({ data: user });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
      throw error;
    }
  },

  findUserWithPassword(login) {
    return db.user.findUnique({ where: login, omit: { password: false } });
  },

  findUserById(userId) {
    return db.user.findUnique({ where: { userId } });
  },

  findUserByGoogleId(googleId) {
    return db.user.findUnique({ where: { googleId } });
  },

  async setRefreshTokenHash(userId, hash) {
    await db.user.update({ where: { userId }, data: { refreshTokenHash: hash } });
  },

  async replaceRefreshTokenHash(userId, oldHash, newHash) {
    const { count } = await db.user.updateMany({
      where: { userId, refreshTokenHash: oldHash },
      data: { refreshTokenHash: newHash },
    });
    return count === 1;
  },
};
