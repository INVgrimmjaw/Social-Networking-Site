import { ChatIcon } from '../../shared/ui/icons';
import styles from './Comments.module.css';
import { COMMENT_TEXT } from './options';

// The "3 comments" button in a post card's footer, which opens and closes the comments under it.
export function CommentsToggle({ count, open, onToggle }: { count: number; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={styles.toggle} onClick={onToggle} aria-expanded={open}>
      <ChatIcon /> {COMMENT_TEXT.toggle(count)}
    </button>
  );
}
