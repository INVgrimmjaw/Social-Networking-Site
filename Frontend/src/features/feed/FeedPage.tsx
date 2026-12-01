import { CreatePostForm, PostCard } from '../posts';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import styles from './FeedPage.module.css';
import { useFeed } from './useFeed';

// Grey outlines of two posts while the first page loads, so the page doesn't jump when they arrive.
function LoadingPlaceholder() {
  return (
    <div className={styles.list} aria-busy="true" aria-label="Loading posts">
      {[0, 1].map((key) => (
        <Card key={key} className={styles.skeleton}>
          <div className={styles.skeletonRow}>
            <span className={styles.skeletonCircle} />
            <span className={styles.skeletonLine} style={{ width: '35%' }} />
          </div>
          <span className={styles.skeletonLine} style={{ width: '60%', height: 18 }} />
          <span className={styles.skeletonLine} style={{ width: '90%' }} />
        </Card>
      ))}
    </div>
  );
}

// The home page for logged-in users: the share form, then every story, newest first, 20 at a time.
// useFeed does the loading; this only shows each state (loading, error, empty, the list, Load more).
export function FeedPage() {
  const { posts, nextCursor, status, error, loadingMore, loadMoreError, loadMore, reload, addPost } = useFeed();

  return (
    <div className={styles.page}>
      {/* A new story goes straight to the top of the list, without reloading. */}
      <CreatePostForm onCreated={addPost} />

      <h1 className={styles.heading}>Latest stories</h1>

      {status === 'loading' && <LoadingPlaceholder />}

      {status === 'error' && (
        <Card className={styles.message}>
          <FormError error={error} />
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </Card>
      )}

      {status === 'ready' && posts.length === 0 && (
        <Card className={styles.message}>
          <h2 className={styles.messageTitle}>No stories yet</h2>
          <p className={styles.messageText}>Be the first to share your story. It helps everyone see what it really takes.</p>
        </Card>
      )}

      {status === 'ready' && posts.length > 0 && (
        <div className={styles.list}>
          {posts.map((post) => (
            <PostCard key={post.postId} post={post} />
          ))}
        </div>
      )}

      {status === 'ready' && nextCursor && (
        <div className={styles.more}>
          <FormError error={loadMoreError} />
          <Button variant="secondary" loading={loadingMore} onClick={loadMore}>
            Load more
          </Button>
        </div>
      )}

      {status === 'ready' && !nextCursor && posts.length > 0 && <p className={styles.end}>You're all caught up.</p>}
    </div>
  );
}
