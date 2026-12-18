import { P5Sketch } from '../components/P5Sketch';
import { sequencer } from '../sketches/sequencer';
import type { PageProps } from './types';
import { useInstantTransitions } from './useInstantTransitions';
import { ApcSynth } from './work/ApcSynth';
import { InstaxStack } from './work/InstaxStack';
import styles from './work/Work.module.css';

/**
 * Work: the Sequencer fills the Page; the Instax stack and the APC synth sit
 * on top of it. Exit and Enter are instant, as on the Legacy site.
 */
export default function WorkPage(props: PageProps) {
  useInstantTransitions(props);
  return (
    <section className={styles.work}>
      <P5Sketch sketch={sequencer} className={styles.sequencer} />
      <InstaxStack />
      <ApcSynth />
    </section>
  );
}
