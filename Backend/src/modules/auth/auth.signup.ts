import { randomInt, timingSafeEqual } from 'node:crypto';
import { sendEmail } from '../../shared/email';
import { ApiError } from '../../shared/http/ApiError';
import { SIGNUP_CODE, signupCodeEmail } from './auth.options';
import { hashPassword } from './auth.password';
import { authRepository } from './auth.repository';
import { startSession } from './auth.service';
import { hashToken } from './auth.tokens';
import type { PendingSignup } from './auth.types';
import type { RegisterInput } from './auth.validators';

// Signing up with an email and password, in two steps, so nobody can sign up with an email they can't read:
//   1. startSignup keeps the details in PendingSignup and emails a code. No account exists yet.
//   2. completeSignup checks the code, creates the account and logs the new user in.
// Google sign-in skips this: Google has already checked the email. The limits are SIGNUP_CODE in auth.options.ts.

// What the sign-up page needs for the code step.
export type SignupStarted = { signupId: string; email: string; resendAfterSeconds: number };

const SIGNUP_GONE = 'This sign-up has expired. Please sign up again.';
const EMAIL_FAILED = "We couldn't email your code. Please try again in a few minutes.";
const RESEND_AFTER_SECONDS = SIGNUP_CODE.resendAfterMs / 1000;

// A random code with exactly codeDigits digits, leading zeros included ("004817").
const newCode = () => randomInt(0, 10 ** SIGNUP_CODE.codeDigits).toString().padStart(SIGNUP_CODE.codeDigits, '0');

// Compares two hashes in the same time whatever they contain, so timing reveals nothing.
const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const hasExpired = (signup: PendingSignup) => signup.createdAt.getTime() + SIGNUP_CODE.signupTtlMs <= Date.now();

// The sign-up, if it still exists and hasn't run out of time.
async function findOpenSignup(signupId: string): Promise<PendingSignup> {
  const signup = await authRepository.findPendingSignup(signupId);
  if (!signup || hasExpired(signup)) throw new ApiError(400, SIGNUP_GONE);
  return signup;
}

// Returns whether the email went out. Failures are logged; the caller tells the user.
async function emailCode(to: string, code: string): Promise<boolean> {
  try {
    await sendEmail({ to, ...signupCodeEmail(code) });
    return true;
  } catch (error) {
    console.error('A sign-up code could not be emailed:', error);
    return false;
  }
}

// Step 1: checks the details, keeps them with a new code, and emails the code to the address.
export const startSignup = async (input: RegisterInput): Promise<SignupStarted> => {
  await authRepository.deletePendingSignupsCreatedBefore(new Date(Date.now() - SIGNUP_CODE.signupTtlMs));

  const taken = await authRepository.findTakenField(input.email, input.username);
  if (taken) {
    throw new ApiError(409, taken === 'email' ? 'Email is already registered' : 'Username is already taken');
  }
  if ((await authRepository.countPendingSignups(input.email)) >= SIGNUP_CODE.maxOpenSignupsPerEmail) {
    throw new ApiError(429, 'Too many sign-ups for this email right now. Please try again in an hour.');
  }

  const code = newCode();
  const signup = await authRepository.createPendingSignup({
    ...input,
    password: await hashPassword(input.password),
    codeHash: hashToken(code),
  });
  if (!(await emailCode(signup.email, code))) {
    await authRepository.deletePendingSignup(signup.signupId);
    throw new ApiError(503, EMAIL_FAILED);
  }
  return { signupId: signup.signupId, email: signup.email, resendAfterSeconds: RESEND_AFTER_SECONDS };
};

// Step 2: the code from the email. When it matches, the account is created and the new user logged in.
export const completeSignup = async (signupId: string, code: string) => {
  const signup = await findOpenSignup(signupId);
  if (signup.codeSentAt.getTime() + SIGNUP_CODE.codeTtlMs <= Date.now()) {
    throw new ApiError(400, 'This code has expired. Send a new code.');
  }
  // Each try uses up an attempt before the code is checked, so tries sent at once can't get past the limit.
  if (!(await authRepository.useAttempt(signupId, SIGNUP_CODE.maxAttempts))) {
    throw new ApiError(400, 'Too many wrong codes. Send a new code.');
  }
  if (!sameHash(hashToken(code), signup.codeHash)) {
    const left = SIGNUP_CODE.maxAttempts - signup.attempts - 1;
    throw new ApiError(400, left > 0 ? `That code isn't right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : "That code isn't right. Send a new code.");
  }
  // Only one request can finish a sign-up, even if the same code arrives twice at once.
  if (!(await authRepository.claimPendingSignup(signupId, signup.codeHash))) {
    throw new ApiError(400, SIGNUP_GONE);
  }

  const user = await authRepository.createUser({
    username: signup.username,
    email: signup.email,
    password: signup.password,
    realName: signup.realName,
  });
  // null means the email or username became an account while this sign-up waited for its code.
  if (!user) {
    throw new ApiError(409, 'That email or username was taken while you were signing up. Please sign up again.');
  }
  await authRepository.deletePendingSignupsFor(signup.email);
  return { user, tokens: await startSession(user.userId) };
};

// Emails a new code for the same sign-up, after a short wait. The old code stops working.
export const resendSignupCode = async (signupId: string) => {
  const signup = await findOpenSignup(signupId);
  const waitSeconds = Math.ceil((signup.codeSentAt.getTime() + SIGNUP_CODE.resendAfterMs - Date.now()) / 1000);
  if (waitSeconds > 0) {
    throw new ApiError(429, `Please wait ${waitSeconds} seconds before asking for a new code.`);
  }
  if (signup.codesSent >= SIGNUP_CODE.maxCodes) {
    throw new ApiError(429, 'Too many codes sent for this sign-up. Please sign up again later.');
  }

  const code = newCode();
  if (!(await authRepository.replaceSignupCode(signupId, signup.codeSentAt, hashToken(code), new Date()))) {
    throw new ApiError(429, 'A new code was just sent. Please check your email.');
  }
  if (!(await emailCode(signup.email, code))) {
    throw new ApiError(503, EMAIL_FAILED);
  }
  return { resendAfterSeconds: RESEND_AFTER_SECONDS };
};
