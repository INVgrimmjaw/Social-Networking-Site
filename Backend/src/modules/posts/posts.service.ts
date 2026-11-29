import { findOrCreateCompany } from '../companies';
import { postsRepository } from './posts.repository';
import type { PostPage, PostSearch, PostView } from './posts.types';
import type { CreatePostInput } from './posts.validators';

export const createPost = async (authorId: string, { companyName, ...fields }: CreatePostInput): Promise<PostView> => {
  const company = await findOrCreateCompany(companyName);
  return postsRepository.create({ authorId, companyId: company.companyId, ...fields });
};

export const listNewestPosts = (options: { limit: number; cursor?: string }): Promise<PostPage> =>
  postsRepository.listNewest(options);

// A search with no words (or nowhere to look) matches nothing, rather than every post.
export const searchPosts = async (search: PostSearch): Promise<PostPage> => {
  if (search.words.length === 0 || search.fields.length === 0) return { posts: [], nextCursor: null };
  return postsRepository.search(search);
};
