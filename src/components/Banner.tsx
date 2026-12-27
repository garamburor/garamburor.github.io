import { motif } from '../sketches/motif';
import styles from './Banner.module.css';
import { CanvasSketch } from './CanvasSketch';

interface BannerProps {
  /** Text to show, e.g. "WORK". The first "O" is replaced by the Motif. */
  text: string;
  /** True during the Banner's Conceal (both halves shrink to nothing). */
  concealed: boolean;
  /** True where the Page under the Banner is dragged and clicked through its letters. */
  clickThrough: boolean;
}

/** The large split word at the top, with the Motif in place of its "O". */
export function Banner({ text, concealed, clickThrough }: BannerProps) {
  // "WORK" -> ["W", "RK"]; "4O4" -> ["4", "4"]
  const [before = '', after = ''] = text.split(/O(.*)/s);

  return (
    <div
      className={`${styles.banner} ${concealed ? styles.concealed : ''} ${clickThrough ? styles.clickThrough : ''}`}
      role="presentation"
    >
      <span className={styles.side}>{before}</span>
      <CanvasSketch sketch={motif} className={styles.motif} />
      <span className={styles.side}>{after}</span>
    </div>
  );
}
