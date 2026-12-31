import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth';
import { timeAgo } from '../../shared/format/timeAgo';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { FormError } from '../../shared/ui/FormError';
import { Spinner } from '../../shared/ui/Spinner';
import { commentsApi } from './api';
import { CommentLikeButton } from './CommentLikeButton';
import styles from './Comments.module.css';
import { COMMENT_MAX_LENGTH, COMMENT_TEXT } from './options';
import type { Comment } from './types';
import { useComments } from './useComments';

// Delete on your own comment: asks once ("Delete this comment?"), then removes it.
function DeleteComment({ commentId, onDeleted }: { commentId: string; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);

  async function confirm() {
    setDeleting(true);
    setFailed(false);
    try {
      await commentsApi.remove(commentId);
      onDeleted();
    } catch {
      setFailed(true);
      setDeleting(false);
    }
  }

  if (!asking) {
    return (
      <button type="button" className={styles.textButtonMuted} onClick={() => setAsking(true)}>
        {COMMENT_TEXT.delete}
      </button>
    );
  }
  return (
    <span className={styles.confirm}>
      {failed ? COMMENT_TEXT.deleteFailed : COMMENT_TEXT.confirmDelete}{' '}
      <button type="button" className={styles.textButtonDanger} onClick={() => void confirm()} disabled={deleting}>
        {COMMENT_TEXT.delete}
      </button>
      <button type="button" className={styles.textButtonMuted} onClick={() => setAsking(false)} disabled={deleting}>
        {COMMENT_TEXT.cancel}
      </button>
    </span>
  );
}

// One comment: who wrote it (linking to their profile), when, what it says, its likes, and Delete if it's yours.
function CommentItem({ comment, onDeleted }: { comment: Comment; onDeleted: () => void }) {
  const { user } = useAuth();
  const { author } = comment;
  const profile = `/u/${author.username}`;
  return (
    <li className={styles.item}>
      <Link to={profile} tabIndex={-1} aria-hidden="true">
        <Avatar name={author.realName} seed={author.userId} imageId={author.userImageId} size={32} />
      </Link>
      <div className={styles.itemBody}>
        <p className={styles.itemHead}>
          <Link to={profile} className={styles.name}>
            {author.realName}
          </Link>
          <time className={styles.time} dateTime={comment.createdAt} title={new Date(comment.createdAt).toLocaleString()}>
            {timeAgo(comment.createdAt)}
          </time>
        </p>
        <p className={styles.text}>{comment.body}</p>
        <div className={styles.actions}>
          <CommentLikeButton comment={comment} />
          {user?.userId === author.userId && <DeleteComment commentId={comment.commentId} onDeleted={onDeleted} />}
        </div>
      </div>
    </li>
  );
}

// The comments under a post, opened from its card: a box to write one, then the comments, newest first.
// `onCountChange` lets the card update its count (+1 for a new comment, -1 for a deleted one). There are no replies.
export function CommentsSection({ postId, onCountChange }: { postId: string; onCountChange: (change: number) => void }) {
  const { comments, nextCursor, status, retry, loadingMore, loadMoreFailed, loadMore, add, remove } = useComments(postId);
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim() || posting) return;
    setPosting(true);
    setError(null);
    try {
      add(await commentsApi.create(postId, text));
      onCountChange(1);
      setText('');
    } catch (err) {
      setError(err);
    } finally {
      setPosting(false);
    }
  }

  return (
    <section className={styles.section} aria-label="Comments">
      <form className={styles.form} onSubmit={handleSubmit}>
        <textarea
          className={styles.input}
          aria-label={COMMENT_TEXT.fieldLabel}
          placeholder={COMMENT_TEXT.placeholder}
          rows={2}
          maxLength={COMMENT_MAX_LENGTH}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" size="medium" loading={posting} disabled={!text.trim()}>
          {COMMENT_TEXT.post}
        </Button>
      </form>
      <FormError error={error} />

      {status === 'loading' && (
        <div className={styles.loading}>
          <Spinner size={18} label="Loading comments" />
        </div>
      )}

      {status === 'error' && (
        <p className={styles.note}>
          {COMMENT_TEXT.loadFailed}{' '}
          <button type="button" className={styles.textButton} onClick={retry}>
            {COMMENT_TEXT.retry}
          </button>
        </p>
      )}

      {status === 'ready' && comments.length === 0 && <p className={styles.note}>{COMMENT_TEXT.empty}</p>}

      {comments.length > 0 && (
        <ul className={styles.list}>
          {comments.map((comment) => (
            <CommentItem
              key={comment.commentId}
              comment={comment}
              onDeleted={() => {
                remove(comment.commentId);
                onCountChange(-1);
              }}
            />
          ))}
        </ul>
      )}

      {nextCursor && (
        <div className={styles.more}>
          {loadMoreFailed && <p className={styles.note}>{COMMENT_TEXT.loadFailed}</p>}
          <button type="button" className={styles.textButton} onClick={() => void loadMore()} disabled={loadingMore}>
            {COMMENT_TEXT.loadMore}
          </button>
        </div>
      )}
    </section>
  );
}
