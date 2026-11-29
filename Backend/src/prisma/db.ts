import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env';
import { PrismaClient } from '../generated/prisma/client';

const adapter = new PrismaPg({ connectionString: env.databaseUrl });

// password, refreshTokenHash and googleId are left out of every query result unless a query
// asks for them with `omit: { password: false }`, so they can't leak into a response by accident.
export const db = new PrismaClient({
  adapter,
  omit: { user: { password: true, refreshTokenHash: true, googleId: true } },
});
