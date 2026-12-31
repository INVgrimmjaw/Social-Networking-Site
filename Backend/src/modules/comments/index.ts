import type { ApiModule } from '../../shared/http/module';
import commentsRoutes from './comments.routes';

// The comments module's public API. Other modules import from here, never from files inside comments/.
export const commentsModule: ApiModule = { basePath: '/api/comments', router: commentsRoutes };
