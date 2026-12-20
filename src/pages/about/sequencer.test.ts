import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sequencer } from './sequencer';

describe('About Step sequencer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = () => {
    const log: string[] = [];
    const steps = [0, 1, 2].map((i) => ({
      show: () => (log.push(`show ${i}`), 0.5),
      hide: () => (log.push(`hide ${i}`), 0.5),
    }));
    return { log, seq: sequencer(steps, 0) };
  };

  it('Conceals the shown Step completely before Revealing the next', () => {
    const { log, seq } = setup();
    seq.goTo(1);
    expect(log).toEqual(['hide 0']);
    vi.advanceTimersByTime(499);
    expect(log).toEqual(['hide 0']);
    vi.advanceTimersByTime(1);
    expect(log).toEqual(['hide 0', 'show 1']);
  });

  it('Reveals only the latest wanted Step once a Conceal ends', () => {
    const { log, seq } = setup();
    seq.goTo(1);
    seq.goTo(2);
    vi.advanceTimersByTime(500);
    expect(log).toEqual(['hide 0', 'show 2']);
  });

  it('turns a Reveal still playing straight into a Conceal', () => {
    const { log, seq } = setup();
    seq.goTo(1);
    vi.advanceTimersByTime(600); // Step 1 is revealing
    seq.goTo(0);
    expect(log).toEqual(['hide 0', 'show 1', 'hide 1']);
    vi.advanceTimersByTime(500);
    expect(log).toEqual(['hide 0', 'show 1', 'hide 1', 'show 0']);
  });
});
