import type { ApiModule } from '../../shared/http/module';
import followsRoutes from './follows.routes';

// The follows module's public API. Other modules import from here, never from files inside follows/.
export const followsModule: ApiModule = { basePath: '/api/follows', router: followsRoutes };
export { canMessage, countFollows, getFollowRelation, whoCanBeMessagedBy } from './follows.service';
export type { FollowCounts, FollowRelation, FollowState } from './follows.types';
