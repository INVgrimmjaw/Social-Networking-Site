import { randomInt } from 'node:crypto';
import { env } from '../../config/env';
import { ApiError } from '../../shared/http/ApiError';
import { type GoogleProfile, verifyGoogleIdToken } from './auth.google';
import { checkPassword, hashPassword } from './auth.password';
import { authRepository } from './auth.repository';
import { type AuthTokens, generateAccessToken, generateRefreshToken, hashToken, verifyRefreshToken } from './auth.tokens';
import type { LoginInput, RegisterInput } from './auth.validators';

const SESSION_EXPIRED = 'Your session has expired, please log in again';

const newTokens = (userId: string): AuthTokens => ({
  accessToken: generateAccessToken(userId),
  refreshToken: generateRefreshToken(userId),
});

// Issues a token pair and stores the refresh token's hash, replacing any earlier one.
// So each user has one active login: logging in somewhere else ends the previous session.
const startSession = async (userId: string): Promise<AuthTokens> => {
  const tokens = newTokens(userId);
  await authRepository.setRefreshTokenHash(userId, hashToken(tokens.refreshToken));
  return tokens;
};

// Creates an account with a hashed password and logs the new user straight in.
export const registerUser = async (input: RegisterInput) => {
  const taken = await authRepository.findTakenField(input.email, input.username);
  if (taken) {
    throw new ApiError(409, taken === 'email' ? 'Email is already registered' : 'Username is already taken');
  }

  const user = await authRepository.createUser({ ...input, password: await hashPassword(input.password) });
  // null means someone else took the email or username between the check above and this insert.
  if (!user) {
    throw new ApiError(409, 'Email or username is already taken');
  }
  return { user, tokens: await startSession(user.userId) };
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

// Makes the account for someone's first Google sign-in: username from their email (plus 4 digits
// if that's taken), real name from their Google profile, and no password.
const createGoogleUser = async (profile: GoogleProfile) => {
  const base = usernameFromEmail(profile.email);
  for (let attempt = 0; attempt < 5; attempt++) {
    const username = attempt === 0 ? base : `${base}${randomInt(1000, 10000)}`;
    const taken = await authRepository.findTakenField(profile.email, username);
    // Not linked automatically: emails aren't verified at sign-up, so whoever registered this email
    // first may not own it, and linking would let them keep a password into the real owner's account.
    if (taken === 'email') {
      throw new ApiError(409, 'An account with this email already exists. Log in with your email and password.');
    }
    if (taken === 'username') continue;

    const user = await authRepository.createUser({
      username,
      email: profile.email,
      password: null,
      realName: (profile.name ?? username).slice(0, 50),
      googleId: profile.googleId,
    });
    if (user) return user;
    // The insert hit a duplicate, perhaps because a parallel request just created this same Google account.
    const existing = await authRepository.findUserByGoogleId(profile.googleId);
    if (existing) return existing;
  }
  throw new Error('Could not find a free username for a new Google account');
};

// Logs in with the ID token from Google's sign-in button, creating the account on first sign-in.
export const loginWithGoogle = async (idToken: string) => {
  const profile = await verifyGoogleIdToken(idToken);
  if (!profile.emailVerified) {
    throw new ApiError(401, "Your Google account's email isn't verified");
  }
  const user = (await authRepository.findUserByGoogleId(profile.googleId)) ?? (await createGoogleUser(profile));
  return { user, tokens: await startSession(user.userId) };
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
