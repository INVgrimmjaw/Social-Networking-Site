import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { APP_NAME } from '../config';
import { Brand } from '../shared/ui/Brand';
import { cx } from '../shared/ui/cx';
import styles from './SiteHeader.module.css';

type Props = {
  nav?: ReactNode; // the links in the middle (the logged-in app keeps its menu on the left instead)
  actions: ReactNode; // the buttons on the right
  // 'site' drops its links on narrow screens; 'app' takes its height from the app's layout.
  variant?: 'site' | 'app';
};

// The top of every page: the logo on the left, links in the middle, actions on the right.
export function SiteHeader({ nav, actions, variant = 'site' }: Props) {
  return (
    <header className={cx(styles.header, styles[variant])}>
      <Link to="/" className={styles.brand} aria-label={`${APP_NAME}, home`} onClick={() => window.scrollTo(0, 0)}>
        <Brand />
      </Link>
      {nav && <div className={styles.nav}>{nav}</div>}
      <div className={styles.actions}>{actions}</div>
    </header>
  );
}
