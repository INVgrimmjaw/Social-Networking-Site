import { Router } from 'express';
import { requireAuth } from '../auth';
import { show, showPublic } from './feed.controller';

const router = Router();

router.get('/', requireAuth, show);
router.get('/public', showPublic);

export default router;
