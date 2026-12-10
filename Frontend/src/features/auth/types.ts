// Mirrors PublicUser in Backend/src/modules/auth/auth.types.ts.
export type User = {
  userId: string;
  username: string;
  email: string;
  realName: string;
  userImageId: string | null;
  about: string | null;
  location: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RegisterInput = {
  username: string;
  email: string;
  password: string;
  realName: string;
};

// A sign-up waiting for the code emailed to it. Mirrors SignupStarted in Backend/src/modules/auth/auth.signup.ts.
export type SignupStarted = {
  signupId: string;
  email: string;
  resendAfterSeconds: number;
};

// A first-time Google sign-in, waiting for the person to pick a username. No account exists yet.
// Mirrors GoogleNewAccount in Backend/src/modules/auth/auth.service.ts.
export type GoogleNewAccount = { email: string; name: string | null; suggestedUsername: string };

// What signing in with Google returns: the logged-in user, or a new account that needs a username.
export type GoogleLoginResult = { user: User } | { newAccount: GoogleNewAccount };

export type LoginInput =({ email: string } | { username: string }) & { password: string };

// Extra sign-in options the backend has switched on. Mirrors getSignInProviders in auth.service.ts.
export type AuthProviders = {
  google: { clientId: string } | null;
};
