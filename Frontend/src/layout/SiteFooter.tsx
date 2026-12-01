import { Brand } from '../shared/ui/Brand';
import { SmartLink } from '../shared/ui/SmartLink';
import { FOOTER } from './site';
import styles from './SiteFooter.module.css';

// The bottom of every page. Its text and links are in site.ts.
export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.top}>
        <div className={styles.about}>
          <Brand />
          <p className={styles.tagline}>{FOOTER.tagline}</p>
        </div>

        <nav className={styles.columns} aria-label="Footer">
          {FOOTER.columns.map((column) => (
            <div key={column.title}>
              <h2 className={styles.columnTitle}>{column.title}</h2>
              <ul className={styles.links}>
                {column.links.map((link) => (
                  <li key={link.label}>
                    <SmartLink link={link} className={styles.link} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className={styles.bottom}>
        <p className={styles.copyright}>{FOOTER.copyright}</p>
        <ul className={styles.socials}>
          {FOOTER.socials.map((link) => (
            <li key={link.label}>
              <SmartLink link={link} className={styles.social} />
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
