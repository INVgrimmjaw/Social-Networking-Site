import { NavLink } from 'react-router';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { cx } from '../../shared/ui/cx';
import { FormError } from '../../shared/ui/FormError';
import { PenSquareIcon } from '../../shared/ui/icons';
import { Spinner } from '../../shared/ui/Spinner';
import styles from './ChatSidebar.module.css';
import { formatListTime } from './format';
import type { Conversation } from './types';

type Props = {
  conversations: Conversation[];
  status: 'loading' | 'ready' | 'error';
  error: unknown;
  onRetry: () => void;
  activeId: string | undefined;
  viewerId: string;
  onNewMessage: () => void;
};

// One line of the newest message: "You: " in front of your own, new lines as spaces.
function preview(conversation: Conversation, viewerId: string): string {
  const message = conversation.lastMessage;
  if (!message) return 'No messages yet';
  const text = message.body.replace(/\s+/g, ' ');
  return message.senderId === viewerId ? `You: ${text}` : text;
}

// The left side of Messages: every chat, newest activity first, with its unread count and last message.
export function ConversationList({ conversations, status, error, onRetry, activeId, viewerId, onNewMessage }: Props) {
  return (
    <>
      <div className={styles.header}>
        <h1 className={styles.title}>Messages</h1>
        <Button variant="ghost" className={styles.iconButton} onClick={onNewMessage} aria-label="New message" title="New message">
          <PenSquareIcon />
        </Button>
      </div>

      {status === 'loading' && (
        <div className={styles.center}>
          <Spinner size={22} label="Loading chats" />
        </div>
      )}

      {status === 'error' && (
        <div className={styles.center}>
          <FormError error={error} />
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}

      {status === 'ready' && conversations.length === 0 && (
        <div className={styles.center}>
          <p className={styles.emptyTitle}>No chats yet</p>
          <p className={styles.hint}>Ask someone about their story, or find people by name.</p>
          <Button onClick={onNewMessage}>
            <PenSquareIcon /> New message
          </Button>
        </div>
      )}

      {status === 'ready' && conversations.length > 0 && (
        <ul className={styles.list}>
          {conversations.map((conversation) => {
            const { otherUser } = conversation;
            const isActive = conversation.conversationId === activeId;
            // The open chat is marked read as messages arrive, so its count is left out.
            const unread = isActive ? 0 : conversation.unreadCount;
            return (
              <li key={conversation.conversationId}>
                <NavLink
                  to={`/messages/${conversation.conversationId}`}
                  className={cx(styles.item, isActive && styles.itemActive, unread > 0 && styles.itemUnread)}
                  aria-label={unread > 0 ? `${otherUser.realName}, ${unread} unread` : otherUser.realName}
                >
                  <Avatar name={otherUser.realName} seed={otherUser.userId} imageId={otherUser.userImageId} size={44} />
                  <span className={styles.itemText}>
                    <span className={styles.itemTop}>
                      <span className={styles.itemName}>{otherUser.realName}</span>
                      {conversation.lastMessageAt && (
                        <time className={styles.itemTime} dateTime={conversation.lastMessageAt}>
                          {formatListTime(conversation.lastMessageAt)}
                        </time>
                      )}
                    </span>
                    <span className={styles.itemBottom}>
                      <span className={styles.preview}>{preview(conversation, viewerId)}</span>
                      {unread > 0 && <span className={styles.unread}>{unread > 99 ? '99+' : unread}</span>}
                    </span>
                  </span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
