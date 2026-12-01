import type { UserSummary } from '../users';
import type { FollowStatus } from './follows.options';

// One user's relation to another, from the first user's side.
//   none:      not following and no request
//   requested: asked to follow; waiting for the other person to accept
//   following: the other person accepted
export type FollowState = 'none' | 'requested' | 'following';

// How two people relate, both ways: `you` is the viewer towards them, `them` is them towards the viewer.
export type FollowRelation = { you: FollowState; them: FollowState };

// A request waiting for this user to accept or deny.
export type FollowRequest = {
  requester: UserSummary;
  requestedAt: Date;
};

export type FollowCounts = { followers: number; following: number };

// Every database operation the follows module needs. follows.repository.ts implements it with Prisma.
export interface FollowsRepository {
  findStatus(followerId: string, followingId: string): Promise<FollowStatus | null>;
  // Asks to follow. An existing request or follow is left as it is; `created` says whether this made a new one.
  // null when there's no user `followingId`.
  request(followerId: string, followingId: string): Promise<{ status: FollowStatus; created: boolean } | null>;
  // Ends a follow or takes back a request. Returns whether there was one.
  remove(followerId: string, followingId: string): Promise<boolean>;
  // Removes only a request still waiting (denying it). Returns whether there was one.
  removePending(followerId: string, followingId: string): Promise<boolean>;
  // Turns a waiting request into a follow. Returns false if there was no waiting request.
  accept(followerId: string, followingId: string): Promise<boolean>;
  listRequests(followingId: string, limit: number): Promise<FollowRequest[]>;
  countFollows(userId: string): Promise<FollowCounts>;
  // Which of followingIds the follower follows (accepted only).
  listFollowedAmong(followerId: string, followingIds: string[]): Promise<string[]>;
}
