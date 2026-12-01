import { Router } from 'express';
import { requireAuth } from '../auth';
import { accept, deny, follow, remove, requests } from './follows.controller';

const router = Router();

// Every follow route needs a logged-in user.
router.use(requireAuth);

router.get('/requests', requests);
router.post('/requests/:userId/accept', accept);
router.post('/requests/:userId/deny', deny);
router.post('/:userId', follow);
router.delete('/:userId', remove);

export default router;
