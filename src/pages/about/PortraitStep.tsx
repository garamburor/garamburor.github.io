import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { content } from '../../content';
import styles from './About.module.css';
import { charAt, readPhoto, type Cell } from './portraitText';

/** How long each frame of the moving characters lasts: 5 per second. */
const FRAME_MS = 200;

interface PortraitStepProps {
  /** True from the start of the Portrait's Reveal; it only exists and moves while it is. */
  running: boolean;
  ref: Ref<HTMLDivElement>;
}

/**
 * Step 4: the ASCII Portrait. Its Reveal follows the scroll (see AboutPage).
 * Hovering it reveals the real photo.
 */
export function PortraitStep({ running, ref }: PortraitStepProps) {
  return (
    <div ref={ref} className={styles.portrait}>
      {running && <Portrait />}
    </div>
  );
}

/**
 * The photo with the text on the same box: one <span> per character, in rows.
 * CSS alone sizes the box, the grid and the font (see About.module.css), so
 * they follow the window without any code here.
 */
function Portrait() {
  const { image, alt } = content.about.portrait;
  const text = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<Cell[][]>([]);
  const [ratio, setRatio] = useState<number>();

  // Changes the characters directly: 5 React renders per second of the whole
  // grid would be wasteful, and only some of the characters change each time.
  useEffect(() => {
    const spans = Array.from(text.current?.querySelectorAll('span') ?? []);
    const cells = rows.flat();
    if (cells.length === 0) return;
    let frame = 0;
    const draw = () => {
      spans.forEach((span, i) => {
        const char = charAt(cells[i]!, frame);
        if (span.textContent !== char) span.textContent = char;
      });
      frame++;
    };
    draw();
    const timer = setInterval(draw, FRAME_MS);
    return () => clearInterval(timer);
  }, [rows]);

  return (
    <div className={styles.frame} style={{ '--ratio': ratio } as CSSProperties}>
      {/* Decoration for screen readers: the photo's alt text describes it */}
      <div ref={text} className={styles.ascii} aria-hidden="true">
        {rows.map((cells, row) => (
          <div key={row} className={styles.asciiRow}>
            {cells.map(({ color }, column) => (
              <span key={column} style={{ color }} />
            ))}
          </div>
        ))}
      </div>
      <img
        className={styles.photo}
        src={image}
        alt={alt}
        onLoad={({ currentTarget: photo }) => {
          setRatio(photo.naturalWidth / photo.naturalHeight);
          setRows(readPhoto(photo));
        }}
      />
    </div>
  );
}
