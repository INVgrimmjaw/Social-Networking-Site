import { apiRequest } from '../../shared/api/client';

// The only place the contact feature talks to the backend.
export const contactApi = {
  // Sends a message from the Contact box (logged in only). The backend emails it to the site's owner,
  // with the user's name and account email so they can reply.
  send: (message: string) => apiRequest<null>('/contact', { method: 'POST', body: { message } }),
};
