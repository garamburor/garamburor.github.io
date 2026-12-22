import { describe, expect, it } from 'vitest';
import {
  formatTime,
  initialTransport,
  meterHeight,
  nextTransport,
  volumeGain,
  type Transport,
  type TransportEvent,
} from './tp7Transport';

const run = (events: TransportEvent[], tracks = 3, from: Transport = initialTransport) =>
  events.reduce((state, event) => nextTransport(state, event, tracks), from);

describe('TP-7 buttons', () => {
  it('turns on without playing when the screen is pressed', () => {
    expect(run([{ type: 'screen' }]).mode).toBe('stopped');
  });

  it('turns off when the screen is pressed again, whatever it is doing', () => {
    expect(run([{ type: 'screen' }, { type: 'screen' }]).mode).toBe('off');
    expect(run([{ type: 'play' }, { type: 'screen' }]).mode).toBe('off');
    const off = run([{ type: 'record' }, { type: 'play' }, { type: 'screen' }]);
    expect(run([{ type: 'recorded', track: 3 }], 4, off)).toMatchObject({ mode: 'off', track: 3 });
  });

  it('turns on from the play button, playing, and from the record button, armed', () => {
    expect(run([{ type: 'play' }])).toMatchObject({ mode: 'playing', direction: 1 });
    expect(run([{ type: 'record' }]).mode).toBe('armed');
  });

  it('ignores the other buttons while off', () => {
    expect(run([{ type: 'stop' }, { type: 'skip', by: 1 }])).toEqual(initialTransport);
  });

  it('turns the tape around on each press of play, and forwards again after a stop', () => {
    expect(run([{ type: 'play' }, { type: 'play' }]).direction).toBe(-1);
    expect(run([{ type: 'play' }, { type: 'play' }, { type: 'play' }]).direction).toBe(1);
    expect(
      run([{ type: 'play' }, { type: 'play' }, { type: 'stop' }, { type: 'play' }]).direction,
    ).toBe(1);
  });

  it('skips whole tracks, around the ends, and keeps playing', () => {
    expect(run([{ type: 'play' }, { type: 'skip', by: -1 }])).toMatchObject({
      mode: 'playing',
      track: 2,
    });
    expect(run([{ type: 'screen' }, { type: 'skip', by: 1 }])).toMatchObject({
      mode: 'stopped',
      track: 1,
    });
  });

  it('has nothing to play without tracks', () => {
    expect(run([{ type: 'play' }], 0).mode).toBe('stopped');
  });

  it('arms and disarms with record, and starts recording with play', () => {
    expect(run([{ type: 'record' }, { type: 'record' }]).mode).toBe('stopped');
    expect(run([{ type: 'record' }, { type: 'stop' }]).mode).toBe('stopped');
    expect(run([{ type: 'play' }, { type: 'record' }]).mode).toBe('armed');
    expect(run([{ type: 'record' }, { type: 'play' }]).mode).toBe('recording');
    expect(run([{ type: 'record' }, { type: 'play' }], 0).mode).toBe('recording');
    expect(run([{ type: 'record' }, { type: 'play' }, { type: 'record' }]).mode).toBe('stopped');
  });

  it('neither plays nor skips while recording, then selects the recording', () => {
    const recording = run([
      { type: 'record' },
      { type: 'play' },
      { type: 'play' },
      { type: 'skip', by: 1 },
    ]);
    expect(recording).toMatchObject({ mode: 'recording', track: 0 });
    expect(run([{ type: 'stop' }, { type: 'recorded', track: 3 }], 4, recording)).toMatchObject({
      mode: 'stopped',
      track: 3,
    });
  });
});

describe('TP-7 display', () => {
  it('shows minutes and seconds', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(187.9)).toBe('03:07');
  });

  it('goes from silence to full volume', () => {
    expect(volumeGain(0)).toBe(0);
    expect(volumeGain(0.5)).toBe(0.25);
    expect(volumeGain(1)).toBe(1);
    expect(volumeGain(1.2)).toBe(1);
  });

  it('fills the VU meter over the top 36 dB', () => {
    expect(meterHeight(0)).toBe(0);
    expect(meterHeight(0.001)).toBe(0);
    expect(meterHeight(10 ** (-18 / 20))).toBeCloseTo(0.5);
    expect(meterHeight(1)).toBe(1);
  });
});
