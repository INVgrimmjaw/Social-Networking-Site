import { z } from 'zod';
import { SIGNUP_CODE } from './auth.options';

// Usernames and emails are stored lowercase, so "John" and "john" can't both sign up.
// The same username rules for signing up with an email and with Google.
const username = z
  .string({ error: 'Username is required' })
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{3,30}$/, 'Username must be 3-30 characters: letters, numbers, _ or .');

export const registerSchema = z.object({
  username,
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

// POST /google/signup: the same ID token again, and the username the new user picked.
export const googleSignupSchema = googleLoginSchema.extend({ username });

const signupId = z.uuid('signupId must be the ID the sign-up step returned');

// POST /register/verify: the sign-up from the first step and the code from the email. Spaces are ignored ("123 456").
export const verifySignupSchema = z.object({
  signupId,
  code: z
    .string({ error: 'Enter the code from the email' })
    .transform((value) => value.replace(/\s+/g, ''))
    .pipe(
      z.string().regex(new RegExp(`^\\d{${SIGNUP_CODE.codeDigits}}$`), `The code is the ${SIGNUP_CODE.codeDigits} digits in the email`),
    ),
});

// POST /register/resend: the sign-up that needs a new code.
export const resendSignupSchema = z.object({ signupId });

export type RegisterInput = z.output<typeof registerSchema>;
export type LoginInput = z.output<typeof loginSchema>;
