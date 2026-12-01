import { APP_NAME, LOGO_URL } from '../../config';
import styles from './Brand.module.css';

// The logo and the app name, its last letter in gold. At the top and bottom of every page.
export function Brand() {
  return (
    <span className={styles.brand}>
      <img className={styles.mark} src={LOGO_URL} alt="" width={44} height={44} />
      <span className={styles.name}>
        {APP_NAME.slice(0, -1)}
        <span className={styles.lastLetter}>{APP_NAME.slice(-1)}</span>
      </span>
    </span>
  );
}
