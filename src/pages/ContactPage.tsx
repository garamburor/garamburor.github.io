import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import {
  scramble,
  SCRAMBLE_SECONDS,
  shuffle,
  SHUFFLE_SECONDS,
} from '../components/scramble/scramble';
import { ScrambleText } from '../components/scramble/ScrambleText';
import { content } from '../content';
import styles from './ContactPage.module.css';
import type { PageProps } from './types';
import { useFadeTransitions } from './useFadeTransitions';

/** Opens web links in a new tab; "mailto:" links open the mail app directly. */
const opensNewTab = (url: string) => url.startsWith('http');

/** The Enter fade lasts exactly as long as the scramble, with linear opacity (as About's). */
const ENTER = { duration: SCRAMBLE_SECONDS, ease: 'linear' } as const;

/** The underline of a hovered link redraws for exactly as long as its letters are mixed up. */
const REDRAW = { '--redraw': `${SHUFFLE_SECONDS}s` } as CSSProperties;

/**
 * Contact: the links and footer fade in on Enter while each one's letters
 * scramble (the same Reveal as About's text), and fade out on Exit (300 ms).
 * Hovering a link (not touching it) briefly mixes up its letters while it
 * grows a little and its underline redraws.
 */
export default function ContactPage(props: PageProps) {
  const scope = useFadeTransitions(props, ENTER);
  const stops = useRef(new Map<Element, () => void>());

  // Each link and the footer scramble on their own, so each one's real letters
  // settle in from its own left edge.
  useEffect(() => {
    if (props.phase !== 'entering' || !scope.current) return;
    const texts = scope.current.querySelectorAll(`.${styles.link}, .${styles.footer}`);
    texts.forEach((text) => stops.current.set(text, scramble(text)));
  }, [props.phase, scope]);

  // Only a Page that disappears stops its scramble early; the Enter ending doesn't.
  useEffect(() => {
    const running = stops.current;
    return () => running.forEach((stop) => stop());
  }, []);

  // A tap also sends pointerenter, so touch doesn't count as a hover.
  // Shuffling the same element that the Enter scrambles replaces it rather than overlapping.
  const shuffleOnHover = (event: PointerEvent<HTMLAnchorElement>) => {
    const link = event.currentTarget.parentElement;
    if (event.pointerType !== 'touch' && link) stops.current.set(link, shuffle(link));
  };
  const stopOnLeave = (event: PointerEvent<HTMLAnchorElement>) => {
    const link = event.currentTarget.parentElement;
    if (event.pointerType !== 'touch' && link) stops.current.get(link)?.();
  };

  return (
    <section ref={scope} className={styles.contact}>
      <div className={styles.blank} />
      <div className={styles.info} style={REDRAW}>
        {content.contact.links.map(({ label, url }) => (
          <div key={label} className={styles.link}>
            <a
              href={url}
              aria-label={label}
              onPointerEnter={shuffleOnHover}
              onPointerLeave={stopOnLeave}
              {...(opensNewTab(url) && { target: '_blank', rel: 'noopener noreferrer' })}
            >
              <ScrambleText text={label} />
            </a>
          </div>
        ))}
      </div>
      <footer className={styles.footer}>
        <ScrambleText text={content.site.footer} />
      </footer>
    </section>
  );
}
