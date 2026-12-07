import { useState } from 'react';
import { LoginRequiredButton, useAuth } from '../auth';
import { cx } from '../../shared/ui/cx';
import { HeartIcon } from '../../shared/ui/icons';
import { postsApi } from './api';
import styles from './CheerButton.module.css';
import { CHEER_TEXT, LOGIN_REQUIRED_MESSAGES } from './options';
import type { Post } from './types';

// A post's heart and cheers count. Logged-in users press it to cheer the post, and again to take the cheer
// back; the heart fills in once they've cheered. Everyone else gets a "Login required" box.
// `className` is for the card's own spacing and sizing.
export function CheerButton({ post, className }: { post: Post; className?: string }) {
  const { user } = useAuth();
  const [cheered, setCheered] = useState(post.cheeredByYou);
  const [cheers, setCheers] = useState(post.cheers);
  const [saving, setSaving] = useState(false);

  const content = (
    <>
      <HeartIcon /> {cheers} {cheers === 1 ? 'cheer' : 'cheers'}
    </>
  );

  if (!user) {
    return (
      <LoginRequiredButton message={LOGIN_REQUIRED_MESSAGES.cheer} className={cx(styles.cheer, className)} title={CHEER_TEXT.cheer}>
        {content}
      </LoginRequiredButton>
    );
  }

  // Shows the change at once, then the count the server sends back; if it fails, puts things back.
  async function toggle() {
    if (saving) return;
    const next = !cheered;
    setSaving(true);
    setCheered(next);
    setCheers((count) => count + (next ? 1 : -1));
    try {
      const result = next ? await postsApi.cheer(post.postId) : await postsApi.uncheer(post.postId);
      setCheered(result.cheeredByYou);
      setCheers(result.cheers);
    } catch {
      setCheered(!next);
      setCheers((count) => count + (next ? -1 : 1));
    } finally {
      setSaving(false);
    }
  }

  return (
    <button
      type="button"
      className={cx(styles.cheer, cheered && styles.cheered, className)}
      onClick={() => void toggle()}
      aria-pressed={cheered}
      title={cheered ? CHEER_TEXT.uncheer : CHEER_TEXT.cheer}
    >
      {content}
    </button>
  );
}
