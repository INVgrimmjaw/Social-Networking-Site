import { useState, type FormEvent } from 'react';
import { Button } from '../../shared/ui/Button';
import { TextAreaField, TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { ABOUT_MAX_LENGTH, LOCATION_MAX_LENGTH, NAME_MAX_LENGTH, usersApi, type UserProfile } from '../users';
import styles from './ProfilePage.module.css';

type Props = {
  profile: UserProfile;
  onSaved: (profile: UserProfile) => void;
  onCancel: () => void;
};

// The user's own name, location and about. Clearing location or about removes it.
export function EditProfileForm({ profile, onSaved, onCancel }: Props) {
  const [realName, setRealName] = useState(profile.realName);
  const [location, setLocation] = useState(profile.location ?? '');
  const [about, setAbout] = useState(profile.about ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onSaved(await usersApi.updateMe({ realName, location, about }));
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} aria-label="Edit profile">
      <FormError error={error} />
      <TextField
        label="Name"
        required
        maxLength={NAME_MAX_LENGTH}
        autoFocus
        value={realName}
        onChange={(event) => setRealName(event.target.value)}
      />
      <TextField
        label="Location"
        placeholder="City, country"
        maxLength={LOCATION_MAX_LENGTH}
        value={location}
        onChange={(event) => setLocation(event.target.value)}
      />
      <TextAreaField
        label="About"
        placeholder="Who you are, what you've been through, what you're working towards…"
        maxLength={ABOUT_MAX_LENGTH}
        rows={5}
        hint={`${about.length} / ${ABOUT_MAX_LENGTH}`}
        value={about}
        onChange={(event) => setAbout(event.target.value)}
      />
      <div className={styles.formActions}>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          Save profile
        </Button>
      </div>
    </form>
  );
}
