// Notifications loaded at a time.
export const NOTIFICATION_PAGE_SIZE = 20;

// How often to check for new notifications, in milliseconds, while the tab is visible.
// Like chat, this polls; switching to push later means replacing the polling in unread.ts and useNotifications.
export const POLL_INTERVAL_MS = {
  unreadCount: 15_000,
  list: 10_000, // only while the Notifications page is open
};
