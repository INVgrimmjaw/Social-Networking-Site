// The companies module's public API. Other modules import from here, never from files inside companies/.
export { findOrCreateCompany } from './companies.service';
export type { Company } from './companies.types';
