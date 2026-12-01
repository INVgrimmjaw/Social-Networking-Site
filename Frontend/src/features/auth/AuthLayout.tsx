import type { ReactNode } from 'react';
import { GuestHeader } from '../../layout/GuestHeader';
import { SiteFooter } from '../../layout/SiteFooter';
import { Card } from '../../shared/ui/Card';
import styles from './AuthLayout.module.css';

type Props = { title: string; subtitle?: string; footer: ReactNode; children: ReactNode };

// The login and sign-up pages: the site's header and footer around a card.
export function AuthLayout({ title, subtitle, footer, children }: Props) {
  return (
    <div className={styles.shell}>
      <GuestHeader />
      <main className={styles.main}>
        <Card className={styles.card}>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          {children}
        </Card>
        <p className={styles.footer}>{footer}</p>
      </main>
      <SiteFooter />
    </div>
  );
}
