import { Router } from 'express';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from '../auth';
import { cheer, create, uncheer } from './posts.controller';
import { POST_RATE_LIMITS } from './posts.options';

const router = Router();

router.post('/', requireAuth, rateLimit(POST_RATE_LIMITS.create), create);
// Cheering needs an account: visitors who aren't logged in can only look.
router.post('/:postId/cheer', requireAuth, rateLimit(POST_RATE_LIMITS.cheer), cheer);
router.delete('/:postId/cheer', requireAuth, rateLimit(POST_RATE_LIMITS.cheer), uncheer);

export default router;
