import { ApiError } from '../../shared/http/ApiError';
import { findOrCreateCompany } from '../companies';
import { assertOwnsImages } from '../images';
import { postsRepository } from './posts.repository';
import type { PostPage, PostSearch, PostView } from './posts.types';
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

// Every post, newest first, one page at a time: the logged-in feed.
export const listNewestPosts = (options: { limit: number; cursor?: string }): Promise<PostPage> =>
  postsRepository.listNewest(options);

// Newest first, but only anonymous posts: they show no one's name, so they can be shown to anyone.
export const listAnonymousPosts = (options: { limit: number; cursor?: string }): Promise<PostPage> =>
  postsRepository.listNewest({ ...options, onlyAnonymous: true });

// A search with no words (or nowhere to look) matches nothing, rather than every post.
export const searchPosts = async (search: PostSearch): Promise<PostPage> => {
  if (search.words.length === 0 || search.fields.length === 0) return { posts: [], nextCursor: null };
  return postsRepository.search(search);
};
