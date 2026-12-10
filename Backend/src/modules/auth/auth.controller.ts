import type { Request, Response } from 'express';
import { ApiError } from '../../shared/http/ApiError';
import { ApiResponse } from '../../shared/http/ApiResponse';
import { parseInput } from '../../shared/http/validate';
import { clearAuthCookies, setAuthCookies } from './auth.cookies';
import {
  endSession,
  getSignInProviders,
  getUserById,
  loginUser,
  loginWithGoogle,
  refreshSession,
  signUpWithGoogle,
} from './auth.service';
import { completeSignup, resendSignupCode, startSignup } from './auth.signup';
import {
  googleLoginSchema,
  googleSignupSchema,
  loginSchema,
  registerSchema,
  resendSignupSchema,
  verifySignupSchema,
} from './auth.validators';

// POST /api/auth/register: checks the details and emails a code. The account is made by /register/verify.
// Returns { signupId, email, resendAfterSeconds }.
export const register = async (req: Request, res: Response) => {
  const started = await startSignup(parseInput(registerSchema, req.body));
  res.status(200).json(new ApiResponse(200, started, 'We emailed you a code'));
};

// POST /api/auth/register/verify: body { signupId, code }. Creates the account and logs the new user in.
export const verifySignup = async (req: Request, res: Response) => {
  const { signupId, code } = parseInput(verifySignupSchema, req.body);
  const { user, tokens } = await completeSignup(signupId, code);
  setAuthCookies(res, tokens);
  res.status(201).json(new ApiResponse(201, { user }, 'Account created'));
};

// POST /api/auth/register/resend: body { signupId }. Emails a new code; the old one stops working.
export const resendSignup = async (req: Request, res: Response) => {
  const { signupId } = parseInput(resendSignupSchema, req.body);
  res.status(200).json(new ApiResponse(200, await resendSignupCode(signupId), 'We emailed you a new code'));
};

// POST /api/auth/login: body has email or username, plus password.
export const login = async (req: Request, res: Response) => {
  const { user, tokens } = await loginUser(parseInput(loginSchema, req.body));
  setAuthCookies(res, tokens);
  res.status(200).json(new ApiResponse(200, { user }, 'Logged in'));
};

// POST /api/auth/google: body { credential } is the ID token from Google's sign-in button.
// Logs in and returns { user } when the Google account already has an account here. Otherwise it creates
// nothing and returns { newAccount: { email, name, suggestedUsername } }, for /google/signup.
export const google = async (req: Request, res: Response) => {
  const { credential } = parseInput(googleLoginSchema, req.body);
  const result = await loginWithGoogle(credential);
  if ('newAccount' in result) {
    res.status(200).json(new ApiResponse(200, { newAccount: result.newAccount }, 'Choose a username'));
    return;
  }
  setAuthCookies(res, result.tokens);
  res.status(200).json(new ApiResponse(200, { user: result.user }, 'Logged in with Google'));
};

// POST /api/auth/google/signup: body { credential, username }. Creates the account with the chosen username
// and logs the new user in.
export const googleSignup = async (req: Request, res: Response) => {
  const { credential, username } = parseInput(googleSignupSchema, req.body);
  const { user, tokens } = await signUpWithGoogle(credential, username);
  setAuthCookies(res, tokens);
  res.status(201).json(new ApiResponse(201, { user }, 'Account created'));
};

// GET /api/auth/providers: which extra sign-in options are switched on, for the login page.
export const providers = (_req: Request, res: Response) => {
  res.status(200).json(new ApiResponse(200, getSignInProviders()));
};

// POST /api/auth/refresh: trades the refresh token cookie for a fresh pair of tokens.
export const refresh = async (req: Request, res: Response) => {
  try {
    setAuthCookies(res, await refreshSession(req.cookies?.refreshToken));
  } catch (error) {
    // The refresh token is no good, so tell the browser to drop both cookies.
    if (error instanceof ApiError) clearAuthCookies(res);
    throw error;
  }
  res.status(200).json(new ApiResponse(200, null, 'Session refreshed'));
};

// POST /api/auth/logout: works even after the access token has expired.
export const logout = async (req: Request, res: Response) => {
  await endSession(req.cookies?.refreshToken);
  clearAuthCookies(res);
  res.status(200).json(new ApiResponse(200, null, 'Logged out'));
};

// GET /api/auth/me: the logged-in user's account.
export const me = async (req: Request, res: Response) => {
  const user = await getUserById(req.user!.userId);
  res.status(200).json(new ApiResponse(200, { user }));
};
