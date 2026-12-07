import { Router } from 'express';
import { rateLimit } from '../../shared/http/rateLimit';
import { send } from './contact.controller';
import { CONTACT_RATE_LIMITS } from './contact.options';

const router = Router();

// No login needed: the Contact box is in the footer of every page, including the landing page.
router.post('/', rateLimit(CONTACT_RATE_LIMITS.send), send);

export default router;
