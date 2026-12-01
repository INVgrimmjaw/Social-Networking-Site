import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { timeAgo } from '../../shared/format/timeAgo';
import { usePolling } from '../../shared/hooks/usePolling';
import { Avatar } from '../../shared/ui/Avatar';
import { Card } from '../../shared/ui/Card';
import { AnswerRequest } from './AnswerRequest';
import { followsApi, type FollowRequest } from './api';
import styles from './Follows.module.css';

// How often to look for new requests while this list is on screen, in milliseconds.
const POLL_INTERVAL_MS = 10_000;

// The requests waiting for you to accept or deny. Shows nothing when there are none.
// onAnswered: after each accept or deny (for example to refresh an unread count).
export function FollowRequests({ onAnswered }: { onAnswered?: () => void }) {
  const [requests, setRequests] = useState<FollowRequest[]>([]);

  const load = useCallback(() => {
    followsApi.listRequests().then(setRequests, () => {});
  }, []);

  useEffect(load, [load]);
  usePolling(load, POLL_INTERVAL_MS);

  if (requests.length === 0) return null;

  function handleAnswered(userId: string) {
    setRequests((current) => current.filter((request) => request.requester.userId !== userId));
    onAnswered?.();
  }

  return (
    <Card as="section" className={styles.requests} aria-labelledby="follow-requests-title">
      <h2 id="follow-requests-title" className={styles.requestsTitle}>
        Follow requests <span className={styles.count}>{requests.length}</span>
      </h2>
      <ul className={styles.requestList}>
        {requests.map(({ requester, requestedAt }) => (
          <li key={requester.userId} className={styles.request}>
            <Link to={`/u/${requester.username}`} className={styles.person}>
              <Avatar name={requester.realName} seed={requester.userId} imageId={requester.userImageId} size={44} />
              <span className={styles.personText}>
                <span className={styles.personName}>{requester.realName}</span>
                <span className={styles.personMeta}>
                  @{requester.username} · {timeAgo(requestedAt)}
                </span>
              </span>
            </Link>
            <AnswerRequest userId={requester.userId} name={requester.realName} onAnswered={() => handleAnswered(requester.userId)} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
