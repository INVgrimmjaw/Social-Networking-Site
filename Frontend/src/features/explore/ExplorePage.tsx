import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { PostCard } from '../posts';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { cx } from '../../shared/ui/cx';
import { FormError } from '../../shared/ui/FormError';
import { SearchIcon } from '../../shared/ui/icons';
import { Spinner } from '../../shared/ui/Spinner';
import styles from './ExplorePage.module.css';
import { PeoplePreview, PeopleResults } from './PeopleResults';
import { SEARCH_SCOPES, parseScope, scopeInfo, type SearchScope, type StoryScope } from './scopes';
import { useSearch } from './useSearch';

// The search lives in the URL (/explore?q=google&by=company), so reloading the page,
// the back button and shared links all bring it back.
export function ExplorePage() {
  const [params, setParams] = useSearchParams();
  const text = params.get('q')?.trim() ?? '';
  const scope = parseScope(params.get('by'));

  // What's typed in the box. It follows the URL when the search changes some other way
  // (the back button, the Explore link), without undoing what's being typed.
  const [draft, setDraft] = useState(text);
  const [draftFor, setDraftFor] = useState(text);
  if (draftFor !== text) {
    setDraftFor(text);
    if (draft.trim() !== text) setDraft(text);
  }

  function showSearch(nextText: string, nextScope: SearchScope) {
    const next = new URLSearchParams();
    if (nextText.trim()) next.set('q', nextText.trim());
    if (nextScope !== 'all') next.set('by', nextScope);
    if (next.toString() !== params.toString()) setParams(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    showSearch(draft, scope);
  }

  return (
    <div className={styles.page}>
      <Card className={styles.searchCard}>
        <h1 className={styles.title}>Explore</h1>

        <form role="search" className={styles.searchForm} onSubmit={handleSubmit}>
          <label className={styles.searchBox}>
            <SearchIcon />
            <input
              type="search"
              className={styles.searchInput}
              aria-label="Search"
              placeholder={scopeInfo(scope).placeholder}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={100}
              autoComplete="off"
              enterKeyHint="search"
              autoFocus={!text}
            />
          </label>
          <Button type="submit">Search</Button>
        </form>

        <div className={styles.scopes} role="group" aria-label="Search in">
          {SEARCH_SCOPES.map((option) => (
            <button
              key={option.value}
              type="button"
              className={cx(styles.scope, option.value === scope && styles.scopeActive)}
              aria-pressed={option.value === scope}
              onClick={() => showSearch(draft, option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Card>

      {/* The key gives every new search a fresh results list. */}
      <SearchResults
        key={`${scope}:${text}`}
        text={text}
        scope={scope}
        onSearchAll={() => showSearch(text, 'all')}
        onSeeAllPeople={() => showSearch(text, 'user')}
      />
    </div>
  );
}

type ResultsProps = { text: string; scope: SearchScope; onSearchAll: () => void; onSeeAllPeople: () => void };

// The results for one search. People lists accounts; All shows the first few matching people above the stories;
// the other choices show stories only.
function SearchResults({ text, scope, onSearchAll, onSeeAllPeople }: ResultsProps) {
  if (!text) {
    return (
      <Card className={styles.message}>
        <h2 className={styles.messageTitle}>Find people and stories</h2>
        <p className={styles.messageText}>
          Search for a company, a person by name or @username, or any word in a story, like a role, a skill or how
          someone applied.
        </p>
      </Card>
    );
  }

  if (scope === 'user') return <PeopleResults text={text} onSearchAll={onSearchAll} />;

  if (scope === 'all') {
    return (
      <>
        <PeoplePreview text={text} onSeeAll={onSeeAllPeople} />
        <StoryResults text={text} scope={scope} heading="Stories" onSearchAll={onSearchAll} />
      </>
    );
  }

  return <StoryResults text={text} scope={scope} heading="Results" onSearchAll={onSearchAll} />;
}

type StoryResultsProps = { text: string; scope: StoryScope; heading: string; onSearchAll: () => void };

// The stories for one search: loading, nothing found (with a hint to search everywhere), or the posts with Load more.
function StoryResults({ text, scope, heading, onSearchAll }: StoryResultsProps) {
  const { posts, nextCursor, status, error, retry, loadingMore, loadMoreError, loadMore } = useSearch(text, scope);

  if (status === 'loading' || status === 'idle') {
    return (
      <div className={styles.loading}>
        <Spinner size={24} label="Searching" />
      </div>
    );
  }

  if (status === 'error') {
    return (
      <Card className={styles.message}>
        <FormError error={error} />
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      </Card>
    );
  }

  if (posts.length === 0) {
    return (
      <Card className={styles.message}>
        <h2 className={styles.messageTitle}>No stories match “{text}”</h2>
        {scope === 'all' ? (
          <p className={styles.messageText}>Check the spelling, or try fewer or shorter words.</p>
        ) : (
          <>
            <p className={styles.messageText}>Only {scopeInfo(scope).covers} were searched.</p>
            <Button variant="secondary" onClick={onSearchAll}>
              Search everything
            </Button>
          </>
        )}
      </Card>
    );
  }

  return (
    <>
      <h2 className={styles.heading}>{heading}</h2>
      <div className={styles.list}>
        {posts.map((post) => (
          <PostCard key={post.postId} post={post} />
        ))}
      </div>

      {nextCursor ? (
        <div className={styles.more}>
          <FormError error={loadMoreError} />
          <Button variant="secondary" loading={loadingMore} onClick={loadMore}>
            Load more
          </Button>
        </div>
      ) : (
        <p className={styles.end}>That's every match.</p>
      )}
    </>
  );
}
