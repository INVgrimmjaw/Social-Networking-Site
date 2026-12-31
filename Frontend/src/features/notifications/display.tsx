import type { ReactNode } from 'react';
import { BellIcon, ChatIcon, CheckIcon, UserPlusIcon } from '../../shared/ui/icons';
import type { AppNotification } from './types';

// How one kind of notification looks and where opening it goes.
type Display = {
  icon: ReactNode; // a small badge on the avatar that says what kind it is
  text: (notification: AppNotification) => ReactNode;
  detail?: (notification: AppNotification) => string | null; // a line under the text, such as a message preview
  link: (notification: AppNotification) => string | null; // null: opening it only marks it read
};

const actorName = (notification: AppNotification) => notification.actor?.realName ?? 'Someone';
const actorProfile = (notification: AppNotification) => (notification.actor ? `/u/${notification.actor.username}` : null);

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
  // Accept or deny it at the top of this page, or on their profile.
  follow_request: {
    icon: <UserPlusIcon />,
    text: (notification) => (
      <>
        <strong>{actorName(notification)}</strong> wants to follow you
      </>
    ),
    link: actorProfile,
  },
  follow_accepted: {
    icon: <CheckIcon />,
    text: (notification) => (
      <>
        <strong>{actorName(notification)}</strong> accepted your follow request
      </>
    ),
    detail: () => 'You can message them now.',
    link: actorProfile,
  },
  // There's no page for one story, so opening it only marks it read; the role says which story it was.
  new_comment: {
    icon: <ChatIcon />,
    text: (notification) => {
      const role = typeof notification.data.role === 'string' ? notification.data.role : null;
      const story = role ? <>your story “{role}”</> : 'your story';
      return notification.eventCount === 1 ? (
        <>
          <strong>{actorName(notification)}</strong> commented on {story}
        </>
      ) : (
        <>
          <strong>{actorName(notification)}</strong> and others left {notification.eventCount} comments on {story}
        </>
      );
    },
    detail: (notification) => (typeof notification.data.preview === 'string' ? notification.data.preview : null),
    link: () => null,
  },
};

// For a kind this version of the app doesn't know yet, so a newer backend never breaks the page.
const UNKNOWN: Display = {
  icon: <BellIcon />,
  text: () => 'You have a new notification',
  link: () => null,
};

// How to show a notification: its icon, text and where it leads. Unknown types (newer than this code) get a plain fallback.
export const displayFor = (notification: AppNotification): Display => DISPLAYS[notification.type] ?? UNKNOWN;
