import page from '../../layout/page.module.css';
import { cx } from '../../shared/ui/cx';
import { HOW_IT_WORKS } from './content';
import styles from './HowItWorks.module.css';
import { Lines } from './Lines';

// The landing page's three steps. The words are in content.ts (HOW_IT_WORKS); this only lays them out.
export function HowItWorks() {
  return (
    <section id="how-it-works" className={cx(page.container, styles.section)} aria-labelledby="how-it-works-title">
      <p className={page.eyebrow}>{HOW_IT_WORKS.eyebrow}</p>
      <h2 id="how-it-works-title" className={page.sectionTitle}>
        <Lines lines={HOW_IT_WORKS.titleLines} />
      </h2>

      <ol className={styles.steps}>
        {HOW_IT_WORKS.steps.map((step, index) => (
          <li key={step.title} className={styles.step}>
            {/* 01, 02, 03: decoration only, since the list itself is numbered for screen readers. */}
            <span className={styles.number} aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3 className={styles.stepTitle}>{step.title}</h3>
            <p className={styles.stepText}>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
