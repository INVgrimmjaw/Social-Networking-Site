import type { ApiModule } from '../../shared/http/module';
import healthRoutes from './health.routes';

// The health module's public API: a check for hosts and load balancers.
export const healthModule: ApiModule = { basePath: '/api/health', router: healthRoutes };
