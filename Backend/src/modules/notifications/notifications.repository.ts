import { Prisma } from '../../generated/prisma/client';
import { db } from '../../prisma/db';
import type { NotificationView, NotificationsRepository } from './notifications.types';

const notificationInclude = {
  actor: { select: { userId: true, username: true, realName: true, userImageId: true } },
} satisfies Prisma.NotificationInclude;

type NotificationRow = Prisma.NotificationGetPayload<{ include: typeof notificationInclude }>;

const toNotificationView = (row: NotificationRow): NotificationView => ({
  notificationId: row.notificationId,
  type: row.type,
  actor: row.actor,
  subjectId: row.subjectId,
  data: row.data as Record<string, unknown>,
  eventCount: row.eventCount,
  read: row.readAt !== null,
  occurredAt: row.occurredAt,
});

// Reading a notification also frees its groupKey, so the next event about that subject starts a new one.
const asRead = (readAt: Date) => ({ readAt, groupKey: null });

// The only file in the notifications module that talks to the database.
export const notificationsRepository: NotificationsRepository = {
  async record({ recipientId, actorId, type, subjectId, data = {}, groupKey, occurredAt }) {
    const fields = {
      recipientId,
      actorId: actorId ?? null,
      type,
      subjectId: subjectId ?? null,
      data: data as Prisma.InputJsonObject,
      occurredAt,
    };
    if (!groupKey) {
      await db.notification.create({ data: fields });
      return;
    }

    const upsert = () =>
      db.notification.upsert({
        where: { groupKey },
        create: { ...fields, groupKey },
        update: { actorId: fields.actorId, data: fields.data, occurredAt, eventCount: { increment: 1 } },
      });
    try {
      await upsert();
    } catch (error) {
      // Two events for the same subject arrived at once and the other one created it, so this time it's updated.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        await upsert();
        return;
      }
      throw error;
    }
  },

  async list({ recipientId, limit, cursor }) {
    // Fetching one extra row tells us whether another page exists.
    const rows = await db.notification.findMany({
      where: { recipientId },
      orderBy: [{ occurredAt: 'desc' }, { notificationId: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { notificationId: cursor }, skip: 1 } : {}),
      include: notificationInclude,
    });
    const page = rows.slice(0, limit);
    return {
      notifications: page.map(toNotificationView),
      nextCursor: rows.length > limit ? page[page.length - 1]!.notificationId : null,
    };
  },

  countUnread(recipientId) {
    return db.notification.count({ where: { recipientId, readAt: null } });
  },

  async markRead({ recipientId, notificationId, readAt }) {
    const { count } = await db.notification.updateMany({
      where: { notificationId, recipientId, readAt: null },
      data: asRead(readAt),
    });
    if (count === 1) return true;
    // Nothing changed: either it was already read (fine) or it isn't this user's.
    const exists = await db.notification.findFirst({ where: { notificationId, recipientId }, select: { notificationId: true } });
    return exists !== null;
  },

  async markAllRead({ recipientId, readAt }) {
    await db.notification.updateMany({ where: { recipientId, readAt: null }, data: asRead(readAt) });
  },

  async markReadAbout({ recipientId, type, subjectId, readAt }) {
    await db.notification.updateMany({ where: { recipientId, type, subjectId, readAt: null }, data: asRead(readAt) });
  },
};
