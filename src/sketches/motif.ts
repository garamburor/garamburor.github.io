/**
 * The Motif: animated sine-sphere drawn in the Banner's "O". While the site makes
 * sound it is an oscilloscope: its waves take the shape of that sound (scope.ts).
 * Ported from the Legacy js/motif.js; same drawing logic.
 *
 * Based on a sketch by Patt Vira: https://editor.p5js.org/pattvira/sketches/R2QG09tjC
 */
import { OUTPUT_SAMPLES, readOutput } from '../audio/siteAudio';
import { drawLoop, resizeCanvas, type Sketch } from './canvas';
import { createScope, type Scope } from './scope';

const PHASE = 30; // phase shift between sines
const WAVE_COUNT = 6;
/** Visible period */
const PERIOD = 2.1;
/** Distance between points, and while the waves show sound, which has finer detail */
const INCREMENT = 6;
const SOUND_INCREMENT = 2;
const FPS = 30;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export class Wave {
  /** Angle of the sine */
  private angle = 0;
  /** Phase shift multiplier */
  private movement = 0;

  /** `shift` is the phase shift between each sine. */
  constructor(private shift: number) {}

  /** Draws the wave around the origin; `r` is the radius of the circle that defines its amplitude. */
  display(ctx: CanvasRenderingContext2D, r: number, dots: boolean, scope: Scope) {
    const { mix } = scope;
    const lag = this.shift * this.movement;
    const increment = mix > 0 && !dots ? SOUND_INCREMENT : INCREMENT;
    ctx.beginPath();
    for (let i = 0; i <= 360; i += increment) {
      // Map from angle to circle's size
      const x = -r + (i / 360) * 2 * r;
      // Amplitude follows the circle's outline
      const amplitude = r * Math.sqrt(1 - (x / r) ** 2);
      let wave = Math.sin(radians((i - this.angle + lag) * PERIOD));
      // The sound takes the sine's place, inside the same circle. The waves are as
      // many of its periods apart as they are of the sine's.
      if (mix > 0) wave += mix * (scope.at(i / 360, (lag * PERIOD) / 360) - wave);
      const y = amplitude * wave;
      if (dots) {
        ctx.beginPath();
        ctx.arc(x, y, 0.5, 0, 2 * Math.PI);
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.lineTo(x, y);
      }
    }
    if (!dots) ctx.stroke();
  }

  move() {
    this.angle += 9;
    // Dynamically change phase shift
    this.movement = (Math.cos(radians(this.angle * 0.5)) - 1) * 0.5;
  }
}

export const motif: Sketch = (canvas) => {
  const ctx = canvas.getContext('2d')!;
  const waves = Array.from({ length: WAVE_COUNT }, (_, i) => new Wave(i * PHASE));
  // Live: always the Banner's current font size and text colour
  const style = getComputedStyle(canvas);
  const scope = createScope();
  const samples = new Float32Array(OUTPUT_SAMPLES);
  let showDots = false;
  let fontSize = '';
  let r = 0;
  let size = 0;

  /**
   * Keep the canvas sized to the Banner's font. Checked every frame instead of
   * on window resize: on iOS the resize event can fire before the rotated
   * layout (and the dvh-based font size) has settled, leaving a stale size.
   */
  function followFontSize() {
    if (style.fontSize === fontSize) return;
    fontSize = style.fontSize;
    r = (44 / 128) * parseInt(fontSize); // Legacy "magic numbers"
    size = 2.1 * r;
    resizeCanvas(canvas, size, size);
  }

  function draw() {
    followFontSize();
    const rate = readOutput(samples);
    scope.update(rate === null ? null : samples, rate ?? 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.lineWidth = 2;
    // The Banner's text colour, including while it changes from one Theme to the next
    ctx.strokeStyle = style.color;
    for (const wave of waves) {
      wave.display(ctx, r, showDots, scope);
      wave.move();
    }
    ctx.restore();
  }

  // Easter egg: clicking the Motif toggles lines/dots
  const toggleDots = (event: MouseEvent) => {
    event.preventDefault();
    showDots = !showDots;
  };
  canvas.addEventListener('mousedown', toggleDots);

  followFontSize(); // takes its place in the Banner straight away
  const loop = drawLoop(draw, FPS);
  loop.start();

  return () => {
    loop.stop();
    canvas.removeEventListener('mousedown', toggleDots);
  };
};
