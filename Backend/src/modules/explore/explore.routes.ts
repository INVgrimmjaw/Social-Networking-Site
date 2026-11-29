import { Router } from 'express';
import { requireAuth } from '../auth';
import { search } from './explore.controller';

const router = Router();

router.get('/', requireAuth, search);

export default router;
