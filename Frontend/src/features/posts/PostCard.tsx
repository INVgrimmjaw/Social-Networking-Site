import { useState } from 'react';
import { Link } from 'react-router';
import { timeAgo } from '../../shared/format/timeAgo';
import { Card } from '../../shared/ui/Card';
import { MessageButton } from '../chat';
import { CommentsSection, CommentsToggle } from '../comments';
import { AuthorAvatar } from './AuthorAvatar';
import { CheerButton } from './CheerButton';
import { formatDay, formatDetailKey, formatDetailValue, searchDuration } from './format';
import { hiringMethodText } from './options';
import styles from './PostCard.module.css';
import { PostImages } from './PostImages';
import { StoryText } from './StoryText';
import type { Post } from './types';

// One story in the feed, in full: author (or Anonymous), role and company, how long the search took,
// hiring method and dates, the story with Read more, other details, images, cheers, comments and a Message button.
export function PostCard({ post }: { post: Post }) {
  const { author, content } = post;
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentCount, setCommentCount] = useState(post.commentCount);
  const duration = searchDuration(content.searchStartDate, content.searchEndDate);
  const details = Object.entries(content.otherDetails);
  const authorName = author?.realName ?? 'Anonymous';

  return (
    <Card as="article" className={styles.card}>
      <header className={styles.header}>
        {/* The author's name and photo open their profile; an anonymous story has neither. */}
        {author ? (
          <Link to={`/u/${author.username}`} className={styles.avatarLink} tabIndex={-1} aria-hidden="true">
            <AuthorAvatar author={author} />
          </Link>
        ) : (
          <AuthorAvatar author={author} />
        )}
        <div className={styles.byline}>
          {author ? (
            <Link to={`/u/${author.username}`} className={styles.author}>
              {authorName}
            </Link>
          ) : (
            <span className={styles.author}>{authorName}</span>
          )}
          <span className={styles.meta}>
            {author ? `@${author.username}` : 'Shared anonymously'} ·{' '}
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
          <dd>{hiringMethodText(content)}</dd>
        </div>
        <div className={styles.fact}>
          <dt>Search period</dt>
          <dd>
            {formatDay(content.searchStartDate)} – {formatDay(content.searchEndDate)}
          </dd>
        </div>
      </dl>

      {content.story && <StoryText story={content.story} />}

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

      <PostImages images={post.images} authorName={authorName} />

      <footer className={styles.footer}>
        <CheerButton post={post} />
        <CommentsToggle count={commentCount} open={commentsOpen} onToggle={() => setCommentsOpen((open) => !open)} />
        {/* Nobody can message the author of an anonymous story: that would give them away. */}
        {author && (
          <span className={styles.footerEnd}>
            <MessageButton userId={author.userId} />
          </span>
        )}
      </footer>

      {commentsOpen && (
        <CommentsSection postId={post.postId} onCountChange={(change) => setCommentCount((count) => count + change)} />
      )}
    </Card>
  );
}
