import { env } from '../../config/env';
import { sendEmail } from '../../shared/email';
import { ApiError } from '../../shared/http/ApiError';
import { getUserById } from '../auth';
import { CONTACT_EMAIL_SUBJECT } from './contact.options';
import type { ContactMessage } from './contact.validators';

// Emails a message from the Contact box to CONTACT_EMAIL_TO, saying who sent it. The sender's account email
// is the Reply-To, so replying in your mail app answers them directly.
export const sendContactMessage = async (userId: string, { message }: ContactMessage) => {
  if (!env.contactEmailTo) {
    throw new ApiError(503, "Messages can't be sent right now. Please try again later.");
  }

  const sender = await getUserById(userId);
  const text = [
    `From: ${sender.realName} (@${sender.username})`,
    `Email: ${sender.email}`,
    `Sent: ${new Date().toUTCString()}`,
    '',
    message,
  ].join('\n');

  try {
    await sendEmail({ to: env.contactEmailTo, subject: CONTACT_EMAIL_SUBJECT, text, replyTo: sender.email });
  } catch (error) {
    console.error('A Contact box message could not be emailed:', error);
    throw new ApiError(503, "Your message couldn't be sent. Please try again later.");
  }
};
