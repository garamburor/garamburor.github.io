/**
 * The Sequencer: a grid filling the Work Page. Pressing (or dragging over)
 * squares toggles notes; the first press starts the clock and the sound, and
 * pressing the top-left square stops everything and clears the grid.
 *
 * Ported from Legacy js/sequencer.js. The behaviour is unchanged; the sound
 * goes to the shared audio bus, so the TP-7 can record it.
 *
 * The Sequencer also draws its part of Work's Enter and Exit (see
 * sequencerTimeline.ts). Presses are ignored while either is playing.
 */
import type p5 from 'p5';
import { openAudio, sequencerClock, type SiteAudio } from '../audio/siteAudio';
import { photoCells, photoSquareColor } from '../pages/photo/photoSquares';
import { PALETTE, windowGrid } from './sequencerGrid';
import { CANVAS_ENTER_MS, lineProgress, planSquares, squareState } from './sequencerTimeline';

/** p5 runs these when `remove()` is called (not in @types/p5). */
type WithRegister = p5 & { registerMethod(name: 'remove', fn: () => void): void };

const BACKGROUND: [number, number, number] = [23, 167, 126];
const BPM = 100;
const VOICES = 6;
// Scale, highest note first
const MIDI_NOTES = [60, 61, 63, 65].reverse();

const midiToFreq = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

/** Lets the Work Page play the Sequencer's Enter and Exit. */
export interface SequencerHandle {
  /** The p5 sketch to run (pass it to `P5Sketch`). */
  sketch: (p: p5) => void;
  /**
   * Plays the Enter; resolves when the grid is fully drawn. `withPhotoSquares`,
   * the Photo squares are there from the start.
   */
  enter(withPhotoSquares: boolean): Promise<void>;
  /**
   * Stops the sound and plays the Exit; resolves when the canvas is empty, or,
   * `withPhotoSquares`, when only those are left.
   */
  exit(withPhotoSquares: boolean): Promise<void>;
}

/**
 * Creates a Sequencer. With `startHidden`, the canvas stays empty until
 * `enter()` is called (otherwise the grid is drawn straight away).
 * `onRunning` is told when a press starts the Sequencer and when it is stopped
 * (by the stop square or a resize), but not when the Exit stops it.
 */
export function createSequencer({
  startHidden,
  onRunning,
}: {
  startHidden: boolean;
  onRunning: (running: boolean) => void;
}): SequencerHandle {
  // Animation requested before the sketch was set up, if any
  let pending: Request | null = null;
  let start: ((request: Request) => void) | null = null;

  const play = (direction: Direction, withPhotoSquares: boolean) =>
    new Promise<void>((resolve) => {
      const request = { direction, withPhotoSquares, resolve };
      if (start) start(request);
      else pending = request;
    });

  return {
    sketch: (p) =>
      sequencer(p, startHidden, onRunning, (startFn) => {
        start = startFn;
        if (pending) {
          startFn(pending);
          pending = null;
        }
      }),
    enter: (withPhotoSquares) => play('enter', withPhotoSquares),
    exit: (withPhotoSquares) => play('exit', withPhotoSquares),
  };
}

type Direction = 'enter' | 'exit';

interface Request {
  direction: Direction;
  withPhotoSquares: boolean;
  resolve: () => void;
}

interface Animation extends Request {
  startedAt: number;
  /** When each cell's square appears, by `row * cols + col` */
  appearAt: number[];
  /** The palette colour each cell's square shows */
  squareColor: p5.Color[];
  /** The cells that are Photo squares */
  photoSquares: Set<number>;
}

function sequencer(
  p: p5,
  startHidden: boolean,
  onRunning: (running: boolean) => void,
  onReady: (start: (request: Request) => void) => void,
) {
  // Grid size
  let cols = 32;
  let rows = 0;
  let squareSize = 0;
  let gridWidth = 0;
  let gridHeight = 0;
  let xOffset = 0;
  let yOffset = 0;

  // Sequencer button / UX logic
  let grid: boolean[][] = [];
  let lock: boolean[][] = [];
  /** Colour drawn in each cell (null: the background), so the Exit starts from what's shown */
  let cellColor: (p5.Color | null)[][] = [];
  let isPressed = false;

  // Enter / Exit
  let hidden = startHidden; // nothing drawn yet: waiting for the Enter
  let animation: Animation | null = null;

  let colors: p5.Color[] = [];
  let colorCounter = 0;

  // Audio
  let audio: SiteAudio | null = null; // null while stopped: silent until a square is pressed
  let oscillators: OscillatorNode[] = [];
  let envelopes: GainNode[] = [];
  const interval = 60 / BPM / 8; // step length in seconds
  sequencerClock.stepSeconds = interval;
  let lastTime = 0;
  let currentStep = 0;
  let voiceCount = 0;
  let clock = 0;

  function initializeGrid() {
    grid = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
    lock = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
    cellColor = Array.from({ length: rows }, () => Array<p5.Color | null>(cols).fill(null));
  }

  function initSynth({ ctx, bus }: SiteAudio) {
    oscillators = [];
    envelopes = [];
    for (let i = 0; i < VOICES; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const env = ctx.createGain();
      env.gain.setValueAtTime(1e-9, ctx.currentTime); // start silent
      osc.connect(env);
      env.connect(bus);
      osc.start();
      oscillators.push(osc);
      envelopes.push(env);
    }
  }

  function stopSynth() {
    audio = null;
    sequencerClock.running = false;
    cancelAnimationFrame(clock);
    for (const osc of oscillators) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // already stopped
      }
    }
    for (const env of envelopes) env.disconnect();
    oscillators = [];
    envelopes = [];
  }

  function drawGrid() {
    p.clear();
    p.background(...BACKGROUND);
    p.stroke(254, 250, 235);
    p.strokeWeight(1);
    for (let i = 0; i <= rows; i++) {
      const y = yOffset + i * squareSize;
      p.line(xOffset, y, xOffset + gridWidth, y);
    }
    for (let j = 0; j <= cols; j++) {
      const x = xOffset + j * squareSize;
      p.line(x, yOffset, x, yOffset + gridHeight);
    }
  }

  /** Starts the Enter or the Exit, from the first frame. */
  function startAnimation(request: Request) {
    animation?.resolve(); // a newer request replaces an unfinished one
    if (request.direction === 'exit') {
      stopSynth(); // silence, as when leaving Work
      isPressed = false;
    }
    hidden = false;
    animation = {
      ...request,
      startedAt: performance.now(),
      appearAt: [],
      squareColor: [],
      photoSquares: new Set(),
    };
    planAnimation(animation);
    p.loop();
  }

  /**
   * The squares' lattice: the grid's cells, plus the partial cells beyond the
   * grid's edges that cover the margin up to the window's edges.
   */
  function lattice() {
    const extraCols = Math.ceil(xOffset / squareSize);
    const extraRows = Math.ceil(yOffset / squareSize);
    return {
      firstRow: -extraRows,
      firstCol: -extraCols,
      rowCount: rows + 2 * extraRows,
      colCount: cols + 2 * extraCols,
    };
  }

  /** Picks the squares' order and colours for the current layout. */
  function planAnimation(anim: Animation) {
    const { firstRow, firstCol, rowCount, colCount } = lattice();
    const { appearAt, order } = planSquares(rowCount * colCount);
    anim.appearAt = appearAt;
    anim.squareColor = new Array<p5.Color>(rowCount * colCount);
    // Colours in turn, in the order the squares appear (as when pressing notes)
    order.forEach((cell, rank) => {
      anim.squareColor[cell] = colors[rank % colors.length]!;
    });
    anim.photoSquares.clear();
    if (!anim.withPhotoSquares) return;
    photoCells({ rows, cols }).forEach(({ row, col }, photo) => {
      const cell = (row - firstRow) * colCount + (col - firstCol);
      anim.photoSquares.add(cell);
      anim.squareColor[cell] = p.color(...photoSquareColor(photo));
    });
  }

  /** Draws the Enter as it is `t` ms after it started (the Exit runs `t` backwards). */
  function drawAnimationFrame(anim: Animation, t: number) {
    p.clear();
    const background = p.color(...BACKGROUND);

    // Squares, including the partial ones in the margin (cut off by the window)
    const { firstRow, firstCol, rowCount, colCount } = lattice();
    p.noStroke();
    for (let r = 0; r < rowCount; r++) {
      for (let c = 0; c < colCount; c++) {
        const cell = r * colCount + c;
        const state = squareState(t, anim.appearAt[cell] ?? 0, anim.photoSquares.has(cell));
        if (state === null) continue;
        const i = r + firstRow;
        const j = c + firstCol;
        const settled = (anim.direction === 'exit' && cellColor[i]?.[j]) || background;
        p.fill(state === 'palette' ? anim.squareColor[cell]! : settled);
        p.rect(xOffset + j * squareSize, yOffset + i * squareSize, squareSize, squareSize);
      }
    }

    // Grid lines, from the top right corner
    p.stroke(254, 250, 235);
    p.strokeWeight(1);
    const maxDistance = Math.max(rows, cols);
    const right = xOffset + gridWidth;
    for (let i = 0; i <= rows; i++) {
      const length = gridWidth * lineProgress(t, i, maxDistance);
      const y = yOffset + i * squareSize;
      if (length > 0) p.line(right, y, right - length, y);
    }
    for (let j = 0; j <= cols; j++) {
      const length = gridHeight * lineProgress(t, cols - j, maxDistance);
      const x = xOffset + j * squareSize;
      if (length > 0) p.line(x, yOffset, x, yOffset + length);
    }
  }

  p.draw = () => {
    const anim = animation;
    if (!anim) return;
    const elapsed = performance.now() - anim.startedAt;
    const done = elapsed >= CANVAS_ENTER_MS;
    if (done) {
      animation = null;
      p.noLoop();
      if (anim.direction === 'enter') {
        redrawCells();
      } else {
        hidden = true;
        // Before the first square: empty, except for the Photo squares
        drawAnimationFrame(anim, -1);
      }
      anim.resolve();
      return;
    }
    drawAnimationFrame(anim, anim.direction === 'enter' ? elapsed : CANVAS_ENTER_MS - elapsed);
  };

  /** The grid with its notes (after the Enter, or a resize). */
  function redrawCells() {
    drawGrid();
    p.stroke(254, 250, 235);
    p.strokeWeight(1);
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const color = cellColor[i]?.[j];
        if (!color) continue;
        p.fill(color);
        p.rect(xOffset + j * squareSize, yOffset + i * squareSize, squareSize, squareSize);
      }
    }
  }

  // Timing: called every frame while running
  function scheduler() {
    if (!audio) return;
    const now = audio.ctx.currentTime;
    if (now - lastTime >= interval) {
      lastTime = now;
      playStep(now);
      sequencerClock.stepsPlayed++;
      currentStep = (currentStep + 1) % cols;
    }
    clock = requestAnimationFrame(scheduler);
  }

  function playStep(t: number) {
    const middleNote = Math.floor(rows * 0.5);
    for (let i = 0; i < rows; i++) {
      if (!grid[i]?.[currentStep]) continue;
      // Note from the row, shifted by octaves away from the middle row
      const octave = -12 * Math.floor((i - middleNote) / MIDI_NOTES.length);
      const freq = midiToFreq(MIDI_NOTES[i % MIDI_NOTES.length]! + octave);
      const osc = oscillators[voiceCount];
      const env = envelopes[voiceCount];
      if (osc && env) {
        osc.frequency.setValueAtTime(freq, t);
        env.gain.exponentialRampToValueAtTime(1 / VOICES, t + 0.1); // attack, no clipping
        env.gain.exponentialRampToValueAtTime(1e-9, t + 0.8); // release
      }
      voiceCount = (voiceCount + 1) % VOICES;
    }
  }

  // Lay the grid out for the window size (this also clears it and stops the sound)
  function layout() {
    if (audio) onRunning(false);
    stopSynth();
    p.resizeCanvas(window.innerWidth, window.innerHeight);
    ({ cols, rows, squareSize, xOffset, yOffset } = windowGrid());
    sequencerClock.stepsPerLoop = cols;
    gridHeight = rows * squareSize;
    gridWidth = cols * squareSize;
    initializeGrid();
    if (animation)
      planAnimation(animation); // carries on from the same point
    else if (hidden) p.clear();
    else drawGrid();
  }

  // Handle a press (or drag) inside the sequencer
  function seqButton() {
    if (animation || hidden) return; // not during the Enter or Exit
    const x = Math.floor((p.mouseX - xOffset) / squareSize);
    const y = Math.floor((p.mouseY - yOffset) / squareSize);
    const row = grid[y];
    const locks = lock[y];
    if (!row || !locks || x < 0 || x >= cols) return;

    if (p.mouseButton === p.LEFT) {
      // Web audio needs a press to start
      if (!audio) {
        audio = openAudio();
        sequencerClock.running = true;
        onRunning(true);
        currentStep = x - 3;
        lastTime = audio.ctx.currentTime;
        scheduler();
        initSynth(audio);
        // Draw the stop button
        p.fill(171, 50, 24);
        p.rect(xOffset, yOffset, squareSize, squareSize);
        if (cellColor[0]) cellColor[0][0] = p.color(171, 50, 24);
      }

      if (!locks[x]) {
        row[x] = !row[x];
        const cellColors = cellColor[y]!;
        if (row[x]) {
          cellColors[x] = colors[colorCounter]!;
          p.fill(colors[colorCounter]!);
          colorCounter = (colorCounter + 1) % colors.length;
        } else {
          cellColors[x] = null;
          p.fill(...BACKGROUND);
        }
        p.rect(xOffset + x * squareSize, yOffset + y * squareSize, squareSize, squareSize);
        locks[x] = true;
      }
    }

    // The top-left square stops and clears everything
    if (lock[0]?.[0]) {
      stopSynth();
      onRunning(false);
      initializeGrid();
      drawGrid();
    }
  }

  p.setup = () => {
    colors = PALETTE.map((rgb) => p.color(...rgb));
    const canvas = p.createCanvas(window.innerWidth, window.innerHeight);
    canvas.mousePressed(() => {
      isPressed = true;
      seqButton();
    });
    canvas.mouseReleased(() => {
      isPressed = false;
      for (const locks of lock) locks.fill(false);
    });
    canvas.mouseMoved(() => {
      if (isPressed) seqButton();
    });
    p.noLoop(); // the grid is only redrawn on input, resize, Enter and Exit
    layout();
    onReady(startAnimation);
  };

  p.windowResized = layout;

  // Leaving Work: stop the clock and the sound
  (p as WithRegister).registerMethod('remove', () => {
    animation?.resolve();
    animation = null;
    stopSynth();
  });
}
