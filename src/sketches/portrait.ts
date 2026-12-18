/**
 * The Portrait: an ASCII rendering of a photo, drawn in About's Theme colours.
 * Ported from the Legacy js/portrait.js; drawing logic unchanged.
 */
import type p5 from 'p5';
import { content } from '../content';

const ASCII = '.:-=+*#%@';
const PIXEL_SIZE = 40; // source pixels per character
const INV_255 = 1 / 255;

export function portrait(p: p5) {
  let img: p5.Image;
  let count = 0;
  let colorDark: p5.Color;
  let colorLight: p5.Color;
  let canvas: p5.Renderer;

  const container = () =>
    (p as unknown as { canvas?: HTMLCanvasElement }).canvas?.parentElement ?? null;

  p.preload = () => {
    img = p.loadImage(content.about.portrait.image);
  };

  /** Canvas is 60% of the Step's height, centred horizontally, starting a third of the way down. */
  function layout() {
    const parent = container();
    if (!parent) return;
    const ratio = img.width / img.height;
    const height = parent.offsetHeight * 0.6;
    p.resizeCanvas(height * ratio, height);
    canvas.position(parent.offsetWidth * 0.5 - (height * ratio) / 2, parent.offsetHeight * 0.33);
  }

  p.setup = () => {
    canvas = p.createCanvas(1, 1);
    layout();
    // Page colours for the two-tone effect (About's Theme)
    colorDark = p.color(6, 41, 118);
    colorLight = p.color(204, 211, 226);
    img.loadPixels();
    p.frameRate(5);
  };

  p.windowResized = () => {
    p.clear();
    layout();
  };

  p.draw = () => {
    p.clear();
    p.textSize(p.height * 0.02);
    p.textAlign(p.CENTER, p.CENTER);
    for (let x = 0; x < img.width; x += PIXEL_SIZE) {
      const screenX = p.map(x, 0, img.width, 0, p.width);
      for (let y = 0; y < img.height; y += PIXEL_SIZE) {
        const screenY = p.map(y, 0, img.height, 0, p.height);
        const index = (x + y * img.width) * 4;
        const r = img.pixels[index]!;
        const g = img.pixels[index + 1]!;
        const b = img.pixels[index + 2]!;
        // Greyscale using standard luminance weights
        const grey = r * 0.299 + g * 0.587 + b * 0.114;
        // Pick a character, with a little moving noise
        const char = p.floor(
          p.map(grey + 50 * p.noise(0.1 * (index + count)) - 25, 255, 0, 0, ASCII.length),
        );
        // Mix the two tones based on brightness
        p.fill(p.lerpColor(colorDark, colorLight, grey * INV_255 * 1.6));
        p.text(ASCII.charAt(char), screenX, screenY);
      }
    }
    count++;
  };
}
