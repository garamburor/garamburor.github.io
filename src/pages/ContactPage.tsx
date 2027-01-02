import { useRef } from 'react';
import { scrambleAt, SCRAMBLE_SECONDS } from '../components/scramble/scramble';
import { ScrambleText } from '../components/scramble/ScrambleText';
import { ShuffleLink } from '../components/scramble/ShuffleLink';
import { content } from '../content';
import styles from './ContactPage.module.css';
import type { PageProps } from './types';
import { usePresence } from './usePresence';

/** The Enter fade lasts exactly as long as the scramble, with linear opacity (as About's). */
const ENTER = { duration: SCRAMBLE_SECONDS, ease: 'linear' } as const;

/**
 * Contact: the links and footer fade in on Enter while each one's letters
 * scramble (the same Reveal as About's text), and fade out on Exit. Scrolling up
 * to About's last Step plays the Enter backwards.
 * Hovering a link plays its own effect (see ShuffleLink).
 */
export default function ContactPage(props: PageProps) {
  const scope = useRef<HTMLElement>(null);
  const rounds = useRef<number[]>([]);

  usePresence(props, 'contact', ENTER, (presence, phase) => {
    for (const child of scope.current!.children) {
      (child as HTMLElement).style.opacity = String(presence);
    }
    if (phase === 'exiting') return;
    // Each on its own, so each one's real letters settle in from its own left edge
    const texts = scope.current!.querySelectorAll(`.${styles.link}, .${styles.footer}`);
    texts.forEach((text, i) => {
      rounds.current[i] = scrambleAt(text, presence, rounds.current[i] ?? -1);
    });
  });

  return (
    <section ref={scope} className={styles.contact}>
      <div className={styles.blank} />
      <div className={styles.info}>
        {content.contact.links.map(({ label, url }) => (
          <div key={label} className={styles.link}>
            <ShuffleLink label={label} url={url} underlined />
          </div>
        ))}
      </div>
      <footer className={styles.footer}>
        <ScrambleText text={content.site.footer} />
      </footer>
    </section>
  );
}
