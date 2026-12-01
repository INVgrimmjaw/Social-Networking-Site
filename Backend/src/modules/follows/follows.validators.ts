import { z } from 'zod';

export const followParamsSchema = z.object({
  userId: z.uuid('userId must be the ID of a user'),
});
