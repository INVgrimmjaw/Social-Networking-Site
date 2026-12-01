import { Prisma } from '../../generated/prisma/client';
import { db } from '../../prisma/db';
import { FOLLOW_STATUS, type FollowStatus } from './follows.options';
import type { FollowsRepository } from './follows.types';

const pair = (followerId: string, followingId: string) => ({ followerId_followingId: { followerId, followingId } });

// The only file in the follows module that talks to the database.
export const followsRepository: FollowsRepository = {
  async findStatus(followerId, followingId) {
    const row = await db.follow.findUnique({ where: pair(followerId, followingId), select: { status: true } });
    return (row?.status as FollowStatus | undefined) ?? null;
  },

  async request(followerId, followingId) {
    const existing = await followsRepository.findStatus(followerId, followingId);
    if (existing) return { status: existing, created: false };
    try {
      await db.follow.create({ data: { followerId, followingId, status: FOLLOW_STATUS.pending } });
      return { status: FOLLOW_STATUS.pending, created: true };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        // The same request was made twice at once and the other one won.
        if (error.code === 'P2002') {
          const status = await followsRepository.findStatus(followerId, followingId);
          if (status) return { status, created: false };
        }
        // There's no such user to follow.
        if (error.code === 'P2003') return null;
      }
      throw error;
    }
  },

  async remove(followerId, followingId) {
    const { count } = await db.follow.deleteMany({ where: { followerId, followingId } });
    return count > 0;
  },

  async removePending(followerId, followingId) {
    const { count } = await db.follow.deleteMany({ where: { followerId, followingId, status: FOLLOW_STATUS.pending } });
    return count > 0;
  },

  async accept(followerId, followingId) {
    const { count } = await db.follow.updateMany({
      where: { followerId, followingId, status: FOLLOW_STATUS.pending },
      data: { status: FOLLOW_STATUS.accepted, acceptedAt: new Date() },
    });
    return count > 0;
  },

  async listRequests(followingId, limit) {
    const rows = await db.follow.findMany({
      where: { followingId, status: FOLLOW_STATUS.pending },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { createdAt: true, follower: { select: { userId: true, username: true, realName: true, userImageId: true } } },
    });
    return rows.map((row) => ({ requester: row.follower, requestedAt: row.createdAt }));
  },

  async countFollows(userId) {
    const [followers, following] = await Promise.all([
      db.follow.count({ where: { followingId: userId, status: FOLLOW_STATUS.accepted } }),
      db.follow.count({ where: { followerId: userId, status: FOLLOW_STATUS.accepted } }),
    ]);
    return { followers, following };
  },

  async listFollowedAmong(followerId, followingIds) {
    if (followingIds.length === 0) return [];
    const rows = await db.follow.findMany({
      where: { followerId, followingId: { in: followingIds }, status: FOLLOW_STATUS.accepted },
      select: { followingId: true },
    });
    return rows.map((row) => row.followingId);
  },
};
