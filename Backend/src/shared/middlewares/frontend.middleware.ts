import express, { Router } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';

// Serves the built frontend (Frontend/dist, made by `npm run build` there) from the same address as the
// API, so the login cookies work without CORS. Returns null when the folder doesn't exist (development,
// where Vite serves the frontend instead).
//
// Caching: files under assets/ have a content hash in their name, so they never change and are cached
// for a year; index.html is always re-checked, so a new deploy shows up on the next page load.
export function frontendRoutes(dir: string): Router | null {
  const indexFile = path.join(dir, 'index.html');
  if (!existsSync(indexFile)) return null;

  const router = Router();
  router.use(
    express.static(dir, {
      index: false,
      setHeaders(res, filePath) {
        const inAssets = filePath.includes(`${path.sep}assets${path.sep}`);
        res.setHeader('Cache-Control', inAssets ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
      },
    }),
  );
  // Any other page address (/, /u/priya, /messages/…) gets the app, which shows the right page itself.
  router.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexFile);
  });
  return router;
}
