/**
 * The oscilloscope behind the Motif: turns the latest sound into a steady trace.
 *
 * - **Window**: how much time the trace shows follows the pitch, so that it holds
 *   a few waves of the sound, like the Motif's own sines, instead of a blur. High
 *   notes still show more waves than low ones.
 * - **Trigger**: each trace starts where it best matches the one before, so a
 *   steady sound stands still.
 * - **Height**: relative to the loudest moment of the last seconds, and never
 *   low, so quiet sounds fill the circle too.
 * - **Tangles**: the Motif's six waves read the sound a little apart, as they do
 *   the sines. In music with many notes at once they would tangle, so the less
 *   clear the pitch, the closer they are and the smoother the trace.
 */

/** Quieter than this is silence (-60 dB). */
const SILENCE = 0.001;
/** Pitches looked for, in Hz. The APC synth goes down to 18. */
const LOWEST = 18;
/** Waves shown at `REFERENCE_HZ`; each octave above shows 2 ** `SPREAD` times as many. */
const REFERENCE_WAVES = 2;
const REFERENCE_HZ = 110;
const SPREAD = 0.25;
const MAX_WAVES = 3.5;
/** How periodic a sound must be, 0 to 1, for its pitch to set the window. */
const CLARITY = 0.6;
/** From this clear a pitch to the next, the Motif goes from drawing a tangle to a clean tone. */
const TANGLED_CLARITY = 0.8;
const CLEAN_CLARITY = 0.98;
/** Detail finer than this share of the window is smoothed away. */
const TANGLED_SMOOTHING = 1 / 10;
const CLEAN_SMOOTHING = 1 / 40;
/** The furthest back a trace is read before its start, in periods (the Motif's last wave). */
const MAX_LAG = 0.9;
/** Points compared to line a trace up with the one before. */
const MATCH_POINTS = 48;

/** Height of the quietest sounds, as a share of the loudest's: the circle stays recognisable. */
const QUIETEST = 0.85;
/** How far apart the Motif's waves are in a tangled sound; in a clean one, as far as the sines (1). */
const TANGLED_SEPARATION = 0.15;

// Per frame, at the Motif's 30 a second
const WINDOW_EASE = 0.35;
const CLEANNESS_EASE = 0.15;
const LOUDEST_DECAY = 0.985;
const FADE_IN = 0.25;
const FADE_OUT = 0.06;

const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));

/** From `a` to `b` as `t` goes from 0 to 1. */
const between = (a: number, b: number, t: number) => a + (b - a) * t;

/** Running total of the samples, for averages over any stretch of them. */
function sumUp(samples: Float32Array, sums: Float64Array) {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sums[i] = sum;
    sum += samples[i]!;
  }
  sums[samples.length] = sum;
}

/** The running total at a position between samples. */
function sumAt(sums: Float64Array, position: number) {
  const p = clamp(position, 0, sums.length - 1);
  const i = Math.min(Math.floor(p), sums.length - 2);
  return sums[i]! + (sums[i + 1]! - sums[i]!) * (p - i);
}

/**
 * The period of a sound, in samples, and how clear it is (0 to 1), from how well
 * it matches itself some time later (McLeod's method). Null if there is none.
 */
export function findPeriod(x: Float32Array, minLag: number, maxLag: number) {
  const length = x.length - maxLag - 1;
  if (length <= 0) return null;
  const match = new Float32Array(maxLag + 2);
  for (let lag = 0; lag <= maxLag + 1; lag++) {
    let product = 0;
    let energy = 0;
    for (let i = 0; i < length; i++) {
      const a = x[i]!;
      const b = x[i + lag]!;
      product += a * b;
      energy += a * a + b * b;
    }
    match[lag] = energy > 0 ? (2 * product) / energy : 0;
  }

  // The first peak nearly as high as the highest: later ones are multiples of the period
  let start = 1;
  while (start <= maxLag && match[start]! > 0) start++;
  let best = 0;
  for (let lag = Math.max(start, minLag); lag <= maxLag; lag++) best = Math.max(best, match[lag]!);
  if (best <= 0) return null;
  for (let lag = Math.max(start, minLag); lag <= maxLag; lag++) {
    const [before, here, after] = [match[lag - 1]!, match[lag]!, match[lag + 1]!];
    if (here < best * 0.9 || here < before || here < after) continue;
    const curve = before - 2 * here + after;
    return { period: lag + (curve < 0 ? (before - after) / (2 * curve) : 0), clarity: here };
  }
  return null;
}

export interface Scope {
  /** How much of the Motif is sound: 0 is its own sines, 1 the sound. */
  readonly mix: number;
  /** Takes in the latest sound, once per frame; null while there is none. */
  update(samples: Float32Array | null, rate: number): void;
  /**
   * The trace's height, -1 to 1, at `x` (0 to 1) across it, `periods` periods of
   * the sound later.
   */
  at(x: number, periods: number): number;
}

export function createScope(): Scope {
  let mix = 0;
  let loudest = 0;
  /** 0 is a tangle, 1 a clean tone */
  let cleanness = 1;
  // All in samples
  let period = 0;
  let windowSize = 0;
  let start = 0;
  let smoothing = 1;
  let separation = 1; // between the Motif's waves, as a share of the sines'
  let offset = 0;
  let gain = 0;
  let sums = new Float64Array(0);
  let previous: Float32Array | null = null;

  const average = (position: number) =>
    (sumAt(sums, position + smoothing / 2) - sumAt(sums, position - smoothing / 2)) / smoothing;
  // Averaged twice: once leaves some of the fine detail behind
  const smoothed = (position: number) =>
    (average(position - smoothing / 3) + average(position) + average(position + smoothing / 3)) / 3;

  /** The sound's period: looked for at the full rate first (high notes), then at a lower one. */
  function measurePeriod(samples: Float32Array, rate: number) {
    const high = findPeriod(samples.subarray(samples.length - 1024), 2, 100);
    if (high && high.clarity > 0.9) return high;
    const step = Math.max(1, Math.round(rate / 8000));
    const maxLag = Math.ceil(rate / step / LOWEST);
    const low = new Float32Array(Math.min(maxLag * 2, Math.floor(samples.length / step)));
    const from = samples.length - low.length * step;
    for (let i = 0; i < low.length; i++) {
      low[i] = (sums[from + (i + 1) * step]! - sums[from + i * step]!) / step;
    }
    const found = findPeriod(low, 4, maxLag);
    return found && { period: found.period * step, clarity: found.clarity };
  }

  function capture(samples: Float32Array, rate: number) {
    if (sums.length !== samples.length + 1) sums = new Float64Array(samples.length + 1);
    sumUp(samples, sums);

    // How much to show
    const measured = measurePeriod(samples, rate);
    const clarity = measured?.clarity ?? 0;
    if (measured && clarity > CLARITY) period = measured.period;
    else if (!period) period = rate / REFERENCE_HZ;
    const clean = clamp((clarity - TANGLED_CLARITY) / (CLEAN_CLARITY - TANGLED_CLARITY), 0, 1);
    cleanness = mix > 0 ? cleanness + (clean - cleanness) * CLEANNESS_EASE : clean;
    separation = between(TANGLED_SEPARATION, 1, cleanness);
    const waves = REFERENCE_WAVES * (rate / period / REFERENCE_HZ) ** SPREAD;
    const target = Math.min(clamp(waves, 1.5, MAX_WAVES) * period, samples.length / 2);
    windowSize = windowSize && mix > 0 ? windowSize * (target / windowSize) ** WINDOW_EASE : target;
    smoothing = Math.max(1, windowSize * between(TANGLED_SMOOTHING, CLEAN_SMOOTHING, cleanness));

    // Where to start: the latest period that lines up with the previous trace
    const latest = samples.length - windowSize - smoothing;
    const earliest = Math.max(period * MAX_LAG, latest - period);
    const pointGap = windowSize / (MATCH_POINTS - 1);
    const tries = Math.min(160, Math.ceil(latest - earliest));
    let bestScore = -Infinity;
    for (let t = 0; t < tries; t++) {
      const candidate = latest - ((latest - earliest) * t) / tries;
      let score = 0;
      for (let i = 0; i < MATCH_POINTS; i++) {
        // With nothing to match, look for a rise through the middle, as the sines have
        const like = previous ? previous[i]! : Math.sin((i / MATCH_POINTS) * 2 * Math.PI * waves);
        score += like * smoothed(candidate + i * pointGap);
      }
      if (score > bestScore) {
        bestScore = score;
        start = candidate;
      }
    }

    // How high
    const from = start - period * MAX_LAG;
    const to = start + windowSize;
    let highest = -Infinity;
    let lowest = Infinity;
    for (let i = 0; i <= 256; i++) {
      const value = smoothed(from + ((to - from) * i) / 256);
      highest = Math.max(highest, value);
      lowest = Math.min(lowest, value);
    }
    offset = (highest + lowest) / 2;
    const peak = (highest - lowest) / 2;
    loudest = Math.max(peak, loudest * LOUDEST_DECAY);
    gain = peak > 0 ? (QUIETEST + (1 - QUIETEST) * (peak / loudest)) / peak : 0;

    previous ??= new Float32Array(MATCH_POINTS);
    for (let i = 0; i < MATCH_POINTS; i++) {
      previous[i] = (smoothed(start + i * pointGap) - offset) * gain;
    }
  }

  return {
    get mix() {
      return mix;
    },
    update(samples, rate) {
      // Only the newest part: the rest may be the end of a sound that has stopped
      const recent = samples?.subarray(samples.length - Math.floor(samples.length / 4));
      const sounding = recent?.some((sample) => Math.abs(sample) > SILENCE) ?? false;
      if (samples && sounding) {
        capture(samples, rate);
        mix = Math.min(1, mix + FADE_IN);
      } else {
        // The last trace turns back into the sines
        mix = Math.max(0, mix - FADE_OUT);
        if (mix === 0) {
          previous = null;
          loudest = 0;
        }
      }
    },
    at: (x, periods) => {
      const position = start + x * windowSize + periods * separation * period;
      return clamp((smoothed(position) - offset) * gain, -1, 1);
    },
  };
}
