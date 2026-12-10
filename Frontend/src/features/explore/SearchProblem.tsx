import { ApiError } from '../../shared/api/client';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import styles from './ExplorePage.module.css';

// The server refused the search itself (400), for example a page opened before a deploy asking in an old way.
// Nothing the visitor typed can be fixed there, so the results show "No … match" instead of an error.
export const searchWasRefused = (error: unknown) => error instanceof ApiError && error.status === 400;

// Any other failure (no connection, the server down): a plain message and a way to try again.
export function SearchFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className={styles.message}>
      <h2 className={styles.messageTitle}>We couldn't search just now</h2>
      <p className={styles.messageText}>Check your connection and try again.</p>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </Card>
  );
}
