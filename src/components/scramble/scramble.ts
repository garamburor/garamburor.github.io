/**
 * The scrambled-letter Reveal of text (About and Contact): for a few rounds every letter
 * shows a random one, then the real letters settle in from left to right.
 *
 * The text is laid out as usual the whole time; a scrambled letter only hides
 * its real glyph and draws a random one on top, centred in the same slot (see
 * `.char` in Scramble.module.css). So the random letters are the same size as the
 * text and nothing moves or rewraps while they change. Contact's links also play
 * it when hovered.
 */

/** Time between two rounds of random letters, in milliseconds. */
export const ROUND_MS = 55;
/** Rounds where every letter is scrambled. */
export const SCRAMBLED_ROUNDS = 4;
/** Rounds over which the real letters settle in, left to right. */
export const SETTLE_ROUNDS = 4;
/** How long the whole scramble lasts, from the first random letter to the last real one, in seconds. */
export const SCRAMBLE_SECONDS = ((SCRAMBLED_ROUNDS + SETTLE_ROUNDS) * ROUND_MS) / 1000;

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
