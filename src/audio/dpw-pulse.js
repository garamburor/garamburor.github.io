/**
 * The APC synth's oscillator: a DPW (differentiated parabolic wave) pulse,
 * with a touch of pink noise and a DC blocker. It runs on the audio thread as
 * an AudioWorklet; ApcSynth loads it with `audioWorklet.addModule()`.
 *
 * Moved from the string inside Legacy js/apc.js; only the way to stop it is new. It stays plain
 * JavaScript because it runs outside the page, where browser types don't apply.
 */
/* global AudioWorkletProcessor, registerProcessor, sampleRate */

class DPWPulseProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'f', defaultValue: 17.96, minValue: 4, maxValue: 20000, automationRate: 'k-rate' },
      { name: 'd', defaultValue: 0.99, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    // Any message ends the oscillator, so the browser can release it
    this.stopped = false;
    this.port.onmessage = () => {
      this.stopped = true;
    };
    this.phase = 0;
    this.prevParabola = 0;
    // Added a bit of padding to the buffer length for safe multi-tap lookback
    this.bufferLength = Math.ceil(sampleRate / 8) + 4;
    this.zLine = new Float32Array(this.bufferLength);
    this.writeIndex = 0;
    this.Ts = 1 / sampleRate;

    // DC blocker
    const RC = 1.0 / (2.0 * Math.PI * 12);
    this.alpha = RC / (RC + this.Ts);
    this.x1 = 0;
    this.y1 = 0;

    // Voss-McCartney algorithm variables
    this.pink;
    this.white;
    this.b0 = 0;
    this.b1 = 0;
    this.b2 = 0;
    this.b3 = 0;
    this.b4 = 0;
    this.b5 = 0;
    this.b6 = 0;
  }

  /**
   * Reads from the circular buffer using 3rd-order Lagrange (Cubic) Interpolation
   * to significantly reduce interpolation artifacts.
   */
  readCubic(delaySamples) {
    let readPos = this.writeIndex - delaySamples;

    // Get base sample
    let idx1 = Math.floor(readPos);
    let eta = readPos - idx1; // Fractional remainder

    // Get the 4 points centered around the fractional position
    let idx0 = idx1 - 1;
    let idx2 = idx1 + 1;
    let idx3 = idx1 + 2;

    // Wrap indices
    idx0 = ((idx0 % this.bufferLength) + this.bufferLength) % this.bufferLength;
    idx1 = ((idx1 % this.bufferLength) + this.bufferLength) % this.bufferLength;
    idx2 = ((idx2 % this.bufferLength) + this.bufferLength) % this.bufferLength;
    idx3 = ((idx3 % this.bufferLength) + this.bufferLength) % this.bufferLength;

    // Get samples
    const s0 = this.zLine[idx0];
    const s1 = this.zLine[idx1];
    const s2 = this.zLine[idx2];
    const s3 = this.zLine[idx3];

    // 3rd-order Lagrange interpolation formula
    const c0 = s1;
    const c1 = s2 - (1.0 / 3.0) * s0 - 0.5 * s1 - (1.0 / 6.0) * s3;
    const c2 = 0.5 * (s0 + s2) - s1;
    const c3 = (1.0 / 6.0) * (s3 - s0) + 0.5 * (s1 - s2);

    return c0 + eta * (c1 + eta * (c2 + eta * c3));
  }

  process(inputs, outputs, parameters) {
    const output = outputs[0];
    if (!output || output.length === 0) return true;

    const freqParam = parameters.f;
    const dutyParam = parameters.d;
    const sampleCount = output[0].length;
    const monoBuffer = new Float32Array(sampleCount);

    for (let i = 0; i < sampleCount; i++) {
      const freq = freqParam.length > 1 ? freqParam[i] : freqParam[0];
      const duty = dutyParam.length > 1 ? dutyParam[i] : dutyParam[0];

      // DPW Saw
      let x = 2 * this.phase - 1;
      let parabola = x * x;
      let saw = parabola - this.prevParabola;
      this.prevParabola = parabola;
      saw *= (sampleRate * 0.25) / freq;

      // Write the current sample into the delay line
      this.zLine[this.writeIndex] = saw;

      // Calculate delay in samples
      let delaySamples = (duty * sampleRate) / freq;

      // Read interpolated delay line
      let delayedSaw = this.readCubic(delaySamples);

      /* Pink Noise for mojo */
      this.white = Math.random() * 2 - 1; // Standard white noise
      // Pink noise filters
      this.b0 = 0.99886 * this.b0 + this.white * 0.0555179;
      this.b1 = 0.99332 * this.b1 + this.white * 0.0750759;
      this.b2 = 0.969 * this.b2 + this.white * 0.153852;
      this.b3 = 0.8665 * this.b3 + this.white * 0.3104856;
      this.b4 = 0.55 * this.b4 + this.white * 0.5329522;
      this.b5 = -0.7616 * this.b5 - this.white * 0.016898;

      // Combine filters
      this.pink = this.b0 + this.b1 + this.b2 + this.b3;
      this.pink += this.b4 + this.b5 + this.b6 + this.white * 0.5362;
      this.b6 = this.white * 0.115926;

      /* DC Blocker */
      x = (saw - delayedSaw) * 0.2 + this.pink * 1e-3;
      monoBuffer[i] = this.alpha * (this.y1 + x - this.x1);
      this.x1 = x;
      this.y1 = monoBuffer[i];

      // Advance phasor
      this.phase += freq * this.Ts;
      if (this.phase >= 1) this.phase -= 1;
      // Advance circular buffer
      this.writeIndex++;
      if (this.writeIndex >= this.bufferLength) this.writeIndex = 0;
    }

    for (let ch = 0; ch < output.length; ch++) {
      output[ch].set(monoBuffer);
    }

    return !this.stopped;
  }
}

registerProcessor('dpw-pulse', DPWPulseProcessor);
