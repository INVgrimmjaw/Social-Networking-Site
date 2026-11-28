import type { HTMLAttributes } from 'react';
import styles from './Card.module.css';
import { cx } from './cx';

type Props = HTMLAttributes<HTMLElement> & { as?: 'div' | 'section' | 'article' };

export function Card({ as: Tag = 'div', className, ...rest }: Props) {
  return <Tag className={cx(styles.card, className)} {...rest} />;
}
