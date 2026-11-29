import type { ApiModule } from '../../shared/http/module';
import chatRoutes from './chat.routes';

// The chat module's public API. Other modules import from here, never from files inside chat/.
export const chatModule: ApiModule = { basePath: '/api/chat', router: chatRoutes };
