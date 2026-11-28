import type { CSSProperties } from 'react';
import styles from './Avatar.module.css';

// Initials on a color picked from the seed, so each user keeps the same color.
// Swap in the profile image once image uploads exist (users have a userImageId for it).
export function Avatar({ name, seed, size = 40 }: { name: string; seed: string; size?: number }) {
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
