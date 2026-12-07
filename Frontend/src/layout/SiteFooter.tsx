import { ContactButton } from '../features/contact';
import { Brand } from '../shared/ui/Brand';
import { SmartLink } from '../shared/ui/SmartLink';
import { FOOTER } from './site';
import styles from './SiteFooter.module.css';

// The bottom of every page. Its text and links are in site.ts.
export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.about}>
        <Brand />
        <p className={styles.tagline}>{FOOTER.tagline}</p>
      </div>

      <div className={styles.bottom}>
        <p className={styles.copyright}>{FOOTER.copyright}</p>
        <nav aria-label="Footer">
          <ul className={styles.links}>
            <li>
              <ContactButton label={FOOTER.contact} className={styles.link} />
            </li>
            {FOOTER.socials.map((link) => (
              <li key={link.label}>
                <SmartLink link={link} className={styles.link} />
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
