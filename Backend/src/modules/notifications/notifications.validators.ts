import { z } from 'zod';

export const listNotificationsSchema = z.object({
  limit: z.coerce
    .number({ error: 'limit must be a number' })
    .int('limit must be a whole number')
    .min(1, 'limit must be between 1 and 50')
    .max(50, 'limit must be between 1 and 50')
    .default(20),
  cursor: z.uuid('cursor must be the nextCursor value from the previous page').optional(),
});

export const notificationParamsSchema = z.object({
  notificationId: z.uuid('notificationId must be a notification ID'),
});
