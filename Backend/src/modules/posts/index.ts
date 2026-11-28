import type { ApiModule } from '../../shared/http/module';
import postsRoutes from './posts.routes';

// The posts module's public API. Other modules import from here, never from files inside posts/.
export const postsModule: ApiModule = { basePath: '/api/posts', router: postsRoutes };
export { listNewestPosts } from './posts.service';
export type { PostPage, PostView } from './posts.types';
