import { useEffect, useRef } from 'react';
import { scramble, SCRAMBLE_SECONDS } from '../components/scramble/scramble';
import { ScrambleText } from '../components/scramble/ScrambleText';
import { ShuffleLink } from '../components/scramble/ShuffleLink';
import { content } from '../content';
import { useScrollNavigation } from '../navigation/useScrollNavigation';
import styles from './ContactPage.module.css';
import type { PageProps } from './types';
import { useFadeTransitions } from './useFadeTransitions';

/** The Enter fade lasts exactly as long as the scramble, with linear opacity (as About's). */
const ENTER = { duration: SCRAMBLE_SECONDS, ease: 'linear' } as const;

/**
 * Contact: the links and footer fade in on Enter while each one's letters
 * scramble (the same Reveal as About's text), and fade out on Exit (300 ms).
 * Hovering a link plays its own effect (see ShuffleLink).
 * Scrolling up goes back to About's last Step.
 */
export default function ContactPage(props: PageProps) {
  const scope = useFadeTransitions(props, ENTER);
  useScrollNavigation({ up: { to: 'about', ready: () => props.phase === 'shown' } });
  const stops = useRef<(() => void)[]>([]);

  // Each link and the footer scramble on their own, so each one's real letters
  // settle in from its own left edge.
  useEffect(() => {
    if (props.phase !== 'entering' || !scope.current) return;
    const texts = scope.current.querySelectorAll(`.${styles.link}, .${styles.footer}`);
    stops.current = Array.from(texts, (text) => scramble(text));
  }, [props.phase, scope]);

  // Only a Page that disappears stops its scramble early; the Enter ending doesn't.
  useEffect(() => () => stops.current.forEach((stop) => stop()), []);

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
