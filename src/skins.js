// Photographed surfaces and furnished rooms, shared by every building. The pictures in textures/city are
// fetched and decoded in the background, then put into three stacks on the graphics card: colour with
// height, lean with roughness, and the rooms behind the windows. A surface is one layer of a stack, so
// a material needs three texture units for all of them. tools/city makes the pictures.
import * as T from 'three'
import {fineStacks} from './fine.js'
import list from '../textures/city/skins.json' with {type:'json'}

const ROOMS=20,COUNT=list.length
export const SKIN=Object.fromEntries(list.map((s,i)=>[s.name,i]))
// Until the pictures arrive every surface shows its mean colour.
function blank(n,at){
 const data=new Uint8Array(n*4);for(let i=0;i<n;i++)data.set(at(i),i*4)
 const t=new T.DataArrayTexture(data,1,1,n);t.needsUpdate=true;return t
}
export const skins={
 skinColour:{value:blank(COUNT,i=>[...list[i].mean.map(v=>Math.round(Math.sqrt(v)*255)),128])},
 skinRelief:{value:blank(COUNT,i=>[128,128,Math.round(list[i].rough*255),255])},
 roomViews:{value:blank(ROOMS,()=>[96,92,86,255])},
 skinMean:{value:list.map(s=>new T.Vector4(...s.mean,s.rough))},skinSize:{value:list.map(s=>s.size)}
}
export const skinGLSL=`
 precision highp sampler2DArray;
 uniform sampler2DArray skinColour,skinRelief,roomViews;
 // Mean colour and roughness of each surface, and the metres it covers. Uniforms, since constant arrays are copied for every pixel.
 uniform vec4 skinMean[${COUNT}];uniform float skinSize[${COUNT}];
 // What the last call of skin() found: lean to the right and up, roughness and height.
 vec4 relief;
 // Colour of a surface as a multiple of its mean. p in metres with its slopes, keep: how much of its own hue stays.
 // From the size of a hand per pixel on the lean cannot be seen, and is left out.
 vec3 skin(int k,vec2 p,vec2 dx,vec2 dy,float keep){
  float s=1./skinSize[k];vec3 q=vec3(p*s,float(k));vec4 a=textureGrad(skinColour,q,dx*s,dy*s);relief=vec4(0.,0.,skinMean[k].a,a.w);
  if(max(dot(dx,dx),dot(dy,dy))<.0036){vec3 b=textureGrad(skinRelief,q,dx*s,dy*s).xyz;relief.xyz=vec3(b.xy*2.-1.,b.z);}
  a.rgb*=a.rgb;const vec3 l=vec3(.3,.59,.11);return mix(vec3(dot(a.rgb,l)/dot(skinMean[k].rgb,l)),a.rgb/skinMean[k].rgb,keep);
 }
 // The same without the relief.
 vec3 skinTone(int k,vec2 p,vec2 dx,vec2 dy,float keep){
  float s=1./skinSize[k];vec3 a=textureGrad(skinColour,vec3(p*s,float(k)),dx*s,dy*s).rgb;a*=a;
  const vec3 l=vec3(.3,.59,.11);return mix(vec3(dot(a,l)/dot(skinMean[k].rgb,l)),a/skinMean[k].rgb,keep);
 }
 // A furnished room behind a pane. S: width, height and depth of room k as built. q: where the look enters,
 // size: the front of the room on the wall, both in metres. d: direction to the right, up and in.
 vec3 roomView(int k,vec3 S,vec2 q,vec2 size,vec3 d,bool turned,vec2 fw){
  // Far away a room is only its mean tone.
  if(max(fw.x,fw.y)>.45)return vec3(.13,.12,.105);
  vec2 s=S.xy/size;q*=s;vec3 r=vec3(d.xy*s,d.z);if(turned){q.x=S.x-q.x;r.x=-r.x;}
  vec2 w=vec2(r.x>0.?S.x-q.x:q.x,r.y>0.?S.y-q.y:q.y)/max(abs(r.xy),vec2(1e-4));
  float t=max(0.,min(S.z/max(r.z,1e-3),min(w.x,w.y)));vec3 h=vec3(q+r.xy*t,r.z*t);float c=7./(7.+h.z);
  vec2 px=fw/size*vec2(textureSize(roomViews,0).xy)*c;
  vec3 a=textureLod(roomViews,vec3((h.xy/S.xy-.5)*c+.5,float(k)),max(0.,log2(max(px.x,px.y))-.2)).rgb;return a*a;
 }
`
let coming=null,done=null
const picture=async name=>{
 const r=await fetch('city/'+name+'.webp?'+__BUILD__);if(!r.ok)throw Error(name+' '+r.status)
 return createImageBitmap(await r.blob(),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})
}
// Start fetching. Called when the first building material is made.
export function fetchSkins(){
 if(coming||typeof window==='undefined'||typeof createImageBitmap==='undefined'||typeof __BUILD__==='undefined')return
 coming=fineStacks('city').then(async fine=>[fine,...await Promise.all([...(fine?[]:list.flatMap(s=>[picture(s.name),picture(s.name+'-d')])),...Array.from({length:ROOMS},(_,i)=>picture('rooms/'+String(i).padStart(2,'0')))])])
 coming.catch(()=>{})
}
// Put the pictures into their stacks. One small draw per layer, a few per slice, behind the loading screen.
export function prepareSkins(renderer,small=false){return done??=stack(renderer,small)}
async function stack(renderer,small){
 if(!coming||!renderer?.isWebGLRenderer)return
 let pics,fine;try{[fine,...pics]=await coming}catch(e){console.warn('City surfaces are missing:',e.message);return}
 const size=small?512:1024,stackOf=(w,h,n)=>{
  const t=new T.WebGLArrayRenderTarget(w,h,n,{depthBuffer:false}),x=t.texture
  x.format=T.RGBAFormat;x.type=T.UnsignedByteType;x.wrapS=x.wrapT=T.RepeatWrapping;x.minFilter=T.LinearMipmapLinearFilter;x.magFilter=T.LinearFilter;x.anisotropy=small?4:8;x.generateMipmaps=false;return t
 }
 const colour=fine?null:stackOf(size,size,COUNT),lean=fine?null:stackOf(size,size,COUNT),walls=fine?0:COUNT,rooms=stackOf(size,size/2,ROOMS)
 rooms.texture.wrapS=rooms.texture.wrapT=T.ClampToEdgeWrapping;rooms.texture.anisotropy=1
 const slot=()=>{const t=new T.Texture();t.minFilter=t.magFilter=T.LinearFilter;t.generateMipmaps=false;t.flipY=false;return t},a=slot(),b=slot()
 const mat=new T.RawShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,uniforms:{a:{value:a},b:{value:b},mode:{value:0}},
  vertexShader:'in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`precision highp float;precision highp int;uniform sampler2D a,b;uniform int mode;in vec2 v;out vec4 o;
   // One of the four quarters of the measurements, half a texel clear of its neighbours.
   float part(vec2 q){vec2 e=1./vec2(textureSize(b,0));return texture(b,q*.5+clamp(v*.5,e*.5,.5-e*.5)).r;}
   void main(){o=mode==0?vec4(texture(a,v).rgb,part(vec2(1.,0.))):mode==1?vec4(part(vec2(0.,1.)),part(vec2(1.,1.)),part(vec2(0.)),1.):vec4(texture(a,v).rgb,1.);}`})
 const scene=new T.Scene(),eye=new T.Camera(),tri=new T.BufferGeometry();tri.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3))
 const mesh=new T.Mesh(tri,mat);mesh.frustumCulled=false;scene.add(mesh)
 const shoot=(target,layer,last)=>{
  target.texture.generateMipmaps=last
  const old=renderer.getRenderTarget(),clear=renderer.autoClear,shadow=renderer.shadowMap.autoUpdate;renderer.autoClear=false;renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(target,layer);renderer.render(scene,eye);renderer.setRenderTarget(old);renderer.autoClear=clear;renderer.shadowMap.autoUpdate=shadow
 }
 const load=(t,p)=>{t.dispose();t.image=p;t.needsUpdate=true},rest=()=>new Promise(r=>setTimeout(r))
 for(let i=0;i<walls;i++){
  load(a,pics[2*i]);load(b,pics[2*i+1]);mat.uniforms.mode.value=0;shoot(colour,i,i===COUNT-1);mat.uniforms.mode.value=1;shoot(lean,i,i===COUNT-1);if(i%3===2)await rest()
 }
 mat.uniforms.mode.value=2
 for(let i=0;i<ROOMS;i++){load(a,pics[2*walls+i]);shoot(rooms,i,i===ROOMS-1);if(i%5===4)await rest()}
 for(const t of [a,b])t.dispose();mat.dispose();tri.dispose();for(const p of pics)p.close();coming=null
 for(const [k,t] of [['skinColour',fine?.[0]||colour.texture],['skinRelief',fine?.[1]||lean.texture],['roomViews',rooms.texture]]){skins[k].value.dispose();skins[k].value=t}
}
