import { z } from 'zod';
import { CONTACT_MESSAGE_MAX_LENGTH } from './contact.options';

// Only the message: who sent it, and where a reply goes, come from the logged-in account.
export const contactMessageSchema = z.object({
  message: z
    .string({ error: 'Write a message first' })
    .trim()
    .min(1, 'Write a message first')
    .max(CONTACT_MESSAGE_MAX_LENGTH, `Your message can be at most ${CONTACT_MESSAGE_MAX_LENGTH} characters`),
});

export type ContactMessage = z.output<typeof contactMessageSchema>;
