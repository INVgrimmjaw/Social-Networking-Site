import { Router } from 'express';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from '../auth';
import { profile, removeMyImage, search, setMyImage, updateMe } from './users.controller';
import { USER_RATE_LIMITS } from './users.options';

const router = Router();

// Every users route needs a logged-in user.
router.use(requireAuth);

router.get('/', rateLimit(USER_RATE_LIMITS.search), search);
router.patch('/me', rateLimit(USER_RATE_LIMITS.edit), updateMe);
router.put('/me/image', rateLimit(USER_RATE_LIMITS.edit), setMyImage);
router.delete('/me/image', rateLimit(USER_RATE_LIMITS.edit), removeMyImage);
router.get('/:username', profile);

export default router;
