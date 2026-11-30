import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuthProvider, GuestOnly, LoginPage, RegisterPage, RequireAuth } from './features/auth';
import { MessagesPage } from './features/chat';
import { ExplorePage } from './features/explore';
import { FeedPage } from './features/feed';
import { NotificationsPage } from './features/notifications';
import { AppLayout, PageColumn } from './layout/AppLayout';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
          <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
            {/* Pages in the narrow centered column. */}
            <Route element={<PageColumn />}>
              <Route path="/" element={<FeedPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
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
