import type { ApiModule } from '../../shared/http/module';
import contactRoutes from './contact.routes';

// The contact module's public API: messages from logged-in users through the site's Contact box, emailed to
// CONTACT_EMAIL_TO.
export const contactModule: ApiModule = { basePath: '/api/contact', router: contactRoutes };
