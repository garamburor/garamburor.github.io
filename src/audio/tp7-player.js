/**
 * The TP-7's tape: plays a track at any speed, backwards included, on the
 * audio thread. Speed changes glide, so starting, stopping and reversing sound
 * like a reel, and while scrubbing the tape follows the wheel.
 *
 * Messages in:  load { id, channels, rate, position }, speed { speed },
 *               seek { id, position }, scrub { position | null }
 * Messages out: { id, position, peaks: [left, right], ended }
 * Reports carry the id of the last load or seek, so late ones can be ignored.
 * Positions are in seconds; `rate` is the track's sample rate.
 */
/* global AudioWorkletProcessor, registerProcessor, sampleRate */

const REPORT_FRAMES = 512;
const GLIDE_SECONDS = 0.04; // how quickly the speed changes
const FOLLOW_SECONDS = 0.05; // how closely the tape follows the wheel
const MAX_SCRUB_SPEED = 12;
const DECLICK_SECONDS = 0.005;

class Tp7Player extends AudioWorkletProcessor {
  constructor() {
    super();
    this.id = -1;
    this.channels = [];
    this.length = 0;
    this.rate = sampleRate;
    this.position = 0; // in samples of the track
    this.targetSpeed = 0;
    this.speed = 0;
    this.scrub = null;
    this.last = [0, 0];
    this.tail = [0, 0]; // fades out what a jump cut off
    this.peaks = [0, 0];
    this.frames = 0;
    this.ended = false;
    this.closed = false;
    this.port.onmessage = ({ data }) => this.receive(data);
  }

  receive(data) {
    if (data.type === 'load') {
      this.id = data.id;
      this.channels = data.channels;
      this.length = data.channels[0]?.length ?? 0;
      this.rate = data.rate;
      this.scrub = null;
      this.jump(data.position);
    } else if (data.type === 'speed') {
      this.targetSpeed = data.speed;
    } else if (data.type === 'seek') {
      this.id = data.id;
      this.jump(data.position);
    } else if (data.type === 'scrub') {
      this.scrub = data.position === null ? null : this.clamp(data.position * this.rate);
    } else if (data.type === 'close') {
      this.closed = true;
    }
  }

  clamp(position) {
    return Math.max(0, Math.min(position, Math.max(0, this.length - 1)));
  }

  jump(seconds) {
    this.position = this.clamp(seconds * this.rate);
    this.speed = 0;
    this.tail = [...this.last];
  }

  /** Cubic (Hermite) interpolation between samples. */
  read(samples, position) {
    const i = Math.floor(position);
    const t = position - i;
    const a = samples[Math.max(0, i - 1)];
    const b = samples[i];
    const c = samples[Math.min(this.length - 1, i + 1)];
    const d = samples[Math.min(this.length - 1, i + 2)];
    const c1 = 0.5 * (c - a);
    const c2 = a - 2.5 * b + 2 * c - 0.5 * d;
    const c3 = 0.5 * (d - a) + 1.5 * (b - c);
    return ((c3 * t + c2) * t + c1) * t + b;
  }

  process(_inputs, outputs) {
    const output = outputs[0];
    const frames = output[0].length;
    const glide = 1 - Math.exp(-1 / (GLIDE_SECONDS * sampleRate));
    const fast = 1 - Math.exp(-1 / (0.005 * sampleRate));
    const declick = Math.exp(-1 / (DECLICK_SECONDS * 0.25 * sampleRate));
    const step = this.rate / sampleRate;

    for (let n = 0; n < frames; n++) {
      if (this.length > 0) {
        const scrubbing = this.scrub !== null;
        let target = this.targetSpeed;
        if (scrubbing) {
          target = (this.scrub - this.position) / (FOLLOW_SECONDS * this.rate);
          target = Math.max(-MAX_SCRUB_SPEED, Math.min(MAX_SCRUB_SPEED, target));
        }
        this.speed += (target - this.speed) * (scrubbing ? fast : glide);
        const next = this.position + this.speed * step;
        this.position = this.clamp(next);
        // Ran off either end while playing
        if (next !== this.position) {
          this.speed = 0;
          if (!scrubbing && this.targetSpeed !== 0) {
            this.targetSpeed = 0;
            this.ended = true;
          }
        }
      }
      // A still tape is silent
      const gain = Math.min(1, Math.abs(this.speed) * 10);
      for (let ch = 0; ch < 2; ch++) {
        const samples = this.channels[ch] ?? this.channels[0];
        const sample = samples && this.length > 0 ? this.read(samples, this.position) * gain : 0;
        this.tail[ch] *= declick;
        const out = sample + this.tail[ch];
        this.last[ch] = out;
        if (output[ch]) output[ch][n] = out;
        this.peaks[ch] = Math.max(this.peaks[ch], Math.abs(out));
      }
    }

    this.frames += frames;
    if (this.frames >= REPORT_FRAMES || this.ended) {
      this.port.postMessage({
        id: this.id,
        position: this.position / this.rate,
        peaks: this.peaks,
        ended: this.ended,
      });
      this.frames = 0;
      this.peaks = [0, 0];
      this.ended = false;
    }
    return !this.closed;
  }
}

registerProcessor('tp7-player', Tp7Player);
