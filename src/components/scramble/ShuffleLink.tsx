import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import type { Link } from '../../content';
import { shuffle, SHUFFLE_SECONDS } from './scramble';
import { ScrambleText } from './ScrambleText';
import styles from './ShuffleLink.module.css';

/** The underline redraws for exactly as long as the letters are mixed up. */
const REDRAW = { '--redraw': `${SHUFFLE_SECONDS}s` } as CSSProperties;

interface ShuffleLinkProps extends Link {
  className?: string;
  /** Draws a line under the text, which redraws from left to right on hover. */
  underlined?: boolean;
}

/**
 * A text link (Contact's links, the Portrait's photo credit). Hovering it (not
 * touching it) briefly mixes up its letters while it grows a little. Web links
 * open in a new tab; "mailto:" links open the mail app directly.
 */
export function ShuffleLink({ label, url, className, underlined = false }: ShuffleLinkProps) {
  const stop = useRef<() => void>(undefined);
  useEffect(() => () => stop.current?.(), []);

  // A tap also sends pointerenter, so touch doesn't count as a hover.
  const onPointerEnter = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType !== 'touch') stop.current = shuffle(event.currentTarget);
  };

  return (
    <a
      className={className}
      href={url}
      aria-label={label}
      onPointerEnter={onPointerEnter}
      onPointerLeave={() => stop.current?.()}
      {...(url.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })}
    >
      <span
        className={underlined ? `${styles.text} ${styles.underlined}` : styles.text}
        style={REDRAW}
      >
        <ScrambleText text={label} />
      </span>
    </a>
  );
}
