import { OAuth2Client } from 'google-auth-library';
import { env } from '../../config/env';
import { ApiError } from '../../shared/http/ApiError';

// The only file that talks to Google. Swapping the library or adding checks happens here.

export type GoogleProfile = {
  googleId: string; // Google's permanent ID for the account ("sub")
  email: string;
  emailVerified: boolean;
  name: string | null;
};

const client = new OAuth2Client();

// Checks the ID token that Google's sign-in button gave the browser: signed by Google,
// issued for our client ID, and not expired. Returns who the person is.
export const verifyGoogleIdToken = async (idToken: string): Promise<GoogleProfile> => {
  if (!env.googleClientId) {
    throw new ApiError(503, "Google sign-in isn't set up on this server");
  }

  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken, audience: env.googleClientId });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(401, 'Google sign-in failed, please try again');
  }
  if (!payload?.sub || !payload.email) {
    throw new ApiError(401, 'Google sign-in failed, please try again');
  }

  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    emailVerified: payload.email_verified === true,
    name: payload.name?.trim() || null,
  };
};
