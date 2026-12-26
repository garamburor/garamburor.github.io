/**
 * The Motif: animated sine-sphere drawn in the Banner's "O".
 * Ported from the Legacy js/motif.js; drawing logic unchanged.
 *
 * Based on a sketch by Patt Vira: https://editor.p5js.org/pattvira/sketches/R2QG09tjC
 */
import type p5 from 'p5';

class Wave {
  /** Angle of the sine */
  angle = 0;
  /** Phase shift multiplier */
  movement = 0;
  /** Visible period */
  period = 2.1;
  /** Distance between points */
  increment = 6;
  drawDots = false;

  constructor(
    private p: p5,
    /** Phase shift between each sine */
    private shift: number,
    /** Radius of the circle that defines the sine's amplitude */
    public r: number,
  ) {}

  display() {
    const p = this.p;
    p.beginShape();
    for (let i = 0; i <= 360; i += this.increment) {
      // Map from angle to circle's size
      const x = p.map(i, 0, 360, -this.r, this.r);
      // Amplitude follows the circle's outline
      const amplitude = this.r * p.sqrt(1 - p.pow(x / this.r, 2));
      const y = amplitude * p.sin((i - this.angle + this.shift * this.movement) * this.period);
      if (this.drawDots) p.ellipse(x, y, 1, 1);
      else p.vertex(x, y);
    }
    p.endShape();
  }

  move() {
    this.angle += 9;
    // Dynamically change phase shift
    this.movement = (this.p.cos(this.angle * 0.5) - 1) * 0.5;
  }
}

const PHASE = 30; // phase shift between sines
const WAVE_COUNT = 6;

export function motif(p: p5) {
  const waves: Wave[] = [];
  let showDots = false;
  let fontSize = '';

  // The <div> holding the canvas; null once the sketch has been removed.
  const container = () =>
    (p as unknown as { canvas?: HTMLCanvasElement }).canvas?.parentElement ?? null;
  // Radius follows the Banner's font size (Legacy "magic numbers")
  const radius = (fontSize: string) => (44 / 128) * parseInt(fontSize);

  p.setup = () => {
    const parent = container()!;
    fontSize = getComputedStyle(parent).fontSize;
    const r = radius(fontSize);
    const canvas = p.createCanvas(2.1 * r, 2.1 * r);
    p.angleMode(p.DEGREES);
    for (let i = 0; i < WAVE_COUNT; i++) waves.push(new Wave(p, i * PHASE, r));
    p.frameRate(30);
    // Easter egg: clicking the Motif toggles lines/dots
    canvas.mousePressed((event?: Event) => {
      event?.preventDefault();
      showDots = !showDots;
      for (const wave of waves) wave.drawDots = showDots;
    });
  };

  /**
   * Keep the canvas sized to the Banner's font. Checked every frame instead of
   * on window resize: on iOS the resize event can fire before the rotated
   * layout (and the dvh-based font size) has settled, leaving a stale size.
   */
  function followFontSize(style: CSSStyleDeclaration) {
    const current = style.fontSize;
    if (current === fontSize) return;
    fontSize = current;
    const r = radius(current);
    p.resizeCanvas(2.1 * r, 2.1 * r);
    for (const wave of waves) wave.r = r;
  }

  p.draw = () => {
    const parent = container();
    if (!parent) return;
    // One style read per frame, used for both the size check and the colour.
    const style = getComputedStyle(parent);
    followFontSize(style);
    p.clear();
    p.translate(p.width * 0.5, p.height * 0.5);
    p.noFill();
    p.strokeWeight(2);
    // The Banner's text colour, including while it changes from one Theme to the next
    p.stroke(style.color);
    for (const wave of waves) {
      wave.display();
      wave.move();
    }
  };
}
