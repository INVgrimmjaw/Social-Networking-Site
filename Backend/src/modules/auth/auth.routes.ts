import { Router } from 'express';
import { google, login, logout, me, providers, refresh, register } from './auth.controller';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from './auth.middleware';
import { AUTH_RATE_LIMITS } from './auth.options';

const signInLimit = rateLimit(AUTH_RATE_LIMITS.signIn);

const router = Router();

router.post('/register', signInLimit, register);
router.post('/login', signInLimit, login);
router.post('/google', signInLimit, google);
router.get('/providers', providers);
router.post('/refresh', rateLimit(AUTH_RATE_LIMITS.refresh), refresh);
router.post('/logout', logout);
router.get('/me', requireAuth, me);

export default router;
