import { Router } from 'express';
import authRoutes from './auth.routes';

const router = Router();

// The refresh token cookie is scoped to /api/auth (see utils/auth/helper.ts); keep the two in sync.
router.use('/auth', authRoutes);

export default router;
