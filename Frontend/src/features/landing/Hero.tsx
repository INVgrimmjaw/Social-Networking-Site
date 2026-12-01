import page from '../../layout/page.module.css';
import { ButtonLink } from '../../shared/ui/Button';
import { cx } from '../../shared/ui/cx';
import { HeartIcon } from '../../shared/ui/icons';
import { StoryCard, type Post } from '../posts';
import { HERO } from './content';
import styles from './Hero.module.css';
import landing from './landing.module.css';
import { Lines } from './Lines';

const CARD_POSITION = [styles.cardBack, styles.cardMiddle, styles.cardFront];

// The top of the landing page. `stories` are the newest stories, shown as an illustration beside it.
export function Hero({ stories }: { stories: Post[] }) {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={cx(page.container, styles.inner)}>
        <div className={styles.copy}>
          <p className={styles.badge}>
            <span className={styles.badgeDot} aria-hidden="true" />
            {HERO.badge}
          </p>
          <h1 id="hero-title" className={styles.title}>
            <Lines lines={HERO.titleLines} /> <span className={page.accent}>{HERO.titleAccent}</span>
          </h1>
          <p className={styles.text}>{HERO.text}</p>

          <div className={styles.actions}>
            <ButtonLink to={HERO.primary.href} size="large" arrow>
              {HERO.primary.label}
            </ButtonLink>
            <ButtonLink to={HERO.secondary.href} size="large" variant="outline">
              {HERO.secondary.label}
            </ButtonLink>
          </div>

          <div className={styles.proof}>
            <span className={styles.faces} aria-hidden="true">
              {HERO.proof.people.map((person) => (
                <span key={person.initials} className={cx(styles.face, landing[person.tone])}>
                  {person.initials}
                </span>
              ))}
            </span>
            <span className={styles.proofText}>
              <strong>{HERO.proof.title}</strong>
              <span>{HERO.proof.text}</span>
            </span>
          </div>
        </div>

        {/* An illustration made of real stories; the same stories are listed further down. */}
        <div className={styles.cards} aria-hidden="true">
          {stories.map((story, index) => (
            <StoryCard key={story.postId} post={story} details={0} className={cx(styles.card, CARD_POSITION[index])} />
          ))}
          {stories.length > 0 && (
            <p className={styles.toast}>
              <span className={styles.toastIcon}>
                <HeartIcon />
              </span>
              {HERO.toast}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
