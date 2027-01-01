import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { SequencerHandle } from '../../sketches/sequencer';
import { windowGrid } from '../../sketches/sequencerGrid';
import type { Note } from '../../sketches/randomSequence';
import styles from './Work.module.css';

const ARROWS: Record<string, readonly [row: number, col: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

interface SequencerKeysProps {
  sequencer: SequencerHandle;
  /** Where the cursor is, or null while the grid isn't being played with the keyboard. */
  cursor: Note | null;
  onCursor: (cursor: Note | null) => void;
  /** The Sequencer has stopped, and the keyboard focus was here. */
  onStopped: () => void;
}

/**
 * The Sequencer from the keyboard: a cursor on its grid. Rendered while the
 * Sequencer runs, in the Coffee mug's place among the items of Work, as the
 * mug is away then. The arrows move the cursor, over the squares that no
 * element covers; Enter or Space adds or removes a note; Escape leaves the
 * grid playing, and Enter goes back in. The stop square stops it.
 */
export function SequencerKeys({ sequencer, cursor, onCursor, onStopped }: SequencerKeysProps) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = root.current!;
    if (cursor) element.focus({ preventScroll: true });
    return () => {
      // Before the element, and the focus with it, is gone
      if (element.contains(document.activeElement)) onStopped();
      onCursor(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- it is here for as long as the Sequencer runs
  }, []);
  const last = useRef<Note>({ row: 0, col: 0 });
  useEffect(() => {
    if (cursor) last.current = cursor;
  }, [cursor]);
  // Pressing a square changes nothing here that React knows of
  const [, setPresses] = useState(0);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const { key } = event;
    const enter = key === 'Enter' || key === ' ';
    if (!cursor) {
      if (!enter) return;
      event.preventDefault();
      onCursor(last.current);
      return;
    }
    const arrow = ARROWS[key];
    if (arrow) {
      const { rows, cols } = windowGrid();
      let { row, col } = cursor;
      do {
        row += arrow[0];
        col += arrow[1];
      } while (row >= 0 && row < rows && col >= 0 && col < cols && !sequencer.inView(row, col));
      if (row >= 0 && row < rows && col >= 0 && col < cols) onCursor({ row, col });
    } else if (enter) {
      if (!event.repeat) {
        sequencer.press(cursor.row, cursor.col);
        setPresses((presses) => presses + 1);
      }
    } else if (key === 'Escape' || key === 'Backspace') {
      onCursor(null);
    } else return;
    event.preventDefault();
  };

  const { squareSize, xOffset, yOffset } = windowGrid();
  const stop = cursor?.row === 0 && cursor.col === 0;
  return (
    <div
      ref={root}
      className={styles.gridKeys}
      role="application"
      aria-label="Sequencer. Enter to edit, arrows to move, Enter to add or remove a note, Escape to leave"
      tabIndex={0}
      data-key-item={1}
      data-editing={cursor !== null}
      onKeyDown={onKeyDown}
      onBlur={() => onCursor(null)}
    >
      {cursor && (
        <div
          className={styles.gridCursor}
          style={{
            left: xOffset + cursor.col * squareSize,
            top: yOffset + cursor.row * squareSize,
            width: squareSize,
            height: squareSize,
          }}
        />
      )}
      <span className={styles.spoken} aria-live="polite">
        {cursor &&
          (stop
            ? 'Stop square'
            : `Step ${cursor.col + 1}, row ${cursor.row + 1}, ${sequencer.isOn(cursor.row, cursor.col) ? 'on' : 'off'}`)}
      </span>
    </div>
  );
}
