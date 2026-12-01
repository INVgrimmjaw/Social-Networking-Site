import { Router } from 'express';
import { requireAuth } from '../auth';
import { removeMyImage, search, setMyImage } from './users.controller';

const router = Router();

router.get('/', requireAuth, search);
router.put('/me/image', requireAuth, setMyImage);
router.delete('/me/image', requireAuth, removeMyImage);

export default router;
