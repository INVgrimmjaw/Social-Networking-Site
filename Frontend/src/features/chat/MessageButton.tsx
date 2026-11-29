import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../../shared/ui/Button';
import { ChatIcon } from '../../shared/ui/icons';
import { useAuth } from '../auth';
import { chatApi } from './api';
import styles from './MessageButton.module.css';

// Opens a chat with this user (creating it the first time). Shows nothing on the user's own posts.
export function MessageButton({ userId }: { userId: string }) {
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
      <Button variant="secondary" className={styles.button} loading={opening} onClick={open}>
        {!opening && <ChatIcon />}
        Message
      </Button>
    </span>
  );
}
