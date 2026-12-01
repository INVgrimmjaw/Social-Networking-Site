import { useState } from 'react';
import styles from './StoryText.module.css';

// Longer than this (in characters or lines), a story starts folded with "Read more".
const FOLDED_CHARACTERS = 600;
const FOLDED_LINES = 6;

// The author's story on a post, in their own words and line breaks.
export function StoryText({ story }: { story: string }) {
  const long = story.length > FOLDED_CHARACTERS || story.split('\n').length > FOLDED_LINES;
  const [open, setOpen] = useState(false);
  const folded = long && !open;

  return (
    <div className={styles.story}>
      <p className={folded ? `${styles.text} ${styles.folded}` : styles.text}>{story}</p>
      {long && (
        <button type="button" className={styles.toggle} onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
}
