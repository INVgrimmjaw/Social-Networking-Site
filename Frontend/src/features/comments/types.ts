// Mirrors CommentView in Backend/src/modules/comments/comments.types.ts.
export type Comment = {
  commentId: string;
  postId: string;
  body: string;
  likes: number;
  likedByYou: boolean;
  createdAt: string;
  author: { userId: string; username: string; realName: string; userImageId: string | null };
};

// Mirrors CommentPage: newest first; nextCursor is null when there are no more.
export type CommentPage = { comments: Comment[]; nextCursor: string | null };

// Mirrors CommentLikeResult: a comment's likes after liking or unliking it.
export type CommentLikeResult = { likes: number; likedByYou: boolean };
