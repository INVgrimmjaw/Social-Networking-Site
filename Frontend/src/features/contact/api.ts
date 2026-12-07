import { apiRequest } from '../../shared/api/client';

export type ContactInput = { message: string; email: string };

// The only place the contact feature talks to the backend.
export const contactApi = {
  // Sends a message from the Contact box; the backend emails it to the site's owner. An empty email is left out.
  send: ({ message, email }: ContactInput) =>
    apiRequest<null>('/contact', { method: 'POST', body: { message, email: email.trim() || undefined } }),
};
