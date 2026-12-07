import { ApiError } from '../../shared/http/ApiError';
import { findOrCreateCompany } from '../companies';
import { assertOwnsImages } from '../images';
import { postsRepository } from './posts.repository';
import type { CheerResult, PostPage, PostSearch, PostView } from './posts.types';
import type { CreatePostInput } from './posts.validators';

// Shares a story: the images must be the author's own uploads, and the company is found or created by name.
// 409 if one of the images is already in another post.
export const createPost = async (authorId: string, { companyName, ...fields }: CreatePostInput): Promise<PostView> => {
  await assertOwnsImages(authorId, fields.imageIds);
  const company = await findOrCreateCompany(companyName);
  const post = await postsRepository.create({ authorId, companyId: company.companyId, ...fields });
  if (!post) throw new ApiError(409, 'An image in this post is already in another post. Upload it again to use it here.');
  return post;
};

// Every post, newest first, one page at a time: the logged-in feed. viewerId is the user reading it.
export const listNewestPosts = (options: { limit: number; cursor?: string; viewerId: string }): Promise<PostPage> =>
  postsRepository.listNewest(options);

// Newest first, but only anonymous posts: they show no one's name, so they can be shown to anyone.
export const listAnonymousPosts = (options: { limit: number; cursor?: string }): Promise<PostPage> =>
  postsRepository.listNewest({ ...options, onlyAnonymous: true });

// A search with no words (or nowhere to look) matches nothing, rather than every post.
export const searchPosts = async (search: PostSearch): Promise<PostPage> => {
  if (search.words.length === 0 || search.fields.length === 0) return { posts: [], nextCursor: null };
  return postsRepository.search(search);
};

// Cheers a post (cheered: true), once per user, or takes the user's cheer back (false). Doing it again
// changes nothing. Returns the post's cheers now; 404 if there's no such post.
export const setCheer = async (userId: string, postId: string, cheered: boolean): Promise<CheerResult> => {
  const result = await postsRepository.setCheer(userId, postId, cheered);
  if (!result) throw new ApiError(404, 'Post not found');
  return result;
};
