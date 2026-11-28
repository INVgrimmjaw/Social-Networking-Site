import { Router } from 'express';
import { requireAuth } from '../auth';
import { create } from './posts.controller';

const router = Router();

router.post('/', requireAuth, create);

export default router;
