import { useAuth } from '../auth';
import { Avatar } from '../../shared/ui/Avatar';
import { UserIcon } from '../../shared/ui/icons';
import styles from './AuthorAvatar.module.css';
import type { Post } from './types';

// The picture next to a post: the author's photo or initials, or a plain outline when it's anonymous.
// Your own posts show your current photo, even one you changed after the page loaded.
export function AuthorAvatar({ author, size = 40 }: { author: Post['author']; size?: number }) {
  const { user } = useAuth();

  if (!author) {
    return (
      <span className={styles.anonymous} style={{ width: size, height: size }} aria-hidden="true">
        <UserIcon />
      </span>
    );
  }

  const imageId = user?.userId === author.userId ? user.userImageId : author.userImageId;
  return <Avatar name={author.realName} seed={author.userId} imageId={imageId} size={size} />;
}
