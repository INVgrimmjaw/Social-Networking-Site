import { ApiError } from '../api/client';
import styles from './FormError.module.css';

// Shows an error from a failed request. Validation errors list every problem the server found.
export function FormError({ error }: { error: unknown }) {
  if (!error) return null;

  const details = error instanceof ApiError ? error.errors : [];
  const message = details.length > 0 ? 'Please fix the following:' : error instanceof Error ? error.message : 'Something went wrong';

  return (
    <div className={styles.error} role="alert">
      <p className={styles.message}>{message}</p>
      {details.length > 0 && (
        <ul className={styles.list}>
          {details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
