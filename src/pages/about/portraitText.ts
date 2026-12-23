/**
 * The Portrait's drawing logic, without the page: which character and colour
 * each part of the photo gets, and the noise that makes the characters move.
 * PortraitStep.tsx lays the result out as text.
 */

/** From the brightest part of the photo to the darkest; darker still is left blank. */
const ASCII = '.:-=+*#%@';
/** Lines of text in the Portrait. The columns follow from the photo's shape. */
const ROWS = 40;
/** How far the noise can move a brightness (0 to 255), up or down. */
const NOISE_RANGE = 25;
/** How far the noise advances per frame. */
const NOISE_STEP = 0.1;

type Rgb = [number, number, number];
/** About's Theme blue, for the dark parts, and its light tint. */
const COLOR_DARK: Rgb = [6, 41, 118];
const COLOR_LIGHT: Rgb = [204, 211, 226];

/** One character of the Portrait. */
export interface Cell {
  /** The photo's brightness there, 0 to 255. */
  grey: number;
  color: string;
  /** Where the cell starts in the noise, so neighbours don't move together. */
  seed: number;
}

/** Reads the photo's brightness at the centre of every cell, as rows of cells. */
export function readPhoto(photo: HTMLImageElement): Cell[][] {
  const { naturalWidth: width, naturalHeight: height } = photo;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || !width || !height) return [];
  context.drawImage(photo, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);

  const columns = Math.round((ROWS * width) / height);
  return Array.from({ length: ROWS }, (_, row) =>
    Array.from({ length: columns }, (_, column) => {
      const x = Math.floor(((column + 0.5) / columns) * width);
      const y = Math.floor(((row + 0.5) / ROWS) * height);
      const index = (x + y * width) * 4;
      // Greyscale using standard luminance weights
      const grey = data[index]! * 0.299 + data[index + 1]! * 0.587 + data[index + 2]! * 0.114;
      return { grey, color: colorFor(grey), seed: index * NOISE_STEP };
    }),
  );
}

/** Mixes the two tones based on brightness. */
export function colorFor(grey: number): string {
  const amount = Math.min((grey / 255) * 1.6, 1);
  const mix = COLOR_DARK.map((dark, i) => Math.round(dark + (COLOR_LIGHT[i]! - dark) * amount));
  return `rgb(${mix.join(' ')})`;
}

/** The character for a brightness, moved by `noise` (0 to 1). Empty when out of range. */
export function charFor(grey: number, noise: number): string {
  const moved = grey + (noise * 2 - 1) * NOISE_RANGE;
  return ASCII.charAt(Math.floor((1 - moved / 255) * ASCII.length));
}

/** The character a cell shows on a given frame. */
export function charAt(cell: Cell, frame: number): string {
  return charFor(cell.grey, noise(cell.seed + frame * NOISE_STEP));
}

const NOISE_SIZE = 4096; // a power of two, so positions can wrap around with `&`
const NOISE_OCTAVES = 4;
const noiseValues = Array.from({ length: NOISE_SIZE }, Math.random);

/** Smooth random values from 0 to 1 along a line: p5's `noise()`, in one dimension. */
export function noise(position: number): number {
  let result = 0;
  let amplitude = 0.5;
  for (let octave = 0; octave < NOISE_OCTAVES; octave++) {
    const whole = Math.floor(position);
    const from = noiseValues[whole & (NOISE_SIZE - 1)]!;
    const to = noiseValues[(whole + 1) & (NOISE_SIZE - 1)]!;
    const eased = 0.5 * (1 - Math.cos((position - whole) * Math.PI));
    result += (from + (to - from) * eased) * amplitude;
    amplitude /= 2;
    position *= 2;
  }
  return result;
}
