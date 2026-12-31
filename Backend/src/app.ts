import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import { env } from './config/env';
import { authModule } from './modules/auth';
import { chatModule } from './modules/chat';
import { commentsModule } from './modules/comments';
import { contactModule } from './modules/contact';
import { exploreModule } from './modules/explore';
import { feedModule } from './modules/feed';
import { followsModule } from './modules/follows';
import { healthModule } from './modules/health';
import { imagesModule } from './modules/images';
import { notificationsModule } from './modules/notifications';
import { postsModule } from './modules/posts';
import { usersModule } from './modules/users';
import { errorHandler, notFound } from './shared/middlewares/error.middleware';
import { rateLimit } from './shared/http/rateLimit';
import { frontendRoutes } from './shared/middlewares/frontend.middleware';
import { requestLog } from './shared/middlewares/requestLog.middleware';
import { securityHeaders } from './shared/middlewares/security.middleware';

// Each feature lives in src/modules/<name> and is plugged in here.
// To add, remove or replace a feature, change this list.
const modules = [
  healthModule,
  authModule,
  postsModule,
  commentsModule,
  feedModule,
  exploreModule,
  usersModule,
  chatModule,
  notificationsModule,
  imagesModule,
  followsModule,
  contactModule,
];

const app = express();

app.disable('x-powered-by'); // don't advertise the framework
app.set('trust proxy', env.trustProxy); // so req.ip is the visitor's address behind a proxy (TRUST_PROXY)

app.use(securityHeaders);
app.use(compression()); // gzip responses over 1 KB: feed pages and the frontend's files shrink a lot
if (env.logRequests) app.use('/api', requestLog);
// A flood guard per address across the whole API, far above what the app's polling needs even for
// a whole office behind one address. Each feature also has its own, tighter limits.
app.use('/api', rateLimit({ name: 'api', max: 3000, windowMs: 60_000, key: 'ip' }));
app.use(express.json({ limit: '100kb' })); // the biggest JSON body, a 2000-word story, is far below this
app.use(cookieParser());

for (const { basePath, router } of modules) {
  app.use(basePath, router);
}
app.use('/api', notFound);

// In production the built frontend is served from here too (see FRONTEND_DIR).
const frontend = frontendRoutes(env.frontendDir);
if (frontend) app.use(frontend);

app.use(notFound);
app.use(errorHandler);

export default app;
