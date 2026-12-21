/**
 * The timed Reveals and Conceals of About's Steps. The scroll only decides
 * which Step should show (see sequencer.ts); each Reveal or Conceal then plays
 * on a timer that lasts exactly as long as the scramble (see scramble.ts),
 * with linear opacity.
 */
import { animate, type AnimationPlaybackControls } from 'motion';
import { scramble, SCRAMBLE_SECONDS } from '../../components/scramble/scramble';

/** How long each element's Reveal or Conceal takes, in seconds. */
export const TEXT_SECONDS = SCRAMBLE_SECONDS;
/** A staggered group (Step 2's rows) takes twice as long as one element in all. */
const GROUP_SECONDS = 2 * TEXT_SECONDS;

/** One element that Reveals and Conceals, with the frames it plays. */
export interface TimedPart {
  element: Element;
  frames: Keyframes;
  /** Scramble its letters on Reveal. */
  scrambles: boolean;
  /**
   * Its turn in the Conceal: every part of a lower phase finishes concealing
   * before the next phase starts (Step 2: lines 0, rows 1). Default 0.
   */
  concealPhase?: number;
}

/** A group of parts shown and hidden together. */
export interface TimedGroup {
  /** Parts in Reveal order; each slot starts a little after the one before. */
  slots: TimedPart[][];
  /** The Conceal's slot order. Default: last slot first. */
  concealOrder?: 'last-first' | 'first-first';
}

type State = Record<string, string | number>;
/** At least the start and end state. */
type States = [State, State, ...State[]];

export interface Keyframes {
  /** From concealed to revealed. Each state lists every animated property. */
  reveal: States;
  /** From revealed to concealed. */
  conceal: States;
}

/** Steps 1 and 3 and the Portrait: a plain fade. */
export const FADE_FRAMES: Keyframes = {
  reveal: [{ opacity: 0 }, { opacity: 1 }],
  conceal: [{ opacity: 1 }, { opacity: 0 }],
};

/** Step 2's table rows: each row rises and fades in, its opacity changing at a steady rate. */
export const ROW_FRAMES: Keyframes = {
  reveal: [
    { transform: 'translateY(10dvh)', opacity: 0 },
    { transform: 'translateY(0dvh)', opacity: 1 / 3 },
    { transform: 'translateY(0dvh)', opacity: 2 / 3 },
    { transform: 'translateY(0dvh)', opacity: 1 },
  ],
  conceal: [
    { transform: 'translateY(0dvh)', opacity: 1 },
    { transform: 'translateY(0dvh)', opacity: 2 / 3 },
    { transform: 'translateY(-5dvh)', opacity: 1 / 3 },
    { transform: 'translateY(-10dvh)', opacity: 0 },
  ],
};

/**
 * The line above a job: moves and fades with its row, and is drawn from left
 * to right on Reveal (Legacy timing: 0%, 0%, 1%, 100%). On Conceal it stays
 * put and shrinks back from right to left, before its row moves.
 */
export const RULE_FRAMES: Keyframes = {
  reveal: [
    { transform: 'translateY(10dvh) scaleX(0)', opacity: 0 },
    { transform: 'translateY(0dvh) scaleX(0)', opacity: 1 / 3 },
    { transform: 'translateY(0dvh) scaleX(0.01)', opacity: 2 / 3 },
    { transform: 'translateY(0dvh) scaleX(1)', opacity: 1 },
  ],
  conceal: [
    { transform: 'translateY(0dvh) scaleX(1)', opacity: 1 },
    { transform: 'translateY(0dvh) scaleX(0)', opacity: 1 },
  ],
};

function keyframesOf(states: State[]) {
  const keyframes: Record<string, (string | number | null)[]> = {};
  for (const property of Object.keys(states[0] ?? {})) {
    // Start from wherever the element is now, so an interrupted Reveal or
    // Conceal turns around smoothly instead of jumping.
    keyframes[property] = [null, ...states.slice(1).map((state) => state[property] ?? 0)];
  }
  return keyframes;
}

/**
 * Controls one group: `show()` plays its Reveal (and scramble), `hide()` its
 * Conceal (by phase, in `concealOrder`); both return how long they take, in seconds.
 * `set()` jumps to the revealed state without animating (the scramble still
 * plays), and `stop()` cancels everything.
 */
export function timedGroup({ slots, concealOrder = 'last-first' }: TimedGroup) {
  let animations: AnimationPlaybackControls[] = [];
  let timers: ReturnType<typeof setTimeout>[] = [];
  let scrambles: (() => void)[] = [];

  const stop = () => {
    animations.forEach((animation) => animation.stop());
    timers.forEach(clearTimeout);
    scrambles.forEach((stopScramble) => stopScramble());
    animations = [];
    timers = [];
    scrambles = [];
  };

  /**
   * Plays `parts` (one list per slot, in play order), each for `duration`
   * seconds, the slots starting evenly spread so the last one ends `span`
   * seconds after `start`.
   */
  const playSlots = (
    parts: TimedPart[][],
    revealing: boolean,
    start: number,
    duration: number,
    span: number,
  ) => {
    const gap = parts.length > 1 ? (span - duration) / (parts.length - 1) : 0;
    parts.forEach((slot, i) => {
      const delay = start + i * gap;
      slot.forEach(({ element, frames, scrambles: scrambling }) => {
        const states = revealing ? frames.reveal : frames.conceal;
        animations.push(
          // Motion's types don't list `null` (the current value) as a keyframe.
          animate(element, keyframesOf(states) as never, { duration, delay, ease: 'linear' }),
        );
        if (revealing && scrambling)
          timers.push(setTimeout(() => scrambles.push(scramble(element)), delay * 1000));
      });
    });
  };

  // One element takes TEXT_SECONDS; a staggered group, GROUP_SECONDS in all.
  const spanOf = (count: number) => (count > 1 ? GROUP_SECONDS : TEXT_SECONDS);

  const show = () => {
    stop();
    playSlots(slots, true, 0, TEXT_SECONDS, spanOf(slots.length));
    return spanOf(slots.length);
  };

  // The Conceal plays phase by phase. The last phase has the Reveal's timing;
  // each one before it takes TEXT_SECONDS in all (its parts half that each).
  const hide = () => {
    stop();
    const ordered = concealOrder === 'last-first' ? [...slots].reverse() : slots;
    const phases = [...new Set(slots.flat().map((part) => part.concealPhase ?? 0))].sort(
      (a, b) => a - b,
    );
    let start = 0;
    phases.forEach((phase, i) => {
      const parts = ordered
        .map((slot) => slot.filter((part) => (part.concealPhase ?? 0) === phase))
        .filter((slot) => slot.length > 0);
      const last = i === phases.length - 1;
      const span = last ? spanOf(parts.length) : TEXT_SECONDS;
      const duration = last ? TEXT_SECONDS : parts.length > 1 ? TEXT_SECONDS / 2 : TEXT_SECONDS;
      playSlots(parts, false, start, duration, span);
      start += span;
    });
    return start;
  };

  const set = () => {
    stop();
    slots.flat().forEach(({ element, frames, scrambles: scrambling }) => {
      const revealed = frames.conceal[0];
      Object.entries(revealed).forEach(([property, value]) =>
        (element as HTMLElement).style.setProperty(property, String(value)),
      );
      if (scrambling) scrambles.push(scramble(element));
    });
  };

  return { show, hide, set, stop };
}
