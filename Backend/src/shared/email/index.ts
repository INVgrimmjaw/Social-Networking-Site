import { env } from '../../config/env';
import type { Email, EmailSender } from './email.types';
import { logSender } from './logSender';
import { createOutboxSender } from './outboxSender';
import { createSmtpSender } from './smtpSender';

// Sending email, for any feature: call sendEmail. Only this file decides how emails go out: saved as files
// for automated tests (EMAIL_OUTBOX_DIR), through the mail server in the SMTP_* settings, or printed to the
// server's log when there isn't one.
const sender: EmailSender = env.emailOutboxDir
  ? createOutboxSender(env.emailOutboxDir)
  : env.smtp
    ? createSmtpSender(env.smtp, env.emailFrom)
    : logSender;

export const sendEmail = (email: Email): Promise<void> => sender.send(email);
export type { Email } from './email.types';
