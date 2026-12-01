import { ApiError } from '../../shared/http/ApiError';
import { markNotificationsReadAbout, notify } from '../notifications';
import { FOLLOW_STATUS, REQUEST_LIST_LIMIT, type FollowStatus } from './follows.options';
import { followsRepository } from './follows.repository';
import type { FollowCounts, FollowRelation, FollowRequest, FollowState } from './follows.types';

const toState = (status: FollowStatus | null): FollowState =>
  status === FOLLOW_STATUS.accepted ? 'following' : status === FOLLOW_STATUS.pending ? 'requested' : 'none';

const requestNotFound = () => new ApiError(404, 'Follow request not found');

// Asks to follow someone. They're notified and can accept or deny; asking again changes nothing.
export async function requestFollow(viewerId: string, userId: string): Promise<FollowState> {
  if (viewerId === userId) throw new ApiError(400, "You can't follow yourself");
  const result = await followsRepository.request(viewerId, userId);
  if (!result) throw new ApiError(404, 'User not found');
  if (result.created) {
    await notify({ recipientId: userId, actorId: viewerId, type: 'follow_request', subjectId: viewerId });
  }
  return toState(result.status);
}

// Stops following someone, or takes back a request they haven't answered (which then leaves their notifications).
export async function unfollow(viewerId: string, userId: string): Promise<void> {
  await followsRepository.remove(viewerId, userId);
  await markNotificationsReadAbout({ recipientId: userId, type: 'follow_request', subjectId: viewerId });
}

// Lets someone who asked follow the viewer, and tells them.
export async function acceptFollowRequest(viewerId: string, requesterId: string): Promise<void> {
  if (!(await followsRepository.accept(requesterId, viewerId))) throw requestNotFound();
  await Promise.all([
    notify({ recipientId: requesterId, actorId: viewerId, type: 'follow_accepted', subjectId: viewerId }),
    markNotificationsReadAbout({ recipientId: viewerId, type: 'follow_request', subjectId: requesterId }),
  ]);
}

// Turns down a request. The requester isn't told, and can ask again.
export async function denyFollowRequest(viewerId: string, requesterId: string): Promise<void> {
  if (!(await followsRepository.removePending(requesterId, viewerId))) throw requestNotFound();
  await markNotificationsReadAbout({ recipientId: viewerId, type: 'follow_request', subjectId: requesterId });
}

// Requests waiting for the viewer to accept or deny, newest first (at most REQUEST_LIST_LIMIT).
export const listFollowRequests = (viewerId: string): Promise<FollowRequest[]> =>
  followsRepository.listRequests(viewerId, REQUEST_LIST_LIMIT);

// ---------- For other modules

export async function getFollowRelation(viewerId: string, otherId: string): Promise<FollowRelation> {
  const [you, them] = await Promise.all([
    followsRepository.findStatus(viewerId, otherId),
    followsRepository.findStatus(otherId, viewerId),
  ]);
  return { you: toState(you), them: toState(them) };
}

// How many accepted followers someone has, and how many people they follow (pending requests don't count).
export const countFollows = (userId: string): Promise<FollowCounts> => followsRepository.countFollows(userId);

// The rule for messages: you can message someone once they've accepted your follow request.
// The chat module and profiles both ask here, so changing the rule means changing these two functions.
export const canMessage = async (senderId: string, recipientId: string): Promise<boolean> =>
  (await followsRepository.findStatus(senderId, recipientId)) === FOLLOW_STATUS.accepted;

// The same rule for many people at once: which of recipientIds the sender can message.
export const whoCanBeMessagedBy = async (senderId: string, recipientIds: string[]): Promise<Set<string>> =>
  new Set(await followsRepository.listFollowedAmong(senderId, recipientIds));
