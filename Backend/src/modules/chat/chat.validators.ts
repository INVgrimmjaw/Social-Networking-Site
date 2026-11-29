import { z } from 'zod';
import { MESSAGE_MAX_LENGTH } from './chat.options';

export const conversationParamsSchema = z.object({
  conversationId: z.uuid('conversationId must be a chat ID'),
});

export const startConversationSchema = z.object({
  userId: z.uuid({ error: 'userId must be the ID of the person to chat with' }),
});

export const messagesQuerySchema = z
  .object({
    limit: z.coerce
      .number({ error: 'limit must be a number' })
      .int('limit must be a whole number')
      .min(1, 'limit must be between 1 and 100')
      .max(100, 'limit must be between 1 and 100')
      .default(30),
    before: z.uuid('before must be a message ID').optional(),
    after: z.uuid('after must be a message ID').optional(),
  })
  .refine((query) => !(query.before && query.after), 'Use before or after, not both');

export const sendMessageSchema = z.object({
  body: z
    .string({ error: 'Write a message' })
    .trim()
    .min(1, 'Write a message')
    .max(MESSAGE_MAX_LENGTH, `A message can be at most ${MESSAGE_MAX_LENGTH} characters`),
});

export const markReadSchema = z.object({
  messageId: z.uuid({ error: 'messageId must be the ID of the last message read' }),
});
