import { ButtonLink } from '../shared/ui/Button';
import styles from './GuestHeader.module.css';
import { GUEST_HEADER } from './site';
import { SiteHeader } from './SiteHeader';

// The header for visitors who aren't logged in. On the landing page its links jump down the page;
// elsewhere they open the landing page at that section.
export function GuestHeader({ onLandingPage = false }: { onLandingPage?: boolean }) {
  const nav = (
    <nav className={styles.nav} aria-label="Sections">
      {GUEST_HEADER.nav.map((link) => (
        <a key={link.section} className={styles.link} href={onLandingPage ? `#${link.section}` : `/#${link.section}`}>
          {link.label}
        </a>
      ))}
    </nav>
  );

  return (
    <SiteHeader
      nav={nav}
      actions={
        <>
          <ButtonLink to={GUEST_HEADER.logIn.href} variant="plain">
            {GUEST_HEADER.logIn.label}
          </ButtonLink>
          <ButtonLink to={GUEST_HEADER.join.href} variant="dark">
            {GUEST_HEADER.join.label}
          </ButtonLink>
        </>
      }
    />
  );
}
