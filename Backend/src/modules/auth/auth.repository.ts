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

  async isEmailTaken(email) {
    return (await db.user.count({ where: { email } })) > 0;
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

  // ---- Sign-ups waiting for their emailed code

  createPendingSignup(signup) {
    return db.pendingSignup.create({ data: { ...signup, codeSentAt: new Date() } });
  },

  findPendingSignup(signupId) {
    return db.pendingSignup.findUnique({ where: { signupId } });
  },

  countPendingSignups(email) {
    return db.pendingSignup.count({ where: { email } });
  },

  async useAttempt(signupId, maxAttempts) {
    const { count } = await db.pendingSignup.updateMany({
      where: { signupId, attempts: { lt: maxAttempts } },
      data: { attempts: { increment: 1 } },
    });
    return count === 1;
  },

  async replaceSignupCode(signupId, previousSentAt, codeHash, sentAt) {
    const { count } = await db.pendingSignup.updateMany({
      where: { signupId, codeSentAt: previousSentAt },
      data: { codeHash, codeSentAt: sentAt, codesSent: { increment: 1 }, attempts: 0 },
    });
    return count === 1;
  },

  async claimPendingSignup(signupId, codeHash) {
    const { count } = await db.pendingSignup.deleteMany({ where: { signupId, codeHash } });
    return count === 1;
  },

  async deletePendingSignup(signupId) {
    await db.pendingSignup.deleteMany({ where: { signupId } });
  },

  async deletePendingSignupsFor(email) {
    await db.pendingSignup.deleteMany({ where: { email } });
  },

  async deletePendingSignupsCreatedBefore(time) {
    await db.pendingSignup.deleteMany({ where: { createdAt: { lt: time } } });
  },
};
