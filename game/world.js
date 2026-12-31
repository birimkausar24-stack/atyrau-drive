// Street graph: nearest street, lane positions, A* routing, traffic-light timing.
export class World {
  constructor(w) {
    Object.assign(this, w); const N = this.N = w.nodes.length / 2; this.nodes = Float32Array.from(w.nodes, v => v / 10); this.adj = Array.from({ length: N }, () => []); this.hash = new Map();
    this.E = w.edges.map((r, id) => {
      const pts = Float32Array.from(r.slice(7), v => v / 10), n = pts.length / 2, cum = new Float32Array(n); for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]);
      return { id, a: r[0], b: r[1], rank: r[2], one: r[3], w: r[4] / 10, name: r[5], ok: r[6], pts, cum, len: cum[n - 1] };
    }).filter(e => e.len > .05);
    for (const e of this.E) {
      this.adj[e.a].push({ e, to: e.b, f: 1 }); if (e.b !== e.a) this.adj[e.b].push({ e, to: e.a, f: e.one ? 0 : -1 });
      const s = new Set(); for (let d = 0; d <= e.len + 24; d += 25) { const p = this.at(e, Math.min(d, e.len)); s.add(Math.floor(p.x / 50) * 9973 + Math.floor(p.z / 50)); } for (const k of s) (this.hash.get(k) || this.hash.set(k, []).get(k)).push(e);
    }
    // each mapped light goes to its nearest big junction
    this.sig = new Set(); for (const [x, z] of w.signals) { let b = -1, bd = 45; for (const e of this.around(x, z, 60)) for (const n of [e.a, e.b]) { const d = Math.hypot(this.nodes[2 * n] - x, this.nodes[2 * n + 1] - z); if (d < bd && this.adj[n].length > 2 && this.adj[n].filter(q => q.e.rank <= 4).length > 2) { bd = d; b = n; } } if (b >= 0) this.sig.add(b); }
  }
  around(x, z, r) { const s = new Set(), a = Math.floor((x - r) / 50), b = Math.floor((x + r) / 50), c = Math.floor((z - r) / 50), d = Math.floor((z + r) / 50); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) for (const e of this.hash.get(i * 9973 + j) || []) s.add(e); return s; }
  at(e, s) {
    const c = e.cum, p = e.pts; let i = 1, hi = c.length - 1; while (i < hi) { const m = (i + hi) >> 1; if (c[m] < s) i = m + 1; else hi = m; } const l = c[i] - c[i - 1] || 1, t = Math.max(0, Math.min(1, (s - c[i - 1]) / l)), dx = p[2 * i] - p[2 * i - 2], dz = p[2 * i + 1] - p[2 * i - 1];
    return { x: p[2 * i - 2] + dx * t, z: p[2 * i - 1] + dz * t, dx: dx / l, dz: dz / l, s };
  }
  near(x, z, max = 60, rank = 5, ok = false) {
    let best = null; for (let r = Math.min(max, 60); ; r = Math.min(max, r * 2)) {
      let bd = r; for (const e of this.around(x, z, r)) { if (e.rank > rank || (ok && !e.ok)) continue; const p = e.pts; for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / l2)), X = p[i - 2] + dx * t, Z = p[i - 1] + dz * t, d = Math.hypot(x - X, z - Z); if (d < bd) { bd = d; const l = Math.sqrt(l2); best = { e, s: e.cum[i / 2 - 1] + l * t, x: X, z: Z, dx: dx / l, dz: dz / l, d }; } } }
      if (best || r >= max) return best;
    }
  }
  // m/s: town streets, or open highway when the stretch between junctions is long
  speed(e) { return (e.len > 160 ? [27, 25, 23, 19, 11, 7] : [19, 17, 15, 12.5, 9, 6])[e.rank]; }
  off(e) { return e.one ? e.w / 4 : e.w >= 13 ? 4.6 : e.w / 4; }
  route(x, z, tx, tz, hx = 0, hz = 0) {
    const A = this.near(x, z, 800, 5, true), B = this.near(tx, tz, 1500, 5, true); if (!A || !B) return null;
    const g = new Map(), from = new Map(), heap = [], done = new Set(), push = (f, n) => { let i = heap.push([f, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break;[heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return t; };
    const H = n => Math.hypot(this.nodes[2 * n] - B.x, this.nodes[2 * n + 1] - B.z) / 27, dir = A.dx * hx + A.dz * hz, st = (n, d, f) => { const c = d / this.speed(A.e); if (!(g.get(n) <= c)) { g.set(n, c); from.set(n, { e: A.e, f, start: 1 }); push(c + H(n), n); } };
    const fwd = B.e === A.e && (B.s >= A.s || !A.e.one); if (fwd && (B.s - A.s) * dir >= 0) return this.line([{ e: A.e, f: B.s >= A.s ? 1 : -1, s0: A.s, s1: B.s }]);
    st(A.e.b, A.e.len - A.s + (dir < 0 && !A.e.one ? 120 : 0), 1); if (!A.e.one) st(A.e.a, A.s + (dir > 0 ? 120 : 0), -1);
    let end = null, ec = 1e18; while (heap.length) {
      const [f, n] = pop(); if (f >= ec) break; if (done.has(n)) continue; done.add(n); const c = g.get(n);
      if (n === B.e.a || (n === B.e.b && !B.e.one)) { const q = c + (n === B.e.a ? B.s : B.e.len - B.s) / this.speed(B.e); if (q < ec) { ec = q; end = n; } }
      const pe = from.get(n).e; for (const { e, to, f: d } of this.adj[n]) { if (!d || !e.ok) continue; const q = c + e.len / this.speed(e) + (e === pe ? 25 : .4); if (!(g.get(to) <= q)) { g.set(to, q); from.set(to, { e, f: d, p: n }); push(q + H(to), to); } }
    }
    if (end === null) return null; const out = [{ e: B.e, f: end === B.e.a ? 1 : -1, s0: end === B.e.a ? 0 : B.e.len, s1: B.s }]; let n = end; for (; ;) { const q = from.get(n); if (q.start) { out.push({ e: q.e, f: q.f, s0: A.s, s1: q.f > 0 ? q.e.len : 0 }); break; } out.push({ e: q.e, f: q.f, s0: q.f > 0 ? 0 : q.e.len, s1: q.f > 0 ? q.e.len : 0 }); n = q.p; } return this.line(out.reverse());
  }
  line(legs) { // lane-offset polyline, resampled each 2 m and smoothed
    const P = [], stops = []; for (const l of legs) { const o = this.off(l.e), L = Math.abs(l.s1 - l.s0), n = Math.max(1, Math.ceil(L / 2)); for (let k = 0; k <= n; k++) { const q = this.at(l.e, l.s0 + (l.s1 - l.s0) * k / n); P.push([q.x - q.dz * o * l.f, q.z + q.dx * o * l.f]); } const nd = l.f > 0 ? l.e.b : l.e.a; if (l !== legs.at(-1) && this.sig.has(nd) && l.e.len > 25) { const q = this.at(l.e, l.s1); stops.push([P.length - 1, q.dx, q.dz]); } }
    const R = [P[0]], map = [0]; let acc = 0; for (let i = 1; i < P.length; i++) { let a = R.at(-1), d = Math.hypot(P[i][0] - a[0], P[i][1] - a[1]); while (d >= 2) { const t = 2 / d; R.push(a = [a[0] + (P[i][0] - a[0]) * t, a[1] + (P[i][1] - a[1]) * t]); d = Math.hypot(P[i][0] - a[0], P[i][1] - a[1]); } map[i] = R.length - 1; } R.push(P.at(-1));
    let S = R; for (let k = 0; k < 4; k++) S = S.map((p, i) => i && i < S.length - 1 ? [(S[i - 1][0] + p[0] * 2 + S[i + 1][0]) / 4, (S[i - 1][1] + p[1] * 2 + S[i + 1][1]) / 4] : p);
    const left = new Float32Array(S.length); for (let i = S.length - 2; i >= 0; i--) left[i] = left[i + 1] + Math.hypot(S[i + 1][0] - S[i][0], S[i + 1][1] - S[i][1]);
    return { p: S, left, stops: stops.map(([i, a, b]) => ({ i: map[i], dx: a, dz: b })) };
  }
  // one clock for the whole city: east-west streets, then north-south
  light(dx, dz, t) { const ew = Math.abs(dx * .97 + dz * .24) > Math.abs(dz * .97 - dx * .24), c = (t + (ew ? 0 : 15)) % 30; return c < 12 ? 0 : c < 14.5 ? 1 : 2; } // 0 green 1 yellow 2 red
}
