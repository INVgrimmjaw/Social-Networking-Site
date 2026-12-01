import { Prisma } from '../../generated/prisma/client';
import { db } from '../../prisma/db';
import type { ChatRepository, ConversationRecord, MessageView } from './chat.types';

const messageSelect = {
  messageId: true,
  conversationId: true,
  senderId: true,
  body: true,
  createdAt: true,
} satisfies Prisma.MessageSelect;

const newestFirst = [{ createdAt: 'desc' }, { messageId: 'desc' }] satisfies Prisma.MessageOrderByWithRelationInput[];
const oldestFirst = [{ createdAt: 'asc' }, { messageId: 'asc' }] satisfies Prisma.MessageOrderByWithRelationInput[];

// Everything a ConversationRecord needs except the newest message and the unread count, as seen by viewerId.
const conversationInclude = (viewerId: string) =>
  ({
    participants: {
      where: { userId: { not: viewerId } },
      select: { user: { select: { userId: true, username: true, realName: true, userImageId: true } } },
    },
  }) satisfies Prisma.ConversationInclude;

type ConversationRow = Prisma.ConversationGetPayload<{ include: ReturnType<typeof conversationInclude> }>;

// A chat whose other person deleted their account has no one left to show, so it's skipped.
const toConversationRecord = (row: ConversationRow, lastMessage: MessageView | null, unreadCount: number): ConversationRecord | null => {
  const otherUser = row.participants[0]?.user;
  if (!otherUser) return null;
  return {
    conversationId: row.conversationId,
    otherUser,
    lastMessage,
    lastMessageAt: row.lastMessageAt,
    unreadCount,
  };
};

// The newest message of each chat, one row per chat through the (conversationId, createdAt, messageId)
// index. Prisma's `include: { messages: { take: 1 } }` would load every message of every chat and trim
// them in memory, which gets slower and slower as chats grow (the chat list is polled every 10 seconds).
async function latestMessages(conversationIds: string[]): Promise<Map<string, MessageView>> {
  if (conversationIds.length === 0) return new Map();
  const rows = await db.$queryRaw<MessageView[]>`
    SELECT last."messageId", last."conversationId", last."senderId", last."body", last."createdAt"
    FROM (VALUES ${Prisma.join(conversationIds.map((id) => Prisma.sql`(${id})`))}) AS chat(id)
    CROSS JOIN LATERAL (
      SELECT m."messageId", m."conversationId", m."senderId", m."body", m."createdAt"
      FROM "Message" m
      WHERE m."conversationId" = chat.id
      ORDER BY m."createdAt" DESC, m."messageId" DESC
      LIMIT 1
    ) AS last`;
  return new Map(rows.map((row) => [row.conversationId, row]));
}

// Unread messages per chat: ones the other person sent after this user last read the chat.
// Prisma's query builder can't compare columns of two tables, so this is SQL.
async function unreadCounts(viewerId: string, conversationIds: string[]): Promise<Map<string, number>> {
  if (conversationIds.length === 0) return new Map();
  const rows = await db.$queryRaw<{ conversationId: string; unreadCount: number }[]>`
    SELECT me."conversationId", COUNT(m."messageId")::int AS "unreadCount"
    FROM "ConversationParticipant" me
    LEFT JOIN "Message" m
      ON m."conversationId" = me."conversationId"
      AND m."senderId" <> me."userId"
      AND m."createdAt" > me."lastReadAt"
    WHERE me."userId" = ${viewerId} AND me."conversationId" IN (${Prisma.join(conversationIds)})
    GROUP BY me."conversationId"`;
  return new Map(rows.map((row) => [row.conversationId, row.unreadCount]));
}

// Adds each chat's newest message and unread count, both fetched for all the chats at once.
async function withUnreadCounts(viewerId: string, rows: ConversationRow[]): Promise<ConversationRecord[]> {
  const ids = rows.map((row) => row.conversationId);
  const [latest, counts] = await Promise.all([latestMessages(ids), unreadCounts(viewerId, ids)]);
  return rows.flatMap(
    (row) => toConversationRecord(row, latest.get(row.conversationId) ?? null, counts.get(row.conversationId) ?? 0) ?? [],
  );
}

// The only file in the chat module that talks to the database.
// If you rename a table or column in schema.prisma, rename it in the SQL here too.
export const chatRepository: ChatRepository = {
  async findOrCreateDirect([first, second]) {
    const directKey = [first, second].sort().join(':');
    const upsert = () =>
      db.conversation.upsert({
        where: { directKey },
        update: {},
        create: { directKey, participants: { create: [{ userId: first }, { userId: second }] } },
        select: { conversationId: true },
      });

    try {
      return (await upsert()).conversationId;
    } catch (error) {
      // Both users opened the chat at the same moment and the other request created it, so this time it's found.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return (await upsert()).conversationId;
      }
      throw error;
    }
  },

  async isParticipant(conversationId, userId) {
    const participant = await db.conversationParticipant.findUnique({
      where: { conversationId_userId: { conversationId, userId } },
      select: { userId: true },
    });
    return participant !== null;
  },

  async listParticipantIds(conversationId) {
    const participants = await db.conversationParticipant.findMany({
      where: { conversationId },
      select: { userId: true },
    });
    return participants.map((participant) => participant.userId);
  },

  async findConversation(conversationId, viewerId) {
    const row = await db.conversation.findFirst({
      where: { conversationId, participants: { some: { userId: viewerId } } },
      include: conversationInclude(viewerId),
    });
    if (!row) return null;
    const [view] = await withUnreadCounts(viewerId, [row]);
    return view ?? null;
  },

  async listConversations(viewerId, limit) {
    const rows = await db.conversation.findMany({
      where: { lastMessageAt: { not: null }, participants: { some: { userId: viewerId } } },
      orderBy: [{ lastMessageAt: 'desc' }, { conversationId: 'desc' }],
      take: limit,
      include: conversationInclude(viewerId),
    });
    return withUnreadCounts(viewerId, rows);
  },

  async listMessages({ conversationId, limit, before, after }) {
    // Fetching one extra row tells us whether more exist.
    if (after) {
      const rows = await db.message.findMany({
        where: { conversationId },
        orderBy: oldestFirst,
        cursor: { messageId: after },
        skip: 1,
        take: limit + 1,
        select: messageSelect,
      });
      return { messages: rows.slice(0, limit), hasMore: rows.length > limit };
    }

    const rows = await db.message.findMany({
      where: { conversationId },
      orderBy: newestFirst,
      ...(before ? { cursor: { messageId: before }, skip: 1 } : {}),
      take: limit + 1,
      select: messageSelect,
    });
    return { messages: rows.slice(0, limit).reverse(), hasMore: rows.length > limit };
  },

  createMessage({ conversationId, senderId, body }) {
    return db.$transaction(async (tx): Promise<MessageView> => {
      const message = await tx.message.create({ data: { conversationId, senderId, body }, select: messageSelect });
      // The "lt" checks stop a slower request from moving these times backwards.
      await tx.conversation.updateMany({
        where: { conversationId, OR: [{ lastMessageAt: null }, { lastMessageAt: { lt: message.createdAt } }] },
        data: { lastMessageAt: message.createdAt },
      });
      // Replying means you've read the chat.
      await tx.conversationParticipant.updateMany({
        where: { conversationId, userId: senderId, lastReadAt: { lt: message.createdAt } },
        data: { lastReadAt: message.createdAt },
      });
      return message;
    });
  },

  async markRead({ conversationId, userId, messageId }) {
    const message = await db.message.findFirst({ where: { messageId, conversationId }, select: { createdAt: true } });
    if (!message) return false;
    await db.conversationParticipant.updateMany({
      where: { conversationId, userId, lastReadAt: { lt: message.createdAt } },
      data: { lastReadAt: message.createdAt },
    });
    return true;
  },

  async countUnreadConversations(userId) {
    const [row] = await db.$queryRaw<{ count: number }[]>`
      SELECT COUNT(*)::int AS "count"
      FROM "ConversationParticipant" me
      WHERE me."userId" = ${userId}
        AND EXISTS (
          SELECT 1 FROM "Message" m
          WHERE m."conversationId" = me."conversationId"
            AND m."senderId" <> me."userId"
            AND m."createdAt" > me."lastReadAt"
        )`;
    return row?.count ?? 0;
  },
};
