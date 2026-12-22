/**
 * The TP-7's recorder: sends everything it hears to the page in small blocks,
 * from the moment it is created until it receives any message. Its last
 * message has `done: true`.
 */
/* global AudioWorkletProcessor, registerProcessor */

const BLOCK = 1024;

class Tp7Recorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.stopping = false;
    this.done = false;
    this.start();
    this.port.onmessage = () => {
      this.stopping = true;
    };
  }

  start() {
    this.block = [new Float32Array(BLOCK), new Float32Array(BLOCK)];
    this.filled = 0;
  }

  send(done) {
    const channels = this.block.map((samples) => samples.slice(0, this.filled));
    this.port.postMessage(
      { channels, done },
      channels.map((samples) => samples.buffer),
    );
    this.start();
  }

  process(inputs) {
    if (this.stopping) {
      // Browsers may keep calling until the page disconnects it
      if (!this.done) this.send(true);
      this.done = true;
      return false;
    }
    const input = inputs[0];
    // Nothing connected or playing counts as silence
    const frames = input[0]?.length ?? 128;
    if (this.filled + frames > BLOCK) this.send(false);
    for (let ch = 0; ch < 2; ch++) {
      const samples = input[ch] ?? input[0];
      if (samples) this.block[ch].set(samples, this.filled);
    }
    this.filled += frames;
    return true;
  }
}

registerProcessor('tp7-recorder', Tp7Recorder);
