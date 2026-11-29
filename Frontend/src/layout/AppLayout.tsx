import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '../features/auth';
import { useUnreadCount } from '../features/chat';
import { Avatar } from '../shared/ui/Avatar';
import { Button } from '../shared/ui/Button';
import { cx } from '../shared/ui/cx';
import { ChatIcon, CompassIcon, HomeIcon } from '../shared/ui/icons';
import { Wordmark } from '../shared/ui/Wordmark';
import styles from './AppLayout.module.css';

type NavItem = { to: string; label: string; icon: ReactNode; end: boolean; showsUnread?: boolean };

// The pages in the header menu. `end` makes Feed active only on "/" itself, not on every page under it.
// `showsUnread` puts the number of chats with unread messages next to the link.
const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Feed', icon: <HomeIcon />, end: true },
  { to: '/explore', label: 'Explore', icon: <CompassIcon />, end: false },
  { to: '/messages', label: 'Messages', icon: <ChatIcon />, end: false, showsUnread: true },
];

// The frame around every logged-in page: header on top, the page below.
export function AppLayout() {
  const { user, logout } = useAuth();
  const unreadChats = useUnreadCount();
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
            <Wordmark />
          </Link>

          <nav className={styles.nav} aria-label="Main">
            {NAV_ITEMS.map((item) => {
              const unread = item.showsUnread ? unreadChats : 0;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => cx(styles.navLink, isActive && styles.navLinkActive)}
                  aria-label={unread > 0 ? `${item.label}, ${unread} unread` : undefined}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {unread > 0 && (
                    <span className={styles.badge} aria-hidden="true">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </NavLink>
              );
            })}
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

// The narrow centered column that most pages sit in. In App.tsx, pages inside this route get it.
// Pages that need the full width (Messages) are left outside it.
export function PageColumn() {
  return (
    <div className={styles.column}>
      <Outlet />
    </div>
  );
}
