// The longest message, mirroring CONTACT_MESSAGE_MAX_LENGTH in Backend/src/modules/contact/contact.options.ts.
// (The backend also allows each user 5 messages a day; see CONTACT_RATE_LIMITS there.)
export const CONTACT_MESSAGE_MAX_LENGTH = 2000;

// The Contact box's wording. Edit it here.
export const CONTACT_TEXT = {
  title: 'Contact us',
  intro: "Any suggestions on how we can improve our website? We'd love to hear them.",
  messageLabel: 'Your message',
  messagePlaceholder: "Something you'd change or add, or something that didn't work…",
  // Under the message box: the account email the message is sent with, so the reply goes there.
  replyHint: (email: string) => `We'll see your name and reply to ${email} if needed.`,
  send: 'Send message',
  thanks: 'Thanks! Your message has been sent.',
};
