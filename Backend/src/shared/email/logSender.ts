import type { EmailSender } from './email.types';

// Prints emails to the server's log instead of sending them, for trying things locally without a mail
// server. Used when SMTP_HOST isn't set; env.ts doesn't allow that in production, where sign-up codes must arrive.
export const logSender: EmailSender = {
  async send(email) {
    console.log(
      [
        '--- Email (printed here, not sent: SMTP_HOST is not set)',
        `To: ${email.to}`,
        ...(email.replyTo ? [`Reply-To: ${email.replyTo}`] : []),
        `Subject: ${email.subject}`,
        '',
        email.text,
        '--- End of email',
      ].join('\n'),
    );
  },
};
