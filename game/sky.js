// Sky dome, sun, fog, precipitation. Presets for time of day and weather.
import * as T from './lib/three.module.min.js';
import { uni, org } from './gfx.js';
const C = h => new T.Color(h), H = { // hour, top, horizon, sun, sunI, hemi, exposure, night
  0: ['#1f5f9e', '#f1c9a0', '#ffc488', 4.6, 1.3, 1.12, .12, [-.0, 0], 7.3], 1: ['#1d62bd', '#b4d3ea', '#fff0d8', 5.2, 1.3, .90, 0, 0, 13.8], 2: ['#345f9f', '#f3c096', '#ffb06a', 5.2, 1.4, 1.2, .35, 0, 16.6], 3: ['#0a1530', '#2c3f66', '#a9bff0', 1.3, 2.6, 1.7, 1, 0, 22],
};
export class Sky {
  constructor(view, r, low, scene = view) { // view holds fog and reflections, scene is the moving root
    this.scene = view; this.r = r; this.low = low; this.u = { top: { value: C('#fff') }, hor: { value: C('#fff') }, sunC: { value: C('#fff') }, sd: { value: new T.Vector3(0, 1, 0) }, cl: { value: .4 }, st: { value: 0 }, t: { value: 0 }, dust: { value: 0 } };
    const mat = new T.ShaderMaterial({ side: 1, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
      varying vec3 d;uniform vec3 top,hor,sunC,sd;uniform float cl,st,t,dust;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}float F(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);vec3 gd=mix(hor*.42,vec3(.30,.26,.20)*dot(hor,vec3(.33)),.6);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.62));float s=max(dot(v,sd),0.);c+=sunC*(pow(s,900.)*8.+pow(s,24.)*.28+pow(s,5.)*.12)*(1.-dust)*(1.-st*.6)*(1.-cl*.6);
      if(st>.3&&y>.02){vec2 g=v.xz/(y+.25)*90.;float q=h(floor(g));c+=step(.9965,q)*smoothstep(.5,.1,length(fract(g)-.5))*(st-.3)*1.2;}
      if(y>.01){vec2 p=v.xz/(y+.14)*1.1+t*.004;vec2 wq=vec2(n(p*1.7+3.1),n(p*1.7+9.2))*.55;float f=F(p+wq),fi=n(p*17.+wq*4.)*.06+n(p*37.)*.03,k=smoothstep(.74-cl*.5,.93-cl*.36,f+.10+fi),de=smoothstep(.70-cl*.5,1.08-cl*.36,f+.1),lit=clamp(.55+(f-F(p+wq+sd.xz*.16))*3.2,0.,1.)*(1.-de*.35);float si=pow(s,6.)*(1.-de)*1.2;vec3 cc=mix(mix(top,hor,.6)*.66,mix(hor,sunC,.5)*1.28,lit)+sunC*si*(1.-cl*.7);c=mix(c,cc,k*smoothstep(.015,.24,y)*(.95-st*.45));}
      c=mix(c,gd,smoothstep(-.03,-.14,v.y));
      c=mix(c,hor,dust);gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    this.dome = new T.Mesh(new T.SphereGeometry(2300, 32, 20), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.hemi = new T.HemisphereLight('#fff', '#b7a27f', 1); this.sun = new T.DirectionalLight('#fff', 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.setScalar(low ? 2048 : 4096); const e = low ? 62 : 95; Object.assign(s.camera, { left: -e, right: e, top: e, bottom: -e, near: 10, far: 620 }); s.bias = -.0004; s.normalBias = .12; scene.add(this.hemi, this.sun, this.sun.target); this.ext = e;
    this.pm = new T.PMREMGenerator(r); this.es = new T.Scene(); this.es.add(new T.Mesh(this.dome.geometry, mat)); view.fog = new T.Fog('#fff', 200, 1400);
    const N = low ? 1200 : 2600; this.N = N; this.pp = Float32Array.from({ length: N * 3 }, (_, i) => Math.random() * (i % 3 === 1 ? 24 : 44)); const mk = (n) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3 * n), 3)); return g; };
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32);
    this.sn = new T.Points(mk(1), new T.PointsMaterial({ color: '#fff', size: .16, map: new T.CanvasTexture(c), transparent: true, depthWrite: false, opacity: .9 })); this.ra = new T.LineSegments(mk(2), new T.LineBasicMaterial({ color: '#c4d3de', transparent: true, opacity: .34 })); for (const o of [this.sn, this.ra]) { o.frustumCulled = false; o.visible = false; scene.add(o); }
  }
  set(ti, we, far) { // 0 morning..3 night ; 0 clear 1 cloud 2 rain 3 snow 4 dust
    const [top, hor, sun, si, hi, ex, nt, , hr] = H[ti], u = this.u, gray = [0, .45, .75, .6, 0][we], l = nt > .9 ? .12 : 1, G = C(nt > .9 ? '#141a26' : ti === 1 ? '#aebac2' : '#a79f9c'); u.top.value = C(top).lerp(G, gray); u.hor.value = C(hor).lerp(G.clone().lerp(C('#fff'), .15 * l), gray * .8); if (we === 4) { u.hor.value = C('#c9a26b').multiplyScalar(nt > .9 ? .12 : 1); u.top.value = u.hor.value.clone(); }
    u.sunC.value = C(sun); u.cl.value = [.34, .8, 1, .95, 0][we]; u.st.value = nt > .9 ? 1 - gray : 0; u.dust.value = we === 4 ? .93 : 0; const a = ti === 3 ? 1.15 : (hr - 6) / 12 * Math.PI; const d = u.sd.value.set(Math.cos(a), Math.max(.16, Math.sin(a) * (ti === 3 ? .8 : 1)), Math.sin(a) * .7 + .12).normalize(); this.dir = d.clone();
    uni.sd.value.copy(this.dir); uni.sc.value.copy(C(sun)).multiplyScalar(si * .3 * [1, .15, .04, .1, .1][we]); this.haze = [1, .35, .1, .2, .1][we] * (nt > .9 ? .25 : 1); this.sun.color = C(sun); this.sun.intensity = si * [1, .35, .18, .3, .3][we]; this.hemi.intensity = hi * [1, 1.3, 1.25, 1.35, 1.1][we]; this.hemi.color = u.top.value.clone().lerp(C('#fff'), nt > .9 ? .25 : .74); this.hemi.groundColor = C(nt > .9 ? '#4a4238' : '#b7a27f'); this.r.toneMappingExposure = ex * .78;
    const f = this.scene.fog; f.color = u.hor.value.clone().lerp(u.top.value, .04); f.near = [far * .22, far * .15, 60, 40, 8][we]; f.far = [far, far * .92, far * .7, far * .55, 300][we]; uni.snow.value = we === 3 ? 1 : 0; this.night = Math.max(nt, we === 4 || we === 2 ? .35 : 0); this.dark = nt; this.w = we; this.sn.visible = we === 3; this.ra.visible = we === 2;
    this.scene.environment?.dispose?.(); this.rt?.dispose(); this.rt = this.pm.fromScene(this.es, 0, 1, 3000); this.scene.environment = this.rt.texture; this.scene.environmentIntensity = nt > .9 ? .6 : .62;
  }
  update(dt, cam, P) {
    this.u.t.value += dt; this.dome.position.copy(cam.position); const k = this.ext * 2 / this.sun.shadow.mapSize.x * 4, x = Math.round(P.x / k) * k, z = Math.round(P.z / k) * k; this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).addScaledVector(this.dir, 300);
    if (this.w === 2 || this.w === 3) { for (const o of [this.sn, this.ra]) o.position.set(org.x, 0, org.z); const sn = this.w === 3, a = (sn ? this.sn : this.ra).geometry.attributes.position, bx = org.x, bz = org.z, p = this.pp, vy = sn ? 2.2 : 17, wx = sn ? 1.2 : 1.5, c = cam.position, m = (v, n) => ((v % n) + n) % n; for (let i = 0; i < this.N; i++) { p[3 * i] += wx * dt + (sn ? Math.sin(i + this.u.t.value) * dt * .8 : 0); p[3 * i + 1] -= vy * dt; const X = m(p[3 * i] - c.x, 44) - 22 + c.x - bx, Y = m(p[3 * i + 1] - c.y, 24) - 10 + c.y, Z = m(p[3 * i + 2] - c.z, 44) - 22 + c.z - bz; if (sn) a.setXYZ(i, X, Y, Z); else { a.setXYZ(2 * i, X, Y, Z); a.setXYZ(2 * i + 1, X + .05, Y + .75, Z); } } a.needsUpdate = true; }
  }
}
