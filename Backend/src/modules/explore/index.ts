import type { ApiModule } from '../../shared/http/module';
import exploreRoutes from './explore.routes';

// The explore module's public API. Other modules import from here, never from files inside explore/.
export const exploreModule: ApiModule = { basePath: '/api/explore', router: exploreRoutes };
