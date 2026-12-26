import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { ScrambleText } from '../../components/scramble/ScrambleText';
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
 * Hovering it reveals the real photo. The photo's credit sits in the bottom left
 * corner and comes and goes with it.
 */
export function PortraitStep({ running, ref }: PortraitStepProps) {
  const { credit } = content.about.portrait;
  return (
    <div ref={ref} className={styles.portrait}>
      {running && <Portrait />}
      <a
        className={styles.credit}
        href={credit.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={credit.label}
      >
        <ScrambleText text={credit.label} />
      </a>
    </div>
  );
}

/**
 * The text, with the photo in front of it on the same box: one line per row,
 * one <span> per character. CSS alone sizes the box, the grid and the font
 * (see About.module.css), so they follow the window without any code here.
 *
 * The text can be selected and copied; the photo stays hidden meanwhile.
 */
function Portrait() {
  const { image, alt } = content.about.portrait;
  const text = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<Cell[][]>([]);
  const [ratio, setRatio] = useState<number>();
  const [selected, setSelected] = useState(false);

  // Changes the characters directly: 5 React renders per second of the whole
  // grid would be wasteful, and only some of the characters change each time.
  useEffect(() => {
    const cells = rows.flat();
    const nodes = Array.from(
      text.current?.querySelectorAll('span') ?? [],
      (span) => span.firstChild as Text,
    );
    if (cells.length === 0) return;
    let frame = 0;
    const draw = () => {
      const selection = document.getSelection();
      nodes.forEach((node, i) => {
        // Changing the characters at the ends of a selection would shrink it.
        if (node === selection?.anchorNode || node === selection?.focusNode) return;
        const char = charAt(cells[i]!, frame);
        if (node.data !== char) node.data = char;
      });
      frame++;
    };
    draw();
    const timer = setInterval(draw, FRAME_MS);
    return () => clearInterval(timer);
  }, [rows]);

  useEffect(() => {
    const update = () => {
      const selection = document.getSelection();
      setSelected(
        !!selection &&
          !selection.isCollapsed &&
          !!text.current &&
          selection.containsNode(text.current, true),
      );
    };
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, []);

  return (
    <div
      className={styles.frame}
      data-selected={selected}
      style={{ '--ratio': ratio, '--columns': rows[0]?.length } as CSSProperties}
    >
      {/* Decoration for screen readers: the photo's alt text describes it */}
      <div ref={text} className={styles.ascii} aria-hidden="true">
        {rows.map((cells, row) => (
          <div key={row}>
            {cells.map(({ color }, column) => (
              <span key={column} style={{ color }}>
                {' '}
              </span>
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
