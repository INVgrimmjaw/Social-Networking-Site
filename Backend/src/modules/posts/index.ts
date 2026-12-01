import type { ApiModule } from '../../shared/http/module';
import postsRoutes from './posts.routes';

// The posts module's public API. Other modules import from here, never from files inside posts/.
export const postsModule: ApiModule = { basePath: '/api/posts', router: postsRoutes };
export { listAnonymousPosts, listNewestPosts, searchPosts } from './posts.service';
export { buildSearchText } from './posts.search';
export type { PostPage, PostSearch, PostSearchField, PostView } from './posts.types';
