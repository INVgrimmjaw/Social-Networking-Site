import { Router } from 'express';
import { requireAuth } from '../auth';
import { list, markAllRead, markRead, unread } from './notifications.controller';

const router = Router();

// Every notifications route needs a logged-in user, who only ever sees their own notifications.
router.use(requireAuth);

router.get('/', list);
router.get('/unread', unread);
router.post('/read-all', markAllRead);
router.post('/:notificationId/read', markRead);

export default router;
