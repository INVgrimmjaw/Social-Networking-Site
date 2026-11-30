import type { UserSummary } from '../users';

// Mirrors NotificationView in Backend/src/modules/notifications/notifications.types.ts.
// (Named AppNotification so it doesn't clash with the browser's built-in Notification.)
export type AppNotification = {
  notificationId: string;
  type: string;
  actor: UserSummary | null;
  subjectId: string | null;
  data: Record<string, unknown>;
  eventCount: number;
  read: boolean;
  occurredAt: string;
};

// Mirrors NotificationPage in Backend/src/modules/notifications/notifications.types.ts.
export type NotificationPage = {
  notifications: AppNotification[];
  nextCursor: string | null;
};
