import type { UserSummary } from '../users';

export type MessageView = {
  messageId: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: Date;
};

// A chat as one of its participants sees it, as stored.
export type ConversationRecord = {
  conversationId: string;
  otherUser: UserSummary; // one-to-one chats only for now
  lastMessage: MessageView | null;
  lastMessageAt: Date | null;
  unreadCount: number; // messages from the other person this user hasn't read
};

// A chat as the API returns it. canSend: whether this user may send messages in it now
// (see canMessage in modules/follows).
export type ConversationView = ConversationRecord & { canSend: boolean };

// Messages oldest first. hasMore says whether more exist past this page, in the direction asked for.
export type MessagePage = {
  messages: MessageView[];
  hasMore: boolean;
};

// Without before or after: the newest messages. With before: older ones. With after: newer ones.
export type MessageQuery = {
  conversationId: string;
  limit: number;
  before?: string;
  after?: string;
};

// Every database operation the chat module needs. chat.repository.ts implements it with Prisma.
// Checking that a user belongs to a chat is the service's job. Methods that take a viewerId
// only return chats that user is in.
export interface ChatRepository {
  // Returns the one-to-one chat between the two users, creating it if they have none.
  findOrCreateDirect(userIds: [string, string]): Promise<string>;
  isParticipant(conversationId: string, userId: string): Promise<boolean>;
  listParticipantIds(conversationId: string): Promise<string[]>;
  findConversation(conversationId: string, viewerId: string): Promise<ConversationRecord | null>;
  // Chats that have at least one message, newest message first.
  listConversations(viewerId: string, limit: number): Promise<ConversationRecord[]>;
  listMessages(query: MessageQuery): Promise<MessagePage>;
  createMessage(message: { conversationId: string; senderId: string; body: string }): Promise<MessageView>;
  // Marks everything up to and including messageId as read. Returns false if that message isn't in the chat.
  markRead(read: { conversationId: string; userId: string; messageId: string }): Promise<boolean>;
  // How many of the user's chats have messages they haven't read.
  countUnreadConversations(userId: string): Promise<number>;
}
