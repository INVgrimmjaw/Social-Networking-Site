import { findOrCreateCompany } from '../companies';
import { postsRepository } from './posts.repository';
import type { PostPage, PostView } from './posts.types';
import type { CreatePostInput } from './posts.validators';

export const createPost = async (authorId: string, { companyName, ...fields }: CreatePostInput): Promise<PostView> => {
  const company = await findOrCreateCompany(companyName);
  return postsRepository.create({ authorId, companyId: company.companyId, ...fields });
};

export const listNewestPosts = (options: { limit: number; cursor?: string }): Promise<PostPage> =>
  postsRepository.listNewest(options);
