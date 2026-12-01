import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../shared/ui/Button';
import { ChatIcon } from '../../shared/ui/icons';
import { useAuth } from '../auth';
import { chatApi } from './api';
import styles from './MessageButton.module.css';

// Opens a chat with this user (creating it the first time). Shows nothing on the user's own posts.
// compact: the smaller size that sits in a post's footer; turn it off next to normal-size buttons.
export function MessageButton({ userId, compact = true }: { userId: string; compact?: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<unknown>(null);

  if (!user || user.userId === userId) return null;

  async function open() {
    setOpening(true);
    setError(null);
    try {
      const conversation = await chatApi.startConversation(userId);
      navigate(`/messages/${conversation.conversationId}`);
    } catch (err) {
      setError(err);
      setOpening(false);
    }
  }

  return (
    <span className={styles.wrap}>
      {error !== null && (
        <span className={styles.error} role="alert">
          {error instanceof Error ? error.message : "Couldn't open the chat"}
        </span>
      )}
      <Button variant="secondary" className={compact ? styles.button : undefined} loading={opening} onClick={open}>
        {!opening && <ChatIcon />}
        Message
      </Button>
    </span>
  );
}
