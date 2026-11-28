import { companiesRepository } from './companies.repository';
import type { Company } from './companies.types';

const collapseSpaces = (name: string) => name.trim().replace(/\s+/g, ' ');

// " Google ", "google" and "GOOGLE" are the same company. The first spelling
// someone typed becomes the name everyone sees.
export const findOrCreateCompany = (name: string): Promise<Company> =>
  companiesRepository.findOrCreate(collapseSpaces(name), collapseSpaces(name).toLowerCase());
