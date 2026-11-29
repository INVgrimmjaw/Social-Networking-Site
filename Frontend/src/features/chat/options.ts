// Mirrors MESSAGE_MAX_LENGTH in Backend/src/modules/chat/chat.options.ts.
export const MESSAGE_MAX_LENGTH = 2000;

// Messages loaded at a time when opening a chat or scrolling back.
export const MESSAGE_PAGE_SIZE = 30;

// How often to check for new messages, in milliseconds, while the tab is visible.
// Chat checks on a timer (polling) so the backend stays plain HTTP. To switch to WebSockets or
// server-sent events later, replace the usePolling calls in useThread, useConversations and unread.ts.
export const POLL_INTERVAL_MS = {
  openChat: 3_000,
  chatList: 10_000,
  unreadCount: 15_000,
};
