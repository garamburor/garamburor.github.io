/**
 * The TP-7's sound: plays the songs and recordings, follows the wheel, and
 * records the Sequencer and APC synth. Tp7.tsx passes it the presses and draws
 * what `update()` returns.
 */
import playerUrl from '../../audio/tp7-player.js?url&no-inline';
import recorderUrl from '../../audio/tp7-recorder.js?url&no-inline';
import { loadWorklet, openAudio, sequencerClock } from '../../audio/siteAudio';
import { content } from '../../content';
import {
  initialTransport,
  nextTransport,
  volumeGain,
  type Transport,
  type TransportEvent,
} from './tp7Transport';

/** How far the wheel turns per second of audio: 33⅓ turns a minute, clockwise. */
export const DEGREES_PER_SECOND = 200;
const RECORDING_LOOPS = 4;
/** How long the VU meters take to fall by two thirds */
const VU_FALL_MS = 120;

interface Recording {
  title: string;
  channels: Float32Array<ArrayBuffer>[];
  rate: number;
}

/** Kept in memory only: they survive Navigations and are gone when the site is closed. */
const recordings: Recording[] = [];

/** Height of the volume slider, 0 to 1; null until it is first moved or placed. */
let volume: number | null = null;

const songs = content.work.tp7.songs;
const trackCount = () => songs.length + recordings.length;

export interface Tp7View {
  mode: Transport['mode'];
  time: number | null;
  label: string;
  /** Wheel angle in degrees */
  angle: number;
  /** Left and right, 1 is full scale */
  levels: [number, number];
}

export function createDeck() {
  let transport = initialTransport;
  let closed = false;

  // Tape
  let player: AudioWorkletNode | null = null;
  let output: GainNode | null = null;
  let tapeId = 0; // changes with every load and jump, to ignore late reports
  let loaded = false;
  let failed = false;
  let duration: number | null = null;
  let position = 0;
  let angle = 0;
  let scrubAt: number | null = null;

  // Recorder
  let recorder: AudioWorkletNode | null = null;
  let recorderId = 0;
  let finishing = false;
  let blocks: Float32Array<ArrayBuffer>[][] = [];
  let recordedFrames = 0;
  let loopsRecorded = 0;
  let lastSteps = 0;

  const levels: [number, number] = [0, 0];
  let lastUpdate = performance.now();

  const raiseLevels = (peaks: number[]) => {
    levels[0] = Math.max(levels[0], peaks[0] ?? 0);
    levels[1] = Math.max(levels[1], peaks[1] ?? 0);
  };

  async function startPlayer() {
    const { ctx } = openAudio();
    void loadWorklet(recorderUrl).catch(() => undefined); // so recording starts at once
    await loadWorklet(playerUrl);
    if (closed || player) return;
    player = new AudioWorkletNode(ctx, 'tp7-player', {
      numberOfInputs: 0,
      outputChannelCount: [2],
    });
    output = ctx.createGain();
    output.gain.value = volumeGain(volume ?? 1);
    player.connect(output).connect(ctx.destination);
    player.port.onmessage = ({ data }) => {
      if (data.id !== tapeId || !loaded) return;
      angle += (data.position - position) * DEGREES_PER_SECOND;
      position = data.position;
      if (transport.mode === 'playing') raiseLevels(data.peaks);
      if (data.ended) send({ type: 'ended' });
    };
  }

  function sendSpeed() {
    if (!loaded) return;
    const speed = transport.mode === 'playing' ? transport.direction : 0;
    player?.port.postMessage({ type: 'speed', speed });
  }

  /** Puts the selected track on the tape, at its start. */
  async function load() {
    const id = ++tapeId;
    loaded = false;
    failed = false;
    duration = null;
    position = 0;
    scrubAt = null;
    player?.port.postMessage({ type: 'load', id, channels: [], rate: 1, position: 0 });
    if (trackCount() === 0) return;
    const song = songs[transport.track];
    const recording = recordings[transport.track - songs.length];
    if (recording) duration = recording.channels[0]!.length / recording.rate;

    try {
      const { ctx } = openAudio();
      let rate = recording?.rate ?? 0;
      let channels = recording?.channels.map((samples) => samples.slice()) ?? [];
      if (song) {
        const response = await fetch(song.url);
        if (!response.ok) throw new Error(`${song.url}: ${response.status}`);
        const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
        rate = buffer.sampleRate;
        channels = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, ch) =>
          buffer.getChannelData(ch).slice(),
        );
      }
      await startPlayer();
      if (closed || id !== tapeId) return; // another track was chosen meanwhile
      duration = channels[0]!.length / rate;
      player?.port.postMessage(
        { type: 'load', id, channels, rate, position: 0 },
        channels.map((samples) => samples.buffer),
      );
      loaded = true;
      sendSpeed();
    } catch {
      if (closed || id !== tapeId) return;
      failed = true;
      send({ type: 'ended' });
    }
  }

  function rewind() {
    position = 0;
    // While still loading, the track starts at 0 anyway
    if (loaded) player?.port.postMessage({ type: 'seek', id: ++tapeId, position: 0 });
  }

  async function startRecording() {
    const id = ++recorderId;
    blocks = [];
    recordedFrames = 0;
    loopsRecorded = 0;
    try {
      const { ctx, bus } = openAudio();
      await loadWorklet(recorderUrl);
      if (closed || id !== recorderId) return;
      const node = new AudioWorkletNode(ctx, 'tp7-recorder', {
        channelCount: 2,
        channelCountMode: 'explicit',
      });
      recorder = node;
      lastSteps = sequencerClock.stepsPlayed;
      node.port.onmessage = ({ data }) => {
        const block = data.channels as Float32Array<ArrayBuffer>[];
        blocks.push(block);
        recordedFrames += block[0]!.length;
        raiseLevels(block.map((samples) => samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0)));
        if (!data.done) return;
        bus.disconnect(node);
        node.disconnect();
        saveRecording(ctx.sampleRate);
      };
      bus.connect(node);
      node.connect(ctx.destination); // silent; some browsers only run connected nodes
    } catch {
      if (!closed && id === recorderId) send({ type: 'stop' });
    }
  }

  function stopRecording() {
    recorderId++; // cancels one that is still starting
    if (!recorder) return;
    finishing = true;
    recorder.port.postMessage('stop');
    recorder = null;
  }

  function saveRecording(rate: number) {
    finishing = false;
    if (recordedFrames > 0) {
      const channels = [0, 1].map((ch) => {
        const samples = new Float32Array(recordedFrames);
        let at = 0;
        for (const block of blocks) {
          samples.set(block[ch]!, at);
          at += block[ch]!.length;
        }
        return samples;
      });
      recordings.push({ title: `REC ${recordings.length + 1}`, channels, rate });
      if (!closed) send({ type: 'recorded', track: trackCount() - 1 });
    }
    blocks = [];
  }

  /** Applies a press (or the end of the tape) and makes the sound follow. */
  function send(event: TransportEvent) {
    if (finishing) return; // the last recording is being saved
    const before = transport;
    transport = nextTransport(before, event, trackCount());

    if (before.mode === 'recording' && transport.mode !== 'recording') stopRecording();
    if (transport.mode === 'recording' && before.mode !== 'recording') void startRecording();

    const turnedOn = before.mode === 'off' && transport.mode !== 'off';
    const retry = event.type === 'play' && failed;
    if (turnedOn || retry || event.type === 'skip' || event.type === 'recorded') {
      // While off there is nothing to load: turning it on does that
      if (transport.mode !== 'off' && (transport !== before || retry)) void load();
    } else if (event.type === 'stop' && before.mode === 'stopped') {
      rewind();
    } else if (event.type === 'play' && before.mode === 'stopped' && duration !== null) {
      if (position >= duration - 0.02) rewind(); // from the end: start over
    }
    sendSpeed();
  }

  return {
    send,

    /** Holds the wheel; returns false when there is nothing to scrub. */
    grab(): boolean {
      if (!loaded || (transport.mode !== 'playing' && transport.mode !== 'stopped')) return false;
      scrubAt = position;
      player?.port.postMessage({ type: 'scrub', position });
      return true;
    },

    /** Turns the held wheel by some degrees. */
    turn(degrees: number) {
      if (scrubAt === null || duration === null) return;
      scrubAt = Math.max(0, Math.min(duration, scrubAt + degrees / DEGREES_PER_SECOND));
      player?.port.postMessage({ type: 'scrub', position: scrubAt });
    },

    /** Lets go of the wheel; a playing track carries on from there. */
    release() {
      if (scrubAt === null) return;
      scrubAt = null;
      player?.port.postMessage({ type: 'scrub', position: null });
    },

    /** Where the volume slider was left, if it was placed before. */
    getVolume: () => volume,

    /** Sets the volume of the TP-7 only, from the height of its slider (0 to 1). */
    setVolume(height: number) {
      volume = Math.max(0, Math.min(1, height));
      if (!output) return;
      // A short glide, so dragging makes no clicks
      output.gain.setTargetAtTime(volumeGain(volume), output.context.currentTime, 0.015);
    },

    /** Call on every frame; returns what to draw. */
    update(): Tp7View {
      const now = performance.now();
      const elapsed = now - lastUpdate;
      lastUpdate = now;
      const fall = Math.exp(-elapsed / VU_FALL_MS);
      levels[0] *= fall;
      levels[1] *= fall;

      const { mode, track } = transport;
      if (recorder) {
        // Count the Sequencer's own steps while it runs, and time while it doesn't
        const { running, stepsPlayed, stepsPerLoop, stepSeconds } = sequencerClock;
        const steps = stepsPlayed - lastSteps;
        lastSteps = stepsPlayed;
        loopsRecorded += (running ? steps : elapsed / 1000 / stepSeconds) / stepsPerLoop;
        angle += (elapsed / 1000) * DEGREES_PER_SECOND;
        if (loopsRecorded >= RECORDING_LOOPS - 1e-6) send({ type: 'stop' });
      }

      const number = (n: number) => String(n).padStart(2, '0');
      let time: number | null;
      let label: string;
      if (mode === 'recording' || mode === 'armed') {
        time = mode === 'armed' ? 0 : recordedFrames / openAudio().ctx.sampleRate;
        label = `${number(trackCount() + 1)} REC ${recordings.length + 1}`;
      } else {
        const title = songs[track]?.title ?? recordings[track - songs.length]?.title;
        // At rest at the start: the length of the track. Otherwise where the tape is.
        time = mode === 'stopped' && position === 0 ? duration : position;
        if (failed) label = 'ERROR';
        else label = title === undefined ? 'EMPTY' : `${number(track + 1)} ${title}`;
      }
      return { mode, time, label, angle, levels };
    },

    /** Stops playing, and keeps what was recorded so far. */
    pause() {
      if (transport.mode !== 'off' && transport.mode !== 'stopped') send({ type: 'stop' });
    },

    close() {
      closed = true;
      recorderId++;
      recorder?.port.postMessage('stop');
      player?.port.postMessage({ type: 'close' });
      player?.disconnect();
      output?.disconnect();
      player = null;
    },
  };
}
