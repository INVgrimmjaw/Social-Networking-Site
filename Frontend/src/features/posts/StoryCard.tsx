import { timeAgo } from '../../shared/format/timeAgo';
import { cx } from '../../shared/ui/cx';
import { HeartIcon } from '../../shared/ui/icons';
import { AuthorAvatar } from './AuthorAvatar';
import { formatDay, formatDetailKey, formatDetailValue, searchDuration } from './format';
import { hiringMethodText } from './options';
import styles from './StoryCard.module.css';
import { StoryText } from './StoryText';
import type { Post } from './types';

type Props = {
  post: Post;
  details?: number; // how many of the post's other details it has room for
  className?: string;
};

// A post in brief, for grids of stories (the landing and stories pages): who and when, the role and
// company, how long the search took and how, their story (folded), a few details, and the cheers.
// PostCard shows everything.
export function StoryCard({ post, details: detailsShown = 3, className }: Props) {
  const { author, content } = post;
  const duration = searchDuration(content.searchStartDate, content.searchEndDate);
  const details = Object.entries(content.otherDetails).slice(0, detailsShown);

  return (
    <article className={cx(styles.card, className)}>
      <header className={styles.header}>
        <AuthorAvatar author={author} size={44} />
        <span className={styles.who}>
          <span className={styles.name}>{author?.realName ?? 'Anonymous'}</span>
          <span className={styles.meta}>
            <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
          </span>
        </span>
        <span className={styles.duration} title={`${duration.days} days of searching`}>
          {duration.label}
        </span>
      </header>

      <span className={styles.tag}>{hiringMethodText(content)}</span>
      <h3 className={styles.title}>{content.role}</h3>
      <p className={styles.company}>{content.company.name}</p>
      {/* The first lines of their story, with Read more for the rest. */}
      {content.story && <StoryText story={content.story} lines={3} compact />}

      <dl className={styles.facts}>
        <div>
          <dt>Searched:</dt>{' '}
          <dd>
            {formatDay(content.searchStartDate)} – {formatDay(content.searchEndDate)}
          </dd>
        </div>
        {details.map(([key, value]) => (
          <div key={key}>
            <dt>{formatDetailKey(key)}:</dt> <dd>{formatDetailValue(value)}</dd>
          </div>
        ))}
      </dl>

      <footer className={styles.footer}>
        <span className={styles.cheers}>
          <HeartIcon /> {post.cheers} {post.cheers === 1 ? 'cheer' : 'cheers'}
        </span>
      </footer>
    </article>
  );
}
