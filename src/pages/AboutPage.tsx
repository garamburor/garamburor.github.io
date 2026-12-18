import styles from './Placeholder.module.css';
import type { PageProps } from './types';
import { useInstantTransitions } from './useInstantTransitions';

/** Placeholder: the About Page is ported in Stage 4. */
export default function AboutPage(props: PageProps) {
  useInstantTransitions(props);
  return <section className={styles.placeholder}>About Page (ported in Stage 4)</section>;
}
