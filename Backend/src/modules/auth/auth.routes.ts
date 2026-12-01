import { Router } from 'express';
import { google, login, logout, me, providers, refresh, register } from './auth.controller';
import { rateLimit } from '../../shared/http/rateLimit';
import { requireAuth } from './auth.middleware';
import { AUTH_RATE_LIMITS } from './auth.options';

// Signing in, signing up and Google sign-in share one limit per address (see auth.options.ts),
// so they can't be used to guess passwords or create accounts in bulk.
const signInLimit = rateLimit(AUTH_RATE_LIMITS.signIn);

const router = Router();

router.post('/register', signInLimit, register);
router.post('/login', signInLimit, login);
router.post('/google', signInLimit, google);
router.get('/providers', providers);
router.post('/refresh', rateLimit(AUTH_RATE_LIMITS.refresh), refresh);
router.post('/logout', logout);
// The only auth route that needs a logged-in user. Refresh and logout work with the refresh cookie alone.
router.get('/me', requireAuth, me);

export default router;
