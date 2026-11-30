import type { ApiModule } from '../../shared/http/module';
import notificationsRoutes from './notifications.routes';

// The notifications module's public API. Other modules import from here, never from files inside notifications/.
export const notificationsModule: ApiModule = { basePath: '/api/notifications', router: notificationsRoutes };
export { markNotificationsReadAbout, notify } from './notifications.service';
export type { NotificationType } from './notifications.options';
export type { NotificationEvent } from './notifications.types';
