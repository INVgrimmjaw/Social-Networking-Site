import { Link } from 'react-router';
import { timeAgo } from '../../shared/format/timeAgo';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { cx } from '../../shared/ui/cx';
import { FormError } from '../../shared/ui/FormError';
import { BellIcon } from '../../shared/ui/icons';
import { Spinner } from '../../shared/ui/Spinner';
import { FollowRequests } from '../follows';
import { displayFor } from './display';
import styles from './NotificationsPage.module.css';
import type { AppNotification } from './types';
import { refreshNotificationCount } from './unread';
import { useNotifications } from './useNotifications';

// /notifications: follow requests to answer at the top, then every notification, newest first.
// Opening one marks it read and goes where it points (the chat, or the person's profile).
export function NotificationsPage() {
  const list = useNotifications();
  const hasUnread = list.notifications.some((notification) => !notification.read);

  return (
    <div className={styles.page}>
      {/* Answering a request also clears its notification, so the count goes down. */}
      <FollowRequests onAnswered={refreshNotificationCount} />

      <Card className={styles.card}>
        <header className={styles.header}>
          <h1 className={styles.title}>Notifications</h1>
          {hasUnread && (
            <Button variant="ghost" className={styles.markAll} loading={list.markingAll} onClick={list.markAllRead}>
              Mark all as read
            </Button>
          )}
        </header>

        {list.markAllError !== null && (
          <div className={styles.notice}>
            <FormError error={list.markAllError} />
          </div>
        )}

        {list.status === 'loading' && (
          <div className={styles.center}>
            <Spinner size={24} label="Loading notifications" />
          </div>
        )}

        {list.status === 'error' && (
          <div className={styles.center}>
            <FormError error={list.error} />
            <Button variant="secondary" onClick={list.retry}>
              Try again
            </Button>
          </div>
        )}

        {list.status === 'ready' && list.notifications.length === 0 && (
          <div className={styles.center}>
            <span className={styles.emptyIcon}>
              <BellIcon />
            </span>
            <h2 className={styles.emptyTitle}>No notifications yet</h2>
            <p className={styles.emptyText}>When someone messages you or asks to follow you, you'll see it here.</p>
          </div>
        )}

        {list.status === 'ready' && list.notifications.length > 0 && (
          <ul className={styles.list}>
            {list.notifications.map((notification) => (
              <li key={notification.notificationId}>
                <NotificationItem notification={notification} onOpen={() => !notification.read && list.markRead(notification.notificationId)} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      {list.status === 'ready' && list.nextCursor && (
        <div className={styles.more}>
          <FormError error={list.loadMoreError} />
          <Button variant="secondary" loading={list.loadingMore} onClick={list.loadMore}>
            Load more
          </Button>
        </div>
      )}

      {list.status === 'ready' && !list.nextCursor && list.notifications.length > 0 && (
        <p className={styles.end}>That's everything.</p>
      )}
    </div>
  );
}

type ItemProps = { notification: AppNotification; onOpen: () => void };

// One notification. Opening it marks it read and, for most kinds, goes to what it's about.
function NotificationItem({ notification, onOpen }: ItemProps) {
  const display = displayFor(notification);
  const link = display.link(notification);
  const detail = display.detail?.(notification)?.replace(/\s+/g, ' ');
  const className = cx(styles.item, !notification.read && styles.unread);

  const content = (
    <>
      <span className={styles.picture}>
        {notification.actor ? (
          <Avatar
            name={notification.actor.realName}
            seed={notification.actor.userId}
            imageId={notification.actor.userImageId}
            size={44}
          />
        ) : (
          <span className={styles.appPicture}>
            <BellIcon />
          </span>
        )}
        <span className={styles.kind}>{display.icon}</span>
      </span>

      <span className={styles.body}>
        <span className={styles.text}>
          {!notification.read && <span className={styles.srOnly}>Unread: </span>}
          {display.text(notification)}
        </span>
        {detail && <span className={styles.detail}>{detail}</span>}
        <time className={styles.time} dateTime={notification.occurredAt} title={new Date(notification.occurredAt).toLocaleString()}>
          {timeAgo(notification.occurredAt)}
        </time>
      </span>

      {!notification.read && <span className={styles.dot} aria-hidden="true" />}
    </>
  );

  return link ? (
    <Link to={link} className={className} onClick={onOpen}>
      {content}
    </Link>
  ) : (
    <button type="button" className={className} onClick={onOpen}>
      {content}
    </button>
  );
}
