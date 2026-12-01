import { Router } from 'express';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from '../auth';
import { create } from './posts.controller';
import { POST_RATE_LIMITS } from './posts.options';

const router = Router();

router.post('/', requireAuth, rateLimit(POST_RATE_LIMITS.create), create);

export default router;
