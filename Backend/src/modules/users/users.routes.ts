import { Router } from 'express';
import { requireAuth } from '../auth';
import { profile, removeMyImage, search, setMyImage, updateMe } from './users.controller';

const router = Router();

// Every users route needs a logged-in user.
router.use(requireAuth);

router.get('/', search);
router.patch('/me', updateMe);
router.put('/me/image', setMyImage);
router.delete('/me/image', removeMyImage);
router.get('/:username', profile);

export default router;
