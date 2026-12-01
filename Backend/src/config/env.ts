import dotenv from 'dotenv';
import path from 'node:path';

// Load the same files prisma.config.ts reads: Backend/.env, then Backend/src/.env.
// A variable that is already set (by the shell or an earlier file) is not overwritten.
dotenv.config({ quiet: true });
dotenv.config({ path: './src/.env', quiet: true });

const problems: string[] = [];

const required = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) problems.push(`${name} is missing.`);
  return value ?? '';
};

const MS_PER_UNIT = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 };

// Reads a duration such as "15m" or "7d" and returns it in milliseconds.
const duration = (name: string): number => {
  const value = required(name);
  const match = /^(\d+)([smhdw])$/.exec(value);
  if (value && !match) {
    problems.push(`${name} needs a unit: a number followed by s, m, h, d or w, such as 15m or 7d (it is "${value}").`);
  }
  return match ? Number(match[1]) * MS_PER_UNIT[match[2] as keyof typeof MS_PER_UNIT] : 0;
};

export const env = {
  isProduction: process.env['NODE_ENV'] === 'production',
  port: Number(process.env['PORT'] ?? 3000),
  databaseUrl: required('DATABASE_URL'),
  accessTokenSecret: required('JWT_ACCESS_TOKEN_SECRET'),
  refreshTokenSecret: required('JWT_REFRESH_TOKEN_SECRET'),
  accessTokenTtlMs: duration('ACCESS_TOKEN_EXPIRY'),
  refreshTokenTtlMs: duration('REFRESH_TOKEN_EXPIRY'),
  // Optional. Without it, "Continue with Google" is switched off.
  googleClientId: process.env['GOOGLE_CLIENT_ID']?.trim() || null,
  // Optional. The folder uploaded files are kept in, relative to Backend/ unless absolute. Defaults to Backend/uploads.
  uploadsDir: path.resolve(process.env['UPLOADS_DIR']?.trim() || 'uploads'),
};

// With one shared secret, a refresh token would also be accepted as an access token.
if (env.accessTokenSecret && env.accessTokenSecret === env.refreshTokenSecret) {
  problems.push('JWT_ACCESS_TOKEN_SECRET and JWT_REFRESH_TOKEN_SECRET must be different.');
}

if (problems.length > 0) {
  throw new Error(`Fix these in src/.env (see .env.example):\n- ${problems.join('\n- ')}`);
}
