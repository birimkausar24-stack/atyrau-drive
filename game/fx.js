// Film look. The scene is drawn into a float buffer with depth; from these come ambient occlusion, bounced light, screen-space reflections, sun haze and light shafts, then bloom, sharpening and the grade.
// Materials write (1 - reflectivity) into alpha, see patch() in gfx.js. tier 2 = everything, 1 = light version for phones.
import * as T from './lib/three.module.min.js';
import { EffectComposer } from './lib/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from './lib/postprocessing/Pass.js';
import { ShaderPass } from './lib/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from './lib/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './lib/postprocessing/OutputPass.js';
import { uni } from './gfx.js';
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', LIB = `varying vec2 u;uniform sampler2D tC,tD;uniform mat4 ip,pm,cw;uniform vec2 px;
float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 vp(vec2 q){vec4 p=ip*vec4(vec3(q,texture2D(tD,q).r)*2.-1.,1.);return p.xyz/p.w;}
vec3 cl(vec2 q){vec3 c=texture2D(tC,q).rgb;return any(isnan(c))||any(isinf(c))?vec3(0.):clamp(c,0.,30.);}
vec3 nrm(vec2 q,vec3 P){vec3 a=vp(q+vec2(px.x,0.))-P,b=P-vp(q-vec2(px.x,0.)),c=vp(q+vec2(0.,px.y))-P,d=P-vp(q-vec2(0.,px.y));return normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));}`;
const AO = n => LIB + `void main(){float z=texture2D(tD,u).r;if(z>=.99999){gl_FragColor=vec4(0.,0.,0.,1.);return;}vec3 P=vp(u),N=nrm(u,P);float D=-P.z,fd=1.-smoothstep(110.,230.,D);if(fd<=0.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
float a=ig(gl_FragCoord.xy)*6.2832,o=0.,w=0.;vec3 g=vec3(0.);P+=N*(.006+D*.0012);for(int i=0;i<${n};i++){float f=(float(i)+.5)/${n}.,R=mix(.12,2.6,f*f),r=min(R*pm[1][1]*.5/D,.24);float t=a+float(i)*2.39996;vec2 q=u+vec2(cos(t)*pm[0][0]/pm[1][1],sin(t))*r;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.){w+=.5;continue;}vec3 v=vp(q)-P;float l=length(v)+1e-4,c=max(0.,dot(v,N)/l-.06),k=1.-smoothstep(R*.8,R*2.2+.05,l);o+=c*k;w+=1.;${n > 8 ? 'g+=min(cl(q),vec3(4.))*c*k;' : ''}}
o=clamp(1.-o/w*1.75,0.,1.);gl_FragColor=vec4(g/w*fd,mix(1.,o,fd));}`;
const BL = LIB + `uniform vec2 di;void main(){float z=-vp(u).z;vec4 s=texture2D(tC,u)*.3;float w=.3;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 q=u+di*float(i);float k=exp(-abs(-vp(q).z-z)/(z*.02+.04))*(1.-abs(float(i))*.2);s+=texture2D(tC,q)*k;w+=k;}gl_FragColor=s/w;}`;
const SH = LIB + `uniform vec3 sp;uniform vec3 sc;void main(){float s=0.;vec2 d=(sp.xy-u)/20.;vec2 q=u+d*ig(gl_FragCoord.xy);float w=1.;for(int i=0;i<20;i++){vec2 k=(q-sp.xy)*vec2(px.y/px.x,1.);s+=step(.99999,texture2D(tD,clamp(q,0.,1.)).r)*exp(-dot(k,k)*9.)*w;w*=.95;q+=d;}gl_FragColor=vec4(sc*s/14.*sp.z,1.);}`;
const CO = full => LIB + `uniform sampler2D tA,tS;uniform vec3 sd,sc;uniform float hz,st;
void main(){float z=texture2D(tD,u).r;vec4 q0=texture2D(tC,u);vec3 c=cl(u);if(z<.99999){vec3 P=vp(u);vec4 A=texture2D(tA,u);float l=dot(c,vec3(.2126,.7152,.0722));vec3 al=clamp(c/(l+.22),0.,1.4)*min(1.,l*2.2);float ao=mix(A.a,1.,smoothstep(1.6,5.,l));vec3 am=max(vec3(ao),((ao*(al*.45)+al*.2)*ao)+ao*.45);c=c*mix(vec3(1.),min(am,vec3(1.)),.92)+A.rgb*al*.42*st;
${full ? `float rf=clamp(1.-q0.a,0.,1.);if(rf>.02&&-P.z<260.){vec3 N=nrm(u,P),I=normalize(P);vec3 wn=(cw*vec4(N,0.)).xyz,wp=(cw*vec4(P,1.)).xyz;if(wn.y>.9){float f=exp(P.z*.02);wn=normalize(vec3(sin(wp.x*2.1+wp.z*1.3)*.012*f,1.,cos(wp.z*2.4-wp.x*1.1)*.012*f));N=normalize(wn*mat3(cw));}vec3 R=reflect(I,N);float fr=.06+.94*pow(1.-max(dot(-I,N),0.),wn.y>.9?3.2:4.);float j=ig(gl_FragCoord.xy),s=(.22-P.z*.018)*(1.+j*.25);vec3 p=P+N*.05+R*s*j;vec2 h=vec2(-1.);float hit=0.;
for(int i=0;i<30;i++){p+=R*s;s*=1.13;vec4 k=pm*vec4(p,1.);vec2 q=k.xy/k.w*.5+.5;if(k.w<=0.||q.x<0.||q.x>1.||q.y<0.||q.y>1.)break;float d=vp(q).z-p.z;if(d>0.&&d<s*1.9+.45&&texture2D(tD,q).r<.99999){vec3 b=p,t=-R*s/1.13*.5;for(int m=0;m<5;m++){b+=t;k=pm*vec4(b,1.);h=k.xy/k.w*.5+.5;t=(vp(h).z>b.z?-1.:1.)*abs(length(t))*.5*R;}hit=1.;break;}}
if(hit>0.){vec2 e=smoothstep(vec2(0.),vec2(.12),h)*smoothstep(vec2(0.),vec2(.12),1.-h);c=mix(c,min(cl(h),vec3(6.)),clamp(rf*fr*e.x*e.y*1.15,0.,.95));}}` : ''}
vec3 rd=normalize((cw*vec4(P,0.)).xyz);float m=max(dot(rd,sd),0.);c+=sc*(1.-exp(P.z*.0016))*(pow(m,10.)*.30+pow(m,2.)*.05)*hz;}
${full ? 'c+=texture2D(tS,u).rgb;' : ''}gl_FragColor=vec4(c,1.);}`;
class ScenePass extends Pass {
  constructor(s, c, ms, tier) {
    super(); this.s = s; this.c = c; this.tier = tier; this.q = new FullScreenQuad(); const U = this.u = { tC: { value: null }, tD: { value: null }, ip: { value: new T.Matrix4() }, pm: { value: new T.Matrix4() }, cw: { value: new T.Matrix4() }, px: { value: new T.Vector2() }, sd: { value: uni.sd.value }, sc: { value: uni.sc.value }, sp: { value: new T.Vector3() }, hz: { value: 1 }, st: { value: 1 }, di: { value: new T.Vector2() }, tA: { value: null }, tS: { value: null } };
    const mk = f => new T.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false, fog: false }); this.m = { ao: mk(AO(tier > 1 ? 14 : 7)), bl: mk(BL), co: mk(CO(tier > 1)) }; if (tier > 1) this.m.sh = mk(SH);
    const o = { type: T.HalfFloatType, depthBuffer: false }; this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: ms, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) }); this.a = new T.WebGLRenderTarget(4, 4, o); this.b = new T.WebGLRenderTarget(4, 4, o); this.sh = new T.WebGLRenderTarget(4, 4, o);
  }
  setSize(w, h) { this.rt.setSize(w, h); const k = this.tier > 1 ? 2 : 2.5; this.a.setSize(Math.ceil(w / k), Math.ceil(h / k)); this.b.setSize(this.a.width, this.a.height); this.sh.setSize(Math.ceil(w / 4), Math.ceil(h / 4)); this.u.px.value.set(1 / w, 1 / h); }
  quad(r, m, t) { this.q.material = m; r.setRenderTarget(t); this.q.render(r); }
  render(r, wb) {
    const U = this.u, c = this.c, m = this.m; r.setRenderTarget(this.rt); r.clear(); r.render(this.s, c); U.ip.value.copy(c.projectionMatrixInverse); U.pm.value.copy(c.projectionMatrix); U.cw.value.copy(c.matrixWorld); U.tD.value = this.rt.depthTexture; U.tC.value = this.rt.texture;
    this.quad(r, m.ao, this.a); U.tC.value = this.a.texture; U.di.value.set(1.3 / this.a.width, 0); this.quad(r, m.bl, this.b); U.tC.value = this.b.texture; U.di.value.set(0, 1.3 / this.a.height); this.quad(r, m.bl, this.a);
    if (m.sh) { const v = V4.set(U.sd.value.x, U.sd.value.y, U.sd.value.z, 0).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix), on = v.w > 0 ? 1 : 0; U.sp.value.set(v.x / (v.w || 1) * .5 + .5, v.y / (v.w || 1) * .5 + .5, 0); const e = Math.max(Math.abs(U.sp.value.x - .5), Math.abs(U.sp.value.y - .5)); U.sp.value.z = on * Math.max(0, 1 - Math.max(0, e - .5) * 1.6) * .20 * U.hz.value; if (U.sp.value.z > .001) this.quad(r, m.sh, this.sh); else { r.setRenderTarget(this.sh); const a = r.getClearAlpha(); r.getClearColor(CC); r.setClearColor(0, 1); r.clear(); r.setClearColor(CC, a); } U.tS.value = this.sh.texture; }
    U.tC.value = this.rt.texture; U.tA.value = this.a.texture; this.quad(r, m.co, this.renderToScreen ? null : wb);
  }
  dispose() { for (const t of [this.rt, this.a, this.b, this.sh]) t.dispose(); this.rt.depthTexture?.dispose(); for (const m of Object.values(this.m)) m.dispose(); this.q.dispose(); }
}
const V4 = new T.Vector4(), CC = new T.Color();
export class FX {
  constructor(r, s, c, ms, tier = 2) {
    this.r = r; this.tier = tier; const z = r.getDrawingBufferSize(new T.Vector2()); this.c = new EffectComposer(r, new T.WebGLRenderTarget(z.x, z.y, { type: T.HalfFloatType })); this.p = new ScenePass(s, c, ms, tier); this.c.addPass(this.p); this.b = new UnrealBloomPass(new T.Vector2(z.x / 2, z.y / 2), .25, .5, 1); this.c.addPass(this.b); this.c.addPass(new OutputPass());
    this.f = new ShaderPass({ uniforms: { tDiffuse: { value: null }, sp: { value: 0 }, t: { value: 0 }, as: { value: 1 }, px: { value: new T.Vector2() }, nt: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float sp,t,as,nt;uniform vec2 px;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      void main(){vec2 d=u-vec2(.5,.56);float r=length(d*vec2(min(as,1.6),1.));float k=sp*smoothstep(.2,.85,r);vec3 c=texture2D(tDiffuse,u).rgb;
      if(k>.002){c=vec3(0.);float j=h(gl_FragCoord.xy+t);for(int i=0;i<9;i++)c+=texture2D(tDiffuse,u-d*k*(float(i)+j)/9.).rgb;c/=9.;}
      else{vec3 a=texture2D(tDiffuse,u+vec2(px.x,0.)).rgb,b=texture2D(tDiffuse,u-vec2(px.x,0.)).rgb,e=texture2D(tDiffuse,u+vec2(0.,px.y)).rgb,f=texture2D(tDiffuse,u-vec2(0.,px.y)).rgb;vec3 mn=min(c,min(min(a,b),min(e,f))),mx=max(c,max(max(a,b),max(e,f)));vec3 am=sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(.001)),0.,1.));float w=-am.g*.10;c=clamp((c+(a+b+e+f)*w)/(1.+4.*w),0.,1.);}
      float l=dot(c,vec3(.2126,.7152,.0722)),s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(vec3(l),c,1.+.34*(1.-s));c=mix(c,c*c*(3.-2.*c),.30);l=dot(c,vec3(.2126,.7152,.0722));c+=mix(vec3(-.006,.002,.014),vec3(.020,.009,-.014),smoothstep(.12,.75,l))*(1.-nt*.6);c*=1.-smoothstep(.5,1.2,r)*.30;c+=(h(gl_FragCoord.xy*.7+t)-.5)*.010;gl_FragColor=vec4(c,1.);}` }); this.c.addPass(this.f);
  }
  size(w, h, pr) { this.c.setPixelRatio(pr); this.c.setSize(w, h); this.f.uniforms.as.value = w / h; this.f.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr)); }
  // view: optional [scene, camera] for rooms
  render(dt, speed, night, haze = 1, view) {
    const f = this.f.uniforms, p = this.p; f.sp.value = Math.min(.09, Math.max(0, speed - 11) * .0021); f.t.value = (f.t.value + dt) % 10; f.nt.value = +night; this.b.strength = night ? .5 : .14; this.b.threshold = night ? .85 : 1.15; const s = p.s, c = p.c; if (view) [p.s, p.c] = view; p.u.hz.value = view ? 0 : haze; this.c.render(dt); p.s = s; p.c = c;
    if (this.ok === undefined && !view) { const g = this.r.getContext(), b = new Uint8Array(4); let n = 0; for (const [x, y] of [[.5, .5], [.3, .7], [.7, .3], [.2, .2], [.8, .85]]) { g.readPixels(g.drawingBufferWidth * x | 0, g.drawingBufferHeight * y | 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); n += b[0] + b[1] + b[2]; } this.ok = n > 6; } return this.ok !== false; // a device that cannot do this shows black: the caller then switches it off
  }
  dispose() { for (const p of this.c.passes) p.dispose?.(); this.c.dispose(); }
}
