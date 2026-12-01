import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ApiError } from '../../shared/api/client';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { cx } from '../../shared/ui/cx';
import { FormError } from '../../shared/ui/FormError';
import { ChatIcon, PenSquareIcon } from '../../shared/ui/icons';
import { Spinner } from '../../shared/ui/Spinner';
import { useAuth } from '../auth';
import { refreshNotificationCount } from '../notifications';
import { ConversationList } from './ConversationList';
import styles from './MessagesPage.module.css';
import { NewMessage } from './NewMessage';
import { Thread } from './Thread';
import type { Conversation } from './types';
import { refreshUnreadCount } from './unread';
import { useConversation } from './useConversation';
import { useConversations } from './useConversations';

// /messages shows the chat list; /messages/<conversationId> also opens that chat.
// Wide screens show both side by side. Narrow screens show one at a time.
export function MessagesPage() {
  const { conversationId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const chats = useConversations();
  const [composing, setComposing] = useState(false);
  const { reload } = chats;

  // After a message is sent or read, the list (order, previews, counts) and the header badges catch up.
  // Reading a chat also clears its notification, so the Notifications badge re-checks too.
  const handleActivity = useCallback(() => {
    void reload();
    refreshUnreadCount();
    refreshNotificationCount();
  }, [reload]);

  function handleStarted(conversation: Conversation) {
    setComposing(false);
    navigate(`/messages/${conversation.conversationId}`);
  }

  if (!user) return null; // RequireAuth only renders this page for a logged-in user

  return (
    <div className={styles.page}>
      <Card className={cx(styles.panel, conversationId ? styles.showingChat : styles.showingList)}>
        <aside className={styles.sidebar} aria-label="Chats">
          {composing ? (
            <NewMessage onClose={() => setComposing(false)} onStarted={handleStarted} />
          ) : (
            <ConversationList
              conversations={chats.conversations}
              status={chats.status}
              error={chats.error}
              onRetry={chats.retry}
              activeId={conversationId}
              viewerId={user.userId}
              onNewMessage={() => setComposing(true)}
            />
          )}
        </aside>

        <section className={styles.chat}>
          {conversationId ? (
            <OpenChat
              key={conversationId}
              conversationId={conversationId}
              known={chats.conversations.find((chat) => chat.conversationId === conversationId)}
              viewerId={user.userId}
              onActivity={handleActivity}
            />
          ) : (
            <div className={styles.placeholder}>
              <span className={styles.placeholderIcon}>
                <ChatIcon />
              </span>
              <h2 className={styles.placeholderTitle}>Your messages</h2>
              <p className={styles.placeholderText}>
                Pick a chat, or message someone whose story you want to know more about.
              </p>
              <Button onClick={() => setComposing(true)}>
                <PenSquareIcon /> New message
              </Button>
            </div>
          )}
        </section>
      </Card>
    </div>
  );
}

type OpenChatProps = {
  conversationId: string;
  known: Conversation | undefined; // from the chat list, so the chat can show before its own request answers
  viewerId: string;
  onActivity: () => void;
};

// The chat on the right. Uses the list's copy when it has one, so it opens instantly; otherwise (a chat
// opened by link, or a brand-new one) loads it by ID.
function OpenChat({ conversationId, known, viewerId, onActivity }: OpenChatProps) {
  const { conversation, error, retry } = useConversation(conversationId);
  const shown = conversation ?? known;

  if (shown) return <Thread conversation={shown} viewerId={viewerId} onActivity={onActivity} />;

  if (error) {
    // 404: no such chat, or one this user isn't in. 400: the address isn't a chat ID at all.
    const missing = error instanceof ApiError && (error.status === 404 || error.status === 400);
    return (
      <div className={styles.placeholder}>
        {missing ? (
          <>
            <h2 className={styles.placeholderTitle}>Chat not found</h2>
            <p className={styles.placeholderText}>This chat doesn't exist, or you're not in it.</p>
            <Link to="/messages">Back to your chats</Link>
          </>
        ) : (
          <>
            <FormError error={error} />
            <Button variant="secondary" onClick={retry}>
              Try again
            </Button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className={styles.placeholder}>
      <Spinner size={24} label="Opening chat" />
    </div>
  );
}
