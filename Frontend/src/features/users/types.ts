// Mirrors UserSummary in Backend/src/modules/users/users.types.ts.
export type UserSummary = {
  userId: string;
  username: string;
  realName: string;
  userImageId: string | null;
};
