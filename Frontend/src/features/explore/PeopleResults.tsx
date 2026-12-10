import { Link } from 'react-router';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { Spinner } from '../../shared/ui/Spinner';
import type { PersonResult } from '../users';
import styles from './ExplorePage.module.css';
import { PEOPLE_SHOWN, scopeInfo } from './scopes';
import { usePeopleResults } from './usePeopleResults';

// Each person links to their profile, where Follow and Message are.
function PeopleList({ people }: { people: PersonResult[] }) {
  return (
    <Card className={styles.people}>
      <ul>
        {people.map((person) => (
          <li key={person.userId}>
            <Link to={`/u/${person.username}`} className={styles.person}>
              <Avatar name={person.realName} seed={person.userId} imageId={person.userImageId} size={44} />
              <span className={styles.personText}>
                <span className={styles.personName}>{person.realName}</span>
                <span className={styles.personUsername}>@{person.username}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

type Props = { text: string; onSearchAll: () => void };

// The People choice: everyone whose name or username matches, whether or not they've posted.
export function PeopleResults({ text, onSearchAll }: Props) {
  const { people, status, error, retry } = usePeopleResults(text, PEOPLE_SHOWN.people);

  if (status === 'loading') {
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

  if (people.length === 0) {
    return (
      <Card className={styles.message}>
        <h2 className={styles.messageTitle}>No one matches “{text}”</h2>
        <p className={styles.messageText}>Only {scopeInfo('user').covers} were searched.</p>
        <Button variant="secondary" onClick={onSearchAll}>
          Search everything
        </Button>
      </Card>
    );
  }

  return (
    <>
      <h2 className={styles.heading}>People</h2>
      <PeopleList people={people} />
      {people.length === PEOPLE_SHOWN.people && (
        <p className={styles.end}>Showing the first {PEOPLE_SHOWN.people}. Type more of the name to narrow it down.</p>
      )}
    </>
  );
}

// Above the stories on All: the first few matching people, and a way to see them all. Shows nothing while
// loading, on an error or with no match, so the stories below aren't held up.
export function PeoplePreview({ text, onSeeAll }: { text: string; onSeeAll: () => void }) {
  const { people, status } = usePeopleResults(text, PEOPLE_SHOWN.all);
  if (status !== 'ready' || people.length === 0) return null;

  return (
    <>
      <h2 className={styles.heading}>People</h2>
      <PeopleList people={people} />
      {people.length === PEOPLE_SHOWN.all && (
        <div className={styles.more}>
          <Button variant="secondary" onClick={onSeeAll}>
            See all people
          </Button>
        </div>
      )}
    </>
  );
}
