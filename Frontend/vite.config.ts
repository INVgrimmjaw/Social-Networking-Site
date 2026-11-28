import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// In development the browser only talks to Vite (localhost:5173), and Vite forwards /api to the
// backend. Being on one origin means the login cookies work without any CORS setup.
// BACKEND_URL (set in .env.local, see .env.example) says where the backend runs.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react()],
    server: {
      proxy: { '/api': env.BACKEND_URL || 'http://localhost:3000' },
    },
  };
});
