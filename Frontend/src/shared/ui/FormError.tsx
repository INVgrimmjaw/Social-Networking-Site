import { ApiError } from '../api/client';
import styles from './FormError.module.css';
import { AlertCircleIcon } from './icons';

// Shows what went wrong with a request, in plain words: each problem the server found on its own line
// (such as "Username must be 3-30 characters…"), or the request's own message.
export function FormError({ error }: { error: unknown }) {
  if (!error) return null;

  const details = error instanceof ApiError ? error.errors : [];
  const lines = details.length > 0 ? details : [error instanceof Error ? error.message : 'Something went wrong. Please try again.'];

  return (
    <div className={styles.error} role="alert">
      {lines.map((line) => (
        <p key={line} className={styles.line}>
          <AlertCircleIcon />
          <span>{line}</span>
        </p>
      ))}
    </div>
  );
}
