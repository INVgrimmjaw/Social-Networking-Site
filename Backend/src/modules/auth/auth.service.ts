import { ApiError } from '../../shared/http/ApiError';
import { comparepassword, encyptpassword } from './auth.password';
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

export const registerUser = async (input: RegisterInput) => {
  const taken = await authRepository.findTakenField(input.email, input.username);
  if (taken) {
    throw new ApiError(409, taken === 'email' ? 'Email is already registered' : 'Username is already taken');
  }

  const user = await authRepository.createUser({ ...input, password: await encyptpassword(input.password) });
  // null means someone else took the email or username between the check above and this insert.
  if (!user) {
    throw new ApiError(409, 'Email or username is already taken');
  }
  return { user, tokens: await startSession(user.userId) };
};

export const loginUser = async ({ email, username, password }: LoginInput) => {
  // loginSchema guarantees one of the two is present.
  const user = await authRepository.findUserWithPassword(email ? { email } : { username: username! });
  // Same message whether the account or the password is wrong, so it doesn't reveal which accounts exist.
  if (!user || !(await comparepassword(password, user.password))) {
    throw new ApiError(401, 'Wrong email/username or password');
  }

  const { password: _hash, ...publicUser } = user;
  return { user: publicUser, tokens: await startSession(user.userId) };
};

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

export const getUserById = async (userId: string) => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return user;
};
