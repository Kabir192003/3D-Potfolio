import * as T from 'three'
import {letGo} from './vault.js'

// Photographed bark, packed by tools/leaves/bark.py: 0 brown and furrowed, 1 pine, 2 birch.
// Every texel holds the light of the bark relative to its mean, and its slope across and up.
export const BROWN=4,PINE=4.1,WHITE=4.2
export const bark={barkMap:{value:null}}
const S=512,layers=3
export async function prepareBark(){
 const img=new Image()
 img.src=__LEAVES__[2]
 await img.decode()
 const c=document.createElement('canvas');c.width=S*3;c.height=S*layers
 const q=c.getContext('2d',{willReadFrequently:true});q.drawImage(img,0,0)
 const from=q.getImageData(0,0,S*3,S*layers).data,to=new Uint8Array(S*S*4*layers)
 for(let y=0,k=0;y<S*layers;y++)for(let x=0;x<S;x++,k+=4)for(let n=0;n<3;n++)to[k+n]=from[4*(y*S*3+x+n*S)]
 const t=new T.DataArrayTexture(to,S,S,layers)
 t.format=T.RGBAFormat;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
 bark.barkMap.value=letGo(t)
}
export const barkGLSL=`
 uniform mediump sampler2DArray barkMap;
 // Bark at true scale, projected from the two sides that a trunk shows. Returns its light; the slope comes back in grade.
 float barkAt(float kind,vec3 p,vec3 up,vec3 dx,vec3 dy,out vec3 grade){
  const float size=1./1.15;
  vec3 k=pow(abs(up),vec3(5.));k/=k.x+k.y+k.z;grade=vec3(0.);float light=0.;
  // The furrows run a little crooked, so that neighbouring trunks never match.
  if(k.x>.02){vec4 b=textureGrad(barkMap,vec3(vec2(p.z,-p.y)*size,kind),vec2(dx.z,-dx.y)*size,vec2(dy.z,-dy.y)*size);vec2 s=b.yz*2.-1.;light+=b.x*k.x;grade-=vec3(0.,s.y,s.x)*k.x;}
  if(k.z>.02){vec4 b=textureGrad(barkMap,vec3(vec2(p.x,-p.y)*size,kind),vec2(dx.x,-dx.y)*size,vec2(dy.x,-dy.y)*size);vec2 s=b.yz*2.-1.;light+=b.x*k.z;grade-=vec3(s.x,s.y,0.)*k.z;}
  if(k.y>.02){vec4 b=textureGrad(barkMap,vec3(p.xz*size,kind),dx.xz*size,dy.xz*size);vec2 s=b.yz*2.-1.;light+=b.x*k.y;grade-=vec3(s.x,0.,-s.y)*k.y;}
  return light;
 }
`
