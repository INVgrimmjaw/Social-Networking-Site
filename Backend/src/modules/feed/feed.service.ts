import { listAnonymousPosts, listNewestPosts, type PostPage } from '../posts';
import type { FeedQuery } from './feed.validators';

// For now the feed is every post, newest first. Ranking or personalizing it later only changes this function.
// viewerId is the logged-in user reading it, so each post says whether they cheered it.
export const getFeed = (viewerId: string, { limit, cursor }: FeedQuery): Promise<PostPage> =>
  listNewestPosts({ limit, cursor, viewerId });

// What visitors who aren't logged in can see, on the landing and stories pages: anonymous stories only,
// because they show no one's name. Everything else needs an account.
export const getPublicFeed = ({ limit, cursor }: FeedQuery): Promise<PostPage> => listAnonymousPosts({ limit, cursor });
