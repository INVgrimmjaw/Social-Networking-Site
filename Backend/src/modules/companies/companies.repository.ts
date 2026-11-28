import { Prisma } from '../../generated/prisma/client';
import { db } from '../../prisma/db';
import type { CompaniesRepository } from './companies.types';

// The only file in the companies module that talks to the database.
export const companiesRepository: CompaniesRepository = {
  async findOrCreate(name, normalizedName) {
    const upsert = () =>
      db.company.upsert({
        where: { normalizedName },
        update: {},
        create: { name, normalizedName },
        select: { companyId: true, name: true },
      });

    try {
      return await upsert();
    } catch (error) {
      // Two requests created the same new company at once and the other one won, so this time it's found.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return upsert();
      throw error;
    }
  },
};
