import type { ImageView } from '../images';

export type NewPost = {
  authorId: string;
  companyId: string;
  role: string;
  hiringMethod: string;
  hiringMethodOther: string | null; // only when hiringMethod is 'other'
  story: string | null; // the author's whole story, if they wrote one
  searchStartDate: string; // YYYY-MM-DD
  searchEndDate: string; // YYYY-MM-DD
  otherDetails: Record<string, unknown>;
  imageIds: string[]; // in display order
  isAnonymous: boolean;
};

// A post as the API returns it. The reports count is left out on purpose: it's moderation data.
export type PostView = {
  postId: string;
  cheers: number;
  createdAt: Date;
  updatedAt: Date;
  isAnonymous: boolean;
  // Who wrote it; null on an anonymous post, for everyone, so the author can't be found out.
  author: {
    userId: string;
    username: string;
    realName: string;
    userImageId: string | null;
  } | null;
  content: {
    contentId: string;
    company: { companyId: string; name: string };
    role: string;
    hiringMethod: string;
    hiringMethodOther: string | null; // what the author typed under "Please specify" for 'other'
    story: string | null; // the author's whole story in their own words, if they wrote one
    searchStartDate: string; // YYYY-MM-DD
    searchEndDate: string; // YYYY-MM-DD
    otherDetails: Record<string, unknown>;
  };
  images: ImageView[]; // in display order
};

// Newest first. Pass nextCursor back to get the following page; null means there are no more posts.
export type PostPage = {
  posts: PostView[];
  nextCursor: string | null;
};

// The parts of a post a search can look in:
//   company: the company's name
//   author:  the author's username and real name (never matches an anonymous post)
//   content: the role, hiring method (and what was typed for "Other"), the story and every value in other details
export type PostSearchField = 'company' | 'author' | 'content';

// Finds posts that contain every word (in any letter case, also inside longer words),
// each word in at least one of `fields`. Results come newest first and page like the feed.
export type PostSearch = {
  words: string[];
  fields: PostSearchField[];
  limit: number;
  cursor?: string;
};

// Every database operation the posts module needs. posts.repository.ts implements it with Prisma.
export interface PostsRepository {
  // null when one of the images is already in another post.
  create(post: NewPost): Promise<PostView | null>;
  // onlyAnonymous: leave out every post that shows who wrote it.
  listNewest(options: { limit: number; cursor?: string; onlyAnonymous?: boolean }): Promise<PostPage>;
  search(search: PostSearch): Promise<PostPage>;
}
