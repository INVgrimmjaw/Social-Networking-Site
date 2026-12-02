import app from './app';
import { env } from './config/env';
import { db } from './prisma/db';

const server = app.listen(env.port, (error) => {
  if (error) throw error;
  console.log(`Server is running on port ${env.port}${env.isProduction ? ' (production)' : ''}`);
});

// Keep-alive connections from a load balancer should outlive its own idle timeout (often 60s),
// or it can send a request down a connection the app has just closed.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

// On a restart or deploy the host sends SIGTERM: stop taking new requests, let the ones in progress
// finish, close the database pool, then exit. If something hangs, exit anyway after 10 seconds.
let shuttingDown = false;
const shutdown = (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(async () => {
    await db.$disconnect().catch(() => {});
    process.exit(0);
  });
};
// While shutting down, every response tells the client (Caddy) to close that connection afterwards.
// Otherwise a keep-alive connection that keeps getting requests never goes idle, and server.close()
// would only finish at the 10-second limit. Runs before Express sees the request.
server.prependListener('request', (_req, res) => {
  if (shuttingDown) res.setHeader('Connection', 'close');
});
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// A promise nobody handled is a bug: log it rather than crash the whole server for every user.
process.on('unhandledRejection', (reason) => console.error('Unhandled promise rejection:', reason));
