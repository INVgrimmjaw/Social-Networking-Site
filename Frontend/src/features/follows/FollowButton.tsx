import { useState } from 'react';
import { Button } from '../../shared/ui/Button';
import { CheckIcon, UserPlusIcon } from '../../shared/ui/icons';
import type { FollowState } from '../users';
import { followsApi } from './api';
import styles from './Follows.module.css';

type Props = {
  userId: string;
  state: FollowState; // you towards them
  onChange: (state: FollowState) => void;
};

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong');

// Follow someone, take back a request they haven't answered, or unfollow them.
export function FollowButton({ userId, state, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function change(work: () => Promise<FollowState>) {
    setBusy(true);
    setError(null);
    try {
      onChange(await work());
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const follow = () => change(() => followsApi.follow(userId));
  const unfollow = () => change(async () => (await followsApi.unfollow(userId), 'none'));

  return (
    <span className={styles.followControls}>
      {state === 'none' && (
        <Button loading={busy} onClick={follow}>
          {!busy && <UserPlusIcon />}
          Follow
        </Button>
      )}
      {state === 'requested' && (
        <>
          <span className={styles.state}>Request sent</span>
          <Button variant="secondary" loading={busy} onClick={unfollow}>
            Cancel request
          </Button>
        </>
      )}
      {state === 'following' && (
        <>
          <span className={styles.state}>
            <CheckIcon /> Following
          </span>
          <Button variant="secondary" loading={busy} onClick={unfollow}>
            Unfollow
          </Button>
        </>
      )}
      {error !== null && (
        <span className={styles.error} role="alert">
          {messageOf(error)}
        </span>
      )}
    </span>
  );
}
