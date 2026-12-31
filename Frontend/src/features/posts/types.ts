import type { UploadedImage } from '../images';

// Mirrors PostView in Backend/src/modules/posts/posts.types.ts.
export type Post = {
  postId: string;
  cheers: number;
  cheeredByYou: boolean; // false when nobody is logged in
  commentCount: number;
  createdAt: string;
  updatedAt: string;
  isAnonymous: boolean;
  // null on an anonymous post: nobody is shown who wrote it.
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
  images: UploadedImage[]; // in display order
};

// Mirrors CheerResult in Backend/src/modules/posts/posts.types.ts: a post's cheers after cheering or un-cheering.
export type CheerResult = {
  cheers: number;
  cheeredByYou: boolean;
};

// Mirrors createPostSchema in Backend/src/modules/posts/posts.validators.ts.
export type CreatePostInput = {
  companyName: string;
  role: string;
  hiringMethod: string;
  hiringMethodOther?: string; // required when hiringMethod is 'other' ("Please specify")
  story?: string; // up to STORY_MAX_WORDS words; blank means no story
  searchStartDate: string;
  searchEndDate: string;
  otherDetails?: Record<string, string>;
  imageIds?: string[]; // uploaded first with imagesApi.upload, in display order
  isAnonymous?: boolean; // hides the author's name and photo
};
