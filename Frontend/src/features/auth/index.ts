// The auth feature's public API. Other features import from here, never from files inside auth/.
export { AuthProvider, useAuth } from './AuthContext';
export { GuestOnly, RequireAuth } from './RouteGuards';
export { LoginPage } from './LoginPage';
export { RegisterPage } from './RegisterPage';
export type { User } from './types';
