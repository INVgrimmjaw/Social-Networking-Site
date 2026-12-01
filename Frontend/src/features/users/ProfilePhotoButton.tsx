import { useId, useRef, useState, type MouseEvent } from 'react';
import { useAuth } from '../auth';
import { ACCEPTED_IMAGE_NAMES, ACCEPTED_IMAGE_TYPES, imageFileProblem, imagesApi, MAX_IMAGE_BYTES } from '../images';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { FormError } from '../../shared/ui/FormError';
import { CloseIcon } from '../../shared/ui/icons';
import { usersApi } from './api';
import styles from './ProfilePhotoButton.module.css';
import type { UserSummary } from './types';

// The logged-in user's avatar. Clicking it opens a dialog to upload, change or remove their profile photo.
// withLabel adds a visible "Change photo" under the avatar (on the profile page).
export function ProfilePhotoButton({ size = 34, withLabel = false }: { size?: number; withLabel?: boolean }) {
  const { user, updateUser } = useAuth();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId(); // the button can be on the page twice (header and profile), each with its own dialog
  const [busy, setBusy] = useState<'uploading' | 'removing' | null>(null);
  const [error, setError] = useState<unknown>(null);

  if (!user) return null;
  const hasPhoto = user.userImageId !== null;

  function open() {
    setError(null);
    dialogRef.current?.showModal();
  }

  const close = () => dialogRef.current?.close();

  // A click on the dimmed page around the dialog lands on the <dialog> itself; clicks inside land on its content.
  function closeOnOutsideClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) close();
  }

  // Runs an upload or removal and shows the user's updated photo everywhere.
  async function change(work: () => Promise<UserSummary>, kind: 'uploading' | 'removing') {
    setBusy(kind);
    setError(null);
    try {
      updateUser(await work());
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  }

  function upload(file: File) {
    const problem = imageFileProblem(file);
    if (problem) {
      setError(new Error(problem));
      return;
    }
    void change(async () => usersApi.setMyImage((await imagesApi.upload(file)).imageId), 'uploading');
  }

  return (
    <>
      <button
        type="button"
        className={withLabel ? `${styles.trigger} ${styles.withLabel}` : styles.trigger}
        onClick={open}
        aria-haspopup="dialog"
        aria-label={withLabel ? undefined : 'Profile photo'}
        title="Profile photo"
      >
        <Avatar name={user.realName} seed={user.userId} imageId={user.userImageId} size={size} />
        {withLabel && <span className={styles.caption}>{hasPhoto ? 'Change photo' : 'Add a photo'}</span>}
      </button>

      <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId} onClick={closeOnOutsideClick}>
        <div className={styles.content}>
          <div className={styles.titleRow}>
            <h2 id={titleId} className={styles.title}>
              Profile photo
            </h2>
            <button type="button" className={styles.close} onClick={close} aria-label="Close">
              <CloseIcon />
            </button>
          </div>

          <div className={styles.preview}>
            <Avatar name={user.realName} seed={user.userId} imageId={user.userImageId} size={112} />
          </div>
          <p className={styles.hint}>
            Shown next to your posts, messages and notifications. {ACCEPTED_IMAGE_NAMES}, at most{' '}
            {MAX_IMAGE_BYTES / (1024 * 1024)}&nbsp;MB.
          </p>

          <FormError error={error} />

          <div className={styles.actions}>
            {hasPhoto && (
              <Button
                variant="ghost"
                loading={busy === 'removing'}
                disabled={busy !== null}
                onClick={() => void change(usersApi.removeMyImage, 'removing')}
              >
                Remove photo
              </Button>
            )}
            <Button loading={busy === 'uploading'} disabled={busy !== null} onClick={() => fileInputRef.current?.click()}>
              {hasPhoto ? 'Change photo' : 'Upload photo'}
            </Button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = ''; // so choosing the same file again still counts
              if (file) upload(file);
            }}
          />
        </div>
      </dialog>
    </>
  );
}
