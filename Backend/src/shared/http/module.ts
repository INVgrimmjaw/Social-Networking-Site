import type { Router } from 'express';

// What each feature module hands to app.ts: where to mount it and its routes.
export type ApiModule = {
  basePath: string;
  router: Router;
};
