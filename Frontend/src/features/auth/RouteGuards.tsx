import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Spinner } from '../../shared/ui/Spinner';
import { useAuth } from './AuthContext';
import styles from './RouteGuards.module.css';

// Shown while the app is still finding out whether someone is logged in.
function FullPageSpinner() {
  return (
    <div className={styles.center}>
      <Spinner size={28} label="Loading" />
    </div>
  );
}

// Pages for logged-in users. Everyone else goes to /login, which sends them back here afterwards,
// except on the home page (/), where they see `guestHome` instead when one is given.
export function RequireAuth({ children, guestHome }: { children: ReactNode; guestHome?: ReactNode }) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageSpinner />;
  if (!user) {
    if (guestHome && location.pathname === '/') return guestHome;
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}

// The login and register pages. A logged-in user goes where they were headed, or to the feed.
export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  if (status === 'loading') return <FullPageSpinner />;
  if (user) return <Navigate to={from} replace />;
  return children;
}
