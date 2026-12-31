// Live voice between players: WebRTC audio, one connection per nearby player; Firebase only carries the introductions.
// Where a direct connection is impossible (many mobile networks), the listener asks the speaker to send small packets through Firebase instead.
import { Voice, encode } from './voice.js';
import { ICE } from './config.js';
const NEAR = 160, FAR = 200, MAX = 8, SLOW = 5000;
export class Rtc extends Voice {
  constructor(net, on) { super(net); this.on = on; this.pc = new Map(); this.h = new Map(); this.asked = new Map(); this.pk = []; this.tm = setInterval(() => this.tick(), 600); }
  bind() { this.on.onsignal((f, d) => this.signal(f, d).catch(e => console.warn('voice', e?.message))); }
  async start() {
    if (this.mic || this.wait) return; this.wait = true; try { const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.st = st; this.track = st.getAudioTracks()[0]; this.track.onended = () => this.stop(); this.an = this.meter(this.ac.createMediaStreamSource(st)); this.mic = true; for (const c of this.pc.values()) c.tx?.sender.replaceTrack(this.track).catch(() => { }); this.net.put({ v: true }); this.ac.resume?.(); this.tick(); } finally { this.wait = false; }
  }
  stop() { if (!this.mic) return; this.mic = false; this.level = 0; this.uncapture(); this.pk = []; this.st?.getTracks().forEach(t => t.stop()); this.an?.src.disconnect(); this.st = this.track = this.an = null; for (const c of this.pc.values()) c.tx?.sender.replaceTrack(null).catch(() => { }); this.net.put({ v: false }); this.onstop?.(); }
  take() { }
  // friends and everybody in a password server hear each other at any distance; strangers in the shared city only nearby
  far(id) { return !!this.net.code || !!this.on.friends?.has(id); }
  dist(id, o) { return this.far(id) ? Math.min(o.d || 0, 60) : o.d; }
  gain(id, o) { const v = Math.max(0, 1 - Math.max(0, this.dist(id, o) - 12) / (NEAR - 12)); return this.far(id) ? Math.max(.7, v) : v; }
  // is the direct sound really arriving? Counts bytes, and compares the loudness written in the packets with what we can play
  async check(c) {
    if (c.busy || c.p.connectionState !== 'connected') return; c.busy = true; try { let n = 0; (await c.p.getStats()).forEach(r => { if (r.type === 'inbound-rtp' && (r.kind || r.mediaType) === 'audio') { n += r.bytesReceived || 0; } });
      if (n > (c.n || 0)) c.good = performance.now(); if (this.ac.state === 'running') { if ((c.peak || 0) > .0008) c.dumb = 0; else if (c.lv > .01) c.dumb = (c.dumb || 0) + 1; } c.n = n; c.peak = c.lv = 0; } catch { } finally { c.busy = false; }
  }
  heard(id, now) { const c = this.pc.get(id); return !!c && !!c.g && c.p.connectionState === 'connected' && now - (c.good || 0) < 2500 && !(c.dumb >= 4); }
  // listener side: ask for packets when nothing arrives directly; speaker side: record packets only while somebody asks
  relay(now) {
    for (const id of this.h.keys()) if (!this.net.cars.get(id)?.mic) this.h.delete(id);
    for (const [id, o] of this.net.cars) { if (!o.mic || o.x === null || this.dist(id, o) > NEAR) continue; let h = this.h.get(id); if (!h) this.h.set(id, h = { t: now, at: -1e9, on: false }); if (this.heard(id, now)) { h.t = now; if (h.on) { h.on = false; this.on.signal(id, { k: 'ask', r: 0 }); } } else if (now - h.t > SLOW && now - h.at > 8000) { h.on = true; h.at = now; this.on.signal(id, { k: 'ask', r: 1 }); } }
    for (const [id, t] of this.asked) if (now - t > 20000 || !this.net.cars.has(id)) this.asked.delete(id);
    const need = this.mic && this.asked.size > 0; if (need && !this.pr && !this.cap) { this.cap = true; this.capture(this.st).catch(e => console.warn('voice', e?.message)).finally(() => { this.cap = false; if (!this.mic) this.uncapture(); }); } else if (!need && this.pr) { this.uncapture(); this.pk = []; }
  }
  push(b) { let e = 0; for (const v of b) e += v * v; if (Math.sqrt(e / b.length) > .008) this.hang = 6; if (this.hang-- > 0) this.pk.push(encode(b)); else if (!this.pk.length) return; if (this.pk.length < 3 && this.hang > 0) return; this.seq += this.pk.length; const a = [this.seq, ...this.pk]; this.pk = []; for (const id of this.asked.keys()) this.on.signal(id, { k: 'pcm', a }); }
  meter(src) { const a = this.ac.createAnalyser(); a.fftSize = 512; src.connect(a); const b = new Float32Array(512); return { src, a, get: () => { a.getFloatTimeDomainData(b); let e = 0; for (const v of b) e += v * v; return Math.sqrt(e / 512); } }; }
  // who is close enough and has something to say or hear
  tick() {
    if (!this.ac || !this.on.id) return; this.relay(performance.now()); if (this.mic && this.net.r && this.sentTo !== this.net.r) { this.sentTo = this.net.r; this.net.put({ v: true }); } const now = performance.now(), l = [...this.net.cars].filter(([, o]) => o.x !== null && (o.mic || this.mic)).sort((a, b) => this.dist(...a) - this.dist(...b)).slice(0, MAX), ok = new Set(l.map(q => q[0]));
    for (const [id, o] of l) if (this.dist(id, o) < NEAR && !this.pc.has(id) && this.on.id < id) this.make(id, Math.random().toString(36).slice(2), true);
    for (const [id, c] of this.pc) { const o = this.net.cars.get(id), s = c.p.connectionState; if (o && ok.has(id) && this.dist(id, o) < FAR) c.t = now; this.check(c); if (s === 'failed' || s === 'closed' || now - c.t > 8000 || s !== 'connected' && now - c.t0 > 20000) { this.drop(id); continue; } if (c.g && o) { c.g.gain.setTargetAtTime(this.h.get(id)?.on ? 0 : this.gain(id, o), this.ac.currentTime, .15); } }
  }
  talk() { if (this.an) this.level = this.an.get(); for (const [id, c] of this.pc) if (c.an) { const o = this.net.cars.get(id); const l = c.an.get(); c.peak = Math.max(c.peak || 0, l); c.lv = Math.max(c.lv || 0, c.rx?.getSynchronizationSources?.()[0]?.audioLevel || 0); if (o && o.mic && l > .012) o.talk = performance.now(); } }
  drop(id) { const c = this.pc.get(id); if (!c) return; this.pc.delete(id); c.p.onicecandidate = c.p.ontrack = null; c.p.close(); c.an?.src.disconnect(); c.g?.disconnect(); if (c.el) c.el.srcObject = null; }
  make(id, k, first) {
    this.drop(id); const p = new RTCPeerConnection({ iceServers: ICE }), c = { p, k, q: [], t: performance.now(), t0: performance.now() }; this.pc.set(id, c); p.onicecandidate = e => e.candidate && this.on.signal(id, { k, c: e.candidate.toJSON() });
    p.ontrack = e => { c.rx = e.receiver; const s = new MediaStream([e.track]), a = c.el = new Audio(); a.muted = true; a.srcObject = s; a.play?.().catch(() => { }); c.an = this.meter(this.ac.createMediaStreamSource(s)); c.g = this.ac.createGain(); c.g.gain.value = 0; c.an.src.connect(c.g).connect(this.out); this.tick(); }; // the silent element keeps Chrome feeding the stream
    if (first) { c.tx = p.addTransceiver(this.track || 'audio', { direction: 'sendrecv' }); p.createOffer().then(o => p.setLocalDescription(o)).then(() => this.on.signal(id, { k, o: p.localDescription.sdp })).catch(e => { console.warn('voice', e?.message); this.drop(id); }); } return c;
  }
  async signal(id, d) {
    if (!this.ac || !d || typeof d.k !== 'string' || !this.net.cars.has(id)) return; let c = this.pc.get(id);
    if (d.k === 'ask') { if (d.r) this.asked.set(id, performance.now()); else this.asked.delete(id); return this.relay(performance.now()); } if (d.k === 'pcm') { const o = this.net.cars.get(id); if (this.h.get(id)?.on) super.take(o, d.a, 0, this.gain(id, o), .4); return; }
    if (typeof d.o === 'string') { if (this.on.id < id) return; c = this.make(id, d.k, false); await c.p.setRemoteDescription({ type: 'offer', sdp: d.o }); c.tx = c.p.getTransceivers()[0]; c.tx.direction = 'sendrecv'; await c.tx.sender.replaceTrack(this.track || null); await c.p.setLocalDescription(await c.p.createAnswer()); this.on.signal(id, { k: d.k, a: c.p.localDescription.sdp }); }
    else if (!c || c.k !== d.k) return; else if (typeof d.a === 'string') await c.p.setRemoteDescription({ type: 'answer', sdp: d.a });
    if (d.c) { if (c.p.remoteDescription) await c.p.addIceCandidate(d.c); else c.q.push(d.c); } else for (const x of c.q.splice(0)) await c.p.addIceCandidate(x);
  }
}
