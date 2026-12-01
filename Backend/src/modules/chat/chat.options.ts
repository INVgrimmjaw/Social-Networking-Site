import type { RateLimit } from '../../shared/http/rateLimit';

// Limits for chat. The frontend mirrors MESSAGE_MAX_LENGTH in Frontend/src/features/chat/options.ts.
export const MESSAGE_MAX_LENGTH = 2000;

// How many chats the chat list returns: the ones with the newest messages.
export const CONVERSATION_LIST_LIMIT = 100;

// How much of a new message its notification shows, in characters.
export const NOTIFICATION_PREVIEW_LENGTH = 140;

// Per logged-in user: a fast typist sends well under one message a second.
export const CHAT_RATE_LIMITS = {
  send: { name: 'chat-send', max: 60, windowMs: 60_000, key: 'user' },
  start: { name: 'chat-start', max: 120, windowMs: 60 * 60_000, key: 'user' },
} satisfies Record<string, RateLimit>;
