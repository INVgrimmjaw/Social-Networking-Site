import { ApiError } from '../../shared/http/ApiError';
import { markNotificationsReadAbout, notify } from '../notifications';
import { findUserSummary } from '../users';
import { CONVERSATION_LIST_LIMIT, NOTIFICATION_PREVIEW_LENGTH } from './chat.options';
import { chatRepository } from './chat.repository';
import type { ConversationView, MessagePage, MessageQuery, MessageView } from './chat.types';

// Someone outside a chat gets the same answer as for a chat that doesn't exist, so chat IDs reveal nothing.
const conversationNotFound = () => new ApiError(404, 'Conversation not found');

async function requireParticipant(conversationId: string, userId: string) {
  if (!(await chatRepository.isParticipant(conversationId, userId))) throw conversationNotFound();
}

export const getConversation = async (viewerId: string, conversationId: string): Promise<ConversationView> => {
  const conversation = await chatRepository.findConversation(conversationId, viewerId);
  if (!conversation) throw conversationNotFound();
  return conversation;
};

// Opens the chat between the viewer and another user, creating it the first time.
export const startDirectConversation = async (viewerId: string, otherUserId: string): Promise<ConversationView> => {
  if (otherUserId === viewerId) throw new ApiError(400, "You can't start a chat with yourself");
  if (!(await findUserSummary(otherUserId))) throw new ApiError(404, 'User not found');
  const conversationId = await chatRepository.findOrCreateDirect([viewerId, otherUserId]);
  return getConversation(viewerId, conversationId);
};

export const listConversations = (viewerId: string): Promise<ConversationView[]> =>
  chatRepository.listConversations(viewerId, CONVERSATION_LIST_LIMIT);

export const listMessages = async (viewerId: string, query: MessageQuery): Promise<MessagePage> => {
  await requireParticipant(query.conversationId, viewerId);
  return chatRepository.listMessages(query);
};

// The start of a message for its notification, cut at a whole character (Array.from keeps emoji intact).
const previewOf = (body: string) => {
  const characters = Array.from(body);
  return characters.length > NOTIFICATION_PREVIEW_LENGTH
    ? `${characters.slice(0, NOTIFICATION_PREVIEW_LENGTH - 1).join('')}…`
    : body;
};

// Everyone else in the chat gets a notification. The sender's own notification about this chat
// is cleared, because replying means they've read it.
async function notifyAboutMessage(message: MessageView) {
  const { conversationId, senderId } = message;
  const participantIds = await chatRepository.listParticipantIds(conversationId);
  await Promise.all([
    ...participantIds.map((recipientId) =>
      notify({
        recipientId,
        actorId: senderId,
        type: 'new_message',
        subjectId: conversationId,
        data: { preview: previewOf(message.body) },
      }),
    ),
    markNotificationsReadAbout({ recipientId: senderId, type: 'new_message', subjectId: conversationId }),
  ]);
}

export const sendMessage = async (senderId: string, conversationId: string, body: string): Promise<MessageView> => {
  await requireParticipant(conversationId, senderId);
  const message = await chatRepository.createMessage({ conversationId, senderId, body });
  await notifyAboutMessage(message);
  return message;
};

// Reading a chat also clears the notification about it.
export const markRead = async (userId: string, conversationId: string, messageId: string): Promise<void> => {
  await requireParticipant(conversationId, userId);
  if (!(await chatRepository.markRead({ conversationId, userId, messageId }))) {
    throw new ApiError(404, 'Message not found');
  }
  await markNotificationsReadAbout({ recipientId: userId, type: 'new_message', subjectId: conversationId });
};

export const countUnreadConversations = (userId: string): Promise<number> =>
  chatRepository.countUnreadConversations(userId);
