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
import { openAudio, sequencerClock, type SiteAudio } from '../audio/siteAudio';
import { cssColor, photoCells, photoSquareColor } from '../pages/photo/squareCells';
import { drawLoop, resizeCanvas, type Sketch } from './canvas';
import { PALETTE, windowGrid } from './sequencerGrid';
import { CANVAS_ENTER_MS, lineProgress, planSquares, squareState } from './sequencerTimeline';

const BACKGROUND = cssColor([23, 167, 126]);
const LINES = cssColor([254, 250, 235]);
const STOP = cssColor([171, 50, 24]);
const COLORS = PALETTE.map(cssColor);
const BPM = 100;
const VOICES = 6;
// Scale, highest note first
const MIDI_NOTES = [60, 61, 63, 65].reverse();

const midiToFreq = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

/** Lets the Work Page play the Sequencer's Enter and Exit. */
export interface SequencerHandle {
  /** The sketch to run (pass it to `CanvasSketch`). */
  sketch: Sketch;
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
    sketch: (canvas) =>
      sequencer(canvas, startHidden, onRunning, (startFn) => {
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
  squareColor: string[];
  /** The cells that are Photo squares */
  photoSquares: Set<number>;
}

function sequencer(
  canvas: HTMLCanvasElement,
  startHidden: boolean,
  onRunning: (running: boolean) => void,
  onReady: (start: (request: Request) => void) => void,
): () => void {
  const ctx = canvas.getContext('2d')!;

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
  let cellColor: (string | null)[][] = [];
  let isPressed = false;

  // Enter / Exit
  let hidden = startHidden; // nothing drawn yet: waiting for the Enter
  let animation: Animation | null = null;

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
    cellColor = Array.from({ length: rows }, () => Array<string | null>(cols).fill(null));
  }

  function initSynth({ ctx: audioCtx, bus }: SiteAudio) {
    oscillators = [];
    envelopes = [];
    for (let i = 0; i < VOICES; i++) {
      const osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      const env = audioCtx.createGain();
      env.gain.setValueAtTime(1e-9, audioCtx.currentTime); // start silent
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

  const cellX = (col: number) => xOffset + col * squareSize;
  const cellY = (row: number) => yOffset + row * squareSize;

  function drawLine(x1: number, y1: number, x2: number, y2: number) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  /** The lines' colour and width; the canvas forgets them when it is resized. */
  function setLineStyle() {
    ctx.strokeStyle = LINES;
    ctx.lineWidth = 1;
  }

  /** Fills a cell of the grid and redraws the lines around it. */
  function drawCell(row: number, col: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(cellX(col), cellY(row), squareSize, squareSize);
    setLineStyle();
    ctx.strokeRect(cellX(col), cellY(row), squareSize, squareSize);
  }

  const clear = () => ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  function drawGrid() {
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    setLineStyle();
    for (let i = 0; i <= rows; i++) drawLine(xOffset, cellY(i), xOffset + gridWidth, cellY(i));
    for (let j = 0; j <= cols; j++) drawLine(cellX(j), yOffset, cellX(j), yOffset + gridHeight);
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
    loop.start();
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
    anim.squareColor = new Array<string>(rowCount * colCount);
    // Colours in turn, in the order the squares appear (as when pressing notes)
    order.forEach((cell, rank) => {
      anim.squareColor[cell] = COLORS[rank % COLORS.length]!;
    });
    anim.photoSquares.clear();
    if (!anim.withPhotoSquares) return;
    photoCells({ rows, cols }).forEach(({ row, col }, photo) => {
      const cell = (row - firstRow) * colCount + (col - firstCol);
      anim.photoSquares.add(cell);
      anim.squareColor[cell] = cssColor(photoSquareColor(photo));
    });
  }

  /** Draws the Enter as it is `t` ms after it started (the Exit runs `t` backwards). */
  function drawAnimationFrame(anim: Animation, t: number) {
    clear();

    // Squares, including the partial ones in the margin (cut off by the window)
    const { firstRow, firstCol, rowCount, colCount } = lattice();
    for (let r = 0; r < rowCount; r++) {
      for (let c = 0; c < colCount; c++) {
        const cell = r * colCount + c;
        const state = squareState(t, anim.appearAt[cell] ?? 0, anim.photoSquares.has(cell));
        if (state === null) continue;
        const i = r + firstRow;
        const j = c + firstCol;
        const settled = (anim.direction === 'exit' && cellColor[i]?.[j]) || BACKGROUND;
        ctx.fillStyle = state === 'palette' ? anim.squareColor[cell]! : settled;
        ctx.fillRect(cellX(j), cellY(i), squareSize, squareSize);
      }
    }

    // Grid lines, from the top right corner
    setLineStyle();
    const maxDistance = Math.max(rows, cols);
    const right = xOffset + gridWidth;
    for (let i = 0; i <= rows; i++) {
      const length = gridWidth * lineProgress(t, i, maxDistance);
      if (length > 0) drawLine(right, cellY(i), right - length, cellY(i));
    }
    for (let j = 0; j <= cols; j++) {
      const length = gridHeight * lineProgress(t, cols - j, maxDistance);
      if (length > 0) drawLine(cellX(j), yOffset, cellX(j), yOffset + length);
    }
  }

  /** Draws the Enter or Exit as it is now, and ends it when its time is up. */
  function draw() {
    const anim = animation;
    if (!anim) return;
    const elapsed = performance.now() - anim.startedAt;
    const done = elapsed >= CANVAS_ENTER_MS;
    if (done) {
      animation = null;
      loop.stop();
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
  }
  // Only runs during the Enter and Exit; otherwise the grid is redrawn on input and resize
  const loop = drawLoop(draw);

  /** The grid with its notes (after the Enter, or a resize). */
  function redrawCells() {
    drawGrid();
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const color = cellColor[i]?.[j];
        if (color) drawCell(i, j, color);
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
    resizeCanvas(canvas, window.innerWidth, window.innerHeight);
    ({ cols, rows, squareSize, xOffset, yOffset } = windowGrid());
    sequencerClock.stepsPerLoop = cols;
    gridHeight = rows * squareSize;
    gridWidth = cols * squareSize;
    initializeGrid();
    if (animation)
      planAnimation(animation); // carries on from the same point
    else if (!hidden) drawGrid(); // while hidden it stays empty
  }

  // Handle a press (or drag) inside the sequencer
  function seqButton(event: MouseEvent) {
    if (animation || hidden) return; // not during the Enter or Exit
    const box = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - box.left - xOffset) / squareSize);
    const y = Math.floor((event.clientY - box.top - yOffset) / squareSize);
    const row = grid[y];
    const locks = lock[y];
    if (!row || !locks || x < 0 || x >= cols) return;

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
      drawCell(0, 0, STOP);
      if (cellColor[0]) cellColor[0][0] = STOP;
    }

    if (!locks[x]) {
      row[x] = !row[x];
      const cellColors = cellColor[y]!;
      if (row[x]) {
        cellColors[x] = COLORS[colorCounter]!;
        colorCounter = (colorCounter + 1) % COLORS.length;
      } else {
        cellColors[x] = null;
      }
      drawCell(y, x, cellColors[x] ?? BACKGROUND);
      locks[x] = true;
    }

    // The top-left square stops and clears everything
    if (lock[0]?.[0]) {
      stopSynth();
      onRunning(false);
      initializeGrid();
      drawGrid();
    }
  }

  const onPress = (event: MouseEvent) => {
    if (event.button !== 0) return; // only the main button plays
    isPressed = true;
    seqButton(event);
  };
  const onRelease = () => {
    isPressed = false;
    for (const locks of lock) locks.fill(false);
  };
  const onMove = (event: MouseEvent) => {
    if (isPressed) seqButton(event);
  };

  canvas.addEventListener('mousedown', onPress);
  canvas.addEventListener('mouseup', onRelease);
  canvas.addEventListener('mousemove', onMove);
  window.addEventListener('resize', layout);
  layout();
  onReady(startAnimation);

  // Leaving Work: stop the clock, the sound and the drawing
  return () => {
    canvas.removeEventListener('mousedown', onPress);
    canvas.removeEventListener('mouseup', onRelease);
    canvas.removeEventListener('mousemove', onMove);
    window.removeEventListener('resize', layout);
    loop.stop();
    animation?.resolve();
    animation = null;
    stopSynth();
  };
}
