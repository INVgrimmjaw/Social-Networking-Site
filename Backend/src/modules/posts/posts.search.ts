// What Explore searches in a post's own text, flattened into one lowercase string stored with each post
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

// A detail's value as text: lists become their items separated by spaces.
const detailText = (value: unknown): string => (Array.isArray(value) ? value.map(String).join(' ') : String(value));

// The role, hiring method, "Please specify" text, story and detail values, joined by spaces and lowercased,
// ready to be matched with LIKE '%word%'.
export const buildSearchText = ({ role, hiringMethod, hiringMethodOther, story, otherDetails }: SearchableContent): string =>
  [role, hiringMethod, hiringMethodOther, story, ...Object.values(otherDetails).map(detailText)]
    .filter((part): part is string => Boolean(part))
    .join(' ')
    .toLowerCase();
