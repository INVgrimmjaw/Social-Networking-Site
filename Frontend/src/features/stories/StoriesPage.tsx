import { GuestHeader } from '../../layout/GuestHeader';
import page from '../../layout/page.module.css';
import { SiteFooter } from '../../layout/SiteFooter';
import { Button, ButtonLink } from '../../shared/ui/Button';
import { cx } from '../../shared/ui/cx';
import { FormError } from '../../shared/ui/FormError';
import { Spinner } from '../../shared/ui/Spinner';
import { StoryCard } from '../posts';
import styles from './StoriesPage.module.css';
import { usePublicStories } from './usePublicStories';

const PAGE_SIZE = 12;

// Every story visitors can see without an account (the anonymous ones), newest first.
// Where the landing page's "View all stories" leads.
export function StoriesPage() {
  const { stories, nextCursor, status, error, loadingMore, loadMoreError, loadMore, reload } = usePublicStories(PAGE_SIZE);

  return (
    <div className={styles.shell}>
      <GuestHeader />
      <main className={cx(page.container, styles.main)}>
        <p className={page.eyebrow}>Stories</p>
        <h1 className={page.sectionTitle}>Every story, from the first rejection to the win.</h1>
        <p className={page.lead}>
          Real journeys, shared anonymously. Log in to see everyone’s stories, cheer them on and share your own.
        </p>

        {status === 'loading' && (
          <div className={styles.center}>
            <Spinner size={28} label="Loading stories" />
          </div>
        )}

        {status === 'error' && (
          <div className={styles.notice}>
            <FormError error={error} />
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          </div>
        )}

        {status === 'ready' && stories.length === 0 && (
          <div className={styles.notice}>
            <p>No stories yet. Yours could be the first.</p>
            <ButtonLink to="/register" arrow>
              Share your story
            </ButtonLink>
          </div>
        )}

        {status === 'ready' && stories.length > 0 && (
          <>
            <div className={styles.grid}>
              {stories.map((story) => (
                <StoryCard key={story.postId} post={story} />
              ))}
            </div>
            <div className={styles.more}>
              {nextCursor ? (
                <>
                  <FormError error={loadMoreError} />
                  <Button variant="secondary" loading={loadingMore} onClick={loadMore}>
                    Load more stories
                  </Button>
                </>
              ) : (
                <p className={styles.end}>That’s every story so far.</p>
              )}
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
