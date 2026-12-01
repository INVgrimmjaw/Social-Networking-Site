import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuthProvider, GuestOnly, LoginPage, RegisterPage, RequireAuth } from './features/auth';
import { MessagesPage } from './features/chat';
import { ExplorePage } from './features/explore';
import { FeedPage } from './features/feed';
import { LandingPage } from './features/landing';
import { NotificationsPage } from './features/notifications';
import { ProfilePage } from './features/profile';
import { StoriesPage } from './features/stories';
import { AppLayout, PageColumn } from './layout/AppLayout';

// Every page and its address. Logged-in pages share AppLayout (header, side menu, footer);
// RequireAuth sends visitors to /login, and GuestOnly sends logged-in users away from the login pages.
export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
          {/* The stories anyone can see. Logged-in users have them all in their feed, so they go there. */}
          <Route path="/stories" element={<GuestOnly><StoriesPage /></GuestOnly>} />
          {/* Logged-out visitors see the landing page at / and are sent to /login from the other pages. */}
          <Route element={<RequireAuth guestHome={<LandingPage />}><AppLayout /></RequireAuth>}>
            {/* Pages in the narrow centered column. */}
            <Route element={<PageColumn />}>
              <Route path="/" element={<FeedPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/u/:username" element={<ProfilePage />} />
            </Route>
            {/* Full width and height. */}
            <Route path="/messages/:conversationId?" element={<MessagesPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
