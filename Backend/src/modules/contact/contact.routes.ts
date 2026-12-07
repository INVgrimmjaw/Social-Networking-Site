import { Router } from 'express';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from '../auth';
import { send } from './contact.controller';
import { CONTACT_RATE_LIMITS } from './contact.options';

const router = Router();

// Logged-in users only, with a daily limit per user (contact.options.ts).
router.post('/', requireAuth, rateLimit(CONTACT_RATE_LIMITS.send), send);

export default router;
