// The "search in" choices on the Explore page.
// Keep each `value` in sync with SEARCH_SCOPES in Backend/src/modules/explore/explore.options.ts.
// `covers` finishes the sentence "Only ... were searched." shown when nothing matches.
export const SEARCH_SCOPES = [
  { value: 'all', label: 'All', placeholder: 'Search companies, people or words', covers: 'companies, people and words in posts' },
  { value: 'company', label: 'Companies', placeholder: 'Company name, like Google', covers: 'company names' },
  { value: 'user', label: 'People', placeholder: 'Name or @username', covers: "people's names and usernames" },
  { value: 'words', label: 'Words', placeholder: 'Any word in a post, like backend or React', covers: 'the words in posts' },
] as const;

export type SearchScope = (typeof SEARCH_SCOPES)[number]['value'];

// The label and description of a search scope, for the page and the empty-results hint.
export const scopeInfo = (value: SearchScope) => SEARCH_SCOPES.find((scope) => scope.value === value)!;

// Reads the scope from the URL. Anything missing or unknown means "all".
export const parseScope = (value: string | null): SearchScope =>
  SEARCH_SCOPES.find((scope) => scope.value === value)?.value ?? 'all';
