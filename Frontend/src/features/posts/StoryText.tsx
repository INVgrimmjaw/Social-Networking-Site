import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cx } from '../../shared/ui/cx';
import styles from './StoryText.module.css';

type Props = {
  story: string;
  lines?: number; // how many lines show before "Read more"
  compact?: boolean; // the smaller text of story cards (landing and stories pages)
};

// The author's story, in their own words and line breaks. When it's longer than `lines`, it starts folded
// with "Read more".
export function StoryText({ story, lines = 6, compact = false }: Props) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [cutOff, setCutOff] = useState(false);

  // Whether the folded text is cut off, checked again whenever its width changes.
  useLayoutEffect(() => {
    const text = textRef.current;
    if (!text || open) return;
    const measure = () => setCutOff(text.scrollHeight > text.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(text);
    return () => observer.disconnect();
  }, [story, lines, open]);

  return (
    <div className={cx(styles.story, compact && styles.compact)}>
      <p
        ref={textRef}
        className={cx(styles.text, !open && styles.folded)}
        style={{ '--lines': lines } as CSSProperties}
      >
        {story}
      </p>
      {(cutOff || open) && (
        <button type="button" className={styles.toggle} onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
}
