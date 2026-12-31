// Mirrors COMMENT_MAX_LENGTH in Backend/src/modules/comments/comments.options.ts.
export const COMMENT_MAX_LENGTH = 1000;

// Comments loaded at a time under a post.
export const COMMENT_PAGE_SIZE = 20;

// Everything the comments section says, in one place.
export const COMMENT_TEXT = {
  toggle: (count: number) => (count === 1 ? '1 comment' : `${count} comments`),
  placeholder: 'Write a comment…',
  fieldLabel: 'Write a comment',
  post: 'Post',
  empty: 'No comments yet. Be the first to say something.',
  loadMore: 'Load more comments',
  loadFailed: "Comments couldn't load just now.",
  retry: 'Try again',
  delete: 'Delete',
  confirmDelete: 'Delete this comment?',
  cancel: 'Cancel',
  deleteFailed: "Couldn't delete it just now.",
  like: 'Like this comment',
  unlike: 'Take back your like',
};
