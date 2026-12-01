import { Router } from 'express';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from '../auth';
import { search } from './explore.controller';
import { EXPLORE_RATE_LIMITS } from './explore.options';

const router = Router();

router.get('/', requireAuth, rateLimit(EXPLORE_RATE_LIMITS.search), search);

export default router;
