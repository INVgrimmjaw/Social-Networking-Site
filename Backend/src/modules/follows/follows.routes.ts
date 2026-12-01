import { Router } from 'express';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from '../auth';
import { accept, deny, follow, remove, requests } from './follows.controller';
import { FOLLOW_RATE_LIMITS } from './follows.options';

const router = Router();

// Every follow route needs a logged-in user.
router.use(requireAuth);

router.get('/requests', requests);
router.post('/requests/:userId/accept', accept);
router.post('/requests/:userId/deny', deny);
router.post('/:userId', rateLimit(FOLLOW_RATE_LIMITS.request), follow);
router.delete('/:userId', remove);

export default router;
