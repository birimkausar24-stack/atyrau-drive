// Streams the real region around the player in 500 m tiles, plus hand-made landmarks.
import * as T from './lib/three.module.min.js';
import { Geo, patch, canvas, tex, speckle, wallMaterials, BAY, FLOOR, rnd, rgb, sign, uni, sharp, detail as surface } from './gfx.js';
import { Bridge } from './bridge.js';
import { detail } from './homes.js';
import { mall, which, night } from './malls.js';
const WHITE = [1, 1, 1];
const WALLC = [['#f1e8d4', '#e9d9b8', '#ffffff', '#f4f0e6', '#dccfb4', '#cfe0e4', '#efd9a8', '#d8dfd6', '#e8cdb0', '#f6e6c4'], ['#e8dcc6', '#d8c3a0', '#f0e6d6', '#c9d3d8', '#e2b98d', '#d3d0c8'], ['#ffffff', '#dbe9f0', '#f3e8d8', '#cfe0e6'], ['#f2e6cc', '#e7d3b4', '#eceff0', '#e9c9a4', '#d9e2dc'], ['#cfd4d6', '#b7c4cc', '#d8cfbd', '#a9b7a9']].map(a => a.map(rgb));
const BRICK = ['#efe3c4', '#e6d3a6', '#c98b62', '#ded6c8', '#b9714c', '#f2ead6', '#d9b98a', '#a8674c'].map(rgb), wallKind = (t, h, s) => t === 0 ? (rnd(s + 21) < .5 ? 5 : 0) : t === 1 ? (h > 24 ? (rnd(s + 21) < .7 ? 7 : 1) : rnd(s + 21) < .45 ? 6 : 1) : t;
const PLINTH = ['#7d766b', '#6a5a4c', '#8c8478', '#5d6166', '#9a7a5c'].map(rgb), ACC = ['#b9603c', '#3f7291', '#d2a33c', '#6d8a5a', '#8a4a4a', '#6c7680', '#c98a5a'].map(rgb);
const ROOFC = ['#7b3b2c', '#8e4a34', '#4c5a63', '#3f6a55', '#6b6f73', '#2f5577', '#8c8f8f', '#5a3a30'].map(rgb), FLAT = ['#7c7a76', '#6b6a68', '#8c8983'].map(rgb);

export class City {
  constructor(scene, world, opt) {
    this.scene = scene; this.w = world; this.opt = opt; this.live = new Map(); this.grid = new Map(); this.tiles = new Map(); this.ts = world.ts; this.files = new Map(Object.values(world.files).map(f => [f, 0])); // 0 not asked, 1 on its way, 2 here
    this.key = (x, z) => Math.floor(x / this.ts) + ',' + Math.floor(z / this.ts); this.fk = (x, z) => { const s = this.ts * world.ft; return Math.floor(x / s) + ',' + Math.floor(z / s); };
    sharp(opt.low ? 1 : 2); this.materials(); this.trees(); this.steppe(); this.bridge = new Bridge(this); this.marks(); this.signs = new Map(); // a name board by the main road into each settlement
    for (const t of world.towns) { const q = world.near(t[2], t[3], 1600, 4); if (!q) continue; Object.assign(q, world.at(q.e, q.s > q.e.len / 2 ? Math.max(4, q.s - 45) : Math.min(q.e.len - 4, q.s + 45))); const k = this.key(q.x, q.z); (this.signs.get(k) || this.signs.set(k, []).get(k)).push([t, q]); }
  }
  // fetch the data files around a point; resolves when they are in
  ensure(x, z, m = 2600) {
    const w = [], s = this.ts * this.w.ft; for (let i = Math.floor((x - m) / s); i <= Math.floor((x + m) / s); i++) for (let j = Math.floor((z - m) / s); j <= Math.floor((z + m) / s); j++) {
      const k = this.w.files[i + ',' + j], v = this.files.get(k); if (v === undefined || v === 2) continue; if (v) { w.push(v); continue; }
      const p = this.opt.fetch(`data/${k}.json`).then(l => { for (const t of l) this.tiles.set(t.i + ',' + t.j, t); this.files.set(k, 2); }, e => { this.files.set(k, 0); this.retry = performance.now() + 4000; throw e; }); this.files.set(k, p); w.push(p);
    } return Promise.all(w);
  }
  known(i, j) { const v = this.files.get(this.w.files[Math.floor(i / this.w.ft) + ',' + Math.floor(j / this.w.ft)]); return v === undefined || v === 2; }
  materials() {
    uni.det.value ||= surface(); const flat = (c, o, macro, off, extra = {}, mat = '') => patch(new T.MeshStandardMaterial({ color: c, roughness: .95, polygonOffset: !!off, polygonOffsetFactor: -off, polygonOffsetUnits: -off * 4, envMapIntensity: .7, ...extra }), { snow: o, macro, mat });
    const ns = (b, n, a) => tex(canvas(512, 512, (g, w, h) => { g.fillStyle = b; g.fillRect(0, 0, w, h); speckle(g, w, h, n, a); }));
    const grass = tex(canvas(1024, 1024, (g, w, h) => { g.fillStyle = '#66753f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 52000; i++) { const k = i / 52000; g.strokeStyle = `hsla(${66 + Math.random() * 34},${22 + Math.random() * 22}%,${17 + k * 24 + Math.random() * 12}%,.62)`; g.lineWidth = .8 + Math.random() * .8; const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.28, l = 5 + Math.random() * 11; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5, x + Math.cos(a + .6) * l, y + Math.sin(a + .6) * l); g.stroke(); } }));
    const tile = tex(canvas(1024, 1024, (g, w, h) => { g.fillStyle = '#6f675f'; g.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const v = 150 + Math.random() * 34 | 0, x = i * 256 + (j % 2 ? 128 : 0) + 4, y = j * 128 + 4, c = i === -1 && j % 2 ? 0 : v; if (i === -1 && !(j % 2)) continue; const b = (X) => { g.fillStyle = `rgb(${v + 8},${v - 2},${v - 12})`; g.beginPath(); g.roundRect(X, y, 248, 120, 7); g.fill(); g.strokeStyle = 'rgba(255,250,240,.22)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X + 5, y + 2); g.lineTo(X + 243, y + 2); g.stroke(); g.strokeStyle = 'rgba(30,22,16,.30)'; g.beginPath(); g.moveTo(X + 5, y + 118); g.lineTo(X + 243, y + 118); g.stroke(); }; if (i === -1) { b(x); b(x + 1024); } else if (!(j % 2) || i < 3) b(x); } speckle(g, w, h, 60000, .14); }));
    const roofs = (hi) => tex(canvas(256, 256, (g, w, h) => { g.fillStyle = hi ? '#808080' : '#f4f4f4'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 256; x++) { const c = .5 + .5 * Math.cos(x / 256 * 6.2832 * 8), v = hi ? 90 + c * 120 : 178 + c * 70; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y * 32, 1, 32); } for (let y = 0; y < 8; y++) { const q = g.createLinearGradient(0, y * 32, 0, y * 32 + 32); q.addColorStop(0, 'rgba(0,0,0,.42)'); q.addColorStop(.16, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(255,255,255,.12)'); g.fillStyle = q; g.fillRect(0, y * 32, w, 32); } if (!hi) speckle(g, w, h, 1500, .08); }), !hi), roofT = roofs(0), roofB = roofs(1);
    const M = this.M = {
      wall: wallMaterials(),
      ground: flat('#ffffff', 1, .5, 0, { map: tex(canvas(1024, 1024, (g, w, h) => { g.fillStyle = '#a3967a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 90, c = ['133,120,88', '184,172,144', '122,122,82', '150,132,104'][i % 4]; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${c},.34)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } speckle(g, w, h, 90000, .2); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${90 + Math.random() * 40},${92 + Math.random() * 30},56,.45)`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 2 + Math.random() * 4); } })) }, 'ground'), green: flat('#ffffff', 1, .5, 1, { map: grass }, 'grass'), pitch: flat('#d5e8bf', 1, .35, 2, { map: grass }, 'grass'), plaza: flat('#ffffff', .8, .15, 2, { map: tile }, 'tile'),
      side: flat('#d9d4cd', .8, .15, 2, { map: tile }, 'tile'), path: flat('#c8bfb4', .7, .15, 3, { map: tile }, 'tile'), road: flat('#ffffff', .4, .35, 4, { map: ns('#686663', 30000, .15), roughness: .92 }, 'road'),
      line: flat('#f4f4ee', .3, 0, 6, { vertexColors: true, roughness: .7 }, 'line'), rail: flat('#6f6458', .8, .3, 5, { vertexColors: true }),
      bank: patch(new T.MeshStandardMaterial({ color: '#a59a86', roughness: .95, side: 2 }), { snow: .5, macro: .4, mat: 'ground' }),
      metal: new T.MeshStandardMaterial({ color: '#e8edf0', roughness: .5, metalness: .3, side: 2 }),
      roof: patch(new T.MeshStandardMaterial({ vertexColors: true, map: roofT, bumpMap: roofB, bumpScale: 3, roughness: .62, metalness: .1, envMapIntensity: .9 }), { mat: 'roof' }), flat: patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), { macro: .3, grain: 1 }),
      solid: patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), { snow: .6, grain: 1 }), gold: new T.MeshStandardMaterial({ color: '#f1bd4b', metalness: .9, roughness: .25 }),
      pole: new T.MeshStandardMaterial({ color: '#87919a', roughness: .5, metalness: .5 }), bulb: new T.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffd9a0', emissiveIntensity: 0 }),
      halo: new T.PointsMaterial({ color: '#ffd59a', size: 3.6, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, map: tex(canvas(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.16, 'rgba(255,255,255,.75)'); q.addColorStop(.45, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); })) }),
      pool: new T.MeshBasicMaterial({ color: '#ffcf8a', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -40, map: tex(canvas(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(.5, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); })) }),
    };
    this.water = new T.Mesh(new T.PlaneGeometry(4200, 4200, 1, 1).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#3b6f78', roughness: .12, metalness: .1, envMapIntensity: 1.3 }));
    this.wt = { value: 0 }; this.water.material.onBeforeCompile = s => {
      s.uniforms.uT = this.wt; s.uniforms.uSnow = uni.snow; s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = 'uniform float uT,uSnow;varying vec3 vWP;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec2 q=vWP.xz;float fd=exp(-length(vViewPosition)*.004);vec2 dd=vec2(sin(q.x*.55+q.y*.2+uT*1.1)+.7*sin(q.x*1.3-q.y*.9+uT*1.7)+.5*sin(q.y*2.7+q.x*2.1-uT*2.3),cos(q.y*.6-q.x*.25+uT*.9)+.7*cos(q.y*1.5+q.x*.8+uT*1.5)+.5*cos(q.x*2.9-q.y*1.9+uT*2.1));
        normal=normalize((viewMatrix*vec4(normalize(vec3(dd.x*.035*fd,1.,dd.y*.035*fd)),0.)).xyz);`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.9),uSnow*.75);').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=mix(.12,.9,uSnow);');
    };
    this.water.position.y = -1.9; this.water.receiveShadow = true; this.scene.add(this.water);
  }
  steppe() { // feather grass, wormwood and grazing animals
    const blade = tex(canvas(128, 128, g => { for (let i = 0; i < 70; i++) { const x = 64 + (Math.random() - .5) * 56, l = 40 + Math.random() * 80; g.strokeStyle = `hsl(${42 + Math.random() * 26},${22 + Math.random() * 22}%,${38 + Math.random() * 30}%)`; g.lineWidth = 1 + Math.random() * 1.6; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x, 128 - l * .6, x + (x - 64) * 1.1 + (Math.random() - .5) * 22, 128 - l); g.stroke(); } }));
    const g = new Geo(); for (let k = 0; k < 3; k++) { const a = k * 1.05, c = Math.cos(a) * .5, d = Math.sin(a) * .5, id = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([p, q]) => g.v(p * c, q * .72, p * d, 0, 1, 0, p * .5 + .5, q, [.72 + q * .28, .72 + q * .28, .72 + q * .28])); g.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); }
    this.tuft = g.build(); this.M.tuft = patch(new T.MeshStandardMaterial({ map: blade, alphaTest: .35, side: 2, vertexColors: true, roughness: 1, envMapIntensity: .4 }), { snow: .7, leaf: 1 });
    const beast = (c, H, L, camel) => { const g = new Geo(), C = rgb(c), D = C.map(v => v * .6), cap = (r, l, x, y, z, rx, k = C, sx = 1) => g.at(new T.CapsuleGeometry(r, l, 4, 10), x, y, z, k, 0, sx, 1, 1, rx); cap(H * .2, L * .5, 0, H * .72, 0, Math.PI / 2, C, .82); for (const x of [-1, 1]) for (const z of [-1, 1]) cap(H * .045, H * .5, x * H * .1, H * .3, z * L * .3, 0, D); if (camel) { for (const z of [-.17, .2]) g.at(new T.SphereGeometry(H * .15, 10, 8), 0, H * .95, z * L, C, 0, .7, 1.25, .9); cap(H * .075, H * .42, 0, H * .92, L * .58, .75, C); cap(H * .07, H * .16, 0, H * 1.13, L * .8, 1.45, C); } else { cap(H * .085, H * .34, 0, H * .93, L * .53, .62, C); cap(H * .075, H * .2, 0, H * 1.08, L * .72, 2.1, C); cap(H * .02, H * .4, 0, H * .6, -L * .52, .15, D); } return g.build(); };
    this.herd = [beast('#b58b5a', 1.95, 2.6, 1), beast('#7a4a2c', 1.6, 2, 0), beast('#5b3b28', 1.45, 2.1, 0)];
  }
  trees() {
    const leaf = tex(canvas(1024, 1024, (g) => { // many small leaves with a midrib, dark ones first so the clump has depth
      const tw = Array.from({ length: 58 }, () => { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 400; return [512 + Math.cos(a) * r, 512 + Math.sin(a) * r, Math.random() * 6.28]; }), ga = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; g.strokeStyle = '#3f3526'; for (const [x, y, a] of tw) { g.lineWidth = 3; g.beginPath(); g.moveTo(x - Math.cos(a) * 62, y - Math.sin(a) * 62); g.lineTo(x + Math.cos(a) * 62, y + Math.sin(a) * 62); g.stroke(); }
      for (let i = 0; i < 2300; i++) { const [cx, cy, ca] = tw[i % 58], al = ga() * 105, ac = ga() * 52, x = Math.max(24, Math.min(1000, cx + Math.cos(ca) * al - Math.sin(ca) * ac)), y = Math.max(24, Math.min(1000, cy + Math.sin(ca) * al + Math.cos(ca) * ac)), k = i / 2300, L = 14 + Math.random() * 10, w = L * (.42 + Math.random() * .14), h = 82 + Math.random() * 30, sat = 26 + Math.random() * 20, li = 13 + k * 22 + Math.random() * 9;
        g.save(); g.translate(x, y); g.rotate(Math.random() * 6.28); const q = g.createLinearGradient(0, -w, 0, w); q.addColorStop(0, `hsl(${h},${sat}%,${li + 6}%)`); q.addColorStop(.5, `hsl(${h},${sat}%,${li}%)`); q.addColorStop(1, `hsl(${h + 6},${sat}%,${li - 5}%)`); g.fillStyle = q; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(-L * .2, -w * 1.5, L, 0); g.quadraticCurveTo(-L * .2, w * 1.5, -L, 0); g.fill(); g.strokeStyle = `hsla(${h - 10},${sat}%,${li + 14}%,.55)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L * .8, 0); g.stroke(); g.restore(); } }));
    const make = (tall, n) => {
      const g = new Geo(), W = tall ? 1.15 : 2.3, H = tall ? 4.2 : 2, cy = tall ? 5.2 : 4.6;
      for (let i = 0; i < n; i++) {
        const u = 1 - 2 * (i + .5) / n, a = i * 2.4, r = Math.sqrt(1 - u * u) * .82, px = Math.cos(a) * r * W, py = u * H * .85, pz = Math.sin(a) * r * W, s = (tall ? 1.25 : 1.75) * (.85 + rnd(i) * .4), ry = rnd(i + 9) * 6.28, tl = rnd(i + 5) - .5;
        const cx = Math.cos(ry) * s, sz = Math.sin(ry) * s, l = Math.hypot(px / W, py / H, pz / W) + .3, N = [px / W / l, py / H / l + .35, pz / W / l], sh = .62 + .38 * (py / H * .5 + .5), c = [sh, sh, sh];
        const tx = Math.sin(tl) * s, id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => g.v(px + p * cx - q * tx * Math.sin(ry), cy + py + q * s * Math.cos(tl), pz + p * sz + q * tx * Math.cos(ry), ...N, p * .5 + .5, q * .5 + .5, c));
        g.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
      } return g.build();
    };
    const trunk = new Geo(); trunk.at(new T.CylinderGeometry(.09, .17, 3.6, 6), 0, 1.8, 0, rgb('#6b5a49'));
    this.tg = [make(0, this.opt.low ? 22 : 40), make(1, this.opt.low ? 20 : 34)]; this.tk = trunk.build();
    this.M.leaf = patch(new T.MeshStandardMaterial({ map: leaf, alphaTest: .45, side: 2, vertexColors: true, roughness: .72, envMapIntensity: .6 }), { snow: .8, leaf: 1 });
    this.lamp = (() => { const g = new Geo(), c = WHITE; g.at(new T.CylinderGeometry(.06, .1, 8, 6), 0, 4, 0, c); g.box(0, 7.95, .9, .08, .08, 1.9, c); g.box(0, 7.86, 1.7, .26, .1, .7, c); return g.build(); })();
    this.bulb = new T.BoxGeometry(.2, .06, .6).translate(0, 7.83, 1.7); this.poolG = new T.PlaneGeometry(23, 23).rotateX(-Math.PI / 2).translate(0, .06, 2.6);
  }
  mesh(g, m, o, cast, recv = true) { if (g.empty) return; const q = new T.Mesh(g.build(), m); q.castShadow = !!cast; q.receiveShadow = recv; o.add(q); }
  inst(geo, mat, list, o, cast, col) {
    if (!list.length) return; const m = new T.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => { m.setMatrixAt(i, x); if (col) m.setColorAt(i, col[i]); });
    m.castShadow = !!cast; m.computeBoundingSphere(); o.add(m); return m;
  }
  load(t) {
    const M = this.M, o = new T.Group(), ox = t.i * this.ts, oz = t.j * this.ts, D = a => a.map(v => v / 10); o.position.set(ox, 0, oz);
    const br = !this.bridge.off && ox < this.bridge.b[0] + 30 && ox + 500 > this.bridge.a[0] - 30 && oz < 60 && oz + 500 > -40 ? this.bridge : null, layer = (ps, m, y, s) => { if (!ps || !ps.length) return; const g = new Geo(); for (const p of ps) g.poly(p.map(D), y, WHITE, s, ox % 1000, oz % 1000); if (br && (m === M.road || m === M.path || m === M.side)) br.cut(g, ox, oz); this.mesh(g, m, o); };
    if (t.g) layer(t.g, M.ground, 0, 25); else { const g = new Geo(); g.poly([[0, 0, 500, 0, 500, 500, 0, 500]], 0, WHITE, 25, ox % 1000, oz % 1000); this.mesh(g, M.ground, o); }
    layer(t.n, M.green, .02, 9); layer(t.f, M.pitch, .03, 9); layer(t.z, M.plaza, .03, 1.7); layer(t.s, M.side, .05, 1.7); layer(t.p, M.path, .055, 1.7); layer(t.a, M.road, .06, 5);
    // banks, bridge parapets
    const bk = new Geo(), rl = new Geo(), seg = [];
    for (const l of t.k || []) { const p = D(l); for (let k = 0; k < p.length - 2; k += 2) bk.face([[p[k], -2.6, p[k + 1]], [p[k + 2], -2.6, p[k + 3]], [p[k + 2], 0, p[k + 3]], [p[k], 0, p[k + 1]]], WHITE); }
    for (const l of t.r || []) {
      const p = D(l); for (let k = 0; k < p.length - 2; k += 2) {
        const a = [p[k], p[k + 1]], b = [p[k + 2], p[k + 3]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05 || br?.near((a[0] + b[0]) / 2 + ox, (a[1] + b[1]) / 2 + oz, 3)) continue;
        bk.face([[a[0], -1.1, a[1]], [b[0], -1.1, b[1]], [b[0], .06, b[1]], [a[0], .06, a[1]]], WHITE);
        const ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; rl.box(mx, 1, mz, L, .09, .1, WHITE, ry); rl.box(mx, .5, mz, L, .05, .05, WHITE, ry);
        for (let d = 0; d < L; d += 2) rl.box(a[0] + (b[0] - a[0]) * d / L, 0, a[1] + (b[1] - a[1]) * d / L, .08, 1.05, .08, WHITE, ry);
        seg.push([a[0] + ox, a[1] + oz, b[0] + ox, b[1] + oz]);
      }
    }
    this.mesh(bk, M.bank, o); this.mesh(rl, M.metal, o, true);
    const rr = new Geo(), g1 = rgb('#8d8478'), g2 = rgb('#b9bcc0'), g3 = rgb('#4f453d');
    for (const l of t.l || []) {
      const p = D(l); for (let k = 0; k < p.length - 2; k += 2) {
        const [a, b, c, d] = [p[k], p[k + 1], p[k + 2], p[k + 3]], L = Math.hypot(c - a, d - b); if (L < .1) continue; const nx = -(d - b) / L * .76, nz = (c - a) / L * .76, ux = (c - a) / L, uz = (d - b) / L;
        rr.ribbon(a, b, c, d, 3.2, .07, g1); for (let s = .4; s < L; s += 1.4) rr.ribbon(a + ux * s, b + uz * s, a + ux * (s + .25), b + uz * (s + .25), 2.5, .075, g3);
        for (const q of [1, -1]) rr.ribbon(a + nx * q, b + nz * q, c + nx * q, d + nz * q, .12, .08, g2);
      }
    }
    this.mesh(rr, M.rail, o);
    this.lines(t, o, ox, oz);
    // buildings
    const W = M.wall.map(() => new Geo()), pr = new Geo(), fr = new Geo();
    const doors = []; for (const b of t.b || []) {
      { const id = which(b[2] / 10 + ox, b[3] / 10 + oz); if (id) { const q = b.slice(2).map(v => v / 10), d = mall(this, id, q, ox, oz, o); if (d) doors.push(d); for (let k = 0; k < q.length; k += 2) { const j = (k + 2) % q.length; seg.push([q[k] + ox, q[k + 1] + oz, q[j] + ox, q[j + 1] + oz]); } continue; } }
      const t0 = b[0], h = b[1] / 10, p = b.slice(2).map(v => v / 10), n = p.length / 2, sd = p[0] * 3.1 + p[1] * 7.7 + n, ty = wallKind(t0, h, sd), wc = (ty === 5 || ty === 6 ? BRICK : WALLC[t0])[rnd(sd) * (ty === 5 || ty === 6 ? BRICK : WALLC[t0]).length | 0], g = W[ty], fl = Math.max(1, Math.round(h / FLOOR[ty])), v0 = Math.floor(rnd(sd + 3) * 4) / 4 + (rnd(sd + 9) * 16 | 0) * 8, sh = .86 + rnd(sd + 1) * .2, c = wc.map(q => q * sh), cb = c.map(q => q * .7);
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, ax = p[2 * k], az = p[2 * k + 1], bx = p[2 * j], bz = p[2 * j + 1], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < .05) continue;
        const nx = dz / L, nz = -dx / L, nb = L < 1.6 ? 0 : Math.max(1, Math.round(L / BAY[ty])), u0 = (Math.floor(rnd(sd + k) * 4)) / 4 + (rnd(sd + k * 1.7) * 50 | 0), u1 = nb ? u0 + nb / 4 : u0 + .02;
        const a = g.v(ax, 0, az, nx, 0, nz, u0, v0, cb), d = g.v(bx, 0, bz, nx, 0, nz, u1, v0, cb), e = g.v(bx, h, bz, nx, 0, nz, u1, v0 + fl / 4, c), f = g.v(ax, h, az, nx, 0, nz, u0, v0 + fl / 4, c);
        g.i.push(d, a, f, d, f, e); seg.push([ax + ox, az + oz, bx + ox, bz + oz]);
        if (L > 2) { const ry = Math.atan2(-dz, dx), mx = (ax + bx) / 2 + nx * .03, mz = (az + bz) / 2 + nz * .03, pc = PLINTH[rnd(sd + 5) * PLINTH.length | 0]; fr.box(mx, 0, mz, L + .1, t0 === 0 ? .5 : .75, .12, pc, ry); if (t0 === 0 && rnd(sd + 17) < .45 && !this.opt.low) { fr.box(mx, h - .34, mz, L + .16, .24, .14, WHITE, ry); for (const [X, Z] of [[ax, az]]) fr.box(X, .5, Z, .5, h - .8, .5, rnd(sd + 18) < .5 ? WHITE : pc, ry); }
          if (t0 === 1 && fl > 3) { const ac = ACC[rnd(sd + 33) * ACC.length | 0]; fr.box(mx, h - 1.1, mz, L + .16, 1, .16, ac, ry); fr.box(mx, .75, mz, L + .12, FLOOR[ty] * .16, .13, ac, ry); if (nb > 5) for (let q = 1; q < nb / 6; q++) { const d = q * 6 * L / nb; if (d < L - 2) fr.box(ax + dx / L * d + nx * .04, 0, az + dz / L * d + nz * .04, .55, h, .2, ac, ry); } }
          if (t0 === 3) { fr.box(mx, h - .5, mz, L + .5, .5, .5, WHITE, ry); } }
      }
      if (n === 4 && t0 !== 1 && t0 !== 2 && h < 9) this.hip(pr, p, h, ROOFC[rnd(sd + 8) * ROOFC.length | 0], rnd(sd + 6), g, c, fr, rnd(sd + 41));
      else {
        fr.poly([p], h, FLAT[rnd(sd) * 3 | 0]); if (h > 9) {
          const i = 1 + (rnd(sd + 2) * (n - 1) | 0), mx = p.filter((_, k) => k % 2 == 0).reduce((a, b) => a + b) / n, mz = p.filter((_, k) => k % 2).reduce((a, b) => a + b) / n;
          for (let k = 0; k < n; k++) { const j = (k + 1) % n, L = Math.hypot(p[2 * j] - p[2 * k], p[2 * j + 1] - p[2 * k + 1]); if (L > 1) fr.box((p[2 * j] + p[2 * k]) / 2, h - .1, (p[2 * j + 1] + p[2 * k + 1]) / 2, L, .9, .25, c, Math.atan2(-(p[2 * j + 1] - p[2 * k + 1]), p[2 * j] - p[2 * k])); }
          fr.box(mx * .7 + p[2 * i] * .3, h, mz * .7 + p[2 * i + 1] * .3, 3, 2.4, 4, c);
        }
      }
    }
    W.forEach((g, k) => this.mesh(g, M.wall[k], o, true)); this.mesh(pr, M.roof, o, true); this.mesh(fr, M.flat, o, true);
    // trees and lamps
    const TT = [[], []], TC = [[], []], tk = [], q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), mk = (x, z, s, r, sy = s) => new T.Matrix4().compose(new T.Vector3(x, 0, z), q.setFromAxisAngle(up, r), new T.Vector3(s, sy, s));
    for (let k = 0; k < (t.t || []).length; k += 2) { const x = t.t[k] / 10, z = t.t[k + 1] / 10; if (br?.near(x + ox, z + oz, 1.5)) continue; const r = rnd(x * 5 + z), v = r < .28 ? 1 : 0, s = .75 + rnd(x + z * 3) * .65, m = mk(x, z, s, r * 6.28, s * (.9 + rnd(z) * .3)); TT[v].push(m); tk.push(m); TC[v].push(new T.Color().setHSL(.23 + rnd(x) * .07, .25, .78 + rnd(z + 4) * .2)); }
    TT.forEach((l, v) => this.inst(this.tg[v], M.leaf, l, o, true, TC[v])); this.inst(this.tk, M.solid, tk, o);
    const lm = []; for (let k = 0; k < (t.m || []).length; k += 3) { if (br?.near(t.m[k] / 10 + ox, t.m[k + 1] / 10 + oz, 2)) continue; const a = t.m[k + 2] / 100; lm.push(mk(t.m[k] / 10, t.m[k + 1] / 10, 1, Math.atan2(Math.cos(a), Math.sin(a)))); }
    this.inst(this.lamp, M.pole, lm, o); this.inst(this.bulb, M.bulb, lm, o); this.inst(this.poolG, M.pool, lm, o);
    const g = new Geo(); for (const [x, z, r] of this.w.tanks) if (this.key(x, z) === t.i + ',' + t.j) { const h = Math.min(12, 4 + r * .5); g.at(new T.CylinderGeometry(r, r, h, 20), x - ox, h / 2, z - oz, rgb('#e6e8e4')); g.at(new T.ConeGeometry(r, r * .16, 20), x - ox, h + r * .08, z - oz, rgb('#cfd3d0')); for (let k = 0; k < 10; k++) { const a = k * .628, b = a + .628; seg.push([x + Math.cos(a) * r, z + Math.sin(a) * r, x + Math.cos(b) * r, z + Math.sin(b) * r]); } }
    for (const [x, z] of this.w.bus) if (this.key(x, z) === t.i + ',' + t.j) this.shelter(g, x, z, ox, oz);
    this.pylons(t, g, o, ox, oz); this.mesh(g, M.solid, o, true); this.wild(t, o, ox, oz, tk);
    for (const [n, q] of this.signs.get(t.i + ',' + t.j) || []) { const w = q.e.w / 2 + 2.2, p = new T.Group(), b = new Geo(); p.position.set(q.x - q.dz * w - ox, 0, q.z + q.dx * w - oz); p.rotation.y = Math.atan2(-q.dx, -q.dz); for (const s of [-1.3, 1.3]) b.box(s, 0, -.06, .1, 3.2, .1, rgb('#8b959c')); b.box(0, 2, -.03, 3.5, 1.1, .05, rgb('#dfe5e8')); this.mesh(b, M.solid, p, true); const m = new T.MeshStandardMaterial({ map: sign(n[0], { bg: '#ffffff', fg: '#10181c', w: 512, h: 160, font: 92 }), roughness: .5 }); for (const r of [0, Math.PI]) { const f = new T.Mesh(this.board ||= new T.PlaneGeometry(3.4, 1.04), m); f.position.set(0, 2.55, r ? -.07 : .01); f.rotation.y = r; p.add(f); } o.add(p); o.userData.sign = m; }
    this.scene.add(o); this.live.set(t.i + ',' + t.j, { o, t, doors, cells: this.collide(seg), ox, oz });
  }
  pylons(t, g, o, ox, oz) { // power lines: each tower is wired to its two nearest neighbours
    if (!t.w) return; const c = rgb('#9aa3a8'), all = [], wires = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const n = this.tiles.get((t.i + i) + ',' + (t.j + j)); if (n?.w) for (let k = 0; k < n.w.length; k += 2) all.push([n.w[k] / 10 + i * this.ts, n.w[k + 1] / 10 + j * this.ts]); }
    for (let k = 0; k < t.w.length; k += 2) {
      const x = t.w[k] / 10, z = t.w[k + 1] / 10, nb = all.map(p => [Math.hypot(p[0] - x, p[1] - z), p]).filter(q => q[0] > 1 && q[0] < 480).sort((a, b) => a[0] - b[0]).slice(0, 2), d = nb[0] ? [nb[0][1][0] - x, nb[0][1][1] - z] : [1, 0], r = Math.atan2(-d[1], d[0]) + Math.PI / 2, cs = Math.cos(r), sn = Math.sin(r);
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.at(new T.CylinderGeometry(.07, .1, 22.2, 4), x + i * .95, 11, z + j * .95, c, 0, 1, 1, 1, -j * .075, i * .075); for (let y = 3; y < 21; y += 4.5) { const w = 3.6 * (1 - y / 26); g.box(x, y, z, w, .08, w, c, 0); } for (const y of [16.5, 20.5]) g.box(x, y, z, y > 18 ? 6 : 8.4, .18, .3, c, r);
      for (const [, p] of nb) for (const [off, y] of [[-4, 16.2], [4, 16.2], [-2.8, 20.2], [2.8, 20.2]]) { const ax = x + cs * off, az = z - sn * off, bx = p[0] + cs * off, bz = p[1] - sn * off; for (let k = 0; k < 8; k++) for (const u of [k / 8, (k + 1) / 8]) wires.push(ax + (bx - ax) * u, y - 5 * u * (1 - u) * 4 * .6, az + (bz - az) * u); }
    }
    if (wires.length) { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(wires, 3)); o.add(new T.LineSegments(q, this.M.wire ||= new T.LineBasicMaterial({ color: '#3a4247', transparent: true, opacity: .7 }))); }
  }
  wild(t, o, ox, oz, tk) { // grass and animals wherever nothing is built
    const nb = (t.b || []).length, sd = t.i * 13.7 + t.j * 7.31, n = nb > 220 ? 0 : Math.round((nb > 60 ? 90 : nb > 12 ? 170 : 1150) * (this.opt.low ? .4 : 1)); if (!n) return; const l = [], c = [], q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), roads = [...this.w.around(ox + 250, oz + 250, 300)], free = (x, z, m) => { for (const e of roads) { const p = e.pts, r = e.w / 2 + m; for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dz = p[i + 1] - p[i - 1], u = Math.max(0, Math.min(1, ((x - p[i - 2]) * dx + (z - p[i - 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.abs(p[i - 2] + dx * u - x) < r && Math.abs(p[i - 1] + dz * u - z) < r) return false; } } return !(t.g && this.inWater(x, z)); };
    for (let k = 0; k < n; k++) { const x = rnd(sd + k * 1.7) * 500, z = rnd(sd + k * 2.9 + 5) * 500, s = .6 + rnd(k + sd) * 1.1; if (!free(x + ox, z + oz, 1.6)) continue; l.push(new T.Matrix4().compose(new T.Vector3(x, -.03, z), q.setFromAxisAngle(up, k), new T.Vector3(s * 1.2, s * .8, s * 1.2))); c.push(new T.Color().setHSL(.1 + rnd(k) * .1, .3, .72 + rnd(k + 3) * .25)); }
    this.inst(this.tuft, this.M.tuft, l, o, false, c);
    if (nb < 6 && rnd(sd + 77) < .16) { const kind = rnd(sd + 5) * 3 | 0, cx = 90 + rnd(sd + 6) * 320, cz = 90 + rnd(sd + 8) * 320, a = []; for (let k = 0; k < 6 + kind * 3; k++) { const x = cx + (rnd(sd + k * 3) - .5) * 80, z = cz + (rnd(sd + k * 5) - .5) * 80, s = .8 + rnd(sd + k) * .3; if (free(x + ox, z + oz, 7)) a.push(new T.Matrix4().compose(new T.Vector3(x, 0, z), q.setFromAxisAngle(up, rnd(sd + k * 7) * 6.28), new T.Vector3(s, s, s))); } this.inst(this.herd[kind], this.M.solid, a, o, true); }
  }
  shelter(g, x, z, ox, oz) { const e = this.w.near(x, z, 30, 4); if (!e) return; const r = Math.atan2(-(e.dz), e.dx), c = rgb('#1d7c99'), s = Math.sign(-e.dz * (x - e.x) + e.dx * (z - e.z)) || 1, off = e.e.w / 2 + 1.7, X = e.x - e.dz * s * off - ox, Z = e.z + e.dx * s * off - oz; g.box(X, 2.4, Z, 4.2, .12, 1.6, c, r); g.box(X - e.dz * s * .7, 0, Z + e.dx * s * .7, 4.2, 2.4, .08, rgb('#a9c6cf'), r); g.box(X, .45, Z, 3, .08, .45, rgb('#a0703f'), r); }
  hip(g, p, h, c, r, wl, wc, fr, q) { // hipped, gabled, half-hipped or a tall attic roof
    let P = [0, 1, 2, 3].map(k => [p[2 * k], p[2 * k + 1]]); const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); if (d(P[0], P[1]) < d(P[1], P[2])) P = [P[1], P[2], P[3], P[0]];
    const L = (d(P[0], P[1]) + d(P[2], P[3])) / 2, w = (d(P[1], P[2]) + d(P[3], P[0])) / 2, cx = (P[0][0] + P[1][0] + P[2][0] + P[3][0]) / 4, cz = (P[0][1] + P[1][1] + P[2][1] + P[3][1]) / 4, O = P.map(q => { const l = Math.hypot(q[0] - cx, q[1] - cz) || 1; return [q[0] + (q[0] - cx) / l * .55, h - .12, q[1] + (q[1] - cz) / l * .55]; });
    const tall = q > .8 && w > 6, H = h + Math.min(w * (tall ? .52 : .2 + q * .16), tall ? 4.4 : 2.7), m1 = [(P[3][0] + P[0][0]) / 2, (P[3][1] + P[0][1]) / 2], m2 = [(P[1][0] + P[2][0]) / 2, (P[1][1] + P[2][1]) / 2], k = r < .4 ? 0 : Math.min(.46, w * .42 / L), A = [m1[0] + (m2[0] - m1[0]) * k, H, m1[1] + (m2[1] - m1[1]) * k], B = [m2[0] + (m1[0] - m2[0]) * k, H, m2[1] + (m1[1] - m2[1]) * k];
    const c2 = c.map(v => v * .9), F = (q, k) => { const [a, b] = q, l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, ux = (b[0] - a[0]) / l, uz = (b[2] - a[2]) / l; g.face(q, k, q.map(p => { const X = p[0] - a[0], Z = p[2] - a[2], u = X * ux + Z * uz, v = Math.hypot(X - ux * u, Z - uz * u, p[1] - a[1]); return [u / 2.8, -v / 2.8]; })); }; F([O[1], O[0], A, B], c); F([O[3], O[2], B, A], c); if (k) { F([O[2], O[1], B], c2); F([O[0], O[3], A], c2); } else { const wa = (a, b, t) => fr.face([[a[0], h, a[1]], [b[0], h, b[1]], [t[0], H - .12, t[2]]], wc.map(v => v * .86)); wa(P[2], P[1], B); wa(P[0], P[3], A); g.face([O[1], O[2], B], c2); g.face([O[3], O[0], A], c2); }
    if (tall) { // dormer windows in the attic
      const ux = (P[1][0] - P[0][0]) / L, uz = (P[1][1] - P[0][1]) / L, ry = Math.atan2(-uz, ux), n = L > 11 ? 2 : 1, fm = rgb('#f3f1ea'), gl = rgb('#2a3842'); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const t = (n > 1 ? (i - .5) * L * .42 : 0), X = cx + ux * t - uz * s * w * .27, Z = cz + uz * t + ux * s * w * .27; fr.box(X, h + .5, Z, 1.7, 1.7, w * .3, wc, ry); fr.box(X, h + 2.2, Z, 2.1, .14, w * .36, c, ry); const e = w * .152; fr.box(X - uz * s * e, h + .85, Z + ux * s * e, 1.15, 1.1, .1, fm, ry); fr.box(X - uz * s * (e + .03), h + .95, Z + ux * s * (e + .03), .95, .9, .08, gl, ry); }
    }
  }
  lines(t, o, ox, oz) { // lane markings follow the real street axes
    const g = new Geo(), W = rgb('#f5f5f0'), wd = this.w, ts = this.ts;
    for (const e of wd.around(ox + ts / 2, oz + ts / 2, ts / 2)) {
      if (e.rank > 3 || e.deck) continue; const j = n => wd.adj[n].length > 2, a0 = j(e.a) ? 9 : 0, a1 = e.len - (j(e.b) ? 9 : 0); if (a1 - a0 < 2) continue; const h = e.w / 2 - .3;
      const S = (s, f, off, w = .15) => { const A = wd.at(e, s), X = A.x - ox, Z = A.z - oz; if (X < 0 || Z < 0 || X >= ts || Z >= ts) return; const B = wd.at(e, f); g.ribbon(X - A.dz * off, Z + A.dx * off, B.x - ox - B.dz * off, B.z - oz + B.dx * off, w, .07, W); };
      const solid = (...o) => { for (let s = a0; s < a1 - .1; s += 5) for (const q of o) S(s, Math.min(a1, s + 5), q); }, dash = (...o) => { for (let s = a0; s < a1 - 2; s += 7) for (const q of o) S(s, Math.min(a1, s + 3), q); };
      if (e.one) { if (e.w > 7) dash(0); solid(h, -h); } else if (e.w >= 13) { solid(.15, -.15, h, -h); dash(3.5, -3.5); } else { dash(0); if (e.rank < 3) solid(h, -h); }
      for (const [n, s] of [[e.a, 6.6], [e.b, e.len - 6.6]]) if (wd.sig.has(n) && e.len > 25) for (let q = -e.w / 2 + .6; q < e.w / 2; q += 1.1) S(s - 1.7, s + 1.7, q, .5);
    }
    this.mesh(g, this.M.line, o);
  }
  // spatial hash of wall segments for collisions
  collide(seg) {
    const cells = []; for (const s of seg) { const a = Math.floor(Math.min(s[0], s[2]) / 20), b = Math.floor(Math.max(s[0], s[2]) / 20), c = Math.floor(Math.min(s[1], s[3]) / 20), d = Math.floor(Math.max(s[1], s[3]) / 20); for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const k = i * 100003 + j; let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(s); cells.push([k, s]); } } return cells;
  }
  push(p, r, y = 0) { // push circle out of walls; returns contact normal
    let hit = null; const no = y > 1 ? 2 : 1; const a = Math.floor(p.x / 20), b = Math.floor(p.z / 20);
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const s of this.grid.get(i * 100003 + j) || []) {
      if (s[4] === no && (no === 2 || y < .8 && this.bridge.prof(this.bridge.loc(p.x, p.z)[0]) > 1.1)) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((p.x - s[0]) * dx + (p.z - s[1]) * dz) / (dx * dx + dz * dz || 1))), ex = p.x - s[0] - dx * t, ez = p.z - s[1] - dz * t, d = Math.hypot(ex, ez);
      if (d < r && d > 1e-4) { p.x += ex / d * (r - d); p.z += ez / d * (r - d); hit = { x: ex / d, z: ez / d }; }
    } return hit;
  }
  blocked(x0, z0, x1, z1) { // is there a wall between two points (camera)
    let best = 1; const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 10), seen = new Set();
    for (let k = 0; k <= n; k++) { const i = Math.floor((x0 + (x1 - x0) * k / n) / 20), j = Math.floor((z0 + (z1 - z0) * k / n) / 20), key = i * 100003 + j; if (seen.has(key)) continue; seen.add(key); for (const s of this.grid.get(key) || []) { if (s[4]) continue; const rx = x1 - x0, rz = z1 - z0, sx = s[2] - s[0], sz = s[3] - s[1], q = rx * sz - rz * sx; if (Math.abs(q) < 1e-6) continue; const t = ((s[0] - x0) * sz - (s[1] - z0) * sx) / q, u = ((s[0] - x0) * rz - (s[1] - z0) * rx) / q; if (t > 0 && t < best && u >= 0 && u <= 1) best = t; } }
    return best;
  }
  floor(x, z, y) { return this.bridge.y(x, z, y); }
  inWater(x, z, y = 0) {
    if (y > 1.2) return false;
    const t = this.tiles.get(this.key(x, z)); if (!t || !t.g) return false; const px = (x - t.i * this.ts) * 10, pz = (z - t.j * this.ts) * 10;
    const inr = r => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > pz) !== (r[j + 1] > pz) && px < (r[j] - r[i]) * (pz - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; }, any = l => (l || []).some(p => inr(p[0]) && !p.slice(1).some(inr));
    return !any(t.g) && !any(t.a) && !any(t.s) && !any(t.p);
  }
  update(x, z, dt) { // load the nearest missing tile, drop far ones; returns how many are still missing
    this.wt.value += dt; uni.time.value = this.wt.value; this.details(x, z); this.water.position.x = x; this.water.position.z = z; const R = this.opt.radius, ts = this.ts; let best = null, bd = 1e9, miss = 0;
    if (!(this.retry > performance.now())) this.ensure(x, z).catch(() => { });
    const d = (i, j) => Math.hypot(Math.max(0, Math.abs((i + .5) * ts - x) - ts / 2), Math.max(0, Math.abs((j + .5) * ts - z) - ts / 2));
    for (const [k, L] of this.live) if (d(L.t.i, L.t.j) > R + 260) this.drop(k, L);
    for (let i = Math.floor((x - R) / ts); i <= Math.floor((x + R) / ts); i++) for (let j = Math.floor((z - R) / ts); j <= Math.floor((z + R) / ts); j++) { const q = d(i, j); if (q >= R || this.live.has(i + ',' + j)) continue; miss++; if (q < bd && this.known(i, j)) { bd = q; best = this.tiles.get(i + ',' + j) || { i, j }; } }
    if (best) this.load(best); return best ? miss - 1 : miss;
  }
  kind(t, h, s) { return wallKind(t, h, s); }
  details(x, z) { // doors, fences, porch lamps and signs exist only around the player
    let b = null, bd = this.opt.low ? 130 : 230; const far = this.opt.low ? 260 : 420, s = this.ts, half = s / 2; for (const L of this.live.values()) { const d = Math.hypot(Math.max(0, Math.abs(L.ox + half - x) - half), Math.max(0, Math.abs(L.oz + half - z) - half)); if (!L.d) { if (d < bd) { bd = d; b = L; } } else if (d > far) { L.o.remove(L.d.g); this.undo(L.d.cells); L.d.g.traverse(m => { if (m.geometry) m.geometry.dispose(); }); L.d = null; } }
    if (b) { b.d = detail(this, b); b.o.add(b.d.g); b.d.cells = this.collide(b.d.seg); }
  }
  undo(cells) { for (const [c, s] of cells) { const l = this.grid.get(c); if (l) { const i = l.indexOf(s); if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } if (!l.length) this.grid.delete(c); } } }
  posts(c, r) { // trunks and lamp posts near a walker; the list is rebuilt every few metres
    if (!this.pl || Math.hypot(c.x - this.pl.x, c.z - this.pl.z) > 8) { const l = []; for (const L of this.live.values()) { if (c.x < L.ox - 20 || c.z < L.oz - 20 || c.x > L.ox + this.ts + 20 || c.z > L.oz + this.ts + 20) continue; const t = L.t, add = (a, n, R) => { for (let k = 0; a && k < a.length; k += n) { const x = a[k] / 10 + L.ox, z = a[k + 1] / 10 + L.oz; if (Math.abs(x - c.x) < 14 && Math.abs(z - c.z) < 14 && !(this.bridge && !this.bridge.off && this.bridge.near(x, z, 2))) l.push([x, z, R]); } }; add(t.t, 2, .2); add(t.m, 3, .12); } this.pl = { x: c.x, z: c.z, l }; }
    for (const [x, z, R] of this.pl.l) { const X = c.x - x, Z = c.z - z, d = Math.hypot(X, Z), m = r + R; if (d < m && d > 1e-4) { c.x = x + X / d * m; c.z = z + Z / d * m; } }
  }
  door(x, z, m = 2.6) { let b = null; for (const L of this.live.values()) if (x > L.ox - 20 && z > L.oz - 20 && x < L.ox + 520 && z < L.oz + 520) for (const d of [...L.doors, ...(L.d?.doors || [])]) { const q = Math.hypot(d.x - x, d.z - z) - (d.mall ? 2 : 0); if (q < m) { m = q; b = d; } } return b; }
  drop(k, L) { if (L.d) this.undo(L.d.cells); this.scene.remove(L.o); L.o.userData.sign?.map.dispose(); L.o.userData.sign?.dispose(); const keep = new Set([this.board, this.tuft, ...this.herd, this.bulb, this.lamp, this.tk, this.poolG, ...this.tg]); L.o.traverse(m => { if (m.geometry && !keep.has(m.geometry)) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); for (const [c, s] of L.cells) { const l = this.grid.get(c); if (l) { const i = l.indexOf(s); if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } if (!l.length) this.grid.delete(c); } } this.live.delete(k); }
  setNight(n) { this.M.wall.forEach((m, k) => m.emissiveIntensity = n * (k === 2 ? .8 : 1)); uni.night.value = n > .1 ? 1 : 0; night(this.M, n); this.M.halo.opacity = n > .1 ? .9 : 0; this.M.halo.visible = n > .1; if (this.M.sg) this.M.sg.emissiveIntensity = .06 + n * 1.25; this.M.bulb.emissiveIntensity = n * 6; this.M.pool.opacity = n * .62; this.M.pool.visible = n > .02; }
  setWet(w) { uni.wet.value = w; this.M.road.roughness = .92 - w * .62; this.M.road.color.setScalar(1 - w * .35); this.M.side.roughness = this.M.plaza.roughness = .95 - w * .45; }

  ll(lon, lat) { const [a, , kx, kr, m0] = this.w.origin; return [(lon - a) * kx, -(Math.asinh(Math.tan(lat * Math.PI / 180)) - m0) * kr]; }
  marks() { // hand-modelled landmarks at their real coordinates
    const M = this.M, S = this.scene, seg = [], W = rgb('#f6f1e6'), root = new T.Group(); S.add(root);
    const cyl = (a, b, h, n = 16) => new T.CylinderGeometry(a, b, h, n), dome = (r, k = 1) => new T.SphereGeometry(r, 28, 14, 0, 6.2832, 0, Math.PI / 2 * k);
    const grp = (x, z, r = 0) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = r; root.add(g); return g; }, put = (g, geo, m, cast = true) => { const q = new T.Mesh(geo instanceof Geo ? geo.build() : geo, m); q.castShadow = cast; q.receiveShadow = true; g.add(q); return q; };
    const wall = (x, z, r, w, d) => { const c = Math.cos(r), s = Math.sin(r), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c]); P.forEach((p, i) => { const q = P[(i + 1) % 4]; seg.push([...p, ...q]); }); };
    const panel = (g, text, x, y, z, w, h, r = 0, o) => { const m = new T.MeshStandardMaterial({ map: sign(text, o), emissive: '#ffffff', emissiveIntensity: .12, transparent: o?.bg === null, roughness: .6 }); m.emissiveMap = m.map; const q = new T.Mesh(new T.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.rotation.y = r; g.add(q); return q; };
    { // Imangali central mosque
      const [x, z] = this.ll(51.90055, 47.10582), g = grp(x, z, -.35), a = new Geo(), b = new Geo(), blue = rgb('#2b8fb0');
      a.box(0, 0, 0, 34, .8, 34, rgb('#cfc6b6')); a.box(0, .8, 0, 27, 10, 27, W); a.box(0, 10.8, 0, 19, 3, 19, W); a.at(cyl(7.6, 7.6, 4, 28), 0, 15, 0, W);
      for (let s = 0; s < 4; s++) { const r = s * Math.PI / 2, c = Math.cos(r), n = Math.sin(r); a.box(13.8 * n, .8, 13.8 * c, 8, 9.6, 1, rgb('#e9dfc9'), r); b.box(14.35 * n, .8, 14.35 * c, 4, 6.5, .1, blue, r); for (const o of [-9, -6, 6, 9]) b.box(13.55 * n + o * c, 3, 13.55 * c - o * n, 1.3, 5, .1, rgb('#33596b'), r); }
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { a.at(cyl(1.25, 1.5, 24, 12), i * 15.5, 12, j * 15.5, W); a.at(cyl(2, 1.4, 1, 12), i * 15.5, 19, j * 15.5, W); b.at(new T.ConeGeometry(1.5, 5, 12), i * 15.5, 26.5, j * 15.5, blue); a.at(cyl(1, 1, 2, 12), i * 15.5, 23, j * 15.5, W); b.at(dome(2.8), i * 8.6, 11, j * 8.6, blue); }
      put(g, a, M.solid); put(g, b, M.solid); const d = put(g, dome(8, 1.15), new T.MeshStandardMaterial({ color: '#2b93b5', roughness: .25, metalness: .3 })); d.position.y = 17; d.scale.y = 1.05;
      const t = put(g, cyl(.12, .12, 4, 6), M.gold); t.position.y = 27; const m = put(g, new T.TorusGeometry(.8, .16, 6, 16, 4.6), M.gold); m.position.y = 29.6; wall(x, z, -.35, 30, 30);
    }
    const rect = q => { const a = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), b = Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]), cx = (q[0][0] + q[2][0]) / 2, cz = (q[0][1] + q[2][1]) / 2, i = a > b ? 0 : 1; return [cx, cz, Math.atan2(-(q[i + 1][1] - q[i][1]), q[i + 1][0] - q[i][0]), Math.max(a, b), Math.min(a, b)]; };
    { // Uspensky cathedral
      const [x, z, r, L, D] = rect(this.w.marks.church), g = grp(x, z, r), a = new Geo(), b = new Geo(), bl = rgb('#5d8fb5'), wh = rgb('#f7f5ef'); a.box(0, 0, 0, L * .62, 8.5, D * .95, wh); a.box(0, 8.5, 0, 9, 3.5, 9, wh); a.box(L * .38, 0, 0, 6.5, 13, 6.5, wh); a.at(cyl(2.4, 2.4, 5, 8), L * .38, 15.5, 0, wh); a.box(-L * .38, 0, 0, L * .22, 6, D * .7, wh);
      a.at(cyl(3, 3, 5, 12), 0, 14.5, 0, wh); for (const s of [-1, 1]) for (let k = -2; k < 3; k++) b.box(k * 4.4, 2.4, s * D * .478, 1.3, 3.6, .15, rgb('#40596b')); b.at(new T.ConeGeometry(2.7, 5, 8), L * .38, 20.5, 0, bl);
      put(g, a, M.solid); put(g, b, M.solid); const on = new T.LatheGeometry([[0, 0], [2.6, 0], [3.4, 1.2], [3.5, 2.3], [2.7, 3.8], [1.2, 5.2], [.35, 6.6], [0, 7.6]].map(p => new T.Vector2(...p)), 24);
      const oni = (X, Y, Z, s) => { const q = put(g, on, M.gold); q.position.set(X, Y, Z); q.scale.setScalar(s); const c = new Geo(); c.box(0, 0, 0, .14, 2.6, .14, WHITE); c.box(0, 1.6, 0, 1.2, .14, .14, WHITE); const e = put(g, c, M.gold); e.position.set(X, Y + 7.4 * s, Z); };
      oni(0, 17, 0, 1); oni(L * .38, 22.4, 0, .4); for (const i of [-1, 1]) for (const j of [-1, 1]) oni(i * L * .22, 8.5, j * D * .33, .42); wall(x, z, r, L, D);
    }
    { // railway station
      const [x, z, r, L, D] = rect(this.w.marks.station), g = grp(x, z, r), a = new Geo(), c = rgb('#f0dcae'), w = rgb('#fbf7ec'), gl = rgb('#3d5a6b'); a.box(0, 0, 0, L, 9, D, c); a.box(0, 9, 0, L + 1, .7, D + 1, w); a.box(0, 0, 0, 18, 14, D + 3, c); a.box(0, 14, 0, 19, .8, D + 4, w); a.at(new T.CylinderGeometry(.1, 5, 5, 4), 0, 17, 0, rgb('#3d7a6a'), .785);
      for (const s of [-1, 1]) { for (let k = 0; k < 14; k++) { const X = -L / 2 + 2.5 + k * (L - 5) / 13; if (Math.abs(X) > 9.5) { a.box(X, 1, s * (D / 2 + .05), 1.8, 3, .15, gl); a.box(X, 5.2, s * (D / 2 + .05), 1.8, 2.6, .15, gl); } } for (let k = -2; k < 3; k++) { a.at(cyl(.5, .55, 10, 10), k * 3.6, 5, s * (D / 2 + 2.4), w); } a.box(0, 10, s * (D / 2 + 2), 18, 1.2, 2.4, w); a.box(0, 0, s * (D / 2 + 1.55), 12, 7, .1, gl); panel(g, 'АТЫРАУ', 0, 12.6, s * (D / 2 + 1.6), 9, 2, s > 0 ? 0 : Math.PI, { bg: null, fg: '#17465a' }); } put(g, a, M.solid); wall(x, z, r, L, D + 4);
    }
    { // airport
      const [x, z, r, L, D] = rect(this.w.marks.airport), g = grp(x, z, r), a = new Geo(), W2 = rgb('#eef2f3'); a.box(0, 0, 0, L, 1, D, rgb('#9aa3a8')); a.box(0, 9.5, 0, L + 6, .6, D + 10, W2); for (let k = 0; k < 12; k++) for (const s of [-1, 1]) a.at(cyl(.25, .25, 9.5, 8), -L / 2 + k * L / 11, 4.75, s * (D / 2 + 3.6), W2); put(g, a, M.solid);
      const gm = M.wall[2], q = new Geo(); q.box(0, 1, 0, L, 8.5, D, WHITE); const ge = q.build(); { const p = ge.attributes.position, u = ge.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + p.getZ(i)) / 12.8, p.getY(i) / 14.8); } put(g, ge, gm); const ar = put(g, new T.CylinderGeometry(D * .8, D * .8, L * .5, 24, 1, true, -.7, 1.4).rotateZ(Math.PI / 2), M.metal); ar.position.y = 14 - D * .8; ar.rotation.x = -Math.PI / 2; ar.visible = false;
      for (const s of [-1, 1]) panel(g, 'АТЫРАУ · ATYRAU', 0, 12, s * (D / 2 + 4.8), 30, 3.4, s > 0 ? 0 : Math.PI, { w: 1024, h: 116, font: 100 }); wall(x, z, r, L, D);
      const pl = new Geo(), wh = rgb('#ffffff'), tq = rgb('#14a3b8'); pl.at(new T.CapsuleGeometry(1.9, 26, 6, 16), 0, 3.6, 0, wh, 0, 1, 1, 1, Math.PI / 2); pl.box(0, 3, 0, 30, .3, 3.6, wh); pl.box(0, 4.4, -13.5, 10, .2, 2.2, wh); pl.box(0, 5, -14, .3, 5.5, 3, tq); for (const s of [-1, 1]) { pl.at(cyl(1, .8, 3.6, 12), s * 5, 2.1, 1.5, tq, 0, 1, 1, 1, Math.PI / 2); pl.box(s * 2.4, 0, -1, .4, 2.6, .8, rgb('#444')); } pl.box(0, 0, 11, .3, 2.4, .7, rgb('#444'));
      for (const k of [-1, 1]) { const [px, pz] = this.ll(51.8278 + k * .0004, 47.1212 - k * .0007), p = grp(px, pz, .9); put(p, pl, M.solid); wall(px, pz, .9, 5, 30); }
    }
    // Europe / Asia rotundas on the Central bridge
    for (const [lo, la, t] of [[51.91563, 47.10503, 'ЕУРОПА'], [51.91567, 47.10477, 'ЕУРОПА'], [51.92282, 47.10509, 'АЗИЯ'], [51.92283, 47.10486, 'АЗИЯ']]) {
      let [x, z] = this.ll(lo, la); const g = grp(x, z, Math.PI / 2), a = new Geo(), wh = rgb('#fbfaf5'); a.at(cyl(2.7, 2.9, .3, 20), 0, .15, 0, wh); for (let k = 0; k < 6; k++) a.at(cyl(.17, .2, 4, 10), Math.cos(k * 1.047) * 2.2, 2.2, Math.sin(k * 1.047) * 2.2, wh); a.at(cyl(2.7, 2.7, .7, 20), 0, 4.5, 0, wh); put(g, a, M.solid); const d = put(g, dome(2.5), new T.MeshStandardMaterial({ color: t[0] === 'Е' ? '#2f7fb8' : '#d2663b', roughness: .35 })); d.position.y = 4.8;
      for (const r of [0, Math.PI]) panel(g, t, 0, 4.5, r ? -2.78 : 2.78, 3.4, .8, r, { bg: '#ffffff', fg: '#123', w: 384, h: 92, font: 78 }); for (let k = 0; k < 6; k++) { const A = k * 1.047, B = A + 1.047; seg.push([x + Math.cos(A) * 2.4, z + Math.sin(A) * 2.4, x + Math.cos(B) * 2.4, z + Math.sin(B) * 2.4]); }
    }
    { // Isatay & Makhambet: two horsemen
      const [x, z] = this.ll(51.90315, 47.10695), g = grp(x, z, Math.PI), a = new Geo(), br = rgb('#6e5a3e'), gr = rgb('#9b8d84'); a.box(0, 0, 0, 16, .5, 16, gr); a.box(0, .5, 0, 12, .5, 12, gr); a.box(0, 1, 0, 6.5, 6, 8, rgb('#8a5f52')); a.box(0, 7, 0, 7.2, .5, 8.8, gr);
      for (const s of [-1, 1]) { const X = s * 1.6, Z = s * .5; a.at(new T.CapsuleGeometry(.75, 2.1, 6, 12), X, 10.1, Z, br, 0, 1, 1, 1, 1.35); for (const [i, j, f] of [[-.4, -1.1, 0], [.4, -1.1, .15], [-.4, 1.2, -.5], [.4, 1.2, -.15]]) a.at(cyl(.2, .13, 2.5, 7), X + i, 8.5, Z + j, br, 0, 1, 1, 1, f); a.at(cyl(.32, .55, 2, 8), X, 11.4, Z + 1.7, br, 0, 1, 1, 1, .6); a.at(new T.CapsuleGeometry(.3, .8, 4, 8), X, 12.3, Z + 2.6, br, 0, 1, 1, 1, 1.9); a.at(cyl(.1, .22, 1.8, 6), X, 9.6, Z - 1.9, br, 0, 1, 1, 1, -.4);
        a.at(new T.CapsuleGeometry(.48, 1, 6, 10), X, 11.9, Z - .1, br); a.at(new T.SphereGeometry(.36, 12, 10), X, 13.2, Z, br); a.at(new T.ConeGeometry(.42, .8, 10), X, 13.7, Z, br); a.at(cyl(.15, .13, 1.5, 7), X + s * .6, 12.3, Z + .5, br, 0, 1, 1, 1, -1.1); for (const q of [-1, 1]) a.at(cyl(.2, .16, 1.7, 7), X + q * .75, 10.6, Z + .2, br, 0, 1, 1, 1, 0, q * .15); if (s > 0) a.at(cyl(.05, .05, 6, 6), X + 1, 13.5, Z + 1, br); }
      put(g, a, M.solid); wall(x, z, 0, 12, 12);
    }
    { // pedestrian bridge pylons with cables
      const [ax, az] = this.ll(51.89134, 47.09464), [bx, bz] = this.ll(51.89652, 47.09745), mk = [this.ll(51.8926, 47.09544), this.ll(51.89548, 47.09692)], ux = bx - ax, uz = bz - az, L = Math.hypot(ux, uz), dx = ux / L, dz = uz / L, a = new Geo(), wh = rgb('#f4f6f7'), c = []; const g = grp(0, 0);
      for (const [px, pz] of mk) { for (const s of [-1, 1]) a.box(px - dz * 2.9 * s, -2, pz + dx * 2.9 * s, .9, 25, .9, wh, Math.atan2(dx, dz)); for (const y of [12, 21]) a.box(px, y, pz, 6.6, .8, .8, wh, Math.atan2(-dx, -dz) ); }
      const line = (P, Q) => c.push(new T.Vector3(...P), new T.Vector3(...Q)), D = Math.hypot(mk[1][0] - mk[0][0], mk[1][1] - mk[0][1]); for (const s of [-1, 1]) { const at = (d, y) => [mk[0][0] + dx * d - dz * 2.5 * s, y, mk[0][1] + dz * d + dx * 2.5 * s]; const f = d => 22.5 - 19.5 * (1 - ((d / D - .5) * 2) ** 2); let p = null; for (let k = 0; k <= 40; k++) { const d = D * k / 40, q = at(d, f(d)); if (p) line(p, q); line(q, at(d, .1)); p = q; } line(at(0, 22.5), at(-42, 1)); line(at(D, 22.5), at(D + 42, 1)); }
      put(g, a, M.solid); g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(c), new T.LineBasicMaterial({ color: '#dfe6ea' })));
    }
    { // refinery: stacks, columns, flare
      const [x, z] = this.ll(51.9238, 47.0713), g = grp(x, z), a = new Geo(), st = rgb('#c9cdd0'), rd = rgb('#c23b2a'), w = rgb('#f2f2f0'); for (const [i, j, h] of [[0, 0, 80], [70, 40, 100], [-90, 60, 65]]) for (let k = 0; k < 8; k++) a.at(cyl(3.2 - k * .2, 3.4 - k * .2, h / 8, 14), i, h / 8 * (k + .5), j, k % 2 && k > 2 ? rd : w); for (let k = 0; k < 14; k++) { const h = 16 + rnd(k) * 28, X = (rnd(k + 3) - .5) * 260, Z = (rnd(k + 7) - .5) * 160 + 30; a.at(cyl(2, 2, h, 12), X, h / 2, Z, st); a.at(dome(2), X, h, Z, st); a.box(X + 4, 0, Z, 5, h * .6, 5, rgb('#7c858b')); }
      a.at(cyl(.7, 1.1, 74, 8), -150, 37, -20, st); put(g, a, M.solid); const f = put(g, new T.ConeGeometry(2.6, 11, 10, 1), new T.MeshBasicMaterial({ color: '#ffa23a', fog: false }), false); f.position.set(-150, 79, -20); this.flame = f;
    }
    { const [x, z] = this.ll(51.88135, 47.10295), e = this.w.near(x, z, 200, 3), r = e ? Math.atan2(x - e.x, z - e.z) + Math.PI : 0, g = grp(x, z, r); panel(g, 'I ♥ ATYRAU', 0, 2.2, 0, 14, 3.4, 0, { bg: null, fg: '#e8452f', w: 1024, h: 250, font: 170 }).material.side = 2; }
    this.collide(seg);
  }
}
