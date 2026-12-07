// One email to send. Plain text only, so nothing a visitor writes can turn into HTML in your inbox.
export type Email = {
  to: string;
  subject: string;
  text: string;
  replyTo?: string; // where your mail app's "Reply" goes
};

// Something that delivers emails. index.ts picks which one the app uses. To send through a provider's
// own API instead of SMTP, write another EmailSender and pick it there; nothing else changes.
export type EmailSender = {
  send(email: Email): Promise<void>;
};
