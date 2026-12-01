import { z } from 'zod';
import { ABOUT_MAX_LENGTH, LOCATION_MAX_LENGTH } from './users.options';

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

// Usernames are stored lowercase; the same rule as signing up (auth.validators.ts).
export const usernameParamsSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.]{3,30}$/, 'That is not a username'),
});

// Optional text: blank means "remove it".
const optionalText = (max: number, label: string) =>
  z
    .string({ error: `${label} must be text` })
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .transform((value) => value || null)
    .nullable()
    .optional();

// PATCH /api/users/me: any of these, at least one. The name follows the sign-up rule.
export const updateProfileSchema = z
  .object({
    realName: z
      .string({ error: 'Name must be text' })
      .trim()
      .min(1, 'Name is required')
      .max(50, 'Name must be at most 50 characters')
      .optional(),
    about: optionalText(ABOUT_MAX_LENGTH, 'About'),
    location: optionalText(LOCATION_MAX_LENGTH, 'Location'),
  })
  .refine((changes) => Object.values(changes).some((value) => value !== undefined), 'Nothing to change');

export type UpdateProfileInput = z.output<typeof updateProfileSchema>;
