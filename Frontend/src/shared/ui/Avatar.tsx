import { useState, type CSSProperties } from 'react';
import { imageUrl } from '../api/imageUrl';
import styles from './Avatar.module.css';

type Props = {
  name: string;
  seed: string;
  imageId?: string | null; // the user's profile photo (their userImageId)
  size?: number;
};

// The user's profile photo. Without one, or if it fails to load, their initials on a color picked
// from the seed, so each user keeps the same color.
export function Avatar({ name, seed, imageId, size = 40 }: Props) {
  const [failedImageId, setFailedImageId] = useState<string | null>(null);

  if (imageId && imageId !== failedImageId) {
    return (
      <img
        className={styles.photo}
        src={imageUrl(imageId)}
        alt=""
        width={size}
        height={size}
        onError={() => setFailedImageId(imageId)}
      />
    );
  }

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '?';
  const hue = [...seed].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 0);

  return (
    <span
      className={styles.avatar}
      style={{ width: size, height: size, fontSize: size * 0.38, '--hue': hue } as CSSProperties}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
