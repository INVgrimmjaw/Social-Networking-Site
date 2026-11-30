import { createLiveCount } from '../../shared/hooks/createLiveCount';
import { notificationsApi } from './api';
import { POLL_INTERVAL_MS } from './options';

const unreadNotifications = createLiveCount(notificationsApi.getUnreadCount, POLL_INTERVAL_MS.unreadCount);

// How many notifications are unread, for the Notifications link in the header.
export const useUnreadNotificationCount = unreadNotifications.useCount;

// Re-checks the count now instead of at the next tick. Called after notifications are read.
export const refreshNotificationCount = unreadNotifications.refresh;
