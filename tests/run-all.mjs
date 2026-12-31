// Runs every end-to-end suite against a throwaway copy of InspyreX and writes one log per suite to
// logs/<today>/, plus summary.log. Usage (from tests/):
//
//   npm install          once
//   npm test             everything (about 10–15 minutes)
//   npm test -- chat-api-test story-ui-test    only these suites (the setup steps still run)
//
// It never touches your real database, uploads or running app. It starts its own:
//   PostgreSQL     port 54329, database "chattest", files in .tmp/pg-data (deleted at the start of each run)
//   backend        port 3999, rate limits off (the suites sign up many users from one address)
//   website        port 5174 (Vite), forwarding /api to 3999
//   production     port 3998, NODE_ENV=production with rate limits on, for production-test.mjs
// Your own app can keep running on 4000/5173 meanwhile. Settings missing from the list below (for example
// GOOGLE_CLIENT_ID) still come from Backend/src/.env, as when you run the backend yourself.
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { spawn, execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { createWriteStream, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const HERE = import.meta.dirname;
const ROOT = join(HERE, '..');
const BACKEND = join(ROOT, 'Backend');
const FRONTEND = join(ROOT, 'Frontend');
const TMP = join(HERE, '.tmp');
const DATE = new Date().toISOString().slice(0, 10);
const LOGS = join(HERE, 'logs', DATE);
const UPLOADS = join(TMP, 'uploads');
const OUTBOX = join(TMP, 'outbox'); // harness/signup.mjs reads the sign-up codes from here

// "Sign in with Google" without Google: a key pair made for this run. The test backend checks Google sign-in tokens
// against the public key (GOOGLE_TEST_SIGNING_KEY), and harness/google.mjs signs tokens with the private key.
mkdirSync(TMP, { recursive: true });
const googleTestKey = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
writeFileSync(join(TMP, 'google-test-key.pem'), googleTestKey.privateKey);
const PG_PORT = 54329;
const DB_URL = `postgresql://postgres:postgres@localhost:${PG_PORT}/chattest`;
const SUITE_TIMEOUT_MS = 10 * 60_000;

// The order matters: the UI suites build on what the API suites leave in the database, the chat suites must
// run before the example stories are seeded, and stories-api-test expects them seeded twice.
const SUITES = [
  { name: 'chat-api-test', file: 'api/chat-api-test.mjs' },
  { name: 'notifications-api-test', file: 'api/notifications-api-test.mjs' },
  { name: 'follows-api-test', file: 'api/follows-api-test.mjs' },
  { name: 'images-api-test', file: 'api/images-api-test.mjs' },
  { name: 'hiring-method-api-test', file: 'api/hiring-method-api-test.mjs' },
  { name: 'story-api-test', file: 'api/story-api-test.mjs' },
  { name: 'stories-api-test', file: 'api/stories-api-test.mjs', before: seedStoriesTwice },
  { name: 'cheers-api-test', file: 'api/cheers-api-test.mjs', before: ensureStoriesSeeded },
  { name: 'contact-api-test', file: 'api/contact-api-test.mjs' },
  { name: 'comments-api-test', file: 'api/comments-api-test.mjs' },
  { name: 'signup-api-test', file: 'api/signup-api-test.mjs' },
  { name: 'google-api-test', file: 'api/google-api-test.mjs' },
  { name: 'chat-ui-test', file: 'ui/chat-ui-test.mjs' },
  { name: 'notifications-ui-test', file: 'ui/notifications-ui-test.mjs' },
  { name: 'images-ui-test', file: 'ui/images-ui-test.mjs' },
  { name: 'landing-ui-test', file: 'ui/landing-ui-test.mjs', before: ensureStoriesSeeded },
  { name: 'follows-ui-test', file: 'ui/follows-ui-test.mjs' },
  { name: 'hiring-method-ui-test', file: 'ui/hiring-method-ui-test.mjs' },
  { name: 'story-ui-test', file: 'ui/story-ui-test.mjs' },
  { name: 'signup-ui-test', file: 'ui/signup-ui-test.mjs' },
  { name: 'explore-ui-test', file: 'ui/explore-ui-test.mjs' },
  { name: 'google-ui-test', file: 'ui/google-ui-test.mjs' },
  { name: 'comments-ui-test', file: 'ui/comments-ui-test.mjs' },
  { name: 'production-test', file: 'production/production-test.mjs', before: startProductionBackend, env: { ORIGIN: 'http://localhost:3998' } },
];

// Settings for the test backends. Values set here win over Backend/src/.env.
const testEnv = {
  ...process.env,
  DATABASE_URL: DB_URL,
  JWT_ACCESS_TOKEN_SECRET: 'test-only-access-secret',
  JWT_REFRESH_TOKEN_SECRET: 'test-only-refresh-secret',
  ACCESS_TOKEN_EXPIRY: '15m',
  REFRESH_TOKEN_EXPIRY: '7d',
  UPLOADS_DIR: UPLOADS,
  RATE_LIMITS: 'off',
  LOG_REQUESTS: 'on',
  TRUST_PROXY: '0',
  // Emails (sign-up codes, the Contact box's messages) are saved as files in .tmp/outbox, never sent: with
  // SMTP_HOST empty, an SMTP_* setup in Backend/src/.env can't make a test run send real emails to your inbox.
  EMAIL_OUTBOX_DIR: OUTBOX,
  GOOGLE_TEST_SIGNING_KEY: googleTestKey.publicKey,
  CONTACT_EMAIL_TO: 'owner@example.test',
  SMTP_HOST: '',
};

const children = [];
let postgres;

const log = (message) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${message}`);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Starts a long-running program, sending its output to .tmp/<name>.log.
function startBackground(name, args, options) {
  const child = spawn(process.execPath, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const out = createWriteStream(join(TMP, `${name}.log`));
  child.stdout.pipe(out);
  child.stderr.pipe(out);
  children.push(child);
  return child;
}

// Runs a program to the end; resolves with its exit code and everything it printed.
function runToEnd(args, options, timeoutMs = SUITE_TIMEOUT_MS) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    const timer = setTimeout(() => {
      output += `\n[run-all] stopped after ${timeoutMs / 60_000} minutes\n`;
      child.kill();
    }, timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, output });
    });
  });
}

async function waitForUrl(url, label, timeoutMs = 120_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return log(`${label} is up (${Date.now() - start} ms)`);
    } catch {
      // not listening yet
    }
    await wait(500);
  }
  throw new Error(`${label} did not come up at ${url} within ${timeoutMs / 1000} s (see .tmp/*.log)`);
}

async function createTestDatabase() {
  const client = new pg.Client({ connectionString: `postgresql://postgres:postgres@localhost:${PG_PORT}/postgres` });
  await client.connect();
  try {
    await client.query('DROP DATABASE IF EXISTS chattest WITH (FORCE)');
    try {
      // UTF-8 with the same locale as a Windows PostgreSQL install, so emoji and accents behave like production.
      await client.query("CREATE DATABASE chattest WITH ENCODING 'UTF8' LC_COLLATE 'English_India.1252' LC_CTYPE 'English_India.1252' TEMPLATE template0");
    } catch {
      await client.query("CREATE DATABASE chattest WITH ENCODING 'UTF8' TEMPLATE template0"); // other systems
    }
  } finally {
    await client.end();
  }
}

let storiesSeeded = false;

async function seedStories(rounds) {
  for (let round = 1; round <= rounds; round++) {
    const { code, output } = await runToEnd(['--import', 'tsx', 'src/prisma/seed/seedStories.ts'], { cwd: BACKEND, env: testEnv });
    if (code !== 0) throw new Error(`seed:stories (round ${round}) failed:\n${output}`);
  }
  storiesSeeded = true;
  log(`example stories seeded${rounds > 1 ? ` ${rounds} times` : ''}`);
}

// stories-api-test checks that seeding a second time replaces the stories instead of adding more, and that
// seeding deletes the account the example stories used to belong to, which this puts in first.
async function seedStoriesTwice() {
  const client = new pg.Client({ connectionString: DB_URL });
  await client.connect();
  try {
    await client.query(
      `INSERT INTO "User" ("userId", username, email, "realName", "updatedAt")
       VALUES (gen_random_uuid()::text, 'inspyrex_stories', 'stories@example.com', 'InspyreX Stories', now())
       ON CONFLICT DO NOTHING`,
    );
  } finally {
    await client.end();
  }
  return seedStories(2);
}

// The landing page shows the newest stories, so its test needs some. In a full run they're already there.
function ensureStoriesSeeded() {
  return storiesSeeded ? Promise.resolve() : seedStories(1);
}

async function startProductionBackend() {
  log('building the website for the production check');
  const build = await runToEnd([join(FRONTEND, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], { cwd: FRONTEND, env: process.env });
  if (build.code !== 0) throw new Error(`vite build failed:\n${build.output}`);
  startBackground('backend-3998-production', ['--import', 'tsx', 'src/index.ts'], {
    cwd: BACKEND,
    // No CONTACT_EMAIL_TO: production refuses a Contact box whose emails would only be printed.
    // No GOOGLE_TEST_SIGNING_KEY: production refuses it, as it would let anyone with the key sign in as anyone.
    env: { ...testEnv, PORT: '3998', NODE_ENV: 'production', RATE_LIMITS: 'on', FRONTEND_DIR: join(FRONTEND, 'dist'), CONTACT_EMAIL_TO: '', GOOGLE_TEST_SIGNING_KEY: '' },
  });
  await waitForUrl('http://127.0.0.1:3998/api/health', 'production backend (3998)');
}

const countLines = (output, prefix) => output.split('\n').filter((line) => line.startsWith(prefix)).length;

async function main() {
  const only = process.argv.slice(2);
  const selected = only.length ? SUITES.filter((s) => only.includes(s.name)) : SUITES;
  if (only.length && selected.length !== only.length) {
    throw new Error(`Unknown suite name. Choose from: ${SUITES.map((s) => s.name).join(', ')}`);
  }

  rmSync(join(TMP, 'pg-data'), { recursive: true, force: true });
  rmSync(UPLOADS, { recursive: true, force: true });
  mkdirSync(UPLOADS, { recursive: true });
  rmSync(OUTBOX, { recursive: true, force: true });
  mkdirSync(LOGS, { recursive: true });

  log('starting PostgreSQL');
  postgres = new EmbeddedPostgres({ databaseDir: join(TMP, 'pg-data'), user: 'postgres', password: 'postgres', port: PG_PORT, persistent: false, onLog: () => {} });
  await postgres.initialise();
  await postgres.start();
  await createTestDatabase();

  log('creating the tables (prisma db push)');
  const push = await runToEnd([join(BACKEND, 'node_modules', 'prisma', 'build', 'index.js'), 'db', 'push'], { cwd: BACKEND, env: testEnv });
  if (push.code !== 0) throw new Error(`prisma db push failed:\n${push.output}`);

  startBackground('backend-3999', ['--import', 'tsx', 'src/index.ts'], { cwd: BACKEND, env: { ...testEnv, PORT: '3999' } });
  await waitForUrl('http://127.0.0.1:3999/api/health', 'test backend (3999)');
  startBackground('vite-5174', [join(FRONTEND, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', '5174', '--strictPort', '--bypass-lock'], {
    cwd: FRONTEND,
    env: { ...process.env, BACKEND_URL: 'http://localhost:3999' },
  });
  await waitForUrl('http://localhost:5174/', 'test website (5174)'); // Vite listens on ::1, so use localhost

  const results = [];
  for (const suite of selected) {
    if (suite.before) await suite.before();
    const started = Date.now();
    log(`running ${suite.name}`);
    const { code, output } = await runToEnd([join(HERE, suite.file)], {
      cwd: dirname(join(HERE, suite.file)),
      env: { ...process.env, APP_URL: 'http://localhost:5174', TEST_UPLOADS_DIR: UPLOADS, ...suite.env },
    });
    const result = { name: suite.name, code, passed: countLines(output, 'PASS'), failed: countLines(output, 'FAIL'), seconds: Math.round((Date.now() - started) / 1000) };
    results.push(result);
    writeFileSync(join(LOGS, `${suite.name}.log`), `# ${suite.name} · ${new Date().toISOString()}\n\n${output}`);
    log(`${suite.name}: ${result.passed} passed, ${result.failed} failed, exit ${code} (${result.seconds} s)`);
  }

  const commit = execFileSync('git', ['log', '-1', '--format=%h %s'], { cwd: ROOT }).toString().trim();
  const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT }).toString().trim() ? ' (plus uncommitted changes)' : '';
  const total = results.reduce((sum, r) => ({ passed: sum.passed + r.passed, failed: sum.failed + r.failed }), { passed: 0, failed: 0 });
  const allGood = results.every((r) => r.code === 0 && r.failed === 0);
  const lines = [
    `InspyreX end-to-end run · ${new Date().toISOString()}`,
    `Code: ${commit}${dirty}`,
    `Node ${process.version} · ${process.platform}`,
    '',
    ...results.map((r) => `${r.code === 0 && r.failed === 0 ? 'PASS' : 'FAIL'}  ${r.name.padEnd(24)} ${String(r.passed).padStart(3)} passed  ${String(r.failed).padStart(2)} failed  ${String(r.seconds).padStart(4)} s`),
    '',
    `${results.length} suites · ${total.passed} checks passed · ${total.failed} failed · ${allGood ? 'ALL PASSED' : 'SOME FAILED'}`,
  ];
  writeFileSync(join(LOGS, 'summary.log'), lines.join('\n') + '\n');
  console.log('\n' + lines.join('\n'));
  return allGood;
}

async function cleanUp() {
  for (const child of children) if (child.exitCode === null) child.kill();
  if (postgres) await postgres.stop().catch(() => {});
}

process.on('SIGINT', async () => {
  await cleanUp();
  process.exit(130);
});

try {
  const ok = await main();
  await cleanUp();
  process.exit(ok ? 0 : 1);
} catch (error) {
  console.error(`\n[run-all] ${error.message}`);
  await cleanUp();
  process.exit(1);
}
