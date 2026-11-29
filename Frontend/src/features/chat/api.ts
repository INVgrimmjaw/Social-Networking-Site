import { apiRequest } from '../../shared/api/client';
import type { Conversation, Message, MessagePage } from './types';

const conversationPath = (conversationId: string) => `/chat/conversations/${encodeURIComponent(conversationId)}`;

// The only place the chat feature talks to the backend.
export const chatApi = {
  // The user's chats that have messages, newest message first.
  listConversations: async (): Promise<Conversation[]> => {
    const { conversations } = await apiRequest<{ conversations: Conversation[] }>('/chat/conversations');
    return conversations;
  },

  getConversation: async (conversationId: string): Promise<Conversation> => {
    const { conversation } = await apiRequest<{ conversation: Conversation }>(conversationPath(conversationId));
    return conversation;
  },

  // Opens the chat with that user, creating it the first time.
  startConversation: async (userId: string): Promise<Conversation> => {
    const { conversation } = await apiRequest<{ conversation: Conversation }>('/chat/conversations', {
      method: 'POST',
      body: { userId },
    });
    return conversation;
  },

  // Without before or after: the newest messages. Always oldest first.
  getMessages: ({ conversationId, limit, before, after }: { conversationId: string; limit: number; before?: string; after?: string }) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (before) params.set('before', before);
    if (after) params.set('after', after);
    return apiRequest<MessagePage>(`${conversationPath(conversationId)}/messages?${params}`);
  },

  sendMessage: async (conversationId: string, body: string): Promise<Message> => {
    const { message } = await apiRequest<{ message: Message }>(`${conversationPath(conversationId)}/messages`, {
      method: 'POST',
      body: { body },
    });
    return message;
  },

  // Marks the chat read up to and including this message.
  markRead: (conversationId: string, messageId: string) =>
    apiRequest<null>(`${conversationPath(conversationId)}/read`, { method: 'POST', body: { messageId } }),

  // How many chats have unread messages.
  getUnreadCount: async (): Promise<number> => {
    const { unreadConversations } = await apiRequest<{ unreadConversations: number }>('/chat/unread');
    return unreadConversations;
  },
};
