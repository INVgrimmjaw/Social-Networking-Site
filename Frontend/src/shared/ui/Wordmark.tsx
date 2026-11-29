import { APP_NAME } from '../../config';
import { cx } from './cx';
import styles from './Wordmark.module.css';

// The app name written in the brand gradient. It stands in for a logo until there is one.
export function Wordmark({ size = 'medium' }: { size?: 'medium' | 'large' }) {
  return <span className={cx(styles.wordmark, styles[size])}>{APP_NAME}</span>;
}
