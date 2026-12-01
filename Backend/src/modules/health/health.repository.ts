import { db } from '../../prisma/db';

// The only file in the health module that talks to the database.
export const healthRepository = {
  // Resolves if the database answers a trivial query.
  async ping(): Promise<void> {
    await db.$queryRaw`SELECT 1`;
  },
};
