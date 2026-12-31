/**
 * The Motif: animated sine-sphere drawn in the Banner's "O".
 * Ported from the Legacy js/motif.js; same drawing logic.
 *
 * Based on a sketch by Patt Vira: https://editor.p5js.org/pattvira/sketches/R2QG09tjC
 */
import { reducedMotion } from '../components/scramble/scramble';
import { drawLoop, resizeCanvas, type Sketch } from './canvas';

const PHASE = 30; // phase shift between sines
const WAVE_COUNT = 6;
/** Visible period */
const PERIOD = 2.1;
/** Distance between points */
const INCREMENT = 6;
const FPS = 30;
/** The angle where the sines are furthest apart, as a full sphere: how it rests with reduced motion. */
const REST_ANGLE = 360;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

class Wave {
  /** Angle of the sine */
  private angle = 0;
  /** Phase shift multiplier */
  private movement = 0;

  /** `shift` is the phase shift between each sine. */
  constructor(private shift: number) {}

  /** Draws the wave around the origin; `r` is the radius of the circle that defines its amplitude. */
  display(ctx: CanvasRenderingContext2D, r: number, dots: boolean) {
    ctx.beginPath();
    for (let i = 0; i <= 360; i += INCREMENT) {
      // Map from angle to circle's size
      const x = -r + (i / 360) * 2 * r;
      // Amplitude follows the circle's outline
      const amplitude = r * Math.sqrt(1 - (x / r) ** 2);
      const degrees = (i - this.angle + this.shift * this.movement) * PERIOD;
      const y = amplitude * Math.sin(radians(degrees));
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
    this.turnTo(this.angle + 9);
  }

  turnTo(angle: number) {
    this.angle = angle;
    // Dynamically change phase shift
    this.movement = (Math.cos(radians(this.angle * 0.5)) - 1) * 0.5;
  }
}

export const motif: Sketch = (canvas) => {
  const ctx = canvas.getContext('2d')!;
  const waves = Array.from({ length: WAVE_COUNT }, (_, i) => new Wave(i * PHASE));
  // Live: always the Banner's current font size and text colour
  const style = getComputedStyle(canvas);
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

  /** What the last still picture was drawn with, or '' while the Motif moves. */
  let still = '';

  function draw() {
    followFontSize();
    if (reducedMotion()) {
      // Stands still: drawn again only when it looks different
      const look = `${fontSize} ${style.color} ${showDots}`;
      if (look === still) return;
      still = look;
      for (const wave of waves) wave.turnTo(REST_ANGLE);
    } else {
      still = '';
    }
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size * 0.5, size * 0.5);
    ctx.lineWidth = 2;
    // The Banner's text colour, including while it changes from one Theme to the next
    ctx.strokeStyle = style.color;
    for (const wave of waves) {
      wave.display(ctx, r, showDots);
      if (!still) wave.move();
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
