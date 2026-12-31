// Voice over the same room as the cars: small ADPCM packets in the presence object, so it needs no other server.
const ST = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], IX = [-1, -1, -1, -1, 2, 4, 6, 8], cl = (v, a, b) => v < a ? a : v > b ? b : v;
export const RATE = 11025, N = 1102;
export function encode(f) { // Float32 -> base64; every packet starts with its own state
  let p = cl(Math.round(f[0] * 32767), -32768, 32767), i = 30; const o = new Uint8Array(3 + (f.length >> 1)); o[0] = p & 255; o[1] = p >> 8 & 255; o[2] = i; for (let k = 0; k < f.length - 1; k += 2) { let b = 0; for (let h = 0; h < 2; h++) { const s = cl(Math.round(f[k + h] * 32767), -32768, 32767); let d = s - p, c = 0, st = ST[i], v = st >> 3; if (d < 0) { c = 8; d = -d; } if (d >= st) { c |= 4; d -= st; v += st; } if (d >= st >> 1) { c |= 2; d -= st >> 1; v += st >> 1; } if (d >= st >> 2) { c |= 1; v += st >> 2; } p = cl(c & 8 ? p - v : p + v, -32768, 32767); i = cl(i + IX[c & 7], 0, 88); b |= c << h * 4; } o[3 + (k >> 1)] = b; }
  let s = ''; for (const x of o) s += String.fromCharCode(x); return btoa(s);
}
export function decode(s) { let t; try { t = atob(s); } catch { return null; } const n = t.length; if (n < 8 || n > 700) return null; let p = t.charCodeAt(0) | t.charCodeAt(1) << 8; if (p > 32767) p -= 65536; let i = cl(t.charCodeAt(2), 0, 88); const f = new Float32Array((n - 3) * 2); for (let k = 3; k < n; k++) { const b = t.charCodeAt(k); for (let h = 0; h < 2; h++) { const c = b >> h * 4 & 15, st = ST[i]; let v = st >> 3; if (c & 4) v += st; if (c & 2) v += st >> 1; if (c & 1) v += st >> 2; p = cl(c & 8 ? p - v : p + v, -32768, 32767); i = cl(i + IX[c & 7], 0, 88); f[(k - 3) * 2 + h] = p / 32768; } } return f; }
export class Voice {
  constructor(net) { this.net = net; this.mic = false; this.hear = true; this.ring = []; this.seq = 0; this.level = 0; this.hang = 0; this.vol = 1; }
  init(ac) { this.ac = ac; this.out = ac.createGain(); this.out.gain.value = this.hear ? this.vol : 0; const c = ac.createDynamicsCompressor(); this.out.connect(c).connect(ac.destination); }
  listen(on) { this.hear = on; if (this.out) this.out.gain.setTargetAtTime(on ? this.vol : 0, this.ac.currentTime, .03); }
  loud(v) { this.vol = v; this.listen(this.hear); }
  async start() { // call from a click; throws when the microphone is refused
    if (this.mic || this.wait) return; this.wait = true; try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.st = st; await this.capture(st); st.getAudioTracks()[0].onended = () => this.stop(); this.mic = true;
    } finally { this.wait = false; }
  }
  async capture(st) { // microphone -> small packets for push()
      const ac = this.ac, src = this.src = ac.createMediaStreamSource(st), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4600; const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110; const z = ac.createGain(); z.gain.value = 0; src.connect(hp).connect(lp); z.connect(ac.destination); let pr;
      try { await ac.audioWorklet.addModule('mic.js'); pr = new AudioWorkletNode(ac, 'mic', { numberOfOutputs: 1, processorOptions: { rate: RATE, n: N } }); pr.port.onmessage = e => this.pr && this.push(e.data); }
      catch { pr = ac.createScriptProcessor(2048, 1, 1); let buf = new Float32Array(N), n = 0, pos = 0; const r = ac.sampleRate / RATE; pr.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); while (pos < d.length - 1) { const i = pos | 0, u = pos - i; buf[n++] = d[i] + (d[i + 1] - d[i]) * u; pos += r; if (n === N) { this.push(buf); n = 0; } } pos = Math.max(0, pos - d.length); }; }
      this.pr = pr; lp.connect(pr).connect(z);
  }
  uncapture() { this.src?.disconnect(); if (this.pr) { if (this.pr.port) this.pr.port.onmessage = null; else this.pr.onaudioprocess = null; this.pr.disconnect(); } this.src = this.pr = null; this.ring = []; }
  stop() { this.mic = false; this.level = 0; this.st?.getTracks().forEach(t => t.stop()); this.uncapture(); this.st = null; this.net.put({ a: null }); this.onstop?.(); }
  push(b) { let e = 0; for (const v of b) e += v * v; e = Math.sqrt(e / b.length); this.level = e; if (e > .012) this.hang = 5; if (this.hang-- <= 0) { if (this.ring.length) { this.ring = []; this.net.put({ a: null }); } return; } this.seq++; this.ring.push(encode(b)); if (this.ring.length > 3) this.ring.shift(); this.net.put({ a: [this.seq, ...this.ring] }); }
  // o: a remote player; a: what they last sent
  take(o, a, dist, gain, lag = .16) { if (!this.ac || !Array.isArray(a) || typeof a[0] !== 'number' || a.length > 4) return; const q = a[0], n = a.length - 1; if (o.vq === undefined || q < o.vq - 20) o.vq = q - 1; if (q <= o.vq) return; const from = Math.max(o.vq + 1, q - n + 1); o.vq = q; if (!this.hear) return; const ac = this.ac; if (!o.vg) { o.vg = ac.createGain(); o.vg.connect(this.out); } o.vg.gain.setTargetAtTime(gain ?? (dist < 30 ? 1 : Math.max(.4, 1 - (dist - 30) / 300)), ac.currentTime, .05);
    for (let s = from; s <= q; s++) { const p = a[n - (q - s)]; if (typeof p !== 'string') continue; const f = decode(p); if (!f) continue; const b = ac.createBuffer(1, f.length, RATE); b.copyToChannel(f, 0); const x = ac.createBufferSource(); x.buffer = b; x.connect(o.vg); const now = ac.currentTime; if (!o.vt || o.vt < now + .02) o.vt = now + lag; if (o.vt > now + lag + .8) continue; x.start(o.vt); o.vt += b.duration; } o.talk = performance.now(); }
}
