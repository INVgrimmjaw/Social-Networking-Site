import type { UserSummary } from '../users';
import type { NotificationType } from './notifications.options';

// What another module hands to notify().
export type NotificationEvent = {
  recipientId: string;
  actorId?: string; // who caused it; leave out for notifications from the app itself
  type: NotificationType;
  subjectId?: string; // what it's about, so opening the notification can go there
  data?: Record<string, unknown>; // details for its type; see NOTIFICATION_TYPES
};

// A notification as the API returns it to its recipient.
export type NotificationView = {
  notificationId: string;
  type: string; // a NotificationType, kept as a string so old rows of a removed type still load
  actor: UserSummary | null;
  subjectId: string | null;
  data: Record<string, unknown>;
  eventCount: number;
  read: boolean;
  occurredAt: Date;
};

// Newest first. Pass nextCursor back to get the following page; null means there are no more.
export type NotificationPage = {
  notifications: NotificationView[];
  nextCursor: string | null;
};

// Picks the notifications that "mark read about" applies to: one recipient's, of one type, about one subject.
export type NotificationSubject = {
  recipientId: string;
  type: NotificationType;
  subjectId: string;
};

// Every database operation the notifications module needs. notifications.repository.ts implements it with Prisma.
export interface NotificationsRepository {
  // Adds a notification. With a groupKey, an unread notification that has the same key is updated instead.
  record(event: NotificationEvent & { groupKey: string | null; occurredAt: Date }): Promise<void>;
  list(options: { recipientId: string; limit: number; cursor?: string }): Promise<NotificationPage>;
  countUnread(recipientId: string): Promise<number>;
  // Returns false if the recipient has no notification with this ID.
  markRead(options: { recipientId: string; notificationId: string; readAt: Date }): Promise<boolean>;
  markAllRead(options: { recipientId: string; readAt: Date }): Promise<void>;
  markReadAbout(subject: NotificationSubject & { readAt: Date }): Promise<void>;
}
