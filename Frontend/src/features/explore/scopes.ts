// The "search in" choices on the Explore page. People finds accounts (anyone who has one, whether or not they've
// posted) with the users search; the others find stories, so their `value`s must match SEARCH_SCOPES in
// Backend/src/modules/explore/explore.options.ts. All also shows the first few matching people above the stories.
// `covers` finishes the sentence "Only ... were searched." shown when nothing matches.
export const SEARCH_SCOPES = [
  { value: 'all', label: 'All', placeholder: 'Search companies, people or words', covers: 'companies, people and words in posts' },
  { value: 'company', label: 'Companies', placeholder: 'Company name, like Google', covers: 'company names' },
  { value: 'user', label: 'People', placeholder: 'Name or @username', covers: "people's names and usernames" },
  { value: 'words', label: 'Words', placeholder: 'Any word in a post, like backend or React', covers: 'the words in posts' },
] as const;

export type SearchScope = (typeof SEARCH_SCOPES)[number]['value'];

// The choices that search stories (GET /api/explore). People searches accounts instead.
export type StoryScope = Exclude<SearchScope, 'user'>;

// The label and description of a search scope, for the page and the empty-results hint.
export const scopeInfo = (value: SearchScope) => SEARCH_SCOPES.find((scope) => scope.value === value)!;

// Reads the scope from the URL. Anything missing or unknown means "all".
export const parseScope = (value: string | null): SearchScope =>
  SEARCH_SCOPES.find((scope) => scope.value === value)?.value ?? 'all';

// How many people each choice shows: All shows a few above the stories, People a full list.
// 20 is the most the people search returns (peopleQuerySchema in Backend/src/modules/users/users.validators.ts).
export const PEOPLE_SHOWN = { all: 3, people: 20 };
