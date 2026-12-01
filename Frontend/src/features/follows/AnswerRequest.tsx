import { useState } from 'react';
import { Button } from '../../shared/ui/Button';
import { followsApi } from './api';
import styles from './Follows.module.css';

type Props = {
  userId: string; // who asked to follow you
  name: string;
  onAnswered: (accepted: boolean) => void;
};

// Accept or deny someone's request to follow you.
export function AnswerRequest({ userId, name, onAnswered }: Props) {
  const [busy, setBusy] = useState<'accept' | 'deny' | null>(null);
  const [error, setError] = useState<unknown>(null);

  async function answer(accept: boolean) {
    setBusy(accept ? 'accept' : 'deny');
    setError(null);
    try {
      await (accept ? followsApi.accept(userId) : followsApi.deny(userId));
      onAnswered(accept);
    } catch (err) {
      setError(err);
      setBusy(null);
    }
  }

  return (
    <span className={styles.answer}>
      <Button loading={busy === 'accept'} disabled={busy !== null} onClick={() => answer(true)} aria-label={`Accept ${name}`}>
        Accept
      </Button>
      <Button
        variant="secondary"
        loading={busy === 'deny'}
        disabled={busy !== null}
        onClick={() => answer(false)}
        aria-label={`Deny ${name}`}
      >
        Deny
      </Button>
      {error !== null && (
        <span className={styles.error} role="alert">
          {error instanceof Error ? error.message : 'Something went wrong'}
        </span>
      )}
    </span>
  );
}
