// Shown in the header and the footer. The tab title, the search description and the link preview are in index.html.
export const APP_NAME = 'InspyreX';

// The logo mark, served from Frontend/public.
export const LOGO_URL = `${import.meta.env.BASE_URL}logo.svg`;

// Where API requests go. In development Vite forwards /api to the backend (see vite.config.ts).
// For a deployed build, set VITE_API_BASE_URL if the API lives elsewhere.
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '/api';
