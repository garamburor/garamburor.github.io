/**
 * Where each About Step sits on the scroll track (see docs/structure.md, section 5).
 *
 * Distances are in "screens" (one screen height of scrolling) at the landscape
 * scale. Portrait multiplies every distance by the same factor in CSS
 * (`--about-scale` in About.module.css), so the fractions below never change.
 */

/** Scroll distance of a Step's Reveal, Hold and Conceal, in screens. */
export const REVEAL = 0.5;
export const HOLD = 0; // the scroll snaps there instead
export const CONCEAL = 0.5;

/** One Step's place on the track, in screens from the top. */
export interface StepSpan {
  /** Where its Reveal starts (Step 1: 0, revealed by the Page Enter instead). */
  revealStart: number;
  /** Where its Hold starts: the Step is fully revealed from here. */
  holdStart: number;
  /** Where its Conceal starts (last Step: the end of the track). */
  concealStart: number;
  /** Where its Conceal ends (last Step: the end of the track). */
  end: number;
}

export interface Track {
  steps: StepSpan[];
  /** Total scroll distance in screens. */
  length: number;
}

/**
 * Step 1 starts revealed: Hold, then Conceal.
 * Middle Steps: Reveal, Hold, Conceal, back to back.
 * The last Step: Reveal only, ending exactly at the bottom.
 */
export function buildTrack(stepCount: number): Track {
  const steps: StepSpan[] = [];
  let at = 0;
  for (let i = 0; i < stepCount; i++) {
    const first = i === 0;
    const last = i === stepCount - 1;
    const revealStart = at;
    const holdStart = first ? at : at + REVEAL;
    const concealStart = last ? holdStart : holdStart + HOLD;
    const end = last ? concealStart : concealStart + CONCEAL;
    steps.push({ revealStart, holdStart, concealStart, end });
    at = end;
  }
  return { steps, length: at };
}

/** The `index`th Step's span (0 = Step 1). */
export function stepSpan(track: Track, index: number): StepSpan {
  const step = track.steps[index];
  if (!step) throw new Error(`No Step ${index + 1} on the track`);
  return step;
}

/**
 * Where the Scroll cue takes you from `position` (in screens): the start of the
 * next Step's Hold, or null if there is none.
 */
export function nextHold(track: Track, position: number): number | null {
  const EPSILON = 0.01; // already at a Hold counts as "there"
  const next = track.steps.find((step) => step.holdStart > position + EPSILON);
  return next ? next.holdStart : null;
}

/** The same, backwards: the start of the previous Step's Hold, or null if there is none. */
export function previousHold(track: Track, position: number): number | null {
  const EPSILON = 0.01;
  const previous = track.steps.filter((step) => step.holdStart < position - EPSILON).at(-1);
  return previous ? previous.holdStart : null;
}

/** The Step whose Hold is nearest `position` (in screens): the one that should show. */
export function nearestStep(track: Track, position: number): number {
  let nearest = 0;
  track.steps.forEach((step, i) => {
    const best = track.steps[nearest]?.holdStart ?? 0;
    if (Math.abs(step.holdStart - position) < Math.abs(best - position)) nearest = i;
  });
  return nearest;
}
