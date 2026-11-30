import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useAuth } from '../features/auth';
import { useUnreadCount } from '../features/chat';
import { useUnreadNotificationCount } from '../features/notifications';
import { Avatar } from '../shared/ui/Avatar';
import { Button } from '../shared/ui/Button';
import { cx } from '../shared/ui/cx';
import { BellIcon, ChatIcon, CompassIcon, HomeIcon } from '../shared/ui/icons';
import { Wordmark } from '../shared/ui/Wordmark';
import styles from './AppLayout.module.css';

type Badge = 'unreadChats' | 'unreadNotifications';
type NavItem = { to: string; label: string; icon: ReactNode; end: boolean; badge?: Badge };

// The pages in the header menu. `end` makes Feed active only on "/" itself, not on every page under it.
// `badge` puts a count next to the link: chats with unread messages, or unread notifications.
const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Feed', icon: <HomeIcon />, end: true },
  { to: '/explore', label: 'Explore', icon: <CompassIcon />, end: false },
  { to: '/messages', label: 'Messages', icon: <ChatIcon />, end: false, badge: 'unreadChats' },
  { to: '/notifications', label: 'Notifications', icon: <BellIcon />, end: false, badge: 'unreadNotifications' },
];

// The frame around every logged-in page: header on top, the page below.
export function AppLayout() {
  const { user, logout } = useAuth();
  const badges: Record<Badge, number> = {
    unreadChats: useUnreadCount(),
    unreadNotifications: useUnreadNotificationCount(),
  };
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
              const unread = item.badge ? badges[item.badge] : 0;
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
