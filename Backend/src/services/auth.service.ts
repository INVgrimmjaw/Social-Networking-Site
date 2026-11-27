import { Prisma } from '../generated/prisma/client';
import { db } from '../prisma/db';
import { ApiError } from '../utils/ApiError';
import { comparepassword, encyptpassword } from '../utils/auth/hash';
import {
  type AuthTokens,
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  verifyRefreshToken,
} from '../utils/auth/jwt';
import type { LoginInput, RegisterInput } from '../validators/auth.validators';

const SESSION_EXPIRED = 'Your session has expired, please log in again';

// Issues a token pair and stores the refresh token's hash, replacing any earlier one.
// So each user has one active login: logging in somewhere else ends the previous session.
const startSession = async (userId: string): Promise<AuthTokens> => {
  const tokens = { accessToken: generateAccessToken(userId), refreshToken: generateRefreshToken(userId) };
  await db.user.update({ where: { userId }, data: { refreshTokenHash: hashToken(tokens.refreshToken) } });
  return tokens;
};

export const registerUser = async (input: RegisterInput) => {
  const existing = await db.user.findFirst({
    where: { OR: [{ email: input.email }, { username: input.username }] },
    select: { email: true },
  });
  if (existing) {
    throw new ApiError(409, existing.email === input.email ? 'Email is already registered' : 'Username is already taken');
  }

  const password = await encyptpassword(input.password);
  try {
    const user = await db.user.create({ data: { ...input, password } });
    return { user, tokens: await startSession(user.userId) };
  } catch (error) {
    // Someone else took the same email or username between the check above and this insert.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ApiError(409, 'Email or username is already taken');
    }
    throw error;
  }
};

export const loginUser = async ({ email, username, password }: LoginInput) => {
  const user = await db.user.findUnique({
    // loginSchema guarantees one of the two is present.
    where: email ? { email } : { username: username! },
    omit: { password: false },
  });
  // Same message whether the account or the password is wrong, so it doesn't reveal which accounts exist.
  if (!user || !(await comparepassword(password, user.password))) {
    throw new ApiError(401, 'Wrong email/username or password');
  }

  const { password: _hash, ...safeUser } = user;
  return { user: safeUser, tokens: await startSession(user.userId) };
};

// Trades a valid refresh token for a new pair. Each refresh token works only once:
// the update matches only while the stored hash is still this token's hash.
export const refreshSession = async (refreshToken: string | undefined): Promise<AuthTokens> => {
  const userId = refreshToken ? verifyRefreshToken(refreshToken) : null;
  if (!refreshToken || !userId) {
    throw new ApiError(401, SESSION_EXPIRED);
  }

  const tokens = { accessToken: generateAccessToken(userId), refreshToken: generateRefreshToken(userId) };
  const { count } = await db.user.updateMany({
    where: { userId, refreshTokenHash: hashToken(refreshToken) },
    data: { refreshTokenHash: hashToken(tokens.refreshToken) },
  });
  if (count === 0) {
    throw new ApiError(401, SESSION_EXPIRED);
  }
  return tokens;
};

// Forgets the refresh token so it can't be used again. Missing or invalid tokens are ignored.
export const endSession = async (refreshToken: string | undefined) => {
  const userId = refreshToken ? verifyRefreshToken(refreshToken) : null;
  if (!refreshToken || !userId) return;

  await db.user.updateMany({
    where: { userId, refreshTokenHash: hashToken(refreshToken) },
    data: { refreshTokenHash: null },
  });
};

export const getUserById = async (userId: string) => {
  const user = await db.user.findUnique({ where: { userId } });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return user;
};
