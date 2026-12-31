// One comment as the person reading it sees it.
export type CommentView = {
  commentId: string;
  postId: string;
  body: string;
  likes: number;
  likedByYou: boolean; // whether the logged-in user asking liked it
  createdAt: Date;
  author: { userId: string; username: string; realName: string; userImageId: string | null };
};

// Newest first. Pass nextCursor back to get the following page; null means there are no more.
export type CommentPage = { comments: CommentView[]; nextCursor: string | null };

// A comment's likes after liking or unliking it.
export type CommentLikeResult = { likes: number; likedByYou: boolean };

// Every database operation comments need. comments.repository.ts implements it with Prisma.
export interface CommentsRepository {
  // null when the post doesn't exist.
  create(input: { postId: string; authorId: string; body: string }): Promise<CommentView | null>;
  listForPost(input: { postId: string; viewerId: string; limit: number; cursor?: string }): Promise<CommentPage>;
  // Who wrote a post and its role, for the notification to its author. null when the post doesn't exist.
  findPostForNotice(postId: string): Promise<{ authorId: string; role: string } | null>;
  // Deletes the comment only if authorId wrote it. 'missing' when there's no such comment.
  deleteOwn(commentId: string, authorId: string): Promise<'deleted' | 'missing' | 'not_yours'>;
  // Likes the comment as this user (liked: true) or takes the like back (false). Doing it twice changes
  // nothing. null when the comment doesn't exist.
  setLike(userId: string, commentId: string, liked: boolean): Promise<CommentLikeResult | null>;
}
