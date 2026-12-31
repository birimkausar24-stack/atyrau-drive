// Driver's seat of every car, and a complete interior for the models that come without one.
import * as T from './lib/three.module.min.js';
import { Geo, rgb, canvas, tex } from './gfx.js';
// s: side of the driver (1 left, -1 right), own: the model has no usable interior
const D = { camry: { s: -1 }, lc250: {}, lc100: {}, rav4: {}, cobalt: { own: 1 }, gentra: {}, malibu: {}, m3: { own: 1 }, model3: {} };
export function seat(m) { const d = D[m.id] || {}, s = d.s || 1, x = s * .36, eye = m.H * .8, z = -.15; return { s, x, eye, z, own: !!d.own, g: [x, eye - 1.36, z - .06], wheel: { x: 0, y: .93, z: .47, r: .155, tilt: .5 }, door: s * (m.W / 2 + .48) }; }
export class Cabin {
  constructor(m, color) {
    const g = this.g = new T.Group(), a = new Geo(), p = new Geo(), W = m.W / 2 - .06, H = m.H, e = H * .8, dk = rgb('#1d1f22'), md = rgb('#34373b'), lt = rgb('#8d8578'), sv = rgb('#a9adb0'), F = .72;
    a.box(0, e - .56, F + .12, W * 2, .34, .44, dk); a.box(0, e - .27, F + .18, W * 2, .07, .56, md); a.box(0, e - .4, F - .1, W * 1.9, .025, .02, sv); a.box(0, e - .92, .28, .26, .36, 1, dk); a.at(new T.CylinderGeometry(.014, .018, .16, 8), 0, e - .5, .3, sv); a.at(new T.SphereGeometry(.032, 10, 8), 0, e - .41, .3, dk);
    for (const s of [-1, 1]) { a.box(s * W, e - .95, -.2, .07, .7, 2, dk); a.box(s * (W - .05), e - .42, .05, .1, .05, .7, md); a.box(s * (W - .06), e - .34, .32, .03, .03, .14, sv); const len = Math.hypot(.62, H - e + .22); a.at(new T.BoxGeometry(.065, len, .09), s * (W - .06), e + .02, F + .12, md, 0, 1, 1, 1, -Math.atan2(.62, H - e + .22), s * .1); a.box(s * (W - .03), e - .25, -.55, .06, H - e + .22, .1, md);
      a.box(s * .37, e - 1, -.3, .5, .16, .52, lt); a.at(new T.BoxGeometry(.48, .66, .14), s * .37, e - .58, -.62, lt, 0, 1, 1, 1, -.2); a.box(s * .37, e - .22, -.7, .25, .17, .09, lt); a.box(s * .43, e - .47, F - .09, .17, .08, .03, md); const mir = s * (W + .18); p.box(mir, e - .3, F + .02, .2, .14, .1, [1, 1, 1]); a.box(mir, e - .285, F - .035, .17, .11, .01, sv); }
    a.box(0, H - .1, -.15, W * 1.9, .04, 1.25, rgb('#c9c4b8')); a.box(0, H - .13, F - .24, W * 1.8, .06, .07, md); a.box(0, e + .1, F - .22, .24, .075, .03, dk); p.box(0, e - .3, F + 1.05, W * 1.9, .04, 1.4, [1, 1, 1]);
    const face = tex(canvas(512, 256, (c, w, h) => { c.fillStyle = '#0b0d10'; c.fillRect(0, 0, w, h); for (const x of [128, 384]) { c.strokeStyle = '#dfe7ea'; c.lineWidth = 5; c.beginPath(); c.arc(x, 128, 92, 2.4, 7.02); c.stroke(); for (let k = 0; k <= 10; k++) { const t = 2.4 + k * .462; c.beginPath(); c.moveTo(x + Math.cos(t) * 76, 128 + Math.sin(t) * 76); c.lineTo(x + Math.cos(t) * 90, 128 + Math.sin(t) * 90); c.stroke(); } } })); this.f = face;
    const mt = this.m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: 2 }), pm = this.p = new T.MeshPhysicalMaterial({ color, roughness: .3, clearcoat: 1, side: 2 }); g.add(new T.Mesh(a.build(), mt), new T.Mesh(p.build(), pm));
    const d = new T.Mesh(new T.PlaneGeometry(.4, .2), this.dm = new T.MeshBasicMaterial({ map: face, toneMapped: false, color: '#9fb4bd' })); d.position.set(.36, e - .36, F - .1); d.rotation.y = Math.PI; g.add(d); this.nd = [-.1, .1].map(x => { const q = new T.Mesh(new T.BoxGeometry(.005, .066, .004).translate(0, .03, 0), this.r = new T.MeshBasicMaterial({ color: '#ff4a2a' })); q.position.set(.36 + x, e - .36, F - .106); g.add(q); return q; });
    this.w = new T.Group(); const rim = new T.Mesh(new T.TorusGeometry(.185, .016, 10, 32), mt2()), hub = new T.Mesh(new T.CylinderGeometry(.06, .06, .04, 16).rotateX(Math.PI / 2), rim.material), sp = new T.Mesh(new T.BoxGeometry(.35, .035, .015), rim.material), s2 = new T.Mesh(new T.BoxGeometry(.035, .18, .015).translate(0, -.09, 0), rim.material); this.wh = rim.material; this.w.add(rim, hub, sp, s2); const h = new T.Group(); h.position.set(.36, e - .38, .44); h.rotation.x = .5; h.add(this.w); g.add(h);
    function mt2() { return new T.MeshStandardMaterial({ color: '#17191b', roughness: .6 }); }
  }
  pose(st, v, vmax) { this.w.rotation.z = st * 3.2; this.nd[0].rotation.z = -2.2 + Math.min(1, v / vmax) * 4.4; this.nd[1].rotation.z = -2.2 + (.2 + (v * .09 % 1) * .6) * 4.4; }
  dispose() { this.g.removeFromParent(); this.g.traverse(o => o.geometry?.dispose()); for (const m of [this.m, this.p, this.dm, this.r, this.wh]) m.dispose(); this.f.dispose(); }
}
