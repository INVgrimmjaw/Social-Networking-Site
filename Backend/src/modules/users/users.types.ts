// What other users can see about someone: no email, no account details.
export type UserSummary = {
  userId: string;
  username: string;
  realName: string;
  userImageId: string | null;
};

// Every database operation the users module needs. users.repository.ts implements it with Prisma.
export interface UsersRepository {
  findById(userId: string): Promise<UserSummary | null>;
  // Users whose username or real name contains `text` (any letter case), except `excludeUserId`.
  search(options: { text: string; excludeUserId: string; limit: number }): Promise<UserSummary[]>;
  // Sets the profile photo; null removes it.
  setImage(userId: string, imageId: string | null): Promise<UserSummary>;
}
