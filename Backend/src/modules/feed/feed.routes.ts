import { Router } from 'express';
import { requireAuth } from '../auth';
import { show } from './feed.controller';

const router = Router();

router.get('/', requireAuth, show);

export default router;
