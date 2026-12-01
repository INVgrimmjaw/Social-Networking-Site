import { useRef } from 'react';
import { cx } from '../../shared/ui/cx';
import { CloseIcon, ImageIcon } from '../../shared/ui/icons';
import { Spinner } from '../../shared/ui/Spinner';
import styles from './ImageUploader.module.css';
import { ACCEPTED_IMAGE_NAMES, ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES } from './options';
import type { ImageUploads } from './useImageUploads';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'The upload failed');

// Thumbnails of the chosen images, each with a remove button, and a button to add more.
// Pair it with useImageUploads, which does the uploading.
export function ImageUploader({ uploads, limit }: { uploads: ImageUploads; limit: number }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const problems = [
    ...uploads.rejected,
    ...uploads.uploads
      .filter((upload) => upload.status === 'failed')
      .map((upload) => `${upload.file.name}: ${messageOf(upload.error)}`),
  ];

  return (
    <div className={styles.uploader}>
      <ul className={styles.tiles}>
        {uploads.uploads.map((upload) => (
          <li key={upload.id} className={cx(styles.tile, upload.status === 'failed' && styles.tileFailed)}>
            <img className={styles.preview} src={upload.previewUrl} alt={upload.file.name} />
            {upload.status === 'uploading' && (
              <span className={styles.overlay}>
                <Spinner size={22} label={`Uploading ${upload.file.name}`} />
              </span>
            )}
            {upload.status === 'failed' && <span className={cx(styles.overlay, styles.failedLabel)}>Failed</span>}
            <button
              type="button"
              className={styles.remove}
              aria-label={`Remove ${upload.file.name}`}
              onClick={() => uploads.remove(upload.id)}
            >
              <CloseIcon />
            </button>
          </li>
        ))}
        {uploads.uploads.length < limit && (
          <li>
            <button type="button" className={styles.add} onClick={() => fileInputRef.current?.click()}>
              <ImageIcon />
              Add image
            </button>
          </li>
        )}
      </ul>

      <p className={styles.hint}>
        Up to {limit} images: {ACCEPTED_IMAGE_NAMES}, at most {MAX_IMAGE_BYTES / (1024 * 1024)}&nbsp;MB each.
      </p>

      {problems.length > 0 && (
        <ul className={styles.problems} role="alert">
          {problems.map((problem, index) => (
            <li key={index}>{problem}</li>
          ))}
        </ul>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        multiple
        hidden
        onChange={(event) => {
          uploads.add(Array.from(event.target.files ?? []));
          event.target.value = ''; // so choosing the same file again still counts
        }}
      />
    </div>
  );
}
