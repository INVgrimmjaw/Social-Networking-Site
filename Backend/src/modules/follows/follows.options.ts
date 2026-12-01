// A follow starts as a request and counts once the person followed accepts it.
// A denied request is deleted rather than stored, so it can be sent again later.
export const FOLLOW_STATUS = {
  pending: 'pending',
  accepted: 'accepted',
} as const;

export type FollowStatus = (typeof FOLLOW_STATUS)[keyof typeof FOLLOW_STATUS];

// The most follow requests the list of waiting requests returns.
export const REQUEST_LIST_LIMIT = 100;
