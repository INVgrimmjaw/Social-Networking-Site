import { env } from '../../config/env';
import { sendEmail } from '../../shared/email';
import { ApiError } from '../../shared/http/ApiError';
import { CONTACT_EMAIL_SUBJECT } from './contact.options';
import type { ContactMessage } from './contact.validators';

// Emails a message from the Contact box to CONTACT_EMAIL_TO. The sender's email, when given, is the
// Reply-To, so replying in your mail app answers them directly.
export const sendContactMessage = async ({ message, email }: ContactMessage) => {
  if (!env.contactEmailTo) {
    throw new ApiError(503, "Messages can't be sent right now. Please try again later.");
  }

  const text = [
    `From: ${email ?? "no email given, so you can't reply"}`,
    `Sent: ${new Date().toUTCString()}`,
    '',
    message,
  ].join('\n');

  try {
    await sendEmail({ to: env.contactEmailTo, subject: CONTACT_EMAIL_SUBJECT, text, ...(email && { replyTo: email }) });
  } catch (error) {
    console.error('A Contact box message could not be emailed:', error);
    throw new ApiError(503, "Your message couldn't be sent. Please try again later.");
  }
};
