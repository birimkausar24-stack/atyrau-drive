// Shared graphics helpers: textures, patched materials (snow, macro noise), geometry builder.
import * as T from './lib/three.module.min.js';
export const uni = { snow: { value: 0 }, night: { value: 0 }, lit: { value: .4 }, time: { value: 0 }, wet: { value: 0 }, det: { value: null }, sd: { value: new T.Vector3(0, 1, 0) }, sc: { value: new T.Color(1, 1, 1) } };
// floating origin: the scene root is moved so that numbers near the player stay small and steady
export const org = { x: 0, z: 0 };
export const rnd = s => { s = Math.sin(s * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}`;
// One tileable detail map feeds every surface: r fine grain, g pebbles, b hairline cracks, a soft clouds.
export function detail() {
  const S = 512, o = new Uint8Array(S * S * 4), tab = Float32Array.from({ length: 4096 }, (_, i) => rnd(i * 1.37 + 3)), H = (x, y, k) => tab[(x * 73 + y * 179 + k * 311 + (x * y) % 61) & 4095], sm = t => t * t * (3 - 2 * t);
  const vn = (x, y, n, k) => { const a = x * n, b = y * n, i = Math.floor(a), j = Math.floor(b), u = sm(a - i), v = sm(b - j), w = q => ((q % n) + n) % n, A = H(w(i), w(j), k), B = H(w(i + 1), w(j), k), C = H(w(i), w(j + 1), k), D = H(w(i + 1), w(j + 1), k); return (A + (B - A) * u) + ((C + (D - C) * u) - (A + (B - A) * u)) * v; };
  const wo = (x, y, n, k) => { const a = x * n, b = y * n, i = Math.floor(a), j = Math.floor(b); let p = 9, q = 9; for (let dx = -1; dx < 2; dx++) for (let dy = -1; dy < 2; dy++) { const X = ((i + dx) % n + n) % n, Y = ((j + dy) % n + n) % n, d = Math.hypot(i + dx + H(X, Y, k) - a, j + dy + H(X, Y, k + 7) - b); if (d < p) { q = p; p = d; } else if (d < q) q = d; } return [p, q]; };
  for (let y = 0, p = 0; y < S; y++) for (let x = 0; x < S; x++, p += 4) {
    const u = x / S, v = y / S, f = vn(u, v, 4, 1) * .5 + vn(u, v, 9, 2) * .27 + vn(u, v, 21, 3) * .15 + vn(u, v, 47, 4) * .08, wx = (vn(u, v, 12, 8) - .5) * .05 + (vn(u, v, 40, 9) - .5) * .014, wy = (vn(u, v, 12, 10) - .5) * .05 + (vn(u, v, 40, 11) - .5) * .014, [a] = wo(u, v, 60, 20), [c, d] = wo(u + wx, v + wy, 5, 40);
    o[p] = 255 * Math.min(1, vn(u, v, 128, 5) * .5 + vn(u, v, 250, 6) * .5); o[p + 1] = 255 * Math.max(0, 1 - a * 1.25); o[p + 2] = 255 * Math.max(0, 1 - (d - c) * 26); o[p + 3] = 255 * Math.max(0, Math.min(1, (f - .5) * 1.7 + .5));
  }
  const t = new T.DataTexture(o, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export const BUMP = `vec3 bmp(vec3 N,float h,float k){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);vec3 r=cross(b,N),q=cross(N,a);float d=dot(a,r);vec3 g=sign(d)*(dFdx(h)*r+dFdy(h)*q);return normalize(abs(d)*N-g*k+N*1e-9);}`;
// what each surface is made of: changes colour, height dh (metres), roughness dr
const MAT = {
  road: `vec2 p=vWP.xz;vec4 a=D(p*.83),b=D(p*.137+.31),c=D(p.yx*.0231+.17);float w=smoothstep(.45,.66,c.a),ck=b.b*smoothstep(.62,.80,D(p*.041).a)*(1.-smoothstep(25.,70.,length(vViewPosition)));diffuseColor.rgb*=(.70+.52*a.g)*(.9+.2*a.r)*(.80+.36*c.a)*vec3(.97,.99,1.02);diffuseColor.rgb*=1.-.55*ck;diffuseColor.rgb*=1.-.26*smoothstep(.70,.84,D(p*.063+.7).a);float pd=smoothstep(.52,.64,c.a)*uWet;diffuseColor.rgb*=1.-pd*.45;dh=(a.g*.0035+a.r*.001-ck*.006)*(1.-pd);dr=mix(mix(1.06,.86,a.g),.12,pd);rfl=uWet*(.18+pd*.75);`,
  ground: `vec2 p=vWP.xz;vec4 a=D(p*.47),b=D(p*.061+.2),c=D(p.yx*.0113);float ck=D(p*.21+.4).b*smoothstep(.52,.7,b.a);diffuseColor.rgb*=(.70+.26*a.g)*(.92+.16*a.r)*mix(vec3(.80,.86,.84),vec3(1.0,.95,.90),b.a)*(.78+.34*c.a)*(1.-.3*ck);dh=a.g*.012+b.a*.03-ck*.012;dr=1.05-.1*a.g;`,
  grass: `vec2 p=vWP.xz;vec4 a=D(p*1.7),b=D(p*.23+.2),c=D(p.yx*.027);diffuseColor.rgb*=(.62+.62*a.r)*(.8+.4*b.a)*mix(vec3(1.22,1.06,.86),vec3(.88,.96,.84),smoothstep(.3,.7,c.a));dh=a.r*.022+b.a*.03;dr=.96;`,
  tile: `vec2 p=vWP.xz;vec4 a=D(p*.9),b=D(p*.083+.3);float l=dot(diffuseColor.rgb,vec3(.333));diffuseColor.rgb*=(.84+.26*a.r)*(.92+.14*a.g)*(.74+.48*b.a);dh=l*.012+a.g*.0012;dr=mix(1.05,.8,b.a);rfl=uWet*.4*smoothstep(.45,.65,b.a);dr*=1.-uWet*.55*smoothstep(.45,.65,b.a);`,
  line: `vec4 a=D(vWP.xz*.9),b=D(vWP.xz*.13);diffuseColor.rgb*=mix(1.,.62,smoothstep(.55,.8,b.a)*smoothstep(.35,.7,a.g))*(.9+.16*a.r);dh=a.g*.0015;`,
  roof: `vec4 a=D(vWP.xz*.6+vWP.y*.3),b=D(vWP.xz*.09+vWP.y*.05);diffuseColor.rgb*=(.9+.18*a.r)*(.76+.46*b.a);dr=mix(1.25,.75,b.a);`,
  plain: `vec2 p=vec2(vWP.x+vWP.z*.73,abs(vNy)>.7?vWP.z:vWP.y);vec4 a=D(p*.71),b=D(p*.093);float up=step(abs(vNy),.5);diffuseColor.rgb*=(.88+.22*a.r)*(.94+.1*a.g)*(.86+.28*b.a);diffuseColor.rgb*=1.-up*.30*(1.-smoothstep(.0,.8,vWP.y+b.a*.6-.3))*step(-.2,vWP.y);dh=a.r*.0016+a.g*.0012;dr=.92+.22*b.a;`,
  bark: ``,
};
export function patch(m, { snow = 1, macro = 0, grain = 0, mat = grain ? 'plain' : '', leaf = 0 } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uSnow: uni.snow, uDet: uni.det, uWet: uni.wet, uSd: uni.sd, uSc: uni.sc, uTime: uni.time });
    s.vertexShader = 'varying vec3 vWP;varying float vNy;uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${leaf ? `#ifdef USE_INSTANCING
      {float q=instanceMatrix[3].x*.7+instanceMatrix[3].z,h=max(position.y-1.,0.)*.012*float(${leaf});transformed.x+=sin(uTime*1.25+q+position.y*.4)*h+sin(uTime*3.7+position.x*5.+q)*.012;transformed.z+=cos(uTime*1.05+q*1.3+position.y*.5)*h;}
      #endif` : ''}
      vec4 wpp=vec4(transformed,1.);vec3 wnn=vec3(0.,1.,0.);
      #ifndef FLAT_SHADED
      wnn=objectNormal;
      #endif
      #ifdef USE_INSTANCING
      wpp=instanceMatrix*wpp;wnn=mat3(instanceMatrix)*wnn;
      #endif
      vWP=(modelMatrix*wpp).xyz;vNy=normalize(mat3(modelMatrix)*wnn).y;`);
    s.fragmentShader = 'uniform float uSnow,uWet;uniform vec3 uSd,uSc;uniform sampler2D uDet;varying vec3 vWP;varying float vNy;\n#define D(q) texture2D(uDet,q)\n' + NOISE + '\n' + s.fragmentShader.replace('void main() {', BUMP + '\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>
      float dh=0.,dr=1.,rfl=0.;
      ${macro ? `float mn=vn(vWP.xz*.018)*.6+vn(vWP.xz*.09)*.4;diffuseColor.rgb*=1.+(mn-.5)*${macro.toFixed(2)};` : ''}
      {${MAT[mat] || ''}}
      float sn=uSnow*${snow.toFixed(2)}*smoothstep(.25,.75,vNy)*smoothstep(.1,.45,vn(vWP.xz*.35)*.5+vn(vWP.xz*.05)*.5+uSnow*.15);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95),sn);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*mix(dr,1.,sn),.03,1.);').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${mat ? 'normal=bmp(normal,dh,1.-smoothstep(18.,60.,length(vViewPosition)));' : ''}`).replace('#include <opaque_fragment>', `${leaf ? 'outgoingLight+=diffuseColor.rgb*vec3(1.1,1.25,.45)*uSc*pow(max(dot(normalize(vWP-cameraPosition),uSd),0.),4.)*.30;' : ''}\n#include <opaque_fragment>`).replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif(rfl>0.)gl_FragColor.a=1.-rfl*(1.-sn);');
  };
  m.customProgramCacheKey = () => 'p' + snow + '_' + macro + '_' + mat + leaf;
  return m;
}
export function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
export function tex(c, srgb = true) {
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
}
export const speckle = (g, w, h, n, a, dark = 0) => {
  for (let i = 0; i < n; i++) { const v = Math.random() < .5 ? dark : 255; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
};

// Facades: one canvas is 4 bays x 4 floors. A second canvas holds the lit rooms; the shader decides which windows are on.
// kinds: 0 plaster house, 1 panel flats, 2 glass, 3 public, 4 industrial, 5 brick house, 6 brick flats, 7 modern flats
const Q = { k: 2 }; export const sharp = k => Q.k = k;
function facade(kind) {
  const S = 512, B = S / 4, K = Q.k, [col, em, su] = [0, 0, 0].map(() => { const c = document.createElement('canvas'); c.width = c.height = S * K; return c; }), [g, e, f] = [col, em, su].map(c => { const x = c.getContext('2d'); x.scale(K, K); return x; }), R = Math.random; // surface map: R height, G roughness, B metalness
  f.fillStyle = 'rgb(190,226,0)'; f.fillRect(0, 0, S, S); g.fillStyle = '#f2efe9'; g.fillRect(0, 0, S, S); e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  { for (let i = 0; i < 14; i++) { const x = R() * S, y = R() * S, w = 3 + R() * 9, h = 60 + R() * 200, q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(70,60,48,.05)'); q.addColorStop(1, 'rgba(70,60,48,0)'); g.fillStyle = q; g.fillRect(x, y, w, h); } }
  const pane = (x, y, w, h) => { f.fillStyle = 'rgb(232,150,0)'; f.fillRect(x - 4, y - 4, w + 8, h + 8); f.fillStyle = 'rgb(70,14,120)'; f.fillRect(x, y, w, h); };
  const room = (x, y, w, h) => { // what a lit window shows
    e.save(); e.beginPath(); e.rect(x, y, w, h); e.clip(); const q = e.createRadialGradient(x + w * (.3 + R() * .4), y + h * .15, 1, x + w / 2, y + h * .4, Math.max(w, h) * .8); q.addColorStop(0, '#fff'); q.addColorStop(.35, '#d8d8d8'); q.addColorStop(1, '#6e6e6e'); e.fillStyle = q; e.fillRect(x, y, w, h);
    if (R() < .7) { const c = .18 + R() * .16; e.fillStyle = 'rgba(120,110,100,.55)'; for (const [a, b] of [[x, w * c], [x + w * (1 - c), w * c]]) { e.fillRect(a, y, b, h); e.fillStyle = 'rgba(40,36,30,.35)'; for (let k = 0; k < 4; k++) e.fillRect(a + b * k / 4, y, 1, h); e.fillStyle = 'rgba(120,110,100,.55)'; } } if (R() < .5) { e.fillStyle = 'rgba(20,18,16,.6)'; e.fillRect(x + w * R() * .6, y + h * .62, w * .28, h * .38); } if (R() < .25) { e.fillStyle = 'rgba(18,30,14,.8)'; e.beginPath(); e.arc(x + w * .75, y + h * .8, h * .14, 0, 7); e.fill(); } e.restore();
  };
  const win = (x, y, w, h, o = {}) => {
    const fr = o.fr || '#fbfbf9'; g.fillStyle = 'rgba(30,24,18,.30)'; g.fillRect(x - 4, y - 3, w + 9, h + 9); if (o.trim) { g.fillStyle = o.trim; g.fillRect(x - 8, y - 9, w + 16, h + 17); g.fillStyle = 'rgba(0,0,0,.14)'; g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1; g.strokeRect(x - 8, y - 9, w + 16, h + 17); f.fillStyle = 'rgb(215,190,0)'; f.fillRect(x - 8, y - 9, w + 16, h + 17); g.fillStyle = o.trim; g.beginPath(); g.moveTo(x - 11, y - 8); g.lineTo(x + w / 2, y - 18); g.lineTo(x + w + 11, y - 8); g.fill(); }
    g.fillStyle = fr; g.fillRect(x - 3, y - 3, w + 6, h + 6); const q = g.createLinearGradient(x, y, x + w * .4, y + h); q.addColorStop(0, '#8ba3b2'); q.addColorStop(.35, '#4b606e'); q.addColorStop(.55, '#33434f'); q.addColorStop(1, '#1f2a33'); g.fillStyle = q; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(x + w * .1, y); g.lineTo(x + w * .45, y); g.lineTo(x + w * .15, y + h); g.lineTo(x - w * .2, y + h); g.fill(); if (R() < .65) { g.fillStyle = ['rgba(240,232,214,.42)', 'rgba(214,226,232,.36)', 'rgba(226,206,190,.36)'][R() * 3 | 0]; const c = w * (.16 + R() * .14); g.fillRect(x, y, c, h); g.fillRect(x + w - c, y, c, h); g.fillStyle = 'rgba(0,0,0,.10)'; for (let k = 0; k < 5; k++) { g.fillRect(x + c * k / 5, y, 1, h); g.fillRect(x + w - c * k / 5, y, 1, h); } } g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y, w, 4); g.fillRect(x, y, 2, h); g.restore();
    pane(x, y, w, h); room(x, y, w, h); const n = o.m ?? 2; for (let k = 1; k < n; k++) { g.fillStyle = fr; g.fillRect(x + w * k / n - 1.5, y, 3, h); e.fillStyle = '#000'; e.fillRect(x + w * k / n - 1.5, y, 3, h); f.fillStyle = 'rgb(232,150,0)'; f.fillRect(x + w * k / n - 1.5, y, 3, h); } if (o.t) { g.fillStyle = fr; g.fillRect(x, y + h * .3, w, 2.5); e.fillStyle = '#000'; e.fillRect(x, y + h * .3, w, 2.5); }
    g.fillStyle = '#dedad2'; g.fillRect(x - 6, y + h + 4, w + 12, 3.5); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 6, y + h + 7.5, w + 12, 2); f.fillStyle = 'rgb(250,170,0)'; f.fillRect(x - 6, y + h + 3, w + 12, 4);
  };
  const ac = (x, y) => { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 2, y + 3, 25, 18); g.fillStyle = '#e4e4e0'; g.fillRect(x, y, 25, 17); g.strokeStyle = '#8b8b88'; g.lineWidth = 1; g.strokeRect(x, y, 25, 17); g.fillStyle = '#6a6c6c'; g.beginPath(); g.arc(x + 9, y + 8.5, 6.5, 0, 7); g.fill(); g.fillStyle = '#9a9c9c'; for (let k = 0; k < 4; k++) g.fillRect(x + 3, y + 4 + k * 3, 12, 1); f.fillStyle = 'rgb(255,150,0)'; f.fillRect(x, y, 25, 17); };
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * B, y = j * B, L = i * 4 + j;
    if (kind === 0) win(x + 36, y + 34, 54, 56, { m: 2, t: 1, trim: ['#3f7fb0', '#f6f4ee', '#3f7fb0', '#4a8a6a'][i] });
    if (kind === 5) { g.fillStyle = 'rgba(255,250,240,.55)'; g.fillRect(x + 28, y + 22, 72, 8); win(x + 34, y + 32, 60, 58, { m: 3, fr: i % 2 ? '#fbfbf9' : '#6a4630' }); }
    if (kind === 1 || kind === 6) {
      if (kind === 1) { g.fillStyle = 'rgba(60,50,40,.40)'; g.fillRect(x, y, B, 2); g.fillRect(x, y, 2, B); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 2, y + 2, B, 1); f.fillStyle = 'rgb(120,250,0)'; f.fillRect(x, y, B, 2); f.fillRect(x, y, 2, B); }
      if (i % 2) { // balcony, glazed or open
        g.fillStyle = 'rgba(20,16,12,.62)'; g.fillRect(x + 9, y + 16, 110, 60); const gl = L % 3; if (gl) { win(x + 13, y + 20, 102, 50, { m: 4, fr: gl === 1 ? '#fbfbf9' : '#8a6a4a' }); } else { win(x + 30, y + 26, 66, 60, { m: 2 }); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 9, y + 16, 110, 8); }
        const c = ['#e6e1d6', '#c9d6dc', '#d9c7a8', '#b9c9b4'][(i + j * 3) % 4]; g.fillStyle = c; g.fillRect(x + 7, y + 74, 114, 44); g.fillStyle = 'rgba(0,0,0,.13)'; for (let k = 0; k < 14; k++) g.fillRect(x + 10 + k * 8, y + 76, 1.5, 40); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 7, y + 73, 114, 3); g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(x + 7, y + 118, 114, 7); f.fillStyle = 'rgb(250,190,0)'; f.fillRect(x + 7, y + 74, 114, 44);
      } else { win(x + 34, y + 30, 62, 62, { m: 2, t: j % 2 }); if (R() < .35) ac(x + 99, y + 70); }
    }
    if (kind === 7) { const dark = (i + (j >> 1)) % 4 === 0; g.fillStyle = dark ? '#7c6a58' : '#f4f3ef'; g.fillRect(x, y, B, B); if (dark) { g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 12; k++) g.fillRect(x, y + k * 10.6, B, 1); } g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1; g.strokeRect(x, y, B, B); win(x + 16, y + 16, 96, 92, { m: 3, fr: '#3a4046' }); g.fillStyle = 'rgba(190,215,225,.55)'; g.fillRect(x + 8, y + 72, 112, 42); g.fillStyle = '#59636a'; g.fillRect(x + 8, y + 70, 112, 3); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x, y + 118, B, 6); f.fillStyle = 'rgb(250,40,60)'; f.fillRect(x + 8, y + 72, 112, 42); }
    if (kind === 2) {
      const q = g.createLinearGradient(x, y, x + B, y + B), k = R() * 26 | 0; q.addColorStop(0, `rgb(${104 + k},${140 + k},${162 + k})`); q.addColorStop(.5, `rgb(${62 + k},${92 + k},${112 + k})`); q.addColorStop(1, `rgb(${44 + k},${70 + k},${90 + k})`);
      g.fillStyle = q; g.fillRect(x, y, B, B); g.fillStyle = 'rgba(225,232,236,.9)'; g.fillRect(x, y, B, 20); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + 20, B, 3); g.fillStyle = '#c9d0d4'; g.fillRect(x, y, 5, B); g.fillRect(x + B / 2 - 2, y + 20, 4, B); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(x + 20, y + 24); g.lineTo(x + 50, y + 24); g.lineTo(x + 20, y + B); g.lineTo(x + 5, y + B); g.fill();
      f.fillStyle = 'rgb(190,90,60)'; f.fillRect(x, y, B, B); pane(x + 6, y + 24, B / 2 - 9, B - 26); pane(x + B / 2 + 3, y + 24, B / 2 - 5, B - 26); room(x + 6, y + 24, B / 2 - 9, B - 26); room(x + B / 2 + 3, y + 24, B / 2 - 5, B - 26);
    }
    if (kind === 3) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x, y, 14, B); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x + 14, y, 3, B); f.fillStyle = 'rgb(225,220,0)'; f.fillRect(x, y, 14, B); win(x + 30, y + 22, 78, 78, { m: 3, t: 1 }); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x, y + 116, B, 8); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + 124, B, 3); }
    if (kind === 4) { f.fillStyle = 'rgb(190,125,0)'; f.fillRect(x, y, B, B); if (i % 2) win(x + 20, y + 24, 88, 28, { m: 4 }); }
  }
  return [tex(col), tex(em), tex(su, false)];
}
export const BAY = [4, 3.4, 3.2, 3.8, 5, 4, 3.4, 3.6], FLOOR = [3.1, 3, 3.7, 3.6, 5, 3.1, 3, 3.1];
// Masonry is drawn by the shader in real metres, so joints stay thin and sharp at any distance. A building's v offset is 8 x its style number.
const MASON = `uniform vec2 uCell;
float hb(vec2 i,float s){vec3 p=fract(vec3(mod(i,vec2(211.,193.)),s+1.).xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float jl(float x,float w,float a){float d=min(x,1.-x);return 1.-smoothstep(w-a,w+a,d);}
vec3 bond(vec2 m,vec2 s,float sh,float j,out vec2 id){vec2 q=m/s,a=max(fwidth(q)*.75,vec2(.002));q.x+=sh*mod(floor(q.y),2.);id=floor(q);vec2 f=fract(q);float far=clamp(1.5-max(a.x,a.y)*2.6,0.,1.),g=max(jl(f.x,j/s.x,a.x),jl(f.y,j/s.y,a.y));return vec3(g*far,far,(f.y-.5)*far);}
vec4 mason(vec2 m,float st,int k){vec2 id;vec3 b;float t=0.,v=0.,fine=clamp(1.5-max(fwidth(m.x),fwidth(m.y))*70.,0.,1.);
if(k==5||k==6){float r=mod(st,4.);b=r<3.?bond(m,vec2(.26,.077),.5,.0055,id):bond(m,vec2(.39,.19),.5,.006,id);if(r>=2.&&r<3.&&mod(id.y,12.)<1.)t=-.22;
v=(hb(id,st)-.5)*.26*b.y+t-step(.93,hb(id.yx,st+5.))*.14*b.y;return vec4(1.+v+b.z*.06-b.x*.3+(vn(m*90.)-.5)*.16*fine,1.,1.,b.x);}
if(k==0){float r=mod(st,5.);if(r<1.){b=bond(m,vec2(3.,.16),.37,.004,id);return vec4(1.+(hb(id,2.)-.5)*.05*b.y+b.z*.13-b.x*.3+(vn(m*vec2(4.,120.))-.5)*.07*fine,1.,1.,b.x);}
if(r<2.){b=bond(m,vec2(.6,.2),.5,.003,id);return vec4(1.+(hb(id,st)-.5)*.10*b.y-b.x*.22+(vn(m*70.)-.5)*.1*fine,1.,1.,b.x);}
if(r<3.){float w=vn(m*3.)*.12;b=bond(m+vec2(w,-w*.5),vec2(.42,.24),.41,.011,id);float h=hb(id,st);return vec4(1.+(h-.5)*.42*b.y+(vn(m*14.)-.5)*.22-b.x*.3,mix(1.,.93+h*.1,b.y),mix(1.,.84+h*.14,b.y),b.x);}
return vec4(1.+(vn(m*38.)-.5)*.14*fine+(vn(m*140.)-.5)*.2*fine+(vn(m*.7)-.5)*.07,1.,1.,0.);}
if(k==1){float r=mod(st,3.);if(r<2.){b=bond(m,vec2(.05),0.,.0035,id);return vec4(1.+(hb(id,st)-.5)*.2*b.y-b.x*.2+(vn(m*.8)-.5)*.1,1.,1.,b.x);}return vec4(1.+(vn(m*60.)-.5)*.2*fine+(vn(m*.6)-.5)*.1,1.,1.,0.);}
if(k==3||k==7){b=bond(m,k==3?vec2(.9,.45):vec2(1.2,.6),mod(st,2.)*.5,.004,id);return vec4(1.+(hb(id,st)-.5)*.10*b.y-b.x*.45+(vn(m*vec2(9.,60.))-.5)*.09*fine,1.,1.,b.x);}
float p=.5+.5*cos(m.x*31.4),fr=clamp(1.4-fwidth(m.x)*9.,0.,1.);return vec4(1.+(smoothstep(.2,.8,p)-.5)*.22*fr+(vn(m*vec2(1.5,.25))-.5)*.14,1.,1.,0.);}
`;
export function wallMaterials() {
  return BAY.map((_, k) => {
    const [map, emissiveMap, sm] = facade(k), m = patch(new T.MeshStandardMaterial({ map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughnessMap: sm, metalnessMap: sm, bumpMap: sm, bumpScale: 2.2, roughness: 1, metalness: 1, envMapIntensity: k === 2 || k === 7 ? 1.25 : .9 }), { snow: 0 }), f = m.onBeforeCompile;
    m.onBeforeCompile = s => { f(s); s.uniforms.uLit = uni.lit; s.uniforms.uTm = uni.time; s.uniforms.uCell = { value: new T.Vector2(BAY[k] * 4, FLOOR[k] * 4) }; s.fragmentShader = 'uniform float uLit,uTm;\n' + s.fragmentShader.replace('void main() {', MASON + 'void main() {').replace('#include <map_fragment>', `#include <map_fragment>
      ${k === 2 ? '' : `vec3 sf=texture2D(roughnessMap,vMapUv).rgb;float wm=(1.-smoothstep(.02,.1,sf.b))*(1.-smoothstep(${k === 4 ? '.3,.4' : '.03,.07'},abs(sf.r-.745)));vec4 ms=mason(vMapUv*uCell,floor(vMapUv.y/8.),${k});diffuseColor.rgb*=mix(vec3(1.),ms.r*vec3(1.,ms.gb),wm);`}`).replace('float sn=uSnow', `${k === 2 ? 'vec3 sf=texture2D(roughnessMap,vMapUv).rgb;float wm=0.;vec4 ms=vec4(1.,1.,1.,0.);' : ''}
      {float gx=abs(vWP.x)>1e9?0.:vWP.x*.77+vWP.z*.64;vec4 a=D(vec2(gx,vWP.y)*.8),b=D(vec2(gx*.31,vWP.y*.035)),c=D(vec2(gx,vWP.y)*.045);float gl=smoothstep(.2,.45,sf.b);diffuseColor.rgb*=mix((.90+.18*a.r)*(.80+.30*b.a)*(.86+.28*c.a)*(1.-.34*(1.-smoothstep(0.,1.5,vWP.y+c.a*1.4-.7))),1.,gl);dh=(a.r*.0012-ms.w*.006)*(1.-gl);dr=mix(.88+.25*c.a,1.,gl);rfl=gl*.55;}
      float sn=uSnow`).replace('normal_fragment_maps>', 'normal_fragment_maps>\nnormal=bmp(normal,dh,1.-smoothstep(14.,45.,length(vViewPosition)));').replace('#include <emissivemap_fragment>', `
      vec2 wc=floor(vEmissiveMapUv*4.);float wh=h21(wc*.37+3.1),tw=floor(uTm*.02+wh*9.),on=step(h21(wc+tw*1.31+.7),uLit*${k === 2 || k === 3 ? '.8' : '1.'});if(wh>.93)on*=.55+.3*sin(uTm*3.1+wh*90.)+.15*sin(uTm*11.);
      totalEmissiveRadiance*=texture2D(emissiveMap,vEmissiveMapUv).rgb*on*mix(vec3(1.,.70,.38),vec3(.80,.92,1.),step(${k === 2 ? '.35' : '.8'},h21(wc*1.7+.3)))*(.55+.9*wh);`); };
    m.customProgramCacheKey = () => 'wall' + k; return m;
  });
}

// Growing triangle buffer -> BufferGeometry
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  get empty() { return !this.i.length; }
  v(x, y, z, nx, ny, nz, u, w, c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, w); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  // flat shaded polygon fan; normal computed, flipped to face `up` when asked
  face(pts, c, uv) {
    const [a, b, d] = pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const id = pts.map((q, k) => this.v(q[0], q[1], q[2], nx, ny, nz, uv ? uv[k][0] : 0, uv ? uv[k][1] : 0, c));
    for (let k = 1; k < id.length - 1; k++) this.i.push(id[0], id[k], id[k + 1]);
  }
  // horizontal polygon with holes, flat [x,z,x,z] rings
  poly(rings, y, c, s = 1, ox = 0, oz = 0) {
    const vs = rings.map(r => { const o = []; for (let k = 0; k < r.length; k += 2) o.push(new T.Vector2(r[k], r[k + 1])); return o; });
    let tri; try { tri = T.ShapeUtils.triangulateShape(vs[0], vs.slice(1)); } catch { return; }
    const all = vs.flat(), b = this.p.length / 3;
    for (const q of all) this.v(q.x, y, q.y, 0, 1, 0, (q.x + ox) / s, (q.y + oz) / s, c);
    for (const [a, d, e] of tri) {
      const A = all[a], D = all[d], E = all[e], cr = (D.x - A.x) * (E.y - A.y) - (D.y - A.y) * (E.x - A.x);
      cr > 0 ? this.i.push(b + a, b + e, b + d) : this.i.push(b + a, b + d, b + e);
    }
  }
  ribbon(x0, z0, x1, z1, w, y, c) { // short straight strip
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
    const a = this.v(x0 - nx, y, z0 - nz, 0, 1, 0, 0, 0, c), b = this.v(x0 + nx, y, z0 + nz, 0, 1, 0, 1, 0, c), d = this.v(x1 + nx, y, z1 + nz, 0, 1, 0, 1, l / w, c), e = this.v(x1 - nx, y, z1 - nz, 0, 1, 0, 0, l / w, c);
    this.i.push(a, b, d, a, d, e);
  }
  box(x, y, z, w, h, d, c, ry = 0) {
    const cs = Math.cos(ry), sn = Math.sin(ry), P = (a, b, e) => [x + (a * w / 2) * cs + (e * d / 2) * sn, y + b * h, z - (a * w / 2) * sn + (e * d / 2) * cs];
    this.face([P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1)], c); this.face([P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1)], c);
    this.face([P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1)], c); this.face([P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1)], c);
    this.face([P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)], c); this.face([P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1)], c);
  }
  // add any three geometry, transformed and tinted
  add(g, m, c) {
    g = g.index ? g : g.clone(); const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, b = this.p.length / 3, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m);
    for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(n, k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.u.push(u ? u.getX(k) : 0, u ? u.getY(k) : 0); this.c.push(c[0], c[1], c[2]); }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(b + g.index.getX(k)); else for (let k = 0; k < p.count; k++) this.i.push(b + k);
  }
  at(g, x, y, z, c, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) { this.add(g, new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(sx, sy, sz)), c); }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g;
  }
}
export const rgb = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
export function sign(text, { bg = '#0b5c7a', fg = '#fff', w = 512, h = 128, font = 84 } = {}) {
  return tex(canvas(w, h, g => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = fg; g.font = `800 ${font}px Onest,Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 5, w * .92); }));
}
