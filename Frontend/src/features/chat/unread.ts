import { createLiveCount } from '../../shared/hooks/createLiveCount';
import { chatApi } from './api';
import { POLL_INTERVAL_MS } from './options';

const unreadChats = createLiveCount(chatApi.getUnreadCount, POLL_INTERVAL_MS.unreadCount);

// How many chats have unread messages, for the Messages link in the header.
export const useUnreadCount = unreadChats.useCount;

// Re-checks the unread count now instead of at the next tick. Called after a chat is read or a message is sent.
export const refreshUnreadCount = unreadChats.refresh;
