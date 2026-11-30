import type { ReactNode } from 'react';
import { BellIcon, ChatIcon } from '../../shared/ui/icons';
import type { AppNotification } from './types';

// How one kind of notification looks and where opening it goes.
type Display = {
  icon: ReactNode; // a small badge on the avatar that says what kind it is
  text: (notification: AppNotification) => ReactNode;
  detail?: (notification: AppNotification) => string | null; // a line under the text, such as a message preview
  link: (notification: AppNotification) => string | null; // null: opening it only marks it read
};

const actorName = (notification: AppNotification) => notification.actor?.realName ?? 'Someone';

// One entry per type in NOTIFICATION_TYPES (Backend/src/modules/notifications/notifications.options.ts).
// Adding a kind of notification means adding its entry here.
const DISPLAYS: Record<string, Display> = {
  new_message: {
    icon: <ChatIcon />,
    text: (notification) => (
      <>
        <strong>{actorName(notification)}</strong> sent you{' '}
        {notification.eventCount === 1 ? 'a message' : `${notification.eventCount} messages`}
      </>
    ),
    detail: (notification) => (typeof notification.data.preview === 'string' ? notification.data.preview : null),
    link: (notification) => (notification.subjectId ? `/messages/${notification.subjectId}` : '/messages'),
  },
};

// For a kind this version of the app doesn't know yet, so a newer backend never breaks the page.
const UNKNOWN: Display = {
  icon: <BellIcon />,
  text: () => 'You have a new notification',
  link: () => null,
};

export const displayFor = (notification: AppNotification): Display => DISPLAYS[notification.type] ?? UNKNOWN;
