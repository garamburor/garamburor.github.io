/**
 * The scrambled-letter Reveal of text (About and Contact): for a few rounds every letter
 * shows a random one, then the real letters settle in from left to right.
 *
 * The text is laid out as usual the whole time; a scrambled letter only hides
 * its real glyph and draws a random one on top, centred in the same slot (see
 * `.char` in Scramble.module.css). So the random letters are the same size as the
 * text and nothing moves or rewraps while they change.
 *
 * `shuffle()` is the hover effect of ShuffleLink: a shorter variant that
 * mixes up the text's own letters instead of drawing random ones.
 */

/** Time between two rounds of random letters, in milliseconds. */
export const ROUND_MS = 55;
/** Rounds where every letter is scrambled. */
export const SCRAMBLED_ROUNDS = 4;
/** Rounds over which the real letters settle in, left to right. */
export const SETTLE_ROUNDS = 4;
/** How long the whole scramble lasts, from the first random letter to the last real one, in seconds. */
export const SCRAMBLE_SECONDS = ((SCRAMBLED_ROUNDS + SETTLE_ROUNDS) * ROUND_MS) / 1000;

/** Time each mixed-up order of a hovered link's letters shows, in milliseconds. */
const SHUFFLE_MS = 90;
/** How many mixed-up orders show before the real one is back. */
const SHUFFLES = 3;
/** How long the whole shuffle lasts, in seconds. */
export const SHUFFLE_SECONDS = (SHUFFLES * SHUFFLE_MS) / 1000;

/** Marks each letter span written by `ScrambleText`. */
export const CHAR_ATTRIBUTE = 'data-char';
/** The random letter a scrambled span shows; absent once it shows its own. */
const GLYPH_ATTRIBUTE = 'data-glyph';

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';

/** A random letter of the same kind (upper, lower or digit), or null to leave it as is. */
function randomLike(char: string): string | null {
  const pool = UPPER.includes(char)
    ? UPPER
    : LOWER.includes(char)
      ? LOWER
      : DIGITS.includes(char)
        ? DIGITS
        : null;
  if (!pool) return null;
  return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const running = new WeakMap<Element, () => void>();

/**
 * Plays the scramble on every letter inside `root`, restarting it if it was
 * already playing. Returns a function that stops it and shows the real text.
 */
export function scramble(root: Element): () => void {
  running.get(root)?.();
  const chars = Array.from(root.querySelectorAll<HTMLElement>(`[${CHAR_ATTRIBUTE}]`)).filter(
    (span) => randomLike(span.textContent ?? '') !== null,
  );
  const clear = () => chars.forEach((span) => span.removeAttribute(GLYPH_ATTRIBUTE));
  if (chars.length === 0 || reducedMotion()) return clear;

  const total = SCRAMBLED_ROUNDS + SETTLE_ROUNDS;
  let round = 0;
  const tick = () => {
    chars.forEach((span, i) => {
      // The round from which this letter shows its own glyph; the last one
      // settles on the final round, SCRAMBLE_SECONDS after the start.
      const settlesAt = SCRAMBLED_ROUNDS + 1 + Math.floor((i / chars.length) * SETTLE_ROUNDS);
      if (round >= settlesAt) span.removeAttribute(GLYPH_ATTRIBUTE);
      else span.setAttribute(GLYPH_ATTRIBUTE, randomLike(span.textContent ?? '') ?? '');
    });
    round += 1;
  };

  tick();
  const timer = setInterval(() => {
    tick();
    if (round > total) stop();
  }, ROUND_MS);

  function stop() {
    clearInterval(timer);
    clear();
    if (running.get(root) === stop) running.delete(root);
  }
  running.set(root, stop);
  return stop;
}

/**
 * Shows the scramble as it is `share` of the way through (0 to 1), for the
 * scroll to play it back and forth. The random letters only change as it moves
 * on to another round. `shown` is the round on screen, from the last call.
 * Returns the round now.
 */
export function scrambleAt(root: Element, share: number, shown: number): number {
  const total = SCRAMBLED_ROUNDS + SETTLE_ROUNDS;
  const round = share >= 1 || reducedMotion() ? total : Math.floor(share * total);
  if (round === shown) return round;
  running.get(root)?.();
  const spans = root.querySelectorAll<HTMLElement>(`[${CHAR_ATTRIBUTE}]`);
  spans.forEach((span, i) => {
    const settlesAt = SCRAMBLED_ROUNDS + Math.floor((i / spans.length) * SETTLE_ROUNDS);
    const glyph = round > settlesAt || round === total ? null : randomLike(span.textContent ?? '');
    if (glyph) span.setAttribute(GLYPH_ATTRIBUTE, glyph);
    else span.removeAttribute(GLYPH_ATTRIBUTE);
  });
  return round;
}

/** The same letters in a random order (Fisher–Yates). */
function mixed(letters: string[]): string[] {
  const result = [...letters];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/**
 * Mixes up the order of the letters inside `root` a few times, then puts them
 * back, replacing any scramble or shuffle it was already playing. The letters
 * really move, so each keeps its own width. Returns a function that stops it
 * and shows the real text.
 */
export function shuffle(root: Element): () => void {
  running.get(root)?.();
  const spans = Array.from(root.querySelectorAll<HTMLElement>(`[${CHAR_ATTRIBUTE}]`));
  const letters = spans.map((span) => span.textContent ?? '');
  const show = (order: string[]) =>
    spans.forEach((span, i) => {
      span.textContent = order[i] ?? '';
    });
  if (reducedMotion()) return () => {};

  let shown = 1;
  show(mixed(letters));
  const timer = setInterval(() => {
    if (shown === SHUFFLES) return stop();
    shown += 1;
    show(mixed(letters));
  }, SHUFFLE_MS);

  function stop() {
    clearInterval(timer);
    show(letters);
    if (running.get(root) === stop) running.delete(root);
  }
  running.set(root, stop);
  return stop;
}
