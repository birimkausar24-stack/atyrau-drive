// Real car models (see CREDITS in places.js), prepared by tools/cars, and people.
import * as T from './lib/three.module.min.js';
import { canvas, tex } from './gfx.js';
import { MeshoptDecoder as D } from './lib/meshopt_js.js';
// pf, pr: height of the front and rear number plate; hl, tl: lamps [x, y, z]
const mk = (id, name, cls, L, W, H, wr, vmax, acc, o) => ({ id, name, cls, L, W, H, wr, vmax, acc, grip: 8.5, ...o });
export const MODELS = [
  mk('camry', 'Toyota Camry', 0, 4.92, 1.84, 1.44, .335, 58, 7.4, { pf: .42, pr: .74, hl: [.72, .7, 2.12], tl: [.68, .86, -2.3] }),
  mk('lc250', 'Toyota Land Cruiser Prado 250', 1, 4.93, 1.98, 1.92, .414, 51, 6.5, { pf: .7, pr: .98, hl: [.72, .98, 2.3], tl: [.82, 1.05, -2.3] }),
  mk('lc100', 'Toyota Land Cruiser 100', 1, 4.94, 1.94, 1.89, .386, 50, 6.3, { pf: .62, pr: .92, hl: [.72, .86, 2.25], tl: [.8, .95, -2.25] }),
  mk('rav4', 'Toyota RAV4', 1, 4.6, 1.86, 1.7, .371, 52, 6.8, { pf: .5, pr: .82, hl: [.7, .86, 2.05], tl: [.68, 1.02, -2.15] }),
  mk('cobalt', 'Chevrolet Cobalt', 0, 4.48, 1.74, 1.52, .318, 47, 5.6, { pf: .38, pr: .46, hl: [.66, .72, 2], tl: [.68, .88, -2.05] }),
  mk('gentra', 'Chevrolet Gentra', 0, 4.52, 1.73, 1.42, .301, 49, 5.9, { pf: .36, pr: .8, hl: [.62, .66, 2.05], tl: [.66, .84, -2.15] }),
  mk('malibu', 'Chevrolet Malibu', 0, 4.92, 1.86, 1.46, .343, 60, 7.8, { pf: .42, pr: .76, hl: [.72, .72, 2.05], tl: [.66, .86, -2.3] }),
  mk('m3', 'BMW M3 E30', 2, 4.35, 1.7, 1.37, .311, 68, 9.6, { grip: 9.8, sport: 1, pf: .42, pr: .64, hl: [.6, .64, 2.05], tl: [.58, .74, -2.1] }),
  mk('model3', 'Tesla Model 3', 2, 4.69, 1.85, 1.44, .339, 72, 11.8, { grip: 10, ev: 1, pf: .4, pr: .76, hl: [.7, .68, 1.95], tl: [.68, .88, -2.1] }),
];
export const PAINTS = ['#f4f5f3', '#131518', '#8d969c', '#1b93b0', '#1d3f86', '#b3261e', '#5b1220', '#d9a441', '#24543f', '#4a3a2c'];
const files = new Map(), blank = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.colorSpace = T.SRGBColorSpace; blank.needsUpdate = true;
// lod: '' close-up, '-m' other players, '-l' traffic
export function model(id, lod = '') {
  const k = id + lod; if (files.has(k)) return files.get(k);
  const p = (async () => {
    const r = await fetch('cars/' + k + '.json'); if (!r.ok) throw new Error(k + ' ' + r.status); const t = atob(await r.json()), by = new Uint8Array(t.length); for (let i = 0; i < by.length; i++) by[i] = t.charCodeAt(i); const b = by.buffer, n = new DataView(b).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, u8 = (a, l) => new Uint8Array(b, o + a, l), out = { a: J.a, r: J.r, x: J.x, b: J.b, g: {} };
    for (const [name, [nv, ni, vo, vl, io, il]] of Object.entries(J.g)) {
      const v = new ArrayBuffer(nv * 24), i = new Uint8Array(ni * 4); D.decodeVertexBuffer(new Uint8Array(v), nv, 24, u8(vo, vl)); D.decodeIndexBuffer(i, ni, 4, u8(io, il));
      const g = new T.BufferGeometry();
      const pos = new Float32Array(nv * 3), q = new Int16Array(v); for (let k = 0; k < nv; k++) for (let j = 0; j < 3; j++) pos[k * 3 + j] = q[k * 12 + j] / 32767 * 4; g.setAttribute('position', new T.BufferAttribute(pos, 3));
      const pick = (A, src, st, of, c) => { const o = new A(nv * c); for (let k = 0; k < nv; k++) for (let j = 0; j < c; j++) o[k * c + j] = src[k * st + of + j]; return o; };
      g.setAttribute('normal', new T.BufferAttribute(pick(Int8Array, new Int8Array(v), 24, 8, 4), 4, true)); if (name !== 'paint') { g.setAttribute('tint', new T.BufferAttribute(pick(Uint8Array, new Uint8Array(v), 24, 12, 4), 4, true)); g.setAttribute('rm', new T.BufferAttribute(pick(Uint8Array, new Uint8Array(v), 24, 16, 4), 4, true)); g.setAttribute('uv', new T.BufferAttribute(pick(Uint16Array, new Uint16Array(v), 12, 10, 2), 2, true)); }
      g.setIndex(new T.BufferAttribute(new Uint32Array(i.buffer), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); out.g[name] = g;
    }
    out.map = blank; if (J.img) try { const bm = await createImageBitmap(new Blob([u8(...J.img)], { type: 'image/webp' })), c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); const t = out.map = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; } catch (e) { console.warn(k, e); }
    const m = MODELS.find(m => m.id === id), far = (y, s) => { let z = 0; for (const n of ['paint', 'solid']) { const p = out.g[n]?.attributes.position; if (p) for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < .27 && Math.abs(p.getY(i) - y) < .07) z = Math.max(z, p.getZ(i) * s); } return z * s; };
    out.pf = [0, m.pf, far(m.pf, 1) + .012]; out.pr = [0, m.pr, far(m.pr, -1) - .012]; return out;
  })(); files.set(k, p); p.catch(() => files.delete(k)); return p;
}
// one material for every non-painted part: colour, roughness, metalness and lamp come from the vertices
function skin(map, glass, glow) {
  const m = new T.MeshStandardMaterial(glass ? { map, transparent: true, depthWrite: false, envMapIntensity: 1.5 } : { map, side: 2, alphaTest: .4 }); m.userData.glow = glow;
  m.onBeforeCompile = s => {
    s.uniforms.glow = m.userData.glow; s.vertexShader = 'attribute vec4 tint;attribute vec4 rm;varying vec4 vT;varying vec3 vR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=tint;vR=rm.xyz;');
    s.fragmentShader = 'uniform vec2 glow;varying vec4 vT;varying vec3 vR;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor*=vec4(vT.rgb*vT.rgb,' + (glass ? 'max(vT.a,.42)' : 'step(.05,vT.a)') + ');').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(vR.x,.06);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vR.y;').replace('#include <emissivemap_fragment>', 'float lp=floor(vR.z*3.+.5);if(lp>1.5)totalEmissiveRadiance+=vec3(1.,.05,.03)*glow.y;else if(lp>.5)totalEmissiveRadiance+=vec3(1.,.95,.84)*glow.x;');
  }; m.customProgramCacheKey = () => 'skin' + (glass ? 1 : 0); return m;
}
export const paintMat = () => new T.MeshPhysicalMaterial({ roughness: .34, metalness: .35, clearcoat: 1, clearcoatRoughness: .03, side: 2, envMapIntensity: 1.1 });
export { skin };
export const cleanPlate = s => String(s || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 8), cleanName = s => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, 16);
export function plate(text, reg = '06') {
  return tex(canvas(512, 112, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#fbfbf7'; g.beginPath(); g.roundRect(5, 5, w - 10, h - 10, 12); g.fill(); g.fillStyle = '#1aa6c4'; g.fillRect(16, 18, 40, 26); g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(36, 31, 8, 0, 7); g.fill(); g.fillStyle = '#111'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '700 28px Arial'; g.fillText('KZ', 36, 74); g.font = '700 82px Arial Narrow,Arial'; g.fillText(text, 240, 60, 330); g.fillRect(414, 12, 4, h - 24); g.font = '700 66px Arial Narrow,Arial'; g.fillText(reg, 462, 60, 76); }));
}
export class Car {
  constructor(m, color, num = '777 ATR', reg = '06', lod = '') {
    this.m = m; this.g = new T.Group(); this.b = new T.Group(); this.g.add(this.b); this.wh = []; this.paint = paintMat(); this.paint.color.set(color); this.glow = { value: new T.Vector2(.1, .05) };
    this.pm = new T.MeshStandardMaterial({ map: plate(num, reg), roughness: .5 }); this.ready = model(m.id, lod).then(q => {
      if (this.gone) return; const s = this.solid = skin(q.map, false, this.glow), gl = this.glass = skin(q.map, true, this.glow), add = (g, mt, p, sh) => { if (!g) return; const o = new T.Mesh(g, mt); o.castShadow = sh; o.receiveShadow = mt !== gl; p.add(o); return o; };
      add(q.g.paint, this.paint, this.b, true); add(q.g.solid, s, this.b, true); const x = add(q.g.glass, gl, this.b, false); if (x) x.renderOrder = 2;
      this.wh = q.a.map(p => { const h = new T.Group(), k = new T.Group(); h.position.set(...p); h.k = Math.sign(p[0]) === q.x ? 1 : -1; if (h.k < 0) k.rotation.y = Math.PI; h.add(k); this.g.add(h); const w = add(q.g.wheel, s, k, true); h.w = w; return h; });
      for (const [p, r] of [[q.pf, 0], [q.pr, Math.PI]]) { const o = new T.Mesh(new T.PlaneGeometry(.52, .114), this.pm); o.position.set(...p); o.rotation.y = r; this.b.add(o); } return this;
    }); this.ready.catch(e => console.warn('car', e.message));
  }
  num(t, r) { this.pm.map?.dispose(); this.pm.map = plate(t, r); this.pm.needsUpdate = true; }
  lights(on, brk) { this.glow.value.set(on ? 3 : .1, brk ? 1.6 : on ? .4 : .04); }
  pose(steer, roll, spin, pitch) { this.wh.forEach((h, i) => { h.rotation.y = i < 2 ? steer : 0; h.w.rotation.x = spin * h.k; }); this.b.rotation.z = roll; this.b.rotation.x = pitch; }
  dispose() { this.gone = true; this.paint.dispose(); this.solid?.dispose(); this.glass?.dispose(); this.pm.map?.dispose(); this.pm.dispose(); }
}
export const SHIRTS = ['#d8572f', '#f2f3f1', '#1b1e22', '#2f7fb8', '#2c7a52', '#d9a441', '#7a2f4f', '#8b9299'];
export function person(shirt = '#d8572f', hat = 0) {
  const g = new T.Group(), M = c => new T.MeshStandardMaterial({ color: c, roughness: .85 }), add = (q, m, x, y, z, p = g) => { const o = new T.Mesh(q, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }, skin = M('#c98f6b'), sh = M(shirt), pt = M('#2b3442'), limb = (x, y, m, r, l, m2) => { const o = new T.Group(); o.position.set(x, y, 0); add(new T.CapsuleGeometry(r, l, 4, 10), m, 0, -l / 2 - r * .4, 0, o); m2 && add(new T.SphereGeometry(r * 1.1, 10, 8), m2, 0, -l - r, 0, o); g.add(o); return o; };
  const V2 = (x, y) => new T.Vector2(x, y), t = add(new T.LatheGeometry([V2(0, .86), V2(.155, .87), V2(.16, .95), V2(.15, 1.08), V2(.17, 1.24), V2(.2, 1.36), V2(.185, 1.42), V2(.1, 1.465), V2(.055, 1.48)], 20), sh, 0, 0, 0); t.scale.z = .68; const hp = add(new T.CapsuleGeometry(.125, .08, 4, 14), pt, 0, .9, 0); hp.scale.z = .85; add(new T.CylinderGeometry(.05, .055, .12, 12), skin, 0, 1.5, 0); const hd = add(new T.SphereGeometry(.105, 20, 16), skin, 0, 1.63, .005); hd.scale.set(.86, 1.18, 1); add(new T.SphereGeometry(.016, 8, 6), skin, 0, 1.615, .108); const hr = add(new T.SphereGeometry(.112, 20, 12, 0, 6.3, 0, 1.75), M(hat ? '#f2efe8' : '#1c1714'), 0, 1.655, -.014); hr.scale.set(.9, 1.08, 1); hr.rotation.x = -.28; for (const x of [-.036, .036]) add(new T.SphereGeometry(.011, 8, 6), M('#15110f'), x, 1.64, .1);
  const leg = x => { const o = limb(x, .88, pt, .072, .66), f = add(new T.CapsuleGeometry(.048, .15, 4, 10), M('#e6e6e4'), 0, -.835, .05, o); f.rotation.x = Math.PI / 2; return o; }, arm = k => { const o = limb(k * .205, 1.385, sh, .046, .2), f = add(new T.CapsuleGeometry(.034, .22, 4, 10), skin, 0, -.38, .02, o); f.rotation.x = -.12; const h = add(new T.SphereGeometry(.042, 10, 8), skin, 0, -.55, .04, o); h.scale.set(.7, 1.25, 1); o.rotation.z = k * .07; return o; };
  g.userData = { sh, l: [leg(-.085), leg(.085)], a: [arm(-1), arm(1)] }; return g;
}
export function stride(p, ph, k) { const { l, a } = p.userData, s = Math.sin(ph) * k; l[0].rotation.x = s * .7; l[1].rotation.x = -s * .7; a[0].rotation.x = -s * .6; a[1].rotation.x = s * .6; }
