// Hands the microphone's samples to the page in small batches, with the exact audio-clock time of the first one.
registerProcessor('take', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(1024); this.n = 0; this.at = 0; }
  process(inputs) {
    const x = inputs[0]?.[0]; if (!this.n) this.at = currentTime;
    if (x) this.b.set(x, this.n); else this.b.fill(0, this.n, this.n + 128);
    this.n += 128; if (this.n >= 1024) { this.port.postMessage({ at: this.at, d: this.b.slice() }); this.n = 0; }
    return true;
  }
});
