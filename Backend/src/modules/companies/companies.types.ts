export type Company = {
  companyId: string;
  name: string;
};

// Every database operation the companies module needs. companies.repository.ts implements it with Prisma.
export interface CompaniesRepository {
  // Returns the company with this normalized name, creating it as `name` if there is none.
  findOrCreate(name: string, normalizedName: string): Promise<Company>;
}
