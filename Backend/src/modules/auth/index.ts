import type { ApiModule } from '../../shared/http/module';
import { AUTH_BASE_PATH } from './auth.constants';
import authRoutes from './auth.routes';

// The auth module's public API. Other modules import from here, never from files inside auth/.
export const authModule: ApiModule = { basePath: AUTH_BASE_PATH, router: authRoutes };
export { requireAuth } from './auth.middleware';
export { getUserById } from './auth.service';
