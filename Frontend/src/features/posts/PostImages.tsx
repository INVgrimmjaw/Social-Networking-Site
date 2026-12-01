import { imageUrl } from '../../shared/api/imageUrl';
import { cx } from '../../shared/ui/cx';
import type { UploadedImage } from '../images';
import styles from './PostImages.module.css';

const GRID_CLASS: Record<number, string | undefined> = { 2: styles.grid2, 3: styles.grid3, 4: styles.grid4 };

// A post's images. One image is shown whole; two to four share a grid of cropped tiles.
// Each opens at full size in a new tab.
export function PostImages({ images, authorName }: { images: UploadedImage[]; authorName: string }) {
  if (images.length === 0) return null;
  const single = images.length === 1;

  return (
    <div className={cx(styles.images, single ? styles.single : (GRID_CLASS[images.length] ?? styles.grid4))}>
      {images.map((image, index) => (
        <a key={image.imageId} className={styles.cell} href={imageUrl(image.imageId)} target="_blank" rel="noreferrer">
          <img
            className={styles.image}
            src={imageUrl(image.imageId)}
            width={image.width}
            height={image.height}
            // A small image isn't stretched past its own size.
            style={single ? { maxWidth: image.width } : undefined}
            alt={single ? `Image shared by ${authorName}` : `Image ${index + 1} of ${images.length} shared by ${authorName}`}
            loading="lazy"
            decoding="async"
          />
        </a>
      ))}
    </div>
  );
}
