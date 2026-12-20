/**
 * Plays About's Steps one at a time: the shown Step Conceals completely before
 * the wanted one Reveals, so two Steps never show at once.
 */

/** A Step's timed Reveal and Conceal; each returns how long it takes, in seconds. */
export interface StepTransitions {
  show: () => number;
  hide: () => number;
}

export interface SequencerEvents {
  /** Step `index` starts its Reveal. */
  onReveal?: (index: number) => void;
  /** Step `index` starts its Conceal. */
  onConceal?: (index: number) => void;
  /** Step `index` has finished its Conceal. */
  onConcealed?: (index: number) => void;
}

/**
 * `goTo(index)` asks for Step `index`. A Reveal still playing turns straight
 * into a Conceal; a Conceal always finishes, then the latest wanted Step
 * Reveals. Starts with Step `first` shown.
 */
export function sequencer(steps: StepTransitions[], first: number, events: SequencerEvents = {}) {
  /** The Step revealed or revealing, or null while none is. */
  let shown: number | null = first;
  let wanted = first;
  let concealing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const settle = () => {
    if (concealing || shown === wanted) return;
    clearTimeout(timer);
    if (shown !== null) {
      const index = shown;
      concealing = true;
      events.onConceal?.(index);
      const seconds = steps[index]?.hide() ?? 0;
      timer = setTimeout(() => {
        concealing = false;
        shown = null;
        events.onConcealed?.(index);
        settle();
      }, seconds * 1000);
    } else {
      shown = wanted;
      events.onReveal?.(wanted);
      steps[wanted]?.show();
    }
  };

  return {
    goTo(index: number) {
      wanted = index;
      settle();
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
