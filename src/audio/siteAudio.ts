/**
 * The one AudioContext shared by everything that makes sound on Work.
 *
 * Everything audible goes through `out` to the speakers, never straight to
 * `ctx.destination`: the Motif draws what passes through it. A video would join
 * with `ctx.createMediaElementSource(video).connect(out)`.
 *
 * The Sequencer and the APC synth play into `bus`, which goes to `out`. The TP-7
 * records from `bus` and plays into `out`, so it never records itself.
 */
export interface SiteAudio {
  ctx: AudioContext;
  bus: GainNode;
  out: GainNode;
}

interface OpenAudio extends SiteAudio {
  modules: Map<string, Promise<void>>;
  analyser: AnalyserNode;
}

let current: OpenAudio | null = null;

/** How many of the latest samples `readOutput` gives: about a third of a second. */
export const OUTPUT_SAMPLES = 16384;

/**
 * The events that let a page start sound. A finger only counts once it is lifted
 * (`pointerup`, `touchend`), so what a touch starts on `pointerdown`, such as
 * turning a knob, is heard from then on. A mouse counts as soon as it is pressed.
 */
const GESTURES = ['mousedown', 'pointerup', 'touchend', 'keydown'];

/** Starts the audio if the browser hasn't let it start yet. */
function resume() {
  // Also covers iOS, which interrupts the audio when the phone is locked
  if (current && current.ctx.state !== 'running') void current.ctx.resume();
}

/** The shared audio, started if needed. Call it from a press: browsers require one. */
export function openAudio(): SiteAudio {
  if (!current) {
    const ctx = new AudioContext();
    const bus = ctx.createGain();
    const out = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = OUTPUT_SAMPLES;
    bus.connect(out);
    out.connect(ctx.destination);
    out.connect(analyser);
    current = { ctx, bus, out, analyser, modules: new Map() };
    for (const type of GESTURES) document.addEventListener(type, resume, true);
  }
  resume();
  return current;
}

/**
 * Fills `samples` (`OUTPUT_SAMPLES` long) with the latest sound the site made, in
 * mono, and returns its sample rate; null if the audio isn't running.
 */
export function readOutput(samples: Float32Array<ArrayBuffer>): number | null {
  if (current?.ctx.state !== 'running') return null;
  current.analyser.getFloatTimeDomainData(samples);
  return current.ctx.sampleRate;
}

/** Loads an AudioWorklet file into the shared context, once. */
export function loadWorklet(url: string): Promise<void> {
  openAudio();
  const { ctx, modules } = current!;
  let loading = modules.get(url);
  if (!loading) {
    loading = ctx.audioWorklet.addModule(url);
    loading.catch(() => modules.delete(url)); // so a later press can retry
    modules.set(url, loading);
  }
  return loading;
}

/** Leaving Work: silence everything and release the audio. */
export function closeAudio() {
  for (const type of GESTURES) document.removeEventListener(type, resume, true);
  void current?.ctx.close();
  current = null;
}

/** What the Sequencer is doing, so the TP-7 can record a number of its loops. */
export const sequencerClock = {
  running: false,
  stepsPerLoop: 32,
  /** Nominal length of a step, in seconds */
  stepSeconds: 0.075,
  /** Steps played since the Page loaded */
  stepsPlayed: 0,
};
