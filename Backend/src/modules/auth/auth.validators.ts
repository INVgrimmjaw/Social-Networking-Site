import { z } from 'zod';

// Usernames and emails are stored lowercase, so "John" and "john" can't both sign up.
export const registerSchema = z.object({
  username: z
    .string({ error: 'Username is required' })
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.]{3,30}$/, 'Username must be 3-30 characters: letters, numbers, _ or .'),
  email: z
    .string({ error: 'Email is required' })
    .trim()
    .toLowerCase()
    .pipe(z.email('Enter a valid email address')),
  password: z
    .string({ error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    // bcrypt ignores everything past 72 bytes, so longer passwords would be silently cut.
    .refine((value) => Buffer.byteLength(value) <= 72, 'Password must be at most 72 bytes'),
  realName: z
    .string({ error: 'Real name is required' })
    .trim()
    .min(1, 'Real name is required')
    .max(50, 'Real name must be at most 50 characters'),
});

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().optional(),
    username: z.string().trim().toLowerCase().optional(),
    password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
  })
  .refine((input) => input.email || input.username, 'Enter your email or username');

// The ID token Google's sign-in button hands the browser (a signed JWT, usually 1-2 KB).
export const googleLoginSchema = z.object({
  credential: z
    .string({ error: 'Google credential is required' })
    .min(1, 'Google credential is required')
    .max(10_000, 'Google credential is too long'),
});

export type RegisterInput = z.output<typeof registerSchema>;
export type LoginInput = z.output<typeof loginSchema>;
