// What Explore's "words" search looks in, flattened into one lowercase string stored with each post
// (Content.searchText). Searching one prepared column is several times faster than checking the role,
// the story and every detail value separately for every word. Posts aren't edited, so it's written
// once, when the post is created; `npm run db:backfill-search` fills it in for older posts.
//
// To search another part of a post, add it here, then run the backfill so existing posts include it.
export type SearchableContent = {
  role: string;
  hiringMethod: string;
  hiringMethodOther: string | null;
  story: string | null;
  otherDetails: Record<string, unknown>;
};

const detailText = (value: unknown): string => (Array.isArray(value) ? value.map(String).join(' ') : String(value));

export const buildSearchText = ({ role, hiringMethod, hiringMethodOther, story, otherDetails }: SearchableContent): string =>
  [role, hiringMethod, hiringMethodOther, story, ...Object.values(otherDetails).map(detailText)]
    .filter((part): part is string => Boolean(part))
    .join(' ')
    .toLowerCase();
