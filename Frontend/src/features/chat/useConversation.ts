import { useEffect, useState } from 'react';
import { chatApi } from './api';
import type { Conversation } from './types';

// Loads one chat (who it's with). Give the component that uses it key={conversationId}.
export function useConversation(conversationId: string) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false; // set once this answer is no longer wanted
    chatApi.getConversation(conversationId).then(
      (found) => {
        if (!ignore) setConversation(found);
      },
      (err: unknown) => {
        if (!ignore) setError(err);
      },
    );
    return () => {
      ignore = true;
    };
  }, [conversationId, attempt]);

  function retry() {
    setError(null);
    setAttempt((count) => count + 1);
  }

  return { conversation, error, retry };
}
