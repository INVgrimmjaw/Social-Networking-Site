import cookieParser from 'cookie-parser';
import express from 'express';
import { authModule } from './modules/auth';
import { chatModule } from './modules/chat';
import { exploreModule } from './modules/explore';
import { feedModule } from './modules/feed';
import { followsModule } from './modules/follows';
import { imagesModule } from './modules/images';
import { notificationsModule } from './modules/notifications';
import { postsModule } from './modules/posts';
import { usersModule } from './modules/users';
import { errorHandler, notFound } from './shared/middlewares/error.middleware';

// Each feature lives in src/modules/<name> and is plugged in here.
// To add, remove or replace a feature, change this list.
const modules = [
  authModule,
  postsModule,
  feedModule,
  exploreModule,
  usersModule,
  chatModule,
  notificationsModule,
  imagesModule,
  followsModule,
];

const app = express();

app.use(express.json());
app.use(cookieParser());

for (const { basePath, router } of modules) {
  app.use(basePath, router);
}

app.use(notFound);
app.use(errorHandler);

export default app;
