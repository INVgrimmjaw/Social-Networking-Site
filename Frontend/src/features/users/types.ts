// Mirrors UserSummary in Backend/src/modules/users/users.types.ts.
export type UserSummary = {
  userId: string;
  username: string;
  realName: string;
  userImageId: string | null;
};

// One person's relation to another: not following, asked to follow (waiting), or following.
// Mirrors FollowState in Backend/src/modules/follows/follows.types.ts.
export type FollowState = 'none' | 'requested' | 'following';

// Mirrors UserProfile in Backend/src/modules/users/users.types.ts.
export type UserProfile = UserSummary & {
  about: string | null;
  location: string | null;
  joinedAt: string;
  followers: number;
  following: number;
  isYou: boolean;
  follow: { you: FollowState; them: FollowState }; // you: you towards them; them: them towards you
  canMessage: boolean;
};

// What PATCH /api/users/me accepts. Blank about or location removes it.
export type ProfileChanges = { realName?: string; about?: string; location?: string };

// Mirrors PersonResult in Backend/src/modules/users/users.types.ts.
export type PersonResult = UserSummary & { canMessage: boolean };
