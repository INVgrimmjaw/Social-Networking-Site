import type { ApiModule } from '../../shared/http/module';
import imagesRoutes from './images.routes';

// The images module's public API. Other modules import from here, never from files inside images/.
export const imagesModule: ApiModule = { basePath: '/api/images', router: imagesRoutes };
export { assertOwnsImages } from './images.service';
export type { ImageView } from './images.types';
