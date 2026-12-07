import { z } from 'zod';
import { CONTACT_MESSAGE_MAX_LENGTH } from './contact.options';

export const contactMessageSchema = z.object({
  message: z
    .string({ error: 'Write a message first' })
    .trim()
    .min(1, 'Write a message first')
    .max(CONTACT_MESSAGE_MAX_LENGTH, `Your message can be at most ${CONTACT_MESSAGE_MAX_LENGTH} characters`),
  // Optional, only so you can reply. Left empty, it counts as not given.
  email: z
    .string({ error: 'Enter a valid email address, or leave it empty' })
    .trim()
    .toLowerCase()
    .pipe(z.union([z.literal(''), z.email('Enter a valid email address, or leave it empty')]))
    .optional()
    .transform((email) => email || undefined),
});

export type ContactMessage = z.output<typeof contactMessageSchema>;
