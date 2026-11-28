import type { ReactNode } from 'react';
import { APP_NAME, APP_TAGLINE } from '../../config';
import { Card } from '../../shared/ui/Card';
import { Logo } from '../../shared/ui/Logo';
import styles from './AuthLayout.module.css';

type Props = { title: string; subtitle?: string; footer: ReactNode; children: ReactNode };

export function AuthLayout({ title, subtitle, footer, children }: Props) {
  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <div className={styles.brand}>
          <Logo size={36} />
          <span className={styles.name}>{APP_NAME}</span>
        </div>
        <p className={styles.tagline}>{APP_TAGLINE}</p>

        <Card className={styles.card}>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          {children}
        </Card>

        <p className={styles.footer}>{footer}</p>
      </div>
    </main>
  );
}
