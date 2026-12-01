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

// Every database operation auth needs. auth.repository.ts implements it with Prisma;
// moving to another database means writing another object with these methods.
export interface AuthRepository {
  // Which of the two is already in use, if either.
  findTakenField(email: string, username: string): Promise<'email' | 'username' | null>;
  // Returns null if the email or username got taken in the meantime.
  createUser(user: NewUser): Promise<PublicUser | null>;
  // password is null for accounts that only sign in with Google.
  findUserWithPassword(login: { email: string } | { username: string }): Promise<(PublicUser & { password: string | null }) | null>;
  findUserById(userId: string): Promise<PublicUser | null>;
  findUserByGoogleId(googleId: string): Promise<PublicUser | null>;
  setRefreshTokenHash(userId: string, hash: string): Promise<void>;
  // Replaces the stored hash only if it still equals oldHash. Returns whether it did.
  replaceRefreshTokenHash(userId: string, oldHash: string, newHash: string | null): Promise<boolean>;
}
