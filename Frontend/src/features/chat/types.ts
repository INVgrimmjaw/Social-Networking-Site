import type { UserSummary } from '../users';

// Mirrors MessageView in Backend/src/modules/chat/chat.types.ts.
export type Message = {
  messageId: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
};

// Mirrors ConversationView in Backend/src/modules/chat/chat.types.ts.
export type Conversation = {
  conversationId: string;
  otherUser: UserSummary;
  lastMessage: Message | null;
  lastMessageAt: string | null;
  unreadCount: number;
  canSend: boolean; // whether you may send messages here: you follow them and they accepted
};

// Mirrors MessagePage in Backend/src/modules/chat/chat.types.ts.
export type MessagePage = {
  messages: Message[];
  hasMore: boolean;
};

// A message shown before the server has confirmed it.
export type PendingMessage = {
  tempId: string;
  body: string;
  status: 'sending' | 'failed';
  error: unknown;
};
