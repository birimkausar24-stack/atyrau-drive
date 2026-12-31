// Microphone samples, resampled off the main thread so that a busy picture does not break the voice.
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.r = sampleRate / o.processorOptions.rate; this.N = o.processorOptions.n; this.b = new Float32Array(this.N); this.n = 0; this.p = 0; }
  process(i) { const d = i[0]?.[0]; if (!d) return true; while (this.p < d.length - 1) { const k = this.p | 0, u = this.p - k; this.b[this.n++] = d[k] + (d[k + 1] - d[k]) * u; this.p += this.r; if (this.n === this.N) { this.port.postMessage(this.b.slice()); this.n = 0; } } this.p = Math.max(0, this.p - d.length); return true; }
});
