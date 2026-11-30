import { apiRequest } from '../../shared/api/client';
import type { NotificationPage } from './types';

// The only place the notifications feature talks to the backend.
export const notificationsApi = {
  // Newest first. Pass the previous page's nextCursor to get the following page.
  list: ({ limit, cursor }: { limit: number; cursor?: string | null }) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    return apiRequest<NotificationPage>(`/notifications?${params}`);
  },

  getUnreadCount: async (): Promise<number> => {
    const { unreadCount } = await apiRequest<{ unreadCount: number }>('/notifications/unread');
    return unreadCount;
  },

  markRead: (notificationId: string) =>
    apiRequest<null>(`/notifications/${encodeURIComponent(notificationId)}/read`, { method: 'POST' }),

  markAllRead: () => apiRequest<null>('/notifications/read-all', { method: 'POST' }),
};
