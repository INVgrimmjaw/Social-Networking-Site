import { z } from 'zod';

export const peopleQuerySchema = z.object({
  q: z
    .string({ error: 'Type a name or username' })
    .trim()
    .min(1, 'Type a name or username')
    .max(100, 'Search must be at most 100 characters'),
  limit: z.coerce
    .number({ error: 'limit must be a number' })
    .int('limit must be a whole number')
    .min(1, 'limit must be between 1 and 20')
    .max(20, 'limit must be between 1 and 20')
    .default(10),
});

export type PeopleQuery = z.output<typeof peopleQuerySchema>;

export const profileImageSchema = z.object({
  imageId: z.uuid({ error: 'imageId must be the ID of an image you uploaded' }),
});

export type ProfileImageInput = z.output<typeof profileImageSchema>;
