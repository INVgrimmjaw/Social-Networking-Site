import type { UploadedImage } from '../images';

// Mirrors PostView in Backend/src/modules/posts/posts.types.ts.
export type Post = {
  postId: string;
  likes: number;
  saves: number;
  createdAt: string;
  updatedAt: string;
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
  images: UploadedImage[]; // in display order
};

// Mirrors createPostSchema in Backend/src/modules/posts/posts.validators.ts.
export type CreatePostInput = {
  companyName: string;
  role: string;
  hiringMethod: string;
  appliedThrough: string;
  searchStartDate: string;
  searchEndDate: string;
  otherDetails?: Record<string, string>;
  imageIds?: string[]; // uploaded first with imagesApi.upload, in display order
};
