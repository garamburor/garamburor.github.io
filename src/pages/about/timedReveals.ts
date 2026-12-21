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
}

/** A group of parts shown and hidden together. */
export interface TimedGroup {
  /** Parts in Reveal order; each slot starts a little after the one before. */
  slots: TimedPart[][];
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
 * to right on Reveal (Legacy timing: 0%, 0%, 1%, 100%).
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
    { transform: 'translateY(0dvh) scaleX(0.5)', opacity: 2 / 3 },
    { transform: 'translateY(-5dvh) scaleX(0.01)', opacity: 1 / 3 },
    { transform: 'translateY(-10dvh) scaleX(0)', opacity: 0 },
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
 * Conceal (last slot first); both return how long they take, in seconds.
 * `set()` jumps to the revealed state without animating (the scramble still
 * plays), and `stop()` cancels everything.
 */
export function timedGroup({ slots }: TimedGroup) {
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

  // The slots start evenly spread so the last one ends GROUP_SECONDS in.
  const gap = slots.length > 1 ? (GROUP_SECONDS - TEXT_SECONDS) / (slots.length - 1) : 0;

  const total = TEXT_SECONDS + gap * (slots.length - 1);

  const play = (revealing: boolean) => {
    stop();
    slots.forEach((parts, i) => {
      const delay = (revealing ? i : slots.length - 1 - i) * gap;
      parts.forEach(({ element, frames, scrambles: scrambling }) => {
        const states = revealing ? frames.reveal : frames.conceal;
        animations.push(
          // Motion's types don't list `null` (the current value) as a keyframe.
          animate(element, keyframesOf(states) as never, {
            duration: TEXT_SECONDS,
            delay,
            ease: 'linear',
          }),
        );
        if (revealing && scrambling)
          timers.push(setTimeout(() => scrambles.push(scramble(element)), delay * 1000));
      });
    });
    return total;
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

  return { show: () => play(true), hide: () => play(false), set, stop };
}
