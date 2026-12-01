import { useState, type ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../features/auth';
import { useUnreadCount } from '../features/chat';
import { useUnreadNotificationCount } from '../features/notifications';
import { ProfilePhotoButton } from '../features/users';
import { Button } from '../shared/ui/Button';
import { cx } from '../shared/ui/cx';
import { BellIcon, ChatIcon, CompassIcon, HomeIcon, UserIcon } from '../shared/ui/icons';
import styles from './AppLayout.module.css';
import { SiteFooter } from './SiteFooter';
import { SiteHeader } from './SiteHeader';

type Badge = 'unreadChats' | 'unreadNotifications';
type NavItem = { to: string; label: string; icon: ReactNode; end: boolean; badge?: Badge };

// The pages in the side menu. `end` makes Feed active only on "/" itself, not on every page under it.
// `badge` puts a count next to the link: chats with unread messages, or unread notifications.
const navItems = (username: string): NavItem[] => [
  { to: '/', label: 'Feed', icon: <HomeIcon />, end: true },
  { to: '/explore', label: 'Explore', icon: <CompassIcon />, end: false },
  { to: '/messages', label: 'Messages', icon: <ChatIcon />, end: false, badge: 'unreadChats' },
  { to: '/notifications', label: 'Notifications', icon: <BellIcon />, end: false, badge: 'unreadNotifications' },
  { to: `/u/${username}`, label: 'Profile', icon: <UserIcon />, end: false },
];

// The frame around every logged-in page: the site header and footer, the menu on the left, the page beside it.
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

  const account = user && (
    <div className={styles.account}>
      <ProfilePhotoButton size={36} />
      <div className={styles.who}>
        <span className={styles.name}>{user.realName}</span>
        <span className={styles.handle}>@{user.username}</span>
      </div>
      <Button variant="dark" loading={loggingOut} onClick={handleLogout}>
        Log out
      </Button>
    </div>
  );

  return (
    <div className={styles.shell}>
      <SiteHeader variant="app" actions={account} />
      <div className={styles.body}>
        <div className={styles.sidebar}>
          <nav className={styles.nav} aria-label="Main">
            {navItems(user?.username ?? '').map((item) => {
              const unread = item.badge ? badges[item.badge] : 0;
              return (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => cx(styles.navLink, isActive && styles.navLinkActive)}
                  aria-label={unread > 0 ? `${item.label}, ${unread} unread` : undefined}
                >
                  {item.icon}
                  <span className={styles.label}>{item.label}</span>
                  {unread > 0 && (
                    <span className={styles.badge} aria-hidden="true">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
      <SiteFooter />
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
