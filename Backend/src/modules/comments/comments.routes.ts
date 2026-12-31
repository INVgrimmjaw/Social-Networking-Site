import { Router } from 'express';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from '../auth';
import { create, like, list, unlike } from './comments.controller';
import { COMMENT_RATE_LIMITS } from './comments.options';

const router = Router();

// Reading, writing and liking comments all need an account, like cheering.
router.use(requireAuth);

router.get('/', list);
router.post('/', rateLimit(COMMENT_RATE_LIMITS.create), create);
router.post('/:commentId/like', rateLimit(COMMENT_RATE_LIMITS.like), like);
router.delete('/:commentId/like', rateLimit(COMMENT_RATE_LIMITS.like), unlike);

export default router;
