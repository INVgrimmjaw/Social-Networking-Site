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

const smtpHost = process.env['SMTP_HOST']?.trim() || null;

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
  // For automated tests only, never in production: a public key (PEM) that Google sign-in tokens are checked
  // against instead of Google's own, so a test can sign in "with Google" by signing its own tokens.
  googleTestSigningKey: process.env['GOOGLE_TEST_SIGNING_KEY']?.trim() || null,
  // Optional. The folder uploaded files are kept in, relative to Backend/ unless absolute. Defaults to Backend/uploads.
  uploadsDir: path.resolve(process.env['UPLOADS_DIR']?.trim() || 'uploads'),

  // ---- Email (all optional)
  // Where messages from the site's Contact box are emailed. Without it, the Contact box is switched off.
  contactEmailTo: process.env['CONTACT_EMAIL_TO']?.trim() || null,
  // The mail server that sends emails. Any provider that offers SMTP works (Gmail, Amazon SES, Brevo…).
  // Without SMTP_HOST, emails are printed to the server's log instead, for trying things locally.
  smtp: smtpHost
    ? {
        host: smtpHost,
        port: Number(process.env['SMTP_PORT'] ?? 587),
        user: required('SMTP_USER'),
        pass: required('SMTP_PASS'),
      }
    : null,
  // The sender emails show. Defaults to SMTP_USER, which is right when that's an email address (Gmail);
  // set it when it isn't (Amazon SES). Can include a name: InspyreX <hello@your-domain.com>.
  emailFrom: process.env['EMAIL_FROM']?.trim() || process.env['SMTP_USER']?.trim() || '',
  // For automated tests only: save each email as a file in this folder instead of sending it, so a test
  // can read the sign-up code. Takes the place of SMTP_* when set.
  emailOutboxDir: process.env['EMAIL_OUTBOX_DIR']?.trim() ? path.resolve(process.env['EMAIL_OUTBOX_DIR'].trim()) : null,

  // ---- Production settings (all optional)
  // How many proxies (load balancer, host's router) sit in front of the app, so req.ip is the visitor's
  // address and not the proxy's. Rate limits depend on it. 0 when the app is reached directly.
  trustProxy: Number(process.env['TRUST_PROXY'] ?? 0),
  // "off" turns rate limits off (for automated tests that sign up many users from one address). Never in production.
  rateLimits: process.env['RATE_LIMITS']?.trim() !== 'off',
  // The built frontend (Frontend/dist) to serve from the same address as the API. Served only if the folder exists.
  frontendDir: path.resolve(process.env['FRONTEND_DIR']?.trim() || '../Frontend/dist'),
  // How many database connections the app keeps open at most.
  databasePoolSize: Number(process.env['DATABASE_POOL_SIZE'] ?? 10),
  // One log line per request (method, path, status, time). On by default in production.
  logRequests: (process.env['LOG_REQUESTS']?.trim() ?? (process.env['NODE_ENV'] === 'production' ? 'on' : 'off')) === 'on',
};

if (!Number.isInteger(env.trustProxy) || env.trustProxy < 0) problems.push('TRUST_PROXY must be a whole number, such as 1.');
if (!Number.isInteger(env.databasePoolSize) || env.databasePoolSize < 1) problems.push('DATABASE_POOL_SIZE must be a whole number of at least 1.');
if (env.isProduction && !env.rateLimits) problems.push('RATE_LIMITS=off is only for tests; remove it in production.');
// It would let whoever holds the matching private key sign in as any Google account.
if (env.isProduction && env.googleTestSigningKey) problems.push('GOOGLE_TEST_SIGNING_KEY is only for tests; remove it in production.');
if (env.smtp && (!Number.isInteger(env.smtp.port) || env.smtp.port < 1)) problems.push('SMTP_PORT must be a port number, such as 587.');
// In production an unsent email would only reach the log, which nobody reads.
if (env.isProduction && env.contactEmailTo && !env.smtp) {
  problems.push('CONTACT_EMAIL_TO needs SMTP_HOST, SMTP_USER and SMTP_PASS in production, so messages are really emailed.');
}
// Signing up with an email and password needs the code that is emailed to it.
if (env.isProduction && !env.smtp && !env.emailOutboxDir) {
  problems.push('Sign-up emails a code, so production needs SMTP_HOST, SMTP_USER and SMTP_PASS.');
}

// With one shared secret, a refresh token would also be accepted as an access token.
if (env.accessTokenSecret && env.accessTokenSecret === env.refreshTokenSecret) {
  problems.push('JWT_ACCESS_TOKEN_SECRET and JWT_REFRESH_TOKEN_SECRET must be different.');
}

if (problems.length > 0) {
  throw new Error(`Fix these in src/.env (see .env.example):\n- ${problems.join('\n- ')}`);
}
