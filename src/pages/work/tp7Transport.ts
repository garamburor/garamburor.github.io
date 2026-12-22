/**
 * What the TP-7's buttons do, as a pure function: the current state and a
 * press give the next state. The sound and the drawing follow from it (see
 * tp7Deck.ts and Tp7.tsx).
 */
export interface Transport {
  /** Armed: record was pressed, and play will start the recording */
  mode: 'off' | 'stopped' | 'playing' | 'armed' | 'recording';
  /** 1 plays forwards, -1 backwards */
  direction: 1 | -1;
  /** Position in the track list, from 0 */
  track: number;
}

export type TransportEvent =
  | { type: 'screen' | 'play' | 'stop' | 'record' }
  /** The plus (1) and minus (-1) buttons */
  | { type: 'skip'; by: 1 | -1 }
  /** The tape reached its end (or its start, backwards) */
  | { type: 'ended' }
  /** A finished recording was added to the list */
  | { type: 'recorded'; track: number };

export const initialTransport: Transport = { mode: 'off', direction: 1, track: 0 };

export function nextTransport(
  state: Transport,
  event: TransportEvent,
  trackCount: number,
): Transport {
  const { mode, direction, track } = state;
  switch (event.type) {
    case 'screen':
      return { ...state, mode: mode === 'off' ? 'stopped' : 'off' };
    case 'play':
      if (mode === 'recording') return state;
      if (mode === 'armed') return { ...state, mode: 'recording' };
      if (trackCount === 0) return { ...state, mode: 'stopped' };
      // Play again while playing turns the tape around
      if (mode === 'playing') return { ...state, direction: direction === 1 ? -1 : 1 };
      return { ...state, mode: 'playing', direction: 1 };
    case 'stop':
      return mode === 'off' ? state : { ...state, mode: 'stopped' };
    case 'record':
      // Arms and disarms; while recording, it ends the recording
      return { ...state, mode: mode === 'armed' || mode === 'recording' ? 'stopped' : 'armed' };
    case 'skip':
      if ((mode !== 'stopped' && mode !== 'playing') || trackCount === 0) return state;
      return { mode, direction: 1, track: (track + event.by + trackCount) % trackCount };
    case 'ended':
      return mode === 'playing' ? { ...state, mode: 'stopped' } : state;
    case 'recorded':
      // Turned off mid-recording: it stays off, with the recording ready for later
      return { mode: mode === 'off' ? 'off' : 'stopped', direction: 1, track: event.track };
  }
}

/** Seconds as minutes and seconds: 03:07. */
export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(whole / 60))}:${two(whole % 60)}`;
}

/**
 * The gain for a height of the volume slider (0 to 1). Squared, as loudness
 * isn't heard linearly: the top is full volume, the bottom silence.
 */
export function volumeGain(height: number): number {
  return Math.max(0, Math.min(1, height)) ** 2;
}

/** How far up a VU meter a level reaches (1 is full scale): the top 36 dB, evenly spread. */
export function meterHeight(level: number): number {
  if (level <= 0) return 0;
  return Math.max(0, Math.min(1, 1 + (20 * Math.log10(level)) / 36));
}
