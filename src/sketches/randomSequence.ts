/**
 * The random sequence the Coffee mug puts on the Sequencer: a few single notes,
 * on the beat or halfway between two beats, around the middle of the scale.
 */

export interface Note {
  row: number;
  col: number;
}

/** Steps between two places a note can start: half a beat */
const SLOT = 4;
/** How far above and below the middle row the notes go: two octaves up, two down */
const REACH = 8;

/**
 * Picks the notes, from left to right, at most one per step: 5 in a loop of 32
 * steps, 3 in one of 16. Only cells that are `free` are used.
 */
export function randomSequence(
  { cols, rows }: { cols: number; rows: number },
  free: (row: number, col: number) => boolean,
  random: () => number = Math.random,
): Note[] {
  const pick = <T>(from: T[]) => from.splice(Math.floor(random() * from.length), 1)[0];
  const middle = Math.floor(rows / 2);
  const reachable = Array.from({ length: rows }, (_, row) => row).filter(
    (row) => row >= middle - REACH && row < middle + REACH,
  );
  const slots = Array.from({ length: Math.floor(cols / SLOT) }, (_, i) => i * SLOT);
  const count = Math.floor(slots.length / 2) + 1;

  const notes: Note[] = [];
  while (notes.length < count && slots.length > 0) {
    const col = pick(slots)!;
    const row = pick(reachable.filter((r) => free(r, col)));
    if (row !== undefined) notes.push({ row, col });
  }
  return notes.sort((a, b) => a.col - b.col);
}
