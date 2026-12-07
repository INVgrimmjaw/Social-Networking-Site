import { searchPosts, type PostPage } from '../posts';
import { FIELDS_BY_SCOPE } from './explore.options';
import type { ExploreQuery } from './explore.validators';

// "Google  backend @Anand" -> ["google", "backend", "anand"]. A leading @ is dropped,
// so "@username" finds that user. A word typed twice counts once.
const toWords = (text: string): string[] => [
  ...new Set(
    text
      .split(/\s+/)
      .map((word) => word.replace(/^@+/, '').toLowerCase())
      .filter(Boolean),
  ),
];

// Posts containing every word typed, looking only in the parts of a post the chosen scope covers.
// viewerId is the logged-in user searching, so each post says whether they cheered it.
export const explorePosts = (viewerId: string, { q, by, limit, cursor }: ExploreQuery): Promise<PostPage> =>
  searchPosts({ words: toWords(q), fields: FIELDS_BY_SCOPE[by], limit, cursor, viewerId });
