import type { FollowRelation } from '../follows';

// What other users can see about someone: no email, no account details.
export type UserSummary = {
  userId: string;
  username: string;
  realName: string;
  userImageId: string | null;
};

// The parts of a profile its owner can change.
export type ProfileFields = {
  realName: string;
  about: string | null; // what they share about themselves
  location: string | null;
};

// A profile page: the person, how many follow them and whom they follow, and how the viewer relates to them.
export type UserProfile = UserSummary &
  ProfileFields & {
    joinedAt: Date;
    followers: number; // accepted follows only
    following: number;
    isYou: boolean;
    follow: FollowRelation; // you: viewer towards them; them: them towards the viewer
    canMessage: boolean;
  };

// A person found by name, and whether the one searching can message them.
export type PersonResult = UserSummary & { canMessage: boolean };

// Every database operation the users module needs. users.repository.ts implements it with Prisma.
export interface UsersRepository {
  findById(userId: string): Promise<UserSummary | null>;
  findProfile(username: string): Promise<(UserSummary & ProfileFields & { joinedAt: Date }) | null>;
  // Users whose username or real name contains `text` (any letter case), except `excludeUserId`.
  search(options: { text: string; excludeUserId: string; limit: number }): Promise<UserSummary[]>;
  // Sets the profile photo; null removes it.
  setImage(userId: string, imageId: string | null): Promise<UserSummary>;
  // Changes the given fields and returns the username (to show the updated profile).
  updateProfile(userId: string, changes: Partial<ProfileFields>): Promise<string>;
}
