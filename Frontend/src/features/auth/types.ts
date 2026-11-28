// Mirrors PublicUser in Backend/src/modules/auth/auth.types.ts.
export type User = {
  userId: string;
  username: string;
  email: string;
  realName: string;
  userImageId: string | null;
  about: string | null;
  createdAt: string;
  updatedAt: string;
};

export type RegisterInput = {
  username: string;
  email: string;
  password: string;
  realName: string;
};

export type LoginInput = ({ email: string } | { username: string }) & { password: string };
