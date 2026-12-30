// Runs next to the sound card: turns the microphone into 16 000 numbers a second and passes them on to hear.js, 20 thousandths of a second at a time.
class Mic extends AudioWorkletProcessor {
  constructor() { super(); this.to = null; this.port.onmessage = e => { this.to = e.data.port; }; const n = this.n = 2 * Math.round(sampleRate / 3200) + 1, c = 4300 / sampleRate, m = (n - 1) / 2; this.h = new Float32Array(n); let s = 0; for (let i = 0; i < n; i++) { const x = i - m, w = .54 - .46 * Math.cos(2 * Math.PI * i / (n - 1)); s += this.h[i] = (x ? Math.sin(2 * Math.PI * c * x) / (Math.PI * x) : 2 * c) * w; } for (let i = 0; i < n; i++) this.h[i] /= s; this.r = new Float32Array(4096); this.w = 0; this.at = n; this.step = sampleRate / 16000; this.o = new Int16Array(320); this.k = 0; }
  process(inputs) {
    const x = inputs[0] && inputs[0][0]; if (!x || !this.to) return true; const r = this.r, M = 4095; for (let i = 0; i < x.length; i++) r[(this.w + i) & M] = x[i]; this.w += x.length;
    while (this.at < this.w) { const e = Math.floor(this.at); let s = 0; for (let i = 0; i < this.n; i++) s += r[(e - i) & M] * this.h[i]; this.o[this.k++] = Math.max(-32768, Math.min(32767, s * 32767)); if (this.k === 320) { this.to.postMessage(this.o, [this.o.buffer]); this.o = new Int16Array(320); this.k = 0; } this.at += this.step; } if (this.w > 1e8) { this.w -= 4096 * 24000; this.at -= 4096 * 24000; } return true; }
}
registerProcessor('mic', Mic);
