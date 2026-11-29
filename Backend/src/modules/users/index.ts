import type { ApiModule } from '../../shared/http/module';
import usersRoutes from './users.routes';

// The users module's public API. Other modules import from here, never from files inside users/.
export const usersModule: ApiModule = { basePath: '/api/users', router: usersRoutes };
export { findUserSummary } from './users.service';
export type { UserSummary } from './users.types';
