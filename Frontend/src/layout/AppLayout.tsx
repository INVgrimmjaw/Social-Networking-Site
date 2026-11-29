import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { APP_NAME } from '../config';
import { useAuth } from '../features/auth';
import { Avatar } from '../shared/ui/Avatar';
import { Button } from '../shared/ui/Button';
import { cx } from '../shared/ui/cx';
import { Logo } from '../shared/ui/Logo';
import styles from './AppLayout.module.css';

// The pages in the header menu. `end` makes Feed active only on "/" itself, not on every page under it.
const NAV_ITEMS = [
  { to: '/', label: 'Feed', end: true },
  { to: '/explore', label: 'Explore', end: false },
];

// The frame around every logged-in page: header on top, the page below.
export function AppLayout() {
  const { user, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand}>
            <Logo size={28} />
            <span>{APP_NAME}</span>
          </Link>

          <nav className={styles.nav} aria-label="Main">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => cx(styles.navLink, isActive && styles.navLinkActive)}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {user && (
            <div className={styles.account}>
              <Avatar name={user.realName} seed={user.userId} size={34} />
              <div className={styles.who}>
                <span className={styles.name}>{user.realName}</span>
                <span className={styles.handle}>@{user.username}</span>
              </div>
              <Button variant="secondary" loading={loggingOut} onClick={handleLogout}>
                Log out
              </Button>
            </div>
          )}
        </div>
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
