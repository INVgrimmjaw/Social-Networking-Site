import { ApiError } from '../../shared/http/ApiError';
import { NOTIFICATION_TYPES } from './notifications.options';
import { notificationsRepository } from './notifications.repository';
import type { NotificationEvent, NotificationPage, NotificationSubject } from './notifications.types';

// notify() and markNotificationsReadAbout() are called by other modules as a side effect of
// something else (sending a message, reading a chat). They never throw: a failure is logged, and
// the action that triggered them still succeeds.
async function bestEffort(what: string, work: () => Promise<void>) {
  try {
    await work();
  } catch (error) {
    console.error(`Could not ${what}:`, error);
  }
}

// Tells a user that something happened. People are never notified about their own actions.
export const notify = (event: NotificationEvent): Promise<void> =>
  bestEffort('record a notification', async () => {
    if (event.actorId && event.actorId === event.recipientId) return;
    const groupKey =
      NOTIFICATION_TYPES[event.type].groups && event.subjectId
        ? `${event.recipientId}:${event.type}:${event.subjectId}`
        : null;
    await notificationsRepository.record({ ...event, groupKey, occurredAt: new Date() });
  });

// Marks a user's notifications of one type about one subject as read, for example when they read that chat.
export const markNotificationsReadAbout = (subject: NotificationSubject): Promise<void> =>
  bestEffort('mark notifications read', () => notificationsRepository.markReadAbout({ ...subject, readAt: new Date() }));

// A page of the user's notifications, newest first.
export const listNotifications = (recipientId: string, options: { limit: number; cursor?: string }): Promise<NotificationPage> =>
  notificationsRepository.list({ recipientId, ...options });

// The number on the Notifications menu item.
export const countUnreadNotifications = (recipientId: string): Promise<number> =>
  notificationsRepository.countUnread(recipientId);

// Someone else's notification gets the same answer as one that doesn't exist.
export const markNotificationRead = async (recipientId: string, notificationId: string): Promise<void> => {
  if (!(await notificationsRepository.markRead({ recipientId, notificationId, readAt: new Date() }))) {
    throw new ApiError(404, 'Notification not found');
  }
};

// "Mark all as read" on the Notifications page.
export const markAllNotificationsRead = (recipientId: string): Promise<void> =>
  notificationsRepository.markAllRead({ recipientId, readAt: new Date() });
