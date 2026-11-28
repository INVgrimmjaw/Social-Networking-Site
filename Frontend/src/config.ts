// Shown in the header, the browser tab and the login screens. A placeholder until you pick a name.
export const APP_NAME = 'HireReal';
export const APP_TAGLINE = 'Real data on the skills and time it takes to get hired.';

// Where API requests go. In development Vite forwards /api to the backend (see vite.config.ts).
// For a deployed build, set VITE_API_BASE_URL if the API lives elsewhere.
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '/api';
