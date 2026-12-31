// Live voice between players: WebRTC audio, one connection per nearby player; Firebase only carries the introductions.
import { Voice } from './voice.js';
import { ICE } from './config.js';
const NEAR = 110, FAR = 150, MAX = 8;
export class Rtc extends Voice {
  constructor(net, on) { super(net); this.on = on; this.pc = new Map(); this.tm = setInterval(() => this.tick(), 600); }
  bind() { this.on.onsignal((f, d) => this.signal(f, d).catch(e => console.warn('voice', e?.message))); }
  async start() {
    if (this.mic || this.wait) return; this.wait = true; try { const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.st = st; this.track = st.getAudioTracks()[0]; this.track.onended = () => this.stop(); this.an = this.meter(this.ac.createMediaStreamSource(st)); this.mic = true; for (const c of this.pc.values()) c.tx?.sender.replaceTrack(this.track).catch(() => { }); this.net.put({ v: true }); this.tick(); } finally { this.wait = false; }
  }
  stop() { if (!this.mic) return; this.mic = false; this.level = 0; this.st?.getTracks().forEach(t => t.stop()); this.an?.src.disconnect(); this.st = this.track = this.an = null; for (const c of this.pc.values()) c.tx?.sender.replaceTrack(null).catch(() => { }); this.net.put({ v: false }); this.onstop?.(); }
  take() { }
  meter(src) { const a = this.ac.createAnalyser(); a.fftSize = 512; src.connect(a); const b = new Float32Array(512); return { src, a, get: () => { a.getFloatTimeDomainData(b); let e = 0; for (const v of b) e += v * v; return Math.sqrt(e / 512); } }; }
  // who is close enough and has something to say or hear
  tick() {
    if (!this.ac || !this.on.id) return; if (this.mic && this.net.r && this.sentTo !== this.net.r) { this.sentTo = this.net.r; this.net.put({ v: true }); } const now = performance.now(), l = [...this.net.cars].filter(([, o]) => o.x !== null && (o.mic || this.mic)).sort((a, b) => a[1].d - b[1].d).slice(0, MAX), ok = new Set(l.map(q => q[0]));
    for (const [id, o] of l) if (o.d < NEAR && !this.pc.has(id) && this.on.id < id) this.make(id, Math.random().toString(36).slice(2), true);
    for (const [id, c] of this.pc) { const o = this.net.cars.get(id), s = c.p.connectionState; if (o && ok.has(id) && o.d < FAR) c.t = now; if (s === 'failed' || s === 'closed' || now - c.t > 8000 || s !== 'connected' && now - c.t0 > 20000) { this.drop(id); continue; } if (c.g && o) { const v = Math.max(0, 1 - Math.max(0, o.d - 8) / (NEAR - 8)); c.g.gain.setTargetAtTime(v * v, this.ac.currentTime, .15); } }
  }
  talk() { if (this.an) this.level = this.an.get(); for (const [id, c] of this.pc) if (c.an) { const o = this.net.cars.get(id); if (o && o.mic && c.an.get() > .012) o.talk = performance.now(); } }
  drop(id) { const c = this.pc.get(id); if (!c) return; this.pc.delete(id); c.p.onicecandidate = c.p.ontrack = null; c.p.close(); c.an?.src.disconnect(); c.g?.disconnect(); if (c.el) c.el.srcObject = null; }
  make(id, k, first) {
    this.drop(id); const p = new RTCPeerConnection({ iceServers: ICE }), c = { p, k, q: [], t: performance.now(), t0: performance.now() }; this.pc.set(id, c); p.onicecandidate = e => e.candidate && this.on.signal(id, { k, c: e.candidate.toJSON() });
    p.ontrack = e => { const s = new MediaStream([e.track]), a = c.el = new Audio(); a.muted = true; a.srcObject = s; a.play?.().catch(() => { }); c.an = this.meter(this.ac.createMediaStreamSource(s)); c.g = this.ac.createGain(); c.g.gain.value = 0; c.an.src.connect(c.g).connect(this.out); this.tick(); }; // the silent element keeps Chrome feeding the stream
    if (first) { c.tx = p.addTransceiver(this.track || 'audio', { direction: 'sendrecv' }); p.createOffer().then(o => p.setLocalDescription(o)).then(() => this.on.signal(id, { k, o: p.localDescription.sdp })).catch(e => { console.warn('voice', e?.message); this.drop(id); }); } return c;
  }
  async signal(id, d) {
    if (!this.ac || !d || typeof d.k !== 'string' || !this.net.cars.has(id)) return; let c = this.pc.get(id);
    if (typeof d.o === 'string') { if (this.on.id < id) return; c = this.make(id, d.k, false); await c.p.setRemoteDescription({ type: 'offer', sdp: d.o }); c.tx = c.p.getTransceivers()[0]; c.tx.direction = 'sendrecv'; await c.tx.sender.replaceTrack(this.track || null); await c.p.setLocalDescription(await c.p.createAnswer()); this.on.signal(id, { k: d.k, a: c.p.localDescription.sdp }); }
    else if (!c || c.k !== d.k) return; else if (typeof d.a === 'string') await c.p.setRemoteDescription({ type: 'answer', sdp: d.a });
    if (d.c) { if (c.p.remoteDescription) await c.p.addIceCandidate(d.c); else c.q.push(d.c); } else for (const x of c.q.splice(0)) await c.p.addIceCandidate(x);
  }
}
