import { motif } from '../sketches/motif';
import styles from './Banner.module.css';
import { P5Sketch } from './P5Sketch';

interface BannerProps {
  /** Text to show, e.g. "WORK". The first "O" is replaced by the Motif. */
  text: string;
  /** True while the Banner is closing (both halves shrink to nothing). */
  closed: boolean;
}

/** The large split word at the top, with the Motif in place of its "O". */
export function Banner({ text, closed }: BannerProps) {
  // "WORK" -> ["W", "RK"]; "4O4" -> ["4", "4"]
  const [before = '', after = ''] = text.split(/O(.*)/s);

  return (
    <div className={`${styles.banner} ${closed ? styles.closed : ''}`} role="presentation">
      <span className={styles.side}>{before}</span>
      <P5Sketch sketch={motif} className={styles.motif} />
      <span className={styles.side}>{after}</span>
    </div>
  );
}
