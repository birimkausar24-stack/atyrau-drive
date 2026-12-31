// Shared server. Inside Claude it uses the page's live room; on your own hosting it uses server/server.js over WebSocket.
import * as T from './lib/three.module.min.js';
import { Car, MODELS, PAINTS, cleanName, cleanPlate } from './cars.js';
import { Person, ALL } from './people.js';
import { seat } from './cabin.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), num = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d;
class Socket { // same small surface as a room, for self-hosting
  constructor(ws, id) { this.ws = ws; this.id = id; this.map = new Map(); this.st = {}; this.cb = null; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.gone) this.map.delete(m.gone); else if (m.id && m.id !== id) this.map.set(m.id, { peer: m.id, sameTab: false, kind: 'viewer', presence: m.p }); }; setInterval(() => { if (this.dirty && ws.readyState === 1) { this.dirty = 0; ws.send(JSON.stringify({ p: this.st })); } }, 66); }
  presence(p) { Object.assign(this.st, p); this.dirty = 1; return Promise.resolve(); } peers() { return [...this.map.values()]; } connected() { return this.ws.readyState === 1; } leave() { this.ws.close(); }
}
export class Net {
  constructor(scene) { this.scene = scene; this.r = null; this.state = 'off'; this.cars = new Map(); this.log = []; }
  async join(code, me, quiet = false) {
    this.leave(); this.quiet = quiet; this.me = me; const tk = this.tk = {}; this.state = 'wait'; let r = null;
    try {
      if (this.online) r = await this.online.join(code);
      else if (window.claude?.use) { const base = await window.claude.use('room'), q = base && await base.join(code ? 'g-' + code : 'atyrau'); if (q) { let l = []; q.onPeers(e => l = e.peers); r = { presence: p => q.presence(p), peers: () => l, leave: () => q.leave() }; } }
      else r = await new Promise((ok, no) => { const id = Math.random().toString(36).slice(2, 12), ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?room=${encodeURIComponent(code || 'atyrau')}&id=${id}`); const t = setTimeout(() => no(new Error('timeout')), 6000); ws.onopen = () => { clearTimeout(t); ok(new Socket(ws, id)); }; ws.onerror = no; });
    } catch (e) { console.warn('room', e?.code || e?.message || e); }
    if (this.tk !== tk) { r?.leave?.(); return false; } this.r = r; this.code = code; this.state = r ? 'on' : 'fail'; if (r) this.hello(); return !!r;
  }
  put(p) { if (this.quiet) return; try { this.r?.presence(p)?.catch?.(() => { }); } catch { } }
  hello() { this.put({ c: this.me() }); }
  wake() { this.quiet = false; this.hello(); }
  names() { return this.r ? this.r.peers().filter(p => !p.sameTab && p.kind !== 'agent' && p.presence?.c && typeof p.presence.c === 'object').map(p => cleanName(p.presence.c.n) || 'Ойыншы') : []; }
  leave() { this.tk = null; this.r?.leave?.(); this.r = null; this.state = 'off'; for (const c of this.cars.values()) this.kill(c); this.cars.clear(); }
  say(t) { t = String(t).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, 80); if (t && this.r) { this.put({ m: [t, Date.now()] }); return t; } }
  send(dt, s) { this.a = (this.a || 0) + dt; if (!this.r || this.a < .08) return; this.a = 0; this.put({ s }); }
  kill(c) { this.scene.remove(c.g); c.body?.dispose(); c.car?.dispose(); c.vg?.disconnect(); c.tag?.material.map.dispose(); c.tag?.material.dispose(); }
  label(t, sub) { const c = document.createElement('canvas'), g = c.getContext('2d'), F = '700 44px Onest,Arial', f = '600 34px Onest,Arial'; g.font = F; const w = Math.min(900, Math.max(g.measureText(t).width, sub ? (g.font = f, g.measureText(sub).width) : 0) + 48); c.width = w; c.height = sub ? 128 : 72; g.fillStyle = '#04303fdd'; g.beginPath(); g.roundRect(0, 0, w, c.height, 18); g.fill(); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = F; g.fillText(t, w / 2, 38, w - 24); if (sub) { g.font = f; g.fillStyle = '#ffd9cf'; g.fillText(sub, w / 2, 92, w - 24); } const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: x, depthTest: false, transparent: true, sizeAttenuation: false, fog: false, toneMapped: false })); s.scale.set(c.width / 1500, c.height / 1500, 1); s.renderOrder = 9; return s; }
  update(dt, P, night) {
    if (!this.r) return; const seen = new Set(), now = performance.now(); for (const p of this.r.peers()) {
      if (p.sameTab || p.kind === 'agent' || !p.presence || !Array.isArray(p.presence.s)) continue; const q = p.presence, id = p.peer; seen.add(id); let o = this.cars.get(id); if (!o) this.cars.set(id, o = { g: new T.Group(), x: null, ph: 0, spin: 0 }), this.scene.add(o.g);
      if (q.c !== o.rc && q.c && typeof q.c === 'object') { o.rc = q.c; const n = cleanName(q.c.n) || 'Ойыншы', m = MODELS.find(m => m.id === q.c.m) || MODELS[0], col = PAINTS.includes(q.c.p) ? q.c.p : PAINTS[0], key = m.id + col + q.c.t + q.c.r; if (o.key !== key) { o.key = key; if (o.car) { if (o.body) { o.g.add(o.body.g); o.in = 0; } o.g.remove(o.car.g); o.car.dispose(); } o.car = new Car(m, col, cleanPlate(q.c.t), cleanPlate(q.c.r).slice(0, 2), '-m'); o.g.add(o.car.g); } if (o.name !== n) { o.name = n; o.tk = ''; } }
      if (!o.car) continue; if (q.s !== o.rs) { o.rs = q.s; const [x, z, r, v, st, foot, y, cx, cz, cr, cy] = q.s; o.t = now; o.T = { x: num(x, -6e5, 6e5), z: num(z, -6e5, 6e5), r: num(r, -99, 99), v: num(v, -20, 100), st: num(st, -1, 1), foot: foot === 1 || foot === 2, hid: foot === 2, y: num(y, 0, 12), c: typeof cx === 'number' ? [num(cx, -6e5, 6e5), num(cz, -6e5, 6e5), num(cr, -99, 99), num(cy, 0, 12)] : null }; }
      if (Array.isArray(q.a) && q.a !== o.ra) { o.ra = q.a; this.onvoice?.(o, q.a); }
      o.mic = q.v === true; if (Array.isArray(q.g) && q.g[1] !== o.gt) { const old = o.gt === undefined; o.gt = q.g[1]; if (!old && o.body ) { if (q.g[0] === 'fire') { o.aim = now + 1300; o.body.kick = 1; } else if (['wave', 'punchL', 'punchR'].includes(q.g[0])) o.body.play(q.g[0]); } } else if (o.gt === undefined) o.gt = 0; if (o.body) o.body.aim = o.aim > now;
      const m = Array.isArray(q.m) && typeof q.m[0] === 'string' ? q.m : null; if (m && m[1] !== o.mt) { const first = o.mt === undefined; o.mt = m[1]; if (!first || Math.abs(Date.now() - num(m[1], 0, 1e14)) < 8000) { o.msg = m[0].slice(0, 80); o.mu = now + 9000; this.log.push([o.name, o.msg]); this.onchat?.(o.name, o.msg); } } else if (o.mt === undefined) o.mt = 0; if (o.mu && now > o.mu) { o.mu = 0; o.msg = ''; }
      const k = o.name + (o.mic ? ' 🎙' : '') + '|' + (o.msg || ''); if (k !== o.tk) { o.tk = k; if (o.tag) { o.g.remove(o.tag); o.tag.material.map.dispose(); o.tag.material.dispose(); } o.tag = this.label(o.name + (o.mic ? ' 🎙' : ''), o.msg); o.g.add(o.tag); }
      const t = o.T, age = Math.min(.6, (now - o.t) / 1000), tx = t.x + Math.sin(t.r) * t.v * age, tz = t.z + Math.cos(t.r) * t.v * age; if (o.x === null || Math.hypot(tx - o.x, tz - o.z) > 40) { o.x = tx; o.z = tz; o.r = t.r; } else { const e = 1 - Math.exp(-dt * 9); o.x += (tx - o.x) * e; o.z += (tz - o.z) * e; o.r += wrap(t.r - o.r) * e; }
      o.y = o.y === undefined || Math.abs(o.y - t.y) > 4 ? t.y : o.y + (t.y - o.y) * Math.min(1, dt * 9); o.v = t.v; o.d = Math.hypot(o.x - P.x, o.z - P.z); o.g.visible = o.d < 1500; o.g.position.set(o.x, o.y, o.z);
      const id2 = ALL.includes(q.c?.k) ? q.c.k : 'm1'; if (o.d < 260 && o.look !== id2) { o.body?.dispose(); o.look = id2; o.body = new Person(id2, true); o.g.add(o.body.g); o.in = 0; } const B = o.body, cg = o.car.g;
      if (t.foot) { if (B) { if (o.in) { o.g.add(B.g); B.g.position.set(0, 0, 0); o.in = 0; } B.g.visible = !t.hid; B.g.rotation.y = o.r; B.lod(o.d > 12); if (o.d < 120) B.tick(dt, t.v); } cg.visible = !!t.c && Math.hypot(t.c[0] - o.x, t.c[1] - o.z) < 300; if (cg.visible) { cg.position.set(t.c[0] - o.x, t.c[3] - o.y, t.c[1] - o.z); cg.rotation.y = t.c[2]; o.car.pose(0, 0, o.spin, 0); o.car.lights(false, false); } }
      else { cg.visible = true; cg.position.set(0, 0, 0); cg.rotation.y = o.r; o.spin += t.v * dt / o.car.m.wr; o.car.pose(t.st, 0, o.spin, 0); o.car.lights(night > .3, false); if (B) { const s = seat(o.car.m); if (!o.in) { o.in = 1; o.car.b.add(B.g); B.g.position.set(...s.g); B.g.rotation.y = 0; B.lod(true); } B.g.visible = o.d < 60 && !s.own; if (B.g.visible) B.drive(dt, t.st, s.wheel); } }
      o.tag.position.y = (t.foot ? 2.2 : o.car.m.H + .75) + o.d * .012; { const far = this.online && o.d > 60 ? Math.max(.55, 1 - (o.d - 60) / 400) : 1, c = o.tag.material.map.image; o.tag.scale.set(c.width / 1500 * far, c.height / 1500 * far, 1); o.tag.visible = !this.online || o.d < 450; } o.tag.material.color.set(o.talk > now - 500 ? '#9dffb8' : '#ffffff'); o.on = !t.foot;
    }
    for (const [id, o] of this.cars) if (!seen.has(id)) { this.kill(o); this.cars.delete(id); }
  }
  list() { return [...this.cars.values()].filter(o => o.x !== null && o.car); }
}
