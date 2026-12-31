// People: Microsoft Rocketbox avatars and motion (MIT), prepared by tools/people.
import * as T from './lib/three.module.min.js';
import { tex } from './gfx.js';
import { MeshoptDecoder as D } from './lib/meshopt_js.js';
// what the player can wear: five looks for a man, five for a woman
export const LOOKS = { m: ['m1', 'm2', 'm3', 'm4', 'm5'], f: ['f1', 'f2', 'f3', 'f4', 'f5'] }, ALL = [...LOOKS.m, ...LOOKS.f], CROWD = [...ALL, 'p1', 'p2', 'p3', 'p4'];
const J = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }, B64 = s => { const t = atob(s), o = new Uint8Array(t.length); for (let i = 0; i < o.length; i++) o[i] = t.charCodeAt(i); return o; };
let M = null; const motion = () => M ||= J('people/motion.json').then(m => { for (const c of Object.values(m.clips)) c.q = new Int16Array(B64(c.q).buffer); return m; }).catch(e => { M = null; throw e; });
const files = new Map(); function body(id) {
  if (files.has(id)) return files.get(id); const p = (async () => {
    const [j, m, im] = await Promise.all([J(`people/${id}.json`), motion(), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `people/${id}.webp`; })]);
    const v = new ArrayBuffer(j.nv * 24), ix = (s, n) => { const o = new Uint8Array(n * 4); D.decodeIndexBuffer(o, n, 4, B64(s)); return new T.BufferAttribute(new Uint32Array(o.buffer), 1); }; D.decodeVertexBuffer(new Uint8Array(v), j.nv, 24, B64(j.v));
    const n = j.nv, g = new T.BufferGeometry(), s16 = new Int16Array(v), u16 = new Uint16Array(v), s8 = new Int8Array(v), u8 = new Uint8Array(v), P = new Float32Array(n * 3), pick = (A, src, st, of, c) => { const o = new A(n * c); for (let k = 0; k < n; k++) for (let q = 0; q < c; q++) o[k * c + q] = src[k * st + of + q]; return o; };
    for (let k = 0; k < n; k++) for (let q = 0; q < 3; q++) P[k * 3 + q] = s16[k * 12 + q] / 16000; g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(pick(Int8Array, s8, 24, 8, 4), 4, true)); g.setAttribute('uv', new T.BufferAttribute(pick(Uint16Array, u16, 12, 6, 2), 2, true)); g.setAttribute('skinIndex', new T.BufferAttribute(pick(Uint8Array, u8, 24, 16, 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(pick(Uint8Array, u8, 24, 20, 4), 4, true));
    const l = g.clone(); g.setIndex(ix(j.i, j.ni)); l.setIndex(ix(j.l, j.nl)); g.boundingSphere = l.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.6);
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); const t = tex(c); t.flipY = false; t.anisotropy = 4; const mat = new T.MeshStandardMaterial({ map: t, alphaTest: .5, side: 2, roughness: .74, envMapIntensity: .9 });
    const inv = [], off = [], w = j.bind.map(b => new T.Matrix4().compose(new T.Vector3(...b), new T.Quaternion(...b.slice(3)), new T.Vector3(1, 1, 1))); w.forEach((x, i) => { inv.push(x.clone().invert()); off.push(new T.Vector3().setFromMatrixPosition(i ? w[j.par[i]].clone().invert().multiply(x) : x)); });
    return { id, g, l, mat, inv, off, par: j.par, sex: j.g, h: j.h, m, hip: j.bind[0][1] };
  })(); files.set(id, p); p.catch(() => files.delete(id)); return p;
}
export { body };
const qa = new T.Quaternion(), qb = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), v4 = new T.Vector3(), v5 = new T.Vector3(), get = (c, f, b, o) => { const i = (f * 23 + b) * 4, q = c.q; return o.set(q[i] / 32767, q[i + 1] / 32767, q[i + 2] / 32767, q[i + 3] / 32767); };
export class Person {
  constructor(id, low = false) { this.id = id; this.g = new T.Group(); this.low = low; this.ph = Math.random(); this.t = Math.random() * 5; this.k = { idle: 1, walk: 0, run: 0, sit: 0, phone: 0 }; this.act = 'idle'; this.ready = body(id).then(b => { if (!this.gone) this.make(b); return this; }); this.ready.catch(e => console.warn('person', e?.message || id)); }
  make(b) { this.b = b; this.bones = b.off.map((o, i) => { const n = new T.Bone(); n.position.copy(o); if (i) this.bones0[b.par[i]].add(n); else this.bones0 = []; this.bones0[i] = n; return n; }); const m = this.m = new T.SkinnedMesh(this.low ? b.l : b.g, b.mat); m.castShadow = !this.low; m.receiveShadow = true; m.frustumCulled = true; m.add(this.bones[0]); m.bind(new T.Skeleton(this.bones, b.inv), new T.Matrix4()); this.g.add(m); this.pose(); }
  lod(low) { if (low === this.low) return; this.low = low; if (this.m) { this.m.geometry = low ? this.b.l : this.b.g; this.m.castShadow = !low; } }
  // v: walking speed in m/s; act: idle, sit or phone
  tick(dt, v = 0, act = 'idle') {
    if (!this.b) return; const K = this.k, C = this.b.m.clips, s = this.b.sex, w = C[s + 'walk'], r = C[s + 'run'], mv = v > .15, run = Math.max(0, Math.min(1, (v - 1.9) / 1.3)), want = { idle: 0, walk: 0, run: 0, sit: 0, phone: 0 };
    if (act === 'sit') want.sit = 1; else if (mv) { want.walk = 1 - run; want.run = run; } else want[act === 'phone' ? 'phone' : 'idle'] = 1; const e = 1 - Math.exp(-dt * (act === 'sit' ? 6 : 9)); for (const k in K) K[k] += (want[k] - K[k]) * e;
    if (mv) { const len = (1 - run) * w.speed * (w.n - 1) / w.fps + run * r.speed * (r.n - 1) / r.fps; this.ph = (this.ph + v * dt / len) % 1; } this.t += dt; this.pose(); this.over(dt, v);
  }
  // gestures on top of the clips: wave, punches, aiming, looking at somebody (yaw relative to the body), leaning into a sprint
  play(n) { this.ges = { n, t: 0 }; }
  over(dt, v) {
    const G = this.ges; this.aw = (this.aw || 0) + ((this.aim ? 1 : 0) - (this.aw || 0)) * (1 - Math.exp(-dt * 13)); this.kick = Math.max(0, (this.kick || 0) - dt * 7); const lk = Math.abs(this.look || 0) < 1.9 ? Math.max(-1.05, Math.min(1.05, this.look || 0)) : 0; this.hy = (this.hy || 0) + (lk - (this.hy || 0)) * (1 - Math.exp(-dt * 6)); const ln = Math.max(0, Math.min(1, (v - 5) / 2)); this.ln = (this.ln || 0) + (ln - (this.ln || 0)) * (1 - Math.exp(-dt * 6));
    if (this.ln > .02) this.turn(2, X, .20 * this.ln); if (Math.abs(this.hy) > .02) { this.turn(5, Y, this.hy * .4); this.turn(6, Y, this.hy * .6); } const hand = (ch, x, y, z, w) => { this.g.updateWorldMatrix(true, true); const h = this.g.worldToLocal(v4.setFromMatrixPosition(this.bones[ch[2]].matrixWorld)); this.reach(ch, h.lerp(v5.set(x, y, z), w).clone()); }, RA = [12, 13, 14], LA = [8, 9, 10], s = this.b.h / 1.78 || 1;
    if (this.aw > .03) { const k = this.kick * .07; this.turn(3, Y, -.12 * this.aw); hand(RA, -.05 * s, (1.45 + k * .8) * s, (.56 - k) * s, this.aw); hand(LA, .02 * s, (1.42 + k * .8) * s, (.50 - k) * s, this.aw); this.g.updateWorldMatrix(true, true); this.hand = this.g.worldToLocal((this.hand || new T.Vector3()).setFromMatrixPosition(this.bones[14].matrixWorld)); }
    if (!G) return; G.t += dt; if (G.n === 'wave') { const w = Math.min(1, G.t * 4, (2 - G.t) * 4); if (G.t > 2) { this.ges = null; return; } hand(RA, (-.40 + Math.sin(G.t * 11) * .13) * s, 1.80 * s, .20 * s, Math.max(0, w)); }
    else { const R = G.n === 'punchR', u = G.t / .42; if (u > 1) { this.ges = null; return; } const w = Math.sin(Math.min(1, u * 1.25) * Math.PI) ** .7 || 0, q = R ? 1 : -1; this.turn(3, Y, q * .42 * w); hand(R ? RA : LA, 0, 1.44 * s, .70 * s, w); hand(R ? LA : RA, q * .15 * s, 1.36 * s, .30 * s, w * .8); }
  }
  pose() { // blend of the active clips
    const K = this.k, C = this.b.m.clips, s = this.b.sex, L = []; for (const n in K) if (K[n] > .02) { const c = C[s + n], f = n === 'walk' || n === 'run' ? this.ph * (c.n - 1) : (() => { const q = this.t * c.fps % (2 * c.n - 2); return q < c.n - 1 ? q : 2 * c.n - 2 - q; })(); L.push([c, Math.min(c.n - 2, f | 0), f - Math.min(c.n - 2, f | 0), K[n]]); }
    for (let b = 0; b < 23; b++) { const o = this.bones[b].quaternion; let sum = 0; for (const [c, f, u, k] of L) { get(c, f, b, qa); get(c, f + 1, b, qb); if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w); qa.set(qa.x + (qb.x - qa.x) * u, qa.y + (qb.y - qa.y) * u, qa.z + (qb.z - qa.z) * u, qa.w + (qb.w - qa.w) * u).normalize(); sum += k; if (sum === k) o.copy(qa); else o.slerp(qa, k / sum); } }
    let y = 0, z = 0; for (const [c, f, u, k] of L) { y += (c.y[f] + (c.y[f + 1] - c.y[f]) * u) * k; z += k; } const st = C[s + 'idle'].y[0]; this.bones[0].position.y = y / z * this.b.hip / st;
  }
  turn(i, axis, a) { const b = this.bones[i], p = b.parent; p.updateWorldMatrix(true, false); this.g.getWorldQuaternion(qa); p.getWorldQuaternion(qb); v1.copy(axis).applyQuaternion(qa).applyQuaternion(qb.invert()).normalize(); b.quaternion.premultiply(qa.setFromAxisAngle(v1, a)); }
  reach(chain, target) { // hand to a point given in the space of the group
    const [up, lo, hand] = chain; this.g.updateWorldMatrix(true, true); const t = this.g.localToWorld(v3.copy(target)).clone(); for (let k = 0; k < 7; k++) for (const j of [lo, up]) { const b = this.bones[j]; this.bones[up].updateWorldMatrix(false, true); const o = v1.setFromMatrixPosition(b.matrixWorld), h = v2.setFromMatrixPosition(this.bones[hand].matrixWorld).sub(o).normalize(), d = t.clone().sub(o).normalize(); qa.setFromUnitVectors(h, d); b.parent.getWorldQuaternion(qb); const q = qb.clone().invert().multiply(qa).multiply(qb); b.quaternion.premultiply(q); }
  }
  drive(dt, st, wheel) { // seated, hands on the wheel; wheel = {x, y, z, r, tilt} in the space of the group
    if (!this.b) return; this.k = { idle: 0, walk: 0, run: 0, sit: 1, phone: 0 }; this.t += dt * .4; this.pose(); for (const i of [16, 20]) this.turn(i, X, -.75); for (const i of [15, 19]) this.turn(i, X, -.12); const c = Math.cos(wheel.tilt), s = Math.sin(wheel.tilt); for (const [ch, k] of [[[8, 9, 10], 1], [[12, 13, 14], -1]]) { const a = -st * 2.2 + (k > 0 ? .25 : Math.PI - .25), u = Math.cos(a) * wheel.r, w = Math.sin(a) * wheel.r; this.reach(ch, v2.set(wheel.x + u, wheel.y + w * c + .02, wheel.z + w * s - .075).clone()); }
  }
  dispose() { this.gone = true; this.m?.skeleton.dispose(); this.g.removeFromParent(); }
}
