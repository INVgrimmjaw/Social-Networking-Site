// Every kind of notification. To add one:
//   1. add it here,
//   2. call notify() from the module where the event happens,
//   3. describe how it looks in Frontend/src/features/notifications/display.tsx.
//
// groups: while a notification of this kind is unread, more events about the same subject update it
//         ("sent you 3 messages") instead of adding another one.
export const NOTIFICATION_TYPES = {
  // Someone sent you a chat message. subjectId: the conversationId. data: { preview } of the newest message.
  new_message: { groups: true },
} as const satisfies Record<string, { groups: boolean }>;

export type NotificationType = keyof typeof NOTIFICATION_TYPES;
