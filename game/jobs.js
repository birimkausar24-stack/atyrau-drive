// Work: every job is a list of stops. A stop is reached by car or on foot; doors are found when the player is near.
import { Person } from './people.js';
import { PLACES } from './places.js';
export const JOBS = [
  { id: 'taxi', c: '#f0b51e', pay: 1500, per: 2.5, i: '<path d="M4 16v-3.500l2-5h12l2 5V16zM6 16v2.500M18 16v2.500M9.500 7.500V4.500h5v3"/>' }, { id: 'food', c: '#e0532f', pay: 2200, per: 2.2, i: '<path d="M4 11h16a8 8 0 0 1-16 0zM3 20h18M9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4"/>' }, { id: 'post', c: '#2f7fb8', pay: 3600, per: 1.6, i: '<path d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9"/>' }, { id: 'med', c: '#d42f4a', pay: 4200, per: 3, fast: 1, i: '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>' },
  { id: 'shift', c: '#3f6f52', pay: 5200, per: 1.8, i: '<path d="M4 17a8 8 0 0 1 16 0zM2 17h20M10 9V6h4v3"/>' }, { id: 'clean', c: '#4a9a5a', pay: 3000, per: 0, i: '<path d="M14 3l-4 9M7 12h7l2 9H4z"/>' }, { id: 'shop', c: '#7d4bc9', pay: 3200, per: 0, i: '<path d="M4 9h16l-1 11H5zM8 9a4 4 0 0 1 8 0"/>' }];
export class Jobs {
  // g: { W, city, scene, P, V, mode, li, L, setGoal, clear, pay, toast, say }
  constructor(g) { this.g = g; this.j = null; this.pp = []; }
  spot(x, z, a, b) { const { W } = this.g; for (let k = 0; k < 80; k++) { const r = a + Math.random() * (b - a), t = Math.random() * 6.28, q = W.near(x + Math.cos(t) * r, z + Math.sin(t) * r, 120, 4, true); if (!q || q.e.name < 0 || q.e.deck || Math.hypot(q.x - x, q.z - z) < a * .8) continue; const f = q.e.one || Math.random() < .5 ? 1 : -1, o = W.off(q.e), s = q.e.w / 2 + 1.5; return { x: q.x - q.dz * o * f, z: q.z + q.dx * o * f, wx: q.x - q.dz * s * f, wz: q.z + q.dx * s * f, r: Math.atan2(q.dz * f, -q.dx * f), name: W.names[q.e.name][this.g.li()] }; } }
  place(id) { const p = PLACES.find(p => p[0] === id), q = this.g.W.near(p.x, p.z, 2500, 4, true), o = this.g.W.off(q.e); return { x: q.x - q.dz * o, z: q.z + q.dx * o, wx: p.x, wz: p.z, name: p[3 + this.g.li()], id }; }
  start(id) {
    const g = this.g, L = g.L().JB, P = g.P, d = JOBS.find(j => j.id === id); if (this.j || !d) return false; const near = () => this.spot(P.x, P.z, 200, 900), st = []; const door = (q, t) => q && st.push({ ...q, t, k: 'door' }), car = (q, t, k = 'car') => q && st.push({ ...q, t, k });
    if (id !== 'clean' && id !== 'shop' && g.mode() !== 'car') { g.toast(g.L().needCar); return false; }
    if (id === 'taxi') { const a = near(), c = PLACES.filter(p => { const q = Math.hypot(p.x - P.x, p.z - P.z); return q > 700 && q < 6500; }); car(a, L.pick, 'pick'); car(c.length ? this.place(c[Math.random() * c.length | 0][0]) : this.spot(P.x, P.z, 900, 4000), L.drop, 'drop'); }
    if (id === 'food') { door(near(), L.food1); door(this.spot(P.x, P.z, 500, 2200), L.food2); } if (id === 'post') { let q = near(); for (let k = 0; k < 3 && q; k++) { door(q, `${L.post} ${k + 1}/3`); q = this.spot(q.x, q.z, 220, 900); } } if (id === 'med') { door(near(), L.med1); door(this.spot(P.x, P.z, 900, 3000), L.med2); }
    if (id === 'shift') { car(this.spot(P.x, P.z, 200, 800), L.shift1, 'pick2'); car(this.place('refinery'), L.shift2, 'drop'); }
    if (id === 'clean') { let n = 0; for (let k = 0; k < 60 && n < 6; k++) { const q = this.spot(P.x, P.z, 12, 110); if (q && !st.some(s => Math.hypot(s.wx - q.wx, s.wz - q.wz) < 9)) { st.push({ ...q, x: q.wx, z: q.wz, t: `${L.clean} ${++n}/6`, k: 'spot' }); } } }
    if (id === 'shop') { const a = this.place('baizaar'), b = this.place('infinity'), m = Math.hypot(a.x - P.x, a.z - P.z) < Math.hypot(b.x - P.x, b.z - P.z) ? a : b; st.push({ ...m, t: L.shop1, k: 'mall' }, { ...m, t: L.shop2, k: 'inside' }); }
    if (st.length < 2 && id !== 'clean' || !st.length) { g.toast(g.L().noroute); return false; } let len = 0, x = P.x, z = P.z; for (const s of st) { len += Math.hypot(s.x - x, s.z - z); x = s.x; z = s.z; } this.j = { id, d, st, i: -1, pay: d.pay + Math.round(len * d.per / 100) * 100, left: d.fast ? 60 + len / 7 : 0 }; this.next(); return !!this.j;
  }
  // a story mission: ready steps from life.js
  quest(q, st, left) { this.j = { id: 'quest', q, d: q, st, i: -1, pay: 0, left }; this.next(); }
  get cur() { return this.j?.st[this.j.i]; }
  next() {
    const g = this.g, j = this.j; j.i++; const s = this.cur; if (!s) return this.done(); if (s.k === 'say') { g.clear(); g.talk(s, () => this.cur === s && this.next()); s.cool = 2; return; } if (s.k === 'flee') { g.clear(); g.stars(s.n); s.wait = 0; return g.toast(s.t); } if (s.k === 'talk') { const p = s.p = new Person(['p1', 'p2', 'p3', 'p4', 'm4', 'f4'][s.name.length % 6]); p.x = s.wx; p.z = s.wz; p.r = s.r; p.st = 'wait'; p.npc = 1; g.scene.add(p.g); this.pp.push(p); } if (s.k === 'pick' || s.k === 'pick2') { const n = s.k === 'pick2' ? 3 : 1; for (let i = 0; i < n; i++) { const p = new Person(n > 1 ? 'job' : ['p1', 'p2', 'p3', 'p4', 'm4', 'f4'][Math.random() * 6 | 0]); p.x = s.wx + Math.sin(s.r + 1.57) * i * .9; p.z = s.wz + Math.cos(s.r + 1.57) * i * .9; p.r = s.r + Math.PI; p.st = 'wait'; g.scene.add(p.g); this.pp.push(p); } }
    if (s.k === 'spot') this.trash(s); if (s.k === 'spot') g.mark(s.x, s.z); else if (s.k !== 'inside') { g.setGoal({ x: s.x, z: s.z, name: s.name }); if (!g.goal()) return this.cancel(); } g.toast(`${s.t}${s.k === 'inside' ? '' : ': ' + s.name}`);
  }
  trash(s) { this.bag ||= g => 0; s.wait = 0; }
  text() { const s = this.cur; return s ? s.t + (s.k === 'say' || s.k === 'flee' ? '' : s.k === 'inside' ? '' : ': ' + s.name) : ''; }
  hint() { const s = this.cur, g = this.g; if (!s) return ''; const L = g.L().JB, d = Math.hypot(s.x - g.P.x, s.z - g.P.z); if (s.k === 'talk') return d < 45 && g.mode() === 'car' ? L.getout : ''; if (s.k === 'say' || s.k === 'flee') return ''; if (s.k === 'door') return s.dr ? (g.mode() === 'car' ? L.getout : L.todoor) : ''; if (s.k === 'spot' && g.mode() === 'car' && d < 30) return L.getout; if (s.k === 'mall' && d < 90) return L.enter; if (s.k === 'inside') return L.shelf; if ((s.k === 'car' || s.k === 'drop' || s.k.startsWith('pick')) && d < 22) return s.k === 'drop' ? g.L().stopHere : g.L().wait; return ''; }
  cancel() { this.j = null; this.g.clear(); for (const p of this.pp) if (p.st !== 'leave') { p.dispose(); p.dead = 1; } this.pp = this.pp.filter(p => !p.dead); }
  done() { const j = this.j; this.j = null; this.g.clear(); if (j.q) return this.g.finish(j); this.g.pay(j.pay, this.g.L().JB.N[j.id]); this.g.finish(j); }
  // called often
  tick(dt) {
    const g = this.g, j = this.j, P = g.P, V = g.V; for (const p of this.pp) this.walkers(p, dt); this.pp = this.pp.filter(p => !p.dead); if (!j) return; const s = this.cur, slow = Math.hypot(V.vx, V.vz) < 1.2, car = g.mode() === 'car'; if (j.left) { j.left -= dt; if (j.left <= 0) { g.toast(g.L().JB.late); return this.cancel(); } }
    const d = Math.hypot(s.x - P.x, s.z - P.z); if (s.k === 'pick' || s.k === 'pick2') { if (car && slow && d < 22) { for (const p of this.pp) if (p.st === 'wait' && !p.npc) p.st = 'come'; } { const l = this.pp.filter(p => !p.npc && p.st !== 'leave'); if (l.length && l.every(p => p.st === 'in')) this.next(); } }
    else if (s.k === 'talk') { const q = Math.hypot(s.wx - P.x, s.wz - P.z); if (!s.mk && q < 45) { s.mk = 1; g.mark(s.wx, s.wz); } s.cool = (s.cool || 0) - dt; if (!car && !g.room() && q < 3 && s.cool <= 0 && !g.open()) { s.cool = 3; s.p.r = Math.atan2(P.x - s.wx, P.z - s.wz); if (j.q.left && !j.left) j.left = j.q.left; g.talk(s, () => { if (this.cur !== s) return; s.p.st = 'leave'; s.p.t = 0; this.next(); }); } }
    else if (s.k === 'say') { s.cool -= dt; if (g.open()) s.cool = 2; else if (s.cool <= 0) { s.cool = 2; g.talk(s, () => this.cur === s && this.next()); } }
    else if (s.k === 'check') { if (car && d < 17) { g.say(); this.next(); } }
    else if (s.k === 'flee') { s.wait += dt; if (s.wait > 2 && !g.stars()) { g.say(); this.next(); } }
    else if (s.k === 'drop' || s.k === 'car') { if (car && slow && d < 24) { let i = 0; if (!s.stay) for (const p of this.pp) if (p.st === 'in') { p.st = 'leave'; p.t = 0; p.x = V.x - Math.cos(V.r) * 1.5 + Math.sin(V.r) * (i - .5); p.z = V.z + Math.sin(V.r) * 1.5 + Math.cos(V.r) * (i++ - .5); p.g.visible = true; } this.next(); } }
    else if (s.k === 'door') { if (!s.dr && d < 45) { const q = g.city.door(s.x, s.z, 70) || { x: s.wx, z: s.wz }; s.dr = q; s.x = q.x; s.z = q.z; g.mark(q.x, q.z); } if (s.dr && !car && d < 2.3) { g.say(); this.next(); } }
    else if (s.k === 'spot') { if (!car && d < 1.8) { s.wait += dt; if (s.wait > .7) { g.say(); this.next(); } } }
    else if (s.k === 'mall') { if (g.room()?.mall) this.next(); } else if (s.k === 'inside') { if (g.room()?.done) { g.room().done = 0; this.next(); } }
  }
  walkers(p, dt) { const V = this.g.V; let v = 0; if (p.st === 'come') { const k = Math.sign((p.x - V.x) * Math.cos(V.r) - (p.z - V.z) * Math.sin(V.r)) || 1, tx = V.x + Math.cos(V.r) * k * 1.35 - Math.sin(V.r) * .5, tz = V.z - Math.sin(V.r) * k * 1.35 - Math.cos(V.r) * .5, d = Math.hypot(tx - p.x, tz - p.z); if (d > 40) p.st = 'wait'; v = 2.3; p.r = Math.atan2(tx - p.x, tz - p.z); if (d < .5) { p.st = 'in'; p.g.visible = false; this.g.door(); } } if (p.st === 'leave') { v = 1.4; p.t += dt; const a = V.r - Math.PI / 2; p.r = a; if (p.t > 7) { p.dispose(); p.dead = 1; return; } }
    if (v) { p.x += Math.sin(p.r) * v * dt; p.z += Math.cos(p.r) * v * dt; } p.g.position.set(p.x, this.g.city.floor(p.x, p.z, 0), p.z); p.g.rotation.y = p.r; if (p.st !== 'in') p.tick(dt, v, p.st === 'wait' ? 'phone' : 'idle'); }
}
