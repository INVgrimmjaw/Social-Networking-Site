import { Router } from 'express';
import { google, login, logout, me, providers, refresh, register } from './auth.controller';
import { requireAuth } from './auth.middleware';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/google', google);
router.get('/providers', providers);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', requireAuth, me);

export default router;
