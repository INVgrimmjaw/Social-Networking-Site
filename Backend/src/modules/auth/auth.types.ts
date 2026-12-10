// The account fields that are safe to send to the client.
export type PublicUser = {
  userId: string;
  username: string;
  email: string;
  realName: string;
  userImageId: string | null;
  about: string | null;
  location: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type NewUser = {
  username: string;
  email: string;
  password: string | null; // already hashed; null for accounts that only sign in with Google
  realName: string;
  googleId?: string;
};

// A sign-up waiting for the code emailed to its address (the PendingSignup table).
export type PendingSignup = {
  signupId: string;
  email: string;
  username: string;
  realName: string;
  password: string; // already hashed
  codeHash: string; // SHA-256 of the current code
  codeSentAt: Date;
  codesSent: number;
  attempts: number; // wrong codes entered since the current code was sent
  createdAt: Date;
};

export type NewPendingSignup = Pick<PendingSignup, 'email' | 'username' | 'realName' | 'password' | 'codeHash'>;

// Every database operation auth needs. auth.repository.ts implements it with Prisma;
// moving to another database means writing another object with these methods.
export interface AuthRepository {
  // Which of the two is already in use, if either.
  findTakenField(email: string, username: string): Promise<'email' | 'username' | null>;
  isEmailTaken(email: string): Promise<boolean>;
  // Returns null if the email or username got taken in the meantime.
  createUser(user: NewUser): Promise<PublicUser | null>;
  // password is null for accounts that only sign in with Google.
  findUserWithPassword(login: { email: string } | { username: string }): Promise<(PublicUser & { password: string | null }) | null>;
  findUserById(userId: string): Promise<PublicUser | null>;
  findUserByGoogleId(googleId: string): Promise<PublicUser | null>;
  setRefreshTokenHash(userId: string, hash: string): Promise<void>;
  // Replaces the stored hash only if it still equals oldHash. Returns whether it did.
  replaceRefreshTokenHash(userId: string, oldHash: string, newHash: string | null): Promise<boolean>;

  // ---- Sign-ups waiting for their emailed code
  createPendingSignup(signup: NewPendingSignup): Promise<PendingSignup>;
  findPendingSignup(signupId: string): Promise<PendingSignup | null>;
  // Unfinished sign-ups for this address.
  countPendingSignups(email: string): Promise<number>;
  // Uses up one try at the code, unless maxAttempts are used already. Returns whether it could.
  useAttempt(signupId: string, maxAttempts: number): Promise<boolean>;
  // Stores a newly sent code, only if the current one was sent at previousSentAt (so two resends at once
  // can't both go through). Resets the tries and counts the code. Returns whether it did.
  replaceSignupCode(signupId: string, previousSentAt: Date, codeHash: string, sentAt: Date): Promise<boolean>;
  // Removes the sign-up if its code is still codeHash. Returns whether it did, so only one request can finish it.
  claimPendingSignup(signupId: string, codeHash: string): Promise<boolean>;
  deletePendingSignup(signupId: string): Promise<void>;
  // Every sign-up for this address, once one of them has become an account.
  deletePendingSignupsFor(email: string): Promise<void>;
  deletePendingSignupsCreatedBefore(time: Date): Promise<void>;
}
