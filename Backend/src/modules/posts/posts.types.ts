export type NewPost = {
  authorId: string;
  companyId: string;
  role: string;
  hiringMethod: string;
  appliedThrough: string;
  searchStartDate: string; // YYYY-MM-DD
  searchEndDate: string; // YYYY-MM-DD
  otherDetails: Record<string, unknown>;
};

// A post as the API returns it. The reports count is left out on purpose: it's moderation data.
export type PostView = {
  postId: string;
  likes: number;
  saves: number;
  createdAt: Date;
  updatedAt: Date;
  author: {
    userId: string;
    username: string;
    realName: string;
    userImageId: string | null;
  };
  content: {
    contentId: string;
    company: { companyId: string; name: string };
    role: string;
    hiringMethod: string;
    appliedThrough: string;
    searchStartDate: string; // YYYY-MM-DD
    searchEndDate: string; // YYYY-MM-DD
    otherDetails: Record<string, unknown>;
  };
};

// Newest first. Pass nextCursor back to get the following page; null means there are no more posts.
export type PostPage = {
  posts: PostView[];
  nextCursor: string | null;
};

// Every database operation the posts module needs. posts.repository.ts implements it with Prisma.
export interface PostsRepository {
  create(post: NewPost): Promise<PostView>;
  listNewest(options: { limit: number; cursor?: string }): Promise<PostPage>;
}
