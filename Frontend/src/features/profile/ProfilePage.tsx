import { useState } from 'react';
import { useParams } from 'react-router';
import { useAuth } from '../auth';
import { MessageButton } from '../chat';
import { AnswerRequest, FollowButton } from '../follows';
import { ProfilePhotoButton, type UserProfile } from '../users';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { MapPinIcon, PenSquareIcon } from '../../shared/ui/icons';
import { Spinner } from '../../shared/ui/Spinner';
import { EditProfileForm } from './EditProfileForm';
import styles from './ProfilePage.module.css';
import { useProfile } from './useProfile';

const joinedFormat = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

// /u/:username. The key gives each profile a fresh page.
export function ProfilePage() {
  const { username = '' } = useParams();
  return <Profile key={username} username={username.toLowerCase()} />;
}

// One profile. Yours: change photo, edit name/location/about. Someone else's: follow, message, and answer
// their follow request if they sent one.
function Profile({ username }: { username: string }) {
  const { updateUser } = useAuth();
  const { profile, status, error, reload, refresh, setProfile } = useProfile(username);
  const [editing, setEditing] = useState(false);

  if (status === 'loading') {
    return (
      <div className={styles.center}>
        <Spinner size={28} label="Loading profile" />
      </div>
    );
  }

  if (status === 'error' || !profile) {
    return (
      <Card className={styles.message}>
        <FormError error={error} />
        <Button variant="secondary" onClick={reload}>
          Try again
        </Button>
      </Card>
    );
  }

  const first = firstName(profile.realName);

  function handleSaved(updated: UserProfile) {
    setProfile(updated);
    // The header and the rest of the app show the new name straight away.
    updateUser({ realName: updated.realName, about: updated.about, location: updated.location });
    setEditing(false);
  }

  return (
    <Card as="section" className={styles.card} aria-labelledby="profile-name">
      <div className={styles.head}>
        {profile.isYou ? (
          <ProfilePhotoButton size={104} withLabel />
        ) : (
          <Avatar name={profile.realName} seed={profile.userId} imageId={profile.userImageId} size={104} />
        )}
        <div className={styles.identity}>
          <h1 id="profile-name" className={styles.name}>
            {profile.realName}
          </h1>
          <p className={styles.handle}>@{profile.username}</p>
          <p className={styles.meta}>
            {profile.location && (
              <span className={styles.metaItem}>
                <MapPinIcon /> {profile.location}
              </span>
            )}
            <span className={styles.metaItem}>Joined {joinedFormat.format(new Date(profile.joinedAt))}</span>
          </p>
          <p className={styles.counts}>
            <span>
              <strong>{profile.followers}</strong> {profile.followers === 1 ? 'follower' : 'followers'}
            </span>
            <span>
              <strong>{profile.following}</strong> following
            </span>
          </p>
        </div>
      </div>

      {!profile.isYou && profile.follow.them === 'requested' && (
        <div className={styles.request} role="status">
          <p>
            <strong>{first}</strong> wants to follow you.
          </p>
          <AnswerRequest userId={profile.userId} name={profile.realName} onAnswered={() => void refresh()} />
        </div>
      )}

      {profile.isYou ? (
        !editing && (
          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <PenSquareIcon /> Edit profile
            </Button>
          </div>
        )
      ) : (
        <div className={styles.actions}>
          <FollowButton userId={profile.userId} state={profile.follow.you} onChange={() => void refresh()} />
          {profile.canMessage ? (
            <MessageButton userId={profile.userId} compact={false} />
          ) : (
            <p className={styles.hint}>
              {profile.follow.you === 'requested'
                ? `You can message ${first} once they accept your request.`
                : `Follow ${first} to message them.`}
            </p>
          )}
        </div>
      )}

      <section className={styles.about} aria-labelledby="about-title">
        <h2 id="about-title" className={styles.sectionTitle}>
          {editing ? 'Edit profile' : 'About'}
        </h2>
        {editing ? (
          <EditProfileForm profile={profile} onSaved={handleSaved} onCancel={() => setEditing(false)} />
        ) : profile.about ? (
          <p className={styles.aboutText}>{profile.about}</p>
        ) : (
          <p className={styles.empty}>
            {profile.isYou
              ? 'Tell people a little about yourself: who you are, what you’ve been through, what you’re working towards.'
              : `${first} hasn’t written anything here yet.`}
          </p>
        )}
      </section>
    </Card>
  );
}
