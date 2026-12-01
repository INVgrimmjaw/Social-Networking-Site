import { timeAgo } from '../../shared/format/timeAgo';
import { Avatar } from '../../shared/ui/Avatar';
import { Card } from '../../shared/ui/Card';
import { BookmarkIcon, HeartIcon } from '../../shared/ui/icons';
import { useAuth } from '../auth';
import { MessageButton } from '../chat';
import { formatDay, formatDetailKey, formatDetailValue, searchDuration } from './format';
import { APPLIED_THROUGH, HIRING_METHODS, labelFor } from './options';
import styles from './PostCard.module.css';
import { PostImages } from './PostImages';
import type { Post } from './types';

export function PostCard({ post }: { post: Post }) {
  const { user } = useAuth();
  const { author, content } = post;
  // Your own posts show your current photo, even one you changed after the feed loaded.
  const authorImageId = user?.userId === author.userId ? user.userImageId : author.userImageId;
  const duration = searchDuration(content.searchStartDate, content.searchEndDate);
  const details = Object.entries(content.otherDetails);

  return (
    <Card as="article" className={styles.card}>
      <header className={styles.header}>
        <Avatar name={author.realName} seed={author.userId} imageId={authorImageId} />
        <div className={styles.byline}>
          <span className={styles.author}>{author.realName}</span>
          <span className={styles.meta}>
            @{author.username} ·{' '}
            <time dateTime={post.createdAt} title={new Date(post.createdAt).toLocaleString()}>
              {timeAgo(post.createdAt)}
            </time>
          </span>
        </div>
      </header>

      <div className={styles.summary}>
        <div className={styles.headline}>
          <h2 className={styles.role}>{content.role}</h2>
          <p className={styles.company}>{content.company.name}</p>
        </div>
        <div className={styles.duration} title={`${duration.days} days`}>
          <span className={styles.durationValue}>{duration.label}</span>
          <span className={styles.durationCaption}>job search</span>
        </div>
      </div>

      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>Hiring method</dt>
          <dd>{labelFor(HIRING_METHODS, content.hiringMethod)}</dd>
        </div>
        <div className={styles.fact}>
          <dt>Applied through</dt>
          <dd>{labelFor(APPLIED_THROUGH, content.appliedThrough)}</dd>
        </div>
        <div className={styles.fact}>
          <dt>Search period</dt>
          <dd>
            {formatDay(content.searchStartDate)} – {formatDay(content.searchEndDate)}
          </dd>
        </div>
      </dl>

      {details.length > 0 && (
        <dl className={styles.details}>
          {details.map(([key, value]) => (
            <div key={key} className={styles.detail}>
              <dt>{formatDetailKey(key)}</dt>
              <dd>{formatDetailValue(value)}</dd>
            </div>
          ))}
        </dl>
      )}

      <PostImages images={post.images} authorName={author.realName} />

      {/* Counts only for now: liking and saving don't exist on the backend yet. */}
      <footer className={styles.footer}>
        <span className={styles.stat}>
          <HeartIcon /> {post.likes} {post.likes === 1 ? 'like' : 'likes'}
        </span>
        <span className={styles.stat}>
          <BookmarkIcon /> {post.saves} {post.saves === 1 ? 'save' : 'saves'}
        </span>
        <span className={styles.footerEnd}>
          <MessageButton userId={author.userId} />
        </span>
      </footer>
    </Card>
  );
}
