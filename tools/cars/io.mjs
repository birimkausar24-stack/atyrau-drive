import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {dequantize,getBounds} from '@gltf-transform/functions';import {MeshoptDecoder} from 'meshoptimizer';import draco from 'draco3dgltf';
await MeshoptDecoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'draco3d.decoder':await draco.createDecoderModule()});
// everything baked to world space: metres, nose at +z, wheels on y=0, centred
export async function load(f,{L=4.8,flip=false}={}){
  const d=await io.read(f),r=d.getRoot(),prims=[],mm=new Map();
  for(const n of r.listNodes()){const me=n.getMesh();if(!me)continue;const w=n.getWorldMatrix();
    const det=w[0]*(w[5]*w[10]-w[6]*w[9])-w[4]*(w[1]*w[10]-w[2]*w[9])+w[8]*(w[1]*w[6]-w[2]*w[5]);
    for(const p of me.listPrimitives()){if(p.getMode()!==4)continue;const a=p.getAttribute('POSITION'),nn=p.getAttribute('NORMAL'),uv=p.getAttribute('TEXCOORD_0'),N=a.getCount();
      const pos=new Float32Array(N*3),nor=nn?new Float32Array(N*3):null,u=uv?new Float32Array(N*2):null,e=[];
      for(let i=0;i<N;i++){a.getElement(i,e);const [x,y,z]=e;pos[i*3]=w[0]*x+w[4]*y+w[8]*z+w[12];pos[i*3+1]=w[1]*x+w[5]*y+w[9]*z+w[13];pos[i*3+2]=w[2]*x+w[6]*y+w[10]*z+w[14];
        if(nor){nn.getElement(i,e);const [p,q,s]=e;let X=w[0]*p+w[4]*q+w[8]*s,Y=w[1]*p+w[5]*q+w[9]*s,Z=w[2]*p+w[6]*q+w[10]*s;const l=Math.hypot(X,Y,Z)||1;nor[i*3]=X/l;nor[i*3+1]=Y/l;nor[i*3+2]=Z/l}
        if(u){uv.getElement(i,e);u[i*2]=e[0];u[i*2+1]=e[1]}}
      const I=p.getIndices();const idx=I?Uint32Array.from(I.getArray()):Uint32Array.from({length:N},(_,i)=>i);if(det<0)for(let i=0;i<idx.length;i+=3){const t=idx[i];idx[i]=idx[i+1];idx[i+1]=t}
      const M=p.getMaterial();if(!mm.has(M)){const t=M?.getBaseColorTexture();mm.set(M,{name:M?.getName()||'-',c:M?M.getBaseColorFactor():[.8,.8,.8,1],m:M?M.getMetallicFactor():0,r:M?M.getRoughnessFactor():.6,tex:t?{img:t.getImage(),mime:t.getMimeType()}:null,xf:M?.getBaseColorTextureInfo()?.getExtension('KHR_texture_transform'),blend:M?.getAlphaMode()||'OPAQUE',em:M?M.getEmissiveFactor():[0,0,0],ext:M?M.listExtensions().map(x=>x.extensionName):[]})}
      const mt=mm.get(M);if(u&&mt.xf){const o=mt.xf.getOffset(),s=mt.xf.getScale();for(let i=0;i<N;i++){u[i*2]=u[i*2]*s[0]+o[0];u[i*2+1]=u[i*2+1]*s[1]+o[1]}}
      prims.push({pos,nor,uv:u,idx,mat:mt,node:n.getName()})}}
  let b=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(const p of prims)for(let i=0;i<p.pos.length;i++){const j=i%3,v=p.pos[i];if(v<b[j])b[j]=v;if(v>b[j+3])b[j+3]=v}
  const s=L/(b[5]-b[2]),cx=(b[0]+b[3])/2,cz=(b[2]+b[5])/2,g=flip?-1:1;
  for(const p of prims)for(let i=0;i<p.pos.length;i+=3){p.pos[i]=(p.pos[i]-cx)*s*g;p.pos[i+1]=(p.pos[i+1]-b[1])*s;p.pos[i+2]=(p.pos[i+2]-cz)*s*g;if(p.nor&&flip){p.nor[i]*=-1;p.nor[i+2]*=-1}}
  return {prims,doc:d}}
