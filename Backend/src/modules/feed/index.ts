import type { ApiModule } from '../../shared/http/module';
import feedRoutes from './feed.routes';

// The feed module's public API. Other modules import from here, never from files inside feed/.
export const feedModule: ApiModule = { basePath: '/api/feed', router: feedRoutes };
