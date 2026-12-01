import { LOGO_URL } from '../../config';
import page from '../../layout/page.module.css';
import { ButtonLink } from '../../shared/ui/Button';
import { cx } from '../../shared/ui/cx';
import { JOIN } from './content';
import styles from './JoinCta.module.css';
import { Lines } from './Lines';

// The closing invitation. Its id is where the header's "Community" link lands.
export function JoinCta() {
  return (
    <section id="community" className={cx(page.container, styles.section)} aria-labelledby="join-title">
      <div className={styles.panel}>
        <img className={styles.mark} src={LOGO_URL} alt="" width={60} height={60} />
        <h2 id="join-title" className={styles.title}>
          <Lines lines={JOIN.titleLines} /> <span className={page.accent}>{JOIN.titleAccent}</span>
        </h2>
        <p className={styles.text}>{JOIN.text}</p>
        <div className={styles.actions}>
          <ButtonLink to={JOIN.primary.href} size="large" arrow>
            {JOIN.primary.label}
          </ButtonLink>
          <ButtonLink to={JOIN.secondary.href} size="large" variant="outline">
            {JOIN.secondary.label}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
