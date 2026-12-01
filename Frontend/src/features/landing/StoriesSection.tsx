import page from '../../layout/page.module.css';
import { Button, ButtonLink } from '../../shared/ui/Button';
import { cx } from '../../shared/ui/cx';
import { FormError } from '../../shared/ui/FormError';
import { Spinner } from '../../shared/ui/Spinner';
import { StoryCard, type Post } from '../posts';
import { STORIES } from './content';
import styles from './StoriesSection.module.css';

type Props = {
  stories: Post[];
  status: 'loading' | 'ready' | 'error';
  error: unknown;
  reload: () => void;
};

// "This week's stories": the newest stories anyone can see, and the way to all of them.
export function StoriesSection({ stories, status, error, reload }: Props) {
  return (
    <section id="stories" className={cx(page.container, styles.section)} aria-labelledby="stories-title">
      <div className={styles.head}>
        <div>
          <p className={page.eyebrow}>{STORIES.eyebrow}</p>
          <h2 id="stories-title" className={page.sectionTitle}>
            {STORIES.title}
          </h2>
        </div>
        <ButtonLink to={STORIES.viewAll.href} variant="dark" arrow>
          {STORIES.viewAll.label}
        </ButtonLink>
      </div>

      <p className={styles.label}>{STORIES.label}</p>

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
          <p>{STORIES.empty}</p>
          <ButtonLink to={STORIES.emptyAction.href} arrow>
            {STORIES.emptyAction.label}
          </ButtonLink>
        </div>
      )}

      {status === 'ready' && stories.length > 0 && (
        <div className={styles.grid}>
          {stories.map((story) => (
            <StoryCard key={story.postId} post={story} />
          ))}
        </div>
      )}
    </section>
  );
}
