import { ApiError } from '../../shared/http/ApiError';
import { canMessage, whoCanBeMessagedBy } from '../follows';
import { markNotificationsReadAbout, notify } from '../notifications';
import { findUserSummary } from '../users';
import { CONVERSATION_LIST_LIMIT, NOTIFICATION_PREVIEW_LENGTH } from './chat.options';
import { chatRepository } from './chat.repository';
import type { ConversationRecord, ConversationView, MessagePage, MessageQuery, MessageView } from './chat.types';

// Someone outside a chat gets the same answer as for a chat that doesn't exist, so chat IDs reveal nothing.
const conversationNotFound = () => new ApiError(404, 'Conversation not found');

// Who may message whom is decided by canMessage in the follows module: you can message someone once
// they've accepted your follow request. A chat that already exists stays readable either way.
const notAllowedToMessage = () =>
  new ApiError(403, 'You can only message people you follow. Send them a follow request: once they accept it, you can message them.');

// Refuses (404) unless userId is in this chat.
async function requireParticipant(conversationId: string, userId: string) {
  if (!(await chatRepository.isParticipant(conversationId, userId))) throw conversationNotFound();
}

const withCanSend = async (viewerId: string, conversation: ConversationRecord): Promise<ConversationView> => ({
  ...conversation,
  canSend: await canMessage(viewerId, conversation.otherUser.userId),
});

// One chat as the viewer sees it: the other person, newest message, unread count, and whether they may send.
export const getConversation = async (viewerId: string, conversationId: string): Promise<ConversationView> => {
  const conversation = await chatRepository.findConversation(conversationId, viewerId);
  if (!conversation) throw conversationNotFound();
  return withCanSend(viewerId, conversation);
};

// Opens the chat between the viewer and another user, creating it the first time.
export const startDirectConversation = async (viewerId: string, otherUserId: string): Promise<ConversationView> => {
  if (otherUserId === viewerId) throw new ApiError(400, "You can't start a chat with yourself");
  if (!(await findUserSummary(otherUserId))) throw new ApiError(404, 'User not found');
  if (!(await canMessage(viewerId, otherUserId))) throw notAllowedToMessage();
  const conversationId = await chatRepository.findOrCreateDirect([viewerId, otherUserId]);
  return getConversation(viewerId, conversationId);
};

// The viewer's chats, most recent activity first (chats with no messages yet are left out).
// canSend is worked out for all of them in one query.
export const listConversations = async (viewerId: string): Promise<ConversationView[]> => {
  const conversations = await chatRepository.listConversations(viewerId, CONVERSATION_LIST_LIMIT);
  const allowed = await whoCanBeMessagedBy(viewerId, conversations.map((conversation) => conversation.otherUser.userId));
  return conversations.map((conversation) => ({ ...conversation, canSend: allowed.has(conversation.otherUser.userId) }));
};

// A page of a chat's messages, oldest first within the page (see messagesQuerySchema for before/after).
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
async function notifyAboutMessage(message: MessageView, recipientIds: string[]) {
  const { conversationId, senderId } = message;
  await Promise.all([
    ...recipientIds.map((recipientId) =>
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

// Saves a message and notifies the others in the chat.
// Refuses (403) if the sender may not message everyone in it: see canMessage in the follows module.
export const sendMessage = async (senderId: string, conversationId: string, body: string): Promise<MessageView> => {
  // One lookup answers both "is the sender in this chat?" and "who else gets it?".
  const participantIds = await chatRepository.listParticipantIds(conversationId);
  if (!participantIds.includes(senderId)) throw conversationNotFound();
  const recipientIds = participantIds.filter((id) => id !== senderId);
  const allowed = await whoCanBeMessagedBy(senderId, recipientIds);
  if (!recipientIds.every((id) => allowed.has(id))) throw notAllowedToMessage();
  const message = await chatRepository.createMessage({ conversationId, senderId, body });
  await notifyAboutMessage(message, recipientIds);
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

// How many chats have messages the user hasn't read: the number on the Messages menu item.
export const countUnreadConversations = (userId: string): Promise<number> =>
  chatRepository.countUnreadConversations(userId);
