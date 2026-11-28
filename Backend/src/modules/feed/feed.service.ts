import { listNewestPosts, type PostPage } from '../posts';
import type { FeedQuery } from './feed.validators';

// For now the feed is every post, newest first. Ranking or personalizing it later only changes this function.
export const getFeed = ({ limit, cursor }: FeedQuery): Promise<PostPage> => listNewestPosts({ limit, cursor });
