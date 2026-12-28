import type { PointerEvent } from 'react';

/**
 * Follows a press until it is released, also outside the element and over
 * embedded players. `onMove` gets the distance from where it started, in px.
 */
export function trackPointer(
  event: PointerEvent<HTMLElement>,
  onMove: (dx: number, dy: number) => void,
) {
  const { pointerId, clientX, clientY } = event;
  const element: HTMLElement = event.currentTarget;
  const listeners = new AbortController();
  const { signal } = listeners;
  element.setPointerCapture(pointerId);
  element.addEventListener(
    'pointermove',
    (move) => {
      if (move.pointerId === pointerId) onMove(move.clientX - clientX, move.clientY - clientY);
    },
    { signal },
  );
  // Also sent when the press is cancelled, after it was let go
  element.addEventListener('lostpointercapture', () => listeners.abort(), { signal });
}
