import nodemailer from 'nodemailer';
import type { EmailSender } from './email.types';

export type SmtpSettings = { host: string; port: number; user: string; pass: string };

// Sends through a mail server over SMTP (the SMTP_* settings). Port 465 is encrypted from the start;
// on any other port (usually 587) the connection must switch to encryption before logging in.
export const createSmtpSender = (settings: SmtpSettings, from: string): EmailSender => {
  const transport = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.port === 465,
    requireTLS: settings.port !== 465,
    auth: { user: settings.user, pass: settings.pass },
    // Give up quickly rather than keep someone waiting on a mail server that doesn't answer.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });

  return {
    async send(email) {
      await transport.sendMail({ from, ...email });
    },
  };
};
