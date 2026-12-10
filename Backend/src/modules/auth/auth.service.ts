import { randomInt } from 'node:crypto';
import { env } from '../../config/env';
import { ApiError } from '../../shared/http/ApiError';
import { type GoogleProfile, verifyGoogleIdToken } from './auth.google';
import { checkPassword } from './auth.password';
import { authRepository } from './auth.repository';
import { type AuthTokens, generateAccessToken, generateRefreshToken, hashToken, verifyRefreshToken } from './auth.tokens';
import type { LoginInput } from './auth.validators';

const SESSION_EXPIRED = 'Your session has expired, please log in again';

const newTokens = (userId: string): AuthTokens => ({
  accessToken: generateAccessToken(userId),
  refreshToken: generateRefreshToken(userId),
});

// Issues a token pair and stores the refresh token's hash, replacing any earlier one.
// So each user has one active login: logging in somewhere else ends the previous session.
// Signing up with an email and password lives in auth.signup.ts, which logs the new user in with this.
export const startSession = async (userId: string): Promise<AuthTokens> => {
  const tokens = newTokens(userId);
  await authRepository.setRefreshTokenHash(userId, hashToken(tokens.refreshToken));
  return tokens;
};

const WRONG_LOGIN = 'Wrong email/username or password';

// Checks an email-or-username and password, and starts a session (ending any other one).
export const loginUser = async ({ email, username, password }: LoginInput) => {
  // loginSchema guarantees one of the two is present.
  const user = await authRepository.findUserWithPassword(email ? { email } : { username: username! });
  // Same message whether the account or the password is wrong, so it doesn't reveal which accounts exist.
  if (!user) {
    throw new ApiError(401, WRONG_LOGIN);
  }
  if (user.password === null) {
    throw new ApiError(401, 'This account signs in with Google. Use "Continue with Google".');
  }
  if (!(await checkPassword(password, user.password))) {
    throw new ApiError(401, WRONG_LOGIN);
  }

  const { password: _hash, ...publicUser } = user;
  return { user: publicUser, tokens: await startSession(user.userId) };
};

// "Anand.Kumar+jobs@gmail.com" -> "anand.kumarjobs". Always fits the username rules (3-30 of a-z, 0-9, _ and .).
const usernameFromEmail = (email: string): string => {
  const base = email.split('@')[0]!.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 24);
  return base.length >= 3 ? base : `user${base}`;
};

// A free username to offer: from the email, plus 4 digits if that's taken. The person can change it before
// the account is made, so after a few tries it gives up and offers one with digits anyway.
const suggestUsername = async (email: string): Promise<string> => {
  const base = usernameFromEmail(email);
  for (let attempt = 0; attempt < 5; attempt++) {
    const username = attempt === 0 ? base : `${base}${randomInt(1000, 10000)}`;
    if ((await authRepository.findTakenField(email, username)) !== 'username') return username;
  }
  return `${base}${randomInt(1000, 10000)}`;
};

// The Google account behind an ID token from Google's sign-in button, once its email is known to be verified.
const verifiedGoogleProfile = async (idToken: string): Promise<GoogleProfile> => {
  const profile = await verifyGoogleIdToken(idToken);
  if (!profile.emailVerified) {
    throw new ApiError(401, "Your Google account's email isn't verified");
  }
  return profile;
};

// Not linked automatically: accounts made before sign-up codes existed never proved they own their email,
// and linking would let whoever registered it keep a password into the real owner's account.
const refuseEmailWithAccount = async (email: string) => {
  if (await authRepository.isEmailTaken(email)) {
    throw new ApiError(409, 'An account with this email already exists. Log in with your email and password.');
  }
};

// What the page needs to ask a first-time Google user for a username. No account exists yet.
export type GoogleNewAccount = { email: string; name: string | null; suggestedUsername: string };

// Signing in with Google, step 1: logs in when the Google account already has an InspyreX account.
// Otherwise nothing is created yet: it returns a suggested username, and signUpWithGoogle makes the account
// with the username the person picks.
export const loginWithGoogle = async (idToken: string) => {
  const profile = await verifiedGoogleProfile(idToken);
  const user = await authRepository.findUserByGoogleId(profile.googleId);
  if (user) return { user, tokens: await startSession(user.userId) };

  await refuseEmailWithAccount(profile.email);
  const newAccount: GoogleNewAccount = {
    email: profile.email,
    name: profile.name,
    suggestedUsername: await suggestUsername(profile.email),
  };
  return { newAccount };
};

// Signing in with Google, step 2 for a new account: the same ID token (Google's last about an hour) and the
// chosen username. Makes the account, with the real name from the Google profile and no password, and logs in.
export const signUpWithGoogle = async (idToken: string, username: string) => {
  const profile = await verifiedGoogleProfile(idToken);
  // Already made, for example by a second click or another tab: just log in.
  const existing = await authRepository.findUserByGoogleId(profile.googleId);
  if (existing) return { user: existing, tokens: await startSession(existing.userId) };

  await refuseEmailWithAccount(profile.email);
  if ((await authRepository.findTakenField(profile.email, username)) === 'username') {
    throw new ApiError(409, 'Username is already taken');
  }
  const user = await authRepository.createUser({
    username,
    email: profile.email,
    password: null,
    realName: (profile.name ?? username).slice(0, 50),
    googleId: profile.googleId,
  });
  if (user) return { user, tokens: await startSession(user.userId) };

  // The insert hit a duplicate: a parallel request made this same Google account, or the username just went.
  const made = await authRepository.findUserByGoogleId(profile.googleId);
  if (made) return { user: made, tokens: await startSession(made.userId) };
  throw new ApiError(409, 'Username is already taken');
};

// Which extra sign-in options the login page should show. A Google client ID is public, not a secret.
export const getSignInProviders = () => ({
  google: env.googleClientId ? { clientId: env.googleClientId } : null,
});

// Trades a valid refresh token for a new pair. Each refresh token works only once,
// because the swap only happens while the stored hash still matches this token.
export const refreshSession = async (refreshToken: string | undefined): Promise<AuthTokens> => {
  const userId = refreshToken ? verifyRefreshToken(refreshToken) : null;
  if (!refreshToken || !userId) {
    throw new ApiError(401, SESSION_EXPIRED);
  }

  const tokens = newTokens(userId);
  const swapped = await authRepository.replaceRefreshTokenHash(userId, hashToken(refreshToken), hashToken(tokens.refreshToken));
  if (!swapped) {
    throw new ApiError(401, SESSION_EXPIRED);
  }
  return tokens;
};

// Forgets the refresh token so it can't be used again. Missing or invalid tokens are ignored.
export const endSession = async (refreshToken: string | undefined) => {
  const userId = refreshToken ? verifyRefreshToken(refreshToken) : null;
  if (!refreshToken || !userId) return;
  await authRepository.replaceRefreshTokenHash(userId, hashToken(refreshToken), null);
};

// The logged-in user's own account, for GET /api/auth/me and other modules (such as contact).
export const getUserById = async (userId: string) => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return user;
};
