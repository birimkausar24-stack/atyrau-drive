// Accounts, cloud save, shared world and friends on Firebase (Auth + Realtime Database). Access rules: firebase/database.rules.json
import { FIREBASE } from './config.js';
import { cleanName } from './cars.js';
const test = location.hostname === 'localhost' && new URLSearchParams(location.search).has('emu');
export const enabled = !window.claude && !!(FIREBASE || test);
export const key = n => n.toLowerCase(), nickOk = n => n.length >= 2 && !/[.#$\[\]\/]/.test(n);
let A, D, db, auth;
const rid = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36), KEEP = ['gfx', 'gv']; // graphics level belongs to the device
export class Online {
  constructor() { this.user = null; this.nick = ''; this.up = false; this.friends = new Map(); this.reqs = new Map(); this.out = new Set(); this.world = ''; this.offs = []; this.names = new Map(); }
  async init() {
    const [a, b, c] = await Promise.all([import('./lib/firebase/firebase-app.js'), import('./lib/firebase/firebase-auth.js'), import('./lib/firebase/firebase-database.js')]); A = b; D = c; const app = a.initializeApp(test ? { apiKey: 'x', projectId: 'demo-atyrau', authDomain: 'localhost', databaseURL: 'http://127.0.0.1:9000?ns=demo-atyrau-default-rtdb' } : FIREBASE); auth = A.getAuth(app); db = D.getDatabase(app);
    if (test) { A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); D.connectDatabaseEmulator(db, '127.0.0.1', 9000); this.testLogin = id => A.signInWithCredential(auth, A.GoogleAuthProvider.credential(JSON.stringify({ sub: id, email: id + '@example.com', email_verified: true }))); }
    await auth.authStateReady(); return auth.currentUser;
  }
  ref(p) { return D.ref(db, p); }
  login() { const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return A.signInWithPopup(auth, p).then(r => r.user); } // must run inside the click
  me() { return auth.currentUser; }
  // takes over the session, returns { save, nick }
  async enter(u) {
    this.user = u; this.id = u.uid; this.sid = rid(); await D.set(this.ref('sessions/' + this.id), { id: this.sid, t: D.serverTimestamp() });
    const [s, n] = await Promise.all([D.get(this.ref(`users/${this.id}/save`)), D.get(this.ref(`pub/${this.id}/n`))]); this.nick = n.val() || ''; this.node = s.val(); let save = null; if (this.node) { save = JSON.parse(this.node.data); save.money = this.node.money; const l = this.local(); if (l && l.rev === this.node.rev) { save = l.d; this.dirty = true; } } // the last seconds that did not reach the cloud
    this.offs.push(D.onValue(this.ref(`sessions/${this.id}/id`), q => { if (q.val() && q.val() !== this.sid) this.kick(); }), D.onValue(this.ref('.info/connected'), q => this.link(q.val() === true))); return { save, nick: this.nick };
  }
  kick() { this.dead = true; this.leaveWorld(); this.onkick?.(); }
  link(on) { this.up = on; if (on && !this.dead) { if (this.room) this.room.wake(); this.presence(); this.flush(); } this.onlink?.(on); }
  // ---- cloud save: one writer (sid), revision grows by one, so no write is applied twice and an old tab cannot overwrite a new one
  local() { try { return JSON.parse(localStorage.getItem('atyrau-drive-' + this.id)); } catch { return null; } }
  save(d, now) { if (this.dead || !this.id) return; const c = { ...d }; for (const k of KEEP) delete c[k]; const j = JSON.stringify(c); if (j === this.was && !this.dirty) return; const cash = this.cash !== c.money; this.was = j; this.cash = c.money; this.want = c; this.dirty = true; this.stash(c); clearTimeout(this.st); if (now) return this.flush(); const w = cash ? 1200 : 9000; this.due = Math.min(this.due || Infinity, Date.now() + w); this.st = setTimeout(() => this.flush(), Math.max(0, this.due - Date.now())); }
  stash(c) { try { localStorage.setItem('atyrau-drive-' + this.id, JSON.stringify({ rev: this.node?.rev || 0, d: c })); } catch { } }
  async flush() {
    if (this.busy || !this.want || this.dead || !this.up) return; this.busy = true; this.due = 0; const c = this.want, m = Math.floor(c.money), { money, ...rest } = c; this.want = null; const n = { money: m, rev: (this.node?.rev || 0) + 1, at: D.serverTimestamp(), sid: this.sid, data: JSON.stringify(rest) };
    try { await D.set(this.ref(`users/${this.id}/save`), n); this.node = { ...n }; this.dirty = !!this.want; this.stash(this.want || c); this.saved = Date.now(); this.fail = 0; } catch (e) { this.want ||= c; this.fail = (this.fail || 0) + 1; try { const q = await D.get(this.ref(`users/${this.id}/save`)); this.node = q.val(); } catch { } if (this.fail < 6) setTimeout(() => this.flush(), this.fail * 15000); console.warn('save', e?.code || e?.message); }
    this.busy = false; if (this.want && !this.fail) { clearTimeout(this.st); this.st = setTimeout(() => this.flush(), 1200); }
  }
  // ---- nicknames are unique: nicks/<lower case> = uid
  async rename(n) { n = cleanName(n); if (!nickOk(n)) return 'bad'; const k = key(n), t = await D.get(this.ref('nicks/' + k)); if (t.val() && t.val() !== this.id) return 'taken'; const o = this.nick && key(this.nick), up = { ['nicks/' + k]: this.id, [`pub/${this.id}/n`]: n }; if (o && o !== k) up['nicks/' + o] = null; try { await D.update(this.ref('/'), up); } catch { return 'taken'; } this.nick = n; return ''; }
  async name(id) { if (!this.names.has(id)) { const q = await D.get(this.ref(`pub/${id}/n`)); this.names.set(id, cleanName(q.val()) || '?'); } return this.names.get(id); }
  async find(t) { t = key(cleanName(t)); if (!nickOk(t)) return []; const q = await D.get(D.query(this.ref('nicks'), D.orderByKey(), D.startAt(t), D.endAt(t + '\uf8ff'), D.limitToFirst(8))), o = []; q.forEach(c => { if (c.val() !== this.id) o.push(c.val()); }); return Promise.all(o.map(async id => ({ id, n: await this.name(id) }))); }
  // ---- friends
  social(cb) {
    const ch = () => cb(), on = (p, add, rm) => { const r = this.ref(p); this.offs.push(D.onChildAdded(r, add, () => { }), D.onChildChanged(r, add, () => { }), D.onChildRemoved(r, rm, () => { })); };
    on('friends/' + this.id, async q => { const id = q.key; if (this.friends.has(id)) return; const f = { id, n: '', w: '' }; this.friends.set(id, f); this.out.delete(id); f.n = await this.name(id); f.off = D.onValue(this.ref('status/' + id), s => { f.w = s.val()?.w || ''; ch(); }, () => { }); ch(); }, q => { this.friends.get(q.key)?.off?.(); this.friends.delete(q.key); ch(); });
    on('requests/' + this.id, async q => { const f = { id: q.key, n: await this.name(q.key) }; this.reqs.set(q.key, f); ch(); this.onask?.('friend', f); }, q => { this.reqs.delete(q.key); ch(); });
    on('invites/' + this.id, async q => { const v = q.val(), id = q.key; D.remove(q.ref).catch(() => { }); if (!v || Date.now() - v.t > 120000 || !this.friends.size && !v.w) return; this.onask?.('invite', { id, n: await this.name(id), w: String(v.w) }); }, () => { });
  }
  ask(id) { if (this.friends.has(id)) return Promise.resolve(); if (this.reqs.has(id)) return this.answer(id, true); this.out.add(id); return D.set(this.ref(`requests/${id}/${this.id}`), D.serverTimestamp()); }
  answer(id, yes) { return D.update(this.ref('/'), { [`requests/${this.id}/${id}`]: null, ...(yes ? { [`friends/${this.id}/${id}`]: true, [`friends/${id}/${this.id}`]: true } : {}) }); }
  unfriend(id) { return D.update(this.ref('/'), { [`friends/${this.id}/${id}`]: null, [`friends/${id}/${this.id}`]: null }); }
  invite(id) { return D.set(this.ref(`invites/${id}/${this.id}`), { w: this.world || 'atyrau', t: D.serverTimestamp() }); }
  presence() { if (!this.id || this.dead) return; const r = this.ref('status/' + this.id); if (!this.world) { D.remove(r).catch(() => { }); return; } D.onDisconnect(r).remove(); D.set(r, { w: this.world === 'atyrau' ? 'atyrau' : 'g', t: Date.now() }).catch(() => { }); }
  // ---- shared world: live/<world>/<uid>; the same small surface as the other rooms in net.js
  async join(code) {
    if (!this.id || this.dead) return null; this.leaveWorld(); const w = this.world = code ? 'g-' + code : 'atyrau', base = `live/${w}`, mine = this.ref(`${base}/${this.id}`), map = new Map(), st = {}, offs = [], self = this; let last = '', at = 0;
    const got = q => { const id = q.key, v = q.val(); if (id === self.id) return; if (!v || typeof v !== 'object') return; const o = map.get(id) || { peer: id, sameTab: false, kind: 'viewer', presence: {} }, p = {}; for (const k of ['c', 'm', 'g']) { const j = JSON.stringify(v[k]); p[k] = o['j' + k] === j ? o.presence[k] : v[k]; o['j' + k] = j; } if (typeof v.s === 'string') p.s = o.js === v.s ? o.presence.s : v.s.split(',').map(Number); o.js = v.s; p.v = v.v === true; o.presence = p; map.set(id, o); };
    const room = this.room = {
      code, peers: () => [...map.values()], connected: () => self.up,
      wake() { if (!self.up || !st.c || this.gone) return; D.onDisconnect(mine).remove(); D.set(mine, { ...st }).catch(e => console.warn('live', e?.code)); },
      async presence(p) { if (this.gone) return; const u = {}; for (const [k, v] of Object.entries(p)) { if (k === 's') { const s = v.join(','), t = performance.now(); if (s === last || t - at < (map.size ? 190 : 1500)) continue; last = s; at = t; st.s = u.s = s; } else if ('cmgv'.includes(k)) { if (v === null) delete st[k]; else st[k] = v; u[k] = v; } } if (!st.c || !Object.keys(u).length || !self.up) return; if (!this.sent) { this.sent = true; this.wake(); return; } await D.update(mine, u).catch(() => { }); },
      leave() { if (this.gone) return; this.gone = true; for (const f of offs) f(); D.onDisconnect(mine).cancel().catch(() => { }); if (!self.dead) D.remove(mine).catch(() => { }); if (self.room === this) { self.room = null; self.world = ''; self.presence(); } },
    };
    const all = this.ref(base), bad = e => console.warn('world', e?.code); offs.push(D.onChildAdded(all, got, bad), D.onChildChanged(all, got, bad), D.onChildRemoved(all, q => { map.delete(q.key); if (q.key === self.id && !room.gone && !self.dead) setTimeout(() => room.wake(), 50); }, bad)); // somebody closed an older tab of ours: put us back
    this.presence(); if (!this.up) await new Promise((ok, no) => { const t0 = Date.now(), t = setInterval(() => { if (this.up) { clearInterval(t); ok(); } else if (Date.now() - t0 > 9000) { clearInterval(t); no(new Error('offline')); } }, 100); }); return room;
  }
  // ---- password rooms: the world's name is a digest of the owner and the password, so nothing about the password is stored and only those who know it find the room
  async code(uid, pass) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`atyrau|${uid}|${pass}`))); return [...h].slice(0, 18).map(b => (b % 36).toString(36)).join(''); }
  async room4(nick, pass) { // a friend's room; it exists while somebody plays in it
    const k = key(cleanName(nick)); if (!nickOk(k)) return { e: 'nof' }; const id = (await D.get(this.ref('nicks/' + k))).val(); if (!id) return { e: 'nof' }; if (id === this.id) return { e: 'self' }; const code = await this.code(id, pass);
    for (let i = 0; i < 4; i++) { const q = await D.get(this.ref('live/g-' + code)); if (q.exists()) return { code, id, n: await this.name(id) }; await new Promise(r => setTimeout(r, 1200)); } return { e: this.friends.get(id)?.w === 'g' ? 'wrong' : 'empty' };
  }
  leaveWorld() { this.room?.leave(); }
  // ---- WebRTC signalling: sig/<to>/<random>
  signal(to, d) { return D.set(D.push(this.ref('sig/' + to)), { f: this.id, d: JSON.stringify(d), t: D.serverTimestamp() }).catch(e => console.warn('sig', e?.code)); }
  onsignal(cb) { this.offs.push(D.onChildAdded(this.ref('sig/' + this.id), q => { const v = q.val(); D.remove(q.ref).catch(() => { }); if (!v || Date.now() - v.t > 40000) return; let d; try { d = JSON.parse(v.d); } catch { return; } cb(v.f, d); }, () => { })); }
  async logout() { await this.flush(); this.leaveWorld(); this.dead = true; for (const f of this.offs) f(); await A.signOut(auth); }
}
