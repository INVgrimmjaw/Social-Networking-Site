import { useState } from 'react';
import { cx } from '../../shared/ui/cx';
import { HeartIcon } from '../../shared/ui/icons';
import { commentsApi } from './api';
import styles from './Comments.module.css';
import { COMMENT_TEXT } from './options';
import type { Comment } from './types';

// A comment's heart and likes, like a post's cheers: press to like, again to take it back. The change shows at
// once, then the count the server sends back; if it fails, things go back as they were.
export function CommentLikeButton({ comment }: { comment: Comment }) {
  const [liked, setLiked] = useState(comment.likedByYou);
  const [likes, setLikes] = useState(comment.likes);
  const [saving, setSaving] = useState(false);

  async function toggle() {
    if (saving) return;
    const next = !liked;
    setSaving(true);
    setLiked(next);
    setLikes((count) => count + (next ? 1 : -1));
    try {
      const result = next ? await commentsApi.like(comment.commentId) : await commentsApi.unlike(comment.commentId);
      setLiked(result.likedByYou);
      setLikes(result.likes);
    } catch {
      setLiked(!next);
      setLikes((count) => count + (next ? -1 : 1));
    } finally {
      setSaving(false);
    }
  }

  return (
    <button
      type="button"
      className={cx(styles.like, liked && styles.liked)}
      onClick={() => void toggle()}
      aria-pressed={liked}
      title={liked ? COMMENT_TEXT.unlike : COMMENT_TEXT.like}
    >
      <HeartIcon /> {likes}
    </button>
  );
}
