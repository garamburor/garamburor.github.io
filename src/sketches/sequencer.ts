/**
 * The Sequencer: a grid filling the Work Page. Pressing (or dragging over)
 * squares toggles notes; the first press starts the clock and the sound, and
 * pressing the top-left square stops everything and clears the grid.
 *
 * Ported from Legacy js/sequencer.js. The behaviour is unchanged; the audio is
 * now also shut down when the sketch is removed (leaving Work).
 */
import type p5 from 'p5';

/** p5 runs these when `remove()` is called (not in @types/p5). */
type WithRegister = p5 & { registerMethod(name: 'remove', fn: () => void): void };

const BACKGROUND: [number, number, number] = [23, 167, 126];
const BPM = 100;
const VOICES = 6;
// Scale, highest note first
const MIDI_NOTES = [60, 61, 63, 65].reverse();

const midiToFreq = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

export function sequencer(p: p5) {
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
  let isPressed = false;

  let colors: p5.Color[] = [];
  let colorCounter = 0;

  // Audio
  const audioCtx = new AudioContext();
  void audioCtx.suspend(); // silent until a square is pressed
  let oscillators: OscillatorNode[] = [];
  let envelopes: GainNode[] = [];
  const interval = 60 / BPM / 8; // step length in seconds
  let lastTime = 0;
  let currentStep = 0;
  let voiceCount = 0;
  let clock = 0;

  function initializeGrid() {
    grid = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
    lock = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  }

  function initSynth() {
    oscillators = [];
    envelopes = [];
    for (let i = 0; i < VOICES; i++) {
      const osc = audioCtx.createOscillator();
      osc.type = 'triangle';
      const env = audioCtx.createGain();
      env.gain.setValueAtTime(1e-9, audioCtx.currentTime); // start silent
      osc.connect(env);
      env.connect(audioCtx.destination);
      osc.start();
      oscillators.push(osc);
      envelopes.push(env);
    }
  }

  function stopSynth() {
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

  // Timing: called every frame while running
  function scheduler() {
    const now = audioCtx.currentTime;
    if (now - lastTime >= interval) {
      lastTime = now;
      playStep();
      currentStep = (currentStep + 1) % cols;
    }
    clock = requestAnimationFrame(scheduler);
  }

  function playStep() {
    const middleNote = Math.floor(rows * 0.5);
    for (let i = 0; i < rows; i++) {
      if (!grid[i]?.[currentStep]) continue;
      // Note from the row, shifted by octaves away from the middle row
      const octave = -12 * Math.floor((i - middleNote) / MIDI_NOTES.length);
      const freq = midiToFreq(MIDI_NOTES[i % MIDI_NOTES.length]! + octave);
      const osc = oscillators[voiceCount];
      const env = envelopes[voiceCount];
      if (osc && env) {
        const t = audioCtx.currentTime;
        osc.frequency.setValueAtTime(freq, t);
        env.gain.exponentialRampToValueAtTime(1 / VOICES, t + 0.1); // attack, no clipping
        env.gain.exponentialRampToValueAtTime(1e-9, t + 0.8); // release
      }
      voiceCount = (voiceCount + 1) % VOICES;
    }
  }

  // Lay the grid out for the window size (this also clears it and stops the sound)
  function layout() {
    const winWidth = window.innerWidth;
    const winHeight = window.innerHeight;
    stopSynth();
    void audioCtx.suspend();
    p.resizeCanvas(winWidth, winHeight);
    // 32 steps in landscape, 16 in portrait
    cols = window.matchMedia('(orientation: portrait)').matches ? 16 : 32;
    squareSize = (winWidth * 0.98) / cols;
    rows = Math.floor((winHeight * 0.98) / squareSize);
    gridHeight = rows * squareSize;
    gridWidth = cols * squareSize;
    xOffset = (winWidth - gridWidth) * 0.5;
    yOffset = (winHeight - gridHeight) * 0.5;
    initializeGrid();
    drawGrid();
  }

  // Handle a press (or drag) inside the sequencer
  function seqButton() {
    const x = Math.floor((p.mouseX - xOffset) / squareSize);
    const y = Math.floor((p.mouseY - yOffset) / squareSize);
    const row = grid[y];
    const locks = lock[y];
    if (!row || !locks || x < 0 || x >= cols) return;

    if (p.mouseButton === p.LEFT) {
      // Web audio needs a press to start
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume();
        currentStep = x - 3;
        scheduler();
        lastTime = audioCtx.currentTime;
        initSynth();
        // Draw the stop button
        p.fill(171, 50, 24);
        p.rect(xOffset, yOffset, squareSize, squareSize);
      }

      if (!locks[x]) {
        row[x] = !row[x];
        if (row[x]) {
          p.fill(colors[colorCounter]!);
          colorCounter = (colorCounter + 1) % colors.length;
        } else {
          p.fill(...BACKGROUND);
        }
        p.rect(xOffset + x * squareSize, yOffset + y * squareSize, squareSize, squareSize);
        locks[x] = true;
      }
    }

    // The top-left square stops and clears everything
    if (lock[0]?.[0]) {
      void audioCtx.suspend();
      stopSynth();
      initializeGrid();
      drawGrid();
    }
  }

  p.setup = () => {
    colors = [
      p.color(254, 250, 235), // stroke colour
      p.color(246, 192, 106), // warm gold
      p.color(6, 41, 118), // rich blue
      p.color(244, 122, 96), // soft coral
      p.color(92, 64, 107), // deep purple
    ];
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
    p.noLoop(); // the grid is only redrawn on input or resize
    layout();
  };

  p.windowResized = layout;

  // Leaving Work: stop the clock and release the audio
  (p as WithRegister).registerMethod('remove', () => {
    stopSynth();
    if (audioCtx.state !== 'closed') void audioCtx.close();
  });
}
