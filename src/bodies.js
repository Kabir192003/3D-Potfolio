// Car bodies converted from openly licensed models by tools/cars/convert.py.
// Each file is unpacked the first time its car is driven.
import * as T from 'three'
import {basic,group} from './art.js'
import {plate} from './plates.js'
import {moulded} from './tyres.js'
import {units,reaching,parted,lit,slender,steady} from './lamps.js'
import {vehicleFinish} from './materials.js'
import {cars} from './cars.js'
import {size,gauge} from './motor.js'
import {V,max} from './land.js'
// Bodies are separate files beside the page, fetched when a car is first needed.
// Most cars have two: a full one with all the detail of the model for the car you drive, and a light one for
// rivals, shadows and slow computers.
const REST=.8,fetched=async(id,lite)=>{const r=await fetch('cars/'+(lite?'lite/':'')+id+'.car?'+__BUILD__);if(!r.ok)throw Error('No body for '+id+': '+r.status);return r.arrayBuffer()}
const lites=new Set(typeof __LITES__==='undefined'?[]:__LITES__)
export const bodied=new Set(typeof __BODIES__==='undefined'?[]:__BODIES__)

// Undo the converter: planar, delta-coded columns behind a JSON header.
export async function unpack(raw){
 const bytes=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
 const n=new DataView(bytes.buffer).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+n)))
 let at=4+n
 const wide=(count,parts)=>{ // 16-bit columns: all low bytes, then all high bytes
  const out=new Uint16Array(count*parts),total=count*parts
  for(let k=0;k<parts;k++)for(let i=0,v=0;i<count;i++){const j=k*count+i;v=v+(bytes[at+j]|bytes[at+total+j]<<8)&65535;out[i*parts+k]=v}
  at+=total*2;return out
 }
 const slim=(count,parts,Type)=>{
  const out=new Type(count*parts)
  for(let k=0;k<parts;k++)for(let i=0,v=0;i<count;i++){v=v+bytes[at+k*count+i]&255;out[i*parts+k]=v}
  at+=count*parts;return out
 }
 const parts={}
 for(const g of head.groups){
  const geo=new T.BufferGeometry(),p=wide(g.v,3),pos=new Float32Array(g.v*3)
  for(let i=0;i<pos.length;i++)pos[i]=g.lo[i%3]+p[i]*g.span/65535
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  if(g.fold){ // directions folded onto a square, 12 bits each way
   const f=wide(g.v,2),n=new Float32Array(g.v*3)
   for(let i=0;i<g.v;i++){
    let x=f[i*2]/2047.5-1,z=f[i*2+1]/2047.5-1;const y=1-Math.abs(x)-Math.abs(z)
    if(y<0){const a=x;x=(1-Math.abs(z))*(a<0?-1:1);z=(1-Math.abs(a))*(z<0?-1:1)}
    const l=Math.hypot(x,y,z)||1;n[i*3]=x/l;n[i*3+1]=y/l;n[i*3+2]=z/l
   }
   geo.setAttribute('normal',new T.BufferAttribute(n,3))
  }else geo.setAttribute('normal',new T.BufferAttribute(slim(g.v,3,Int8Array),3,true))
  if(g.uv){
   const u=wide(g.v,2),uv=new Float32Array(g.v*2)
   for(let i=0;i<uv.length;i++)uv[i]=g.uv[i%2]+u[i]*g.uv[2]/65535
   geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  }
  if(g.c){const c=slim(g.v,3,Uint8Array),col=new Float32Array(c.length);for(let i=0;i<c.length;i++)col[i]=(c[i]/252)**2;geo.setAttribute('color',new T.BufferAttribute(col,3))}
  const m=g.t*3,ix=new (g.wide?Uint32Array:Uint16Array)(m)
  for(let i=0,v=0;i<m;i++){const z=bytes[at+i]|bytes[at+m+i]<<8|bytes[at+2*m+i]<<16;v+=z>>>1^-(z&1);ix[i]=v}
  at+=m*3;geo.setIndex(new T.BufferAttribute(ix,1));geo.computeBoundingSphere();geo.computeBoundingBox()
  parts[g.name]=geo
 }
 // Tyres turned by the converter share one tread picture: line their shoulders up with it.
 if(head.tread){const u=parts['wheel.tyre'].attributes.uv,[a,b]=head.tread;for(let i=0;i<u.count;i++){const v=u.getY(i);u.setY(i,v<a?v/a*.3:v>b?.7+(v-b)/(1-b)*.3:.3+(v-a)/(b-a)*.4)}}
 return {parts,credit:head.credit,plates:head.plates,turned:!!head.tread,slim:head.slim||1}
}

// Clay, sand or snow collects on the lower flanks and behind the wheels.
function soiled(mat,mud,key){
 const old=mat.onBeforeCompile
 mat.customProgramCacheKey=()=>'soiled-'+key
 mat.onBeforeCompile=(s,r)=>{
  old.call(mat,s,r);Object.assign(s.uniforms,mud.uniforms)
  s.vertexShader='varying vec3 hullPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n hullPoint=position;')
  s.fragmentShader='varying vec3 hullPoint;uniform float mudAmount,mudLine;uniform vec3 mudColour;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   // Seen from inside, a panel is dark trim.
   if(!gl_FrontFacing)diffuseColor.rgb=vec3(.012);
   float grit=fract(sin(dot(floor(hullPoint*61.),vec3(12.9898,78.233,37.719)))*43758.5453)*.55+
    fract(sin(dot(floor(hullPoint*19.),vec3(39.346,11.135,83.155)))*24634.6345)*.45;
   float caked=mudAmount*smoothstep(mudLine,-.62,hullPoint.y+grit*.34-.17)*smoothstep(.12,.5,grit+mudAmount*.45);
   diffuseColor.rgb=mix(diffuseColor.rgb,mudColour,caked);
  `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.94,caked);')
 }
 return mat
}
// Honeycomb mesh over a dark opening, drawn flat on the model's own panel.
function honeycomb(cell){
 const mat=new T.MeshStandardMaterial({color:0x4c5054,roughness:.38,metalness:.35,side:T.DoubleSide})
 mat.customProgramCacheKey=()=>'honeycomb'+cell
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 meshPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n meshPoint=position;')
  s.fragmentShader='varying vec3 meshPoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 hex=meshPoint.zy/${cell.toFixed(4)},ratio=vec2(1.,1.7320508),halfway=ratio*.5;
   vec2 a=mod(hex,ratio)-halfway,b=mod(hex-halfway,ratio)-halfway,near=dot(a,a)<dot(b,b)?a:b;near=abs(near);
   float rim=.5-max(dot(near,vec2(.5,.8660254)),near.x),soft=fwidth(hex.x)+fwidth(hex.y);
   float wire=1.-smoothstep(.09-soft*.5,.09+soft*.5,rim);
   diffuseColor.rgb*=mix(mix(.03,1.,wire),.3,smoothstep(.35,1.1,soft));`)
 }
 return mat
}

// Lacquered carbon fibre: strands 4 mm wide that cross over and under in steps, until they are too fine to see.
function carbon(){
 const mat=vehicleFinish(0x1b1d20,'paint'),old=mat.onBeforeCompile
 mat.customProgramCacheKey=()=>'carbon'
 mat.onBeforeCompile=(s,r)=>{
  old.call(mat,s,r)
  s.vertexShader='varying vec3 weavePoint,weaveSide;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n weavePoint=position;weaveSide=abs(normal);')
  s.fragmentShader='varying vec3 weavePoint,weaveSide;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 strand=(weaveSide.y>max(weaveSide.x,weaveSide.z)?weavePoint.xz:weaveSide.x>weaveSide.z?weavePoint.zy:weavePoint.xy)/.004;
   float fine=fwidth(strand.x)+fwidth(strand.y),over=step(2.,mod(floor(strand.x)-floor(strand.y),4.)),along=over>.5?strand.x:strand.y;
   diffuseColor.rgb*=mix(mix(.45,1.55,over)*(.75+.5*sin(3.1416*fract(along))),1.,smoothstep(.35,1.3,fine));`)
 }
 return mat
}

let tread=null
function rubber(){
 if(!tread&&typeof __TYRE__!=='undefined'){
  tread=new T.TextureLoader().load(__TYRE__);tread.wrapS=tread.wrapT=T.RepeatWrapping;tread.anisotropy=8;tread.colorSpace=T.SRGBColorSpace
 }
 return new T.MeshStandardMaterial({color:tread?0xb9babd:0x1a1b1d,map:tread,bumpMap:tread,bumpScale:3,roughness:.88,side:T.DoubleSide})
}
// Point lights cast no shadows, so the tail lamps would shine through the bumper onto the tyres: wheels skip pure red light.
const skipRed=T.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );',m=>m+'\n\t\tif(directLight.color.g<directLight.color.r*.2)directLight.color=vec3(0.);')
function shielded(mat){
 const before=mat.onBeforeCompile,key=mat.customProgramCacheKey()
 mat.onBeforeCompile=function(s,r){before.call(this,s,r);s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_begin>',skipRed)}
 mat.customProgramCacheKey=()=>'shielded-'+key
}
// Tread and sidewall, drawn from a height function: high rubber is worn grey, grooves are dark.
const treads={}
function treadOf(kind){
 if(treads[kind])return treads[kind]
 const W=256,H=512,data=new Uint8Array(W*H*4),fract=x=>x-Math.floor(x),step=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
 const gap=(x,w)=>step(w*.55,w,Math.abs(x)),rows={road:[-.62,-.21,.21,.62],sport:[-.5,0,.5],terrain:[]}[kind]
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=x/W,v=y/H,t=(v-.5)/.2,edge=Math.abs(t);let h
  if(edge>1.02){ // sidewall: moulded rings, and ribs under the shoulder
   const d=(edge-1)/1.5;h=.62+.1*step(.1,.13,d)*(1-step(.2,.23,d))+.05*Math.sin(d*90)*step(.34,.4,d)*(1-step(.62,.68,d))-.12*(1-gap(d-.74,.02))
   if(d<(kind==='terrain'?.3:.1))h-=(kind==='terrain'?.42:.2)*(1-gap(fract(u*(kind==='terrain'?4:10))-.5,.12))
  }else if(kind==='terrain'){ // staggered blocks with stepped edges
   const row=Math.floor((t+1.02)*2.45),across=fract((t+1.02)*2.45)-.5,along=fract(u*4+row*.5+.12*Math.sin(across*6))-.5
   h=Math.min(step(.5,.38,Math.abs(across)),step(.5,.37,Math.abs(along)));h*=.88+.12*gap(fract(along*4+across)-.5,.12)
  }else{
   h=1;for(const r of rows)h=Math.min(h,gap(t-r,kind==='road'?.075:.095))
   const s=Math.sign(t)||1,shoulder=edge>.64,lines=shoulder?6:kind==='road'?9:4,lean=shoulder?.25:1.1
   h=Math.min(h,.45+.55*gap(fract(u*lines+t*s*lean)-.5,shoulder?.1:.075)+(kind==='sport'&&!shoulder&&edge<.16?.55:0));h=Math.min(1,h)*(1-.12*step(.9,1.02,edge))
  }
  const grain=((x*7919^y*104729)*2654435761>>>24)/255,c=13+h*20+grain*4,i=(y*W+x)*4;data[i]=c;data[i+1]=c+2;data[i+2]=c+5;data[i+3]=255
 }
 const map=new T.DataTexture(data,W,H);map.wrapS=T.RepeatWrapping;map.repeat.set(12,1);map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true
 return treads[kind]=map
}
const spread=(geo,side,pick)=>{ // box round the pieces on one side of the car
 const p=geo.attributes.position,box=new T.Box3(),v=new T.Vector3()
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);if(v.z*side>0&&(!pick||pick(v)))box.expandByPoint(v)}
 return box.isEmpty()?null:box
}
const half=(geo,keep)=>{ // the triangles whose corners all pass the test
 const p=geo.attributes.position,ix=geo.index.array,out=[],v=new T.Vector3()
 for(let i=0;i<ix.length;i+=3)if([0,1,2].every(k=>keep(v.fromBufferAttribute(p,ix[i+k]))))out.push(ix[i],ix[i+1],ix[i+2])
 const g=new T.BufferGeometry();g.attributes=geo.attributes;g.setIndex(out);g.boundingSphere=geo.boundingSphere;return g
}

// Some models came with rims as wide as their tyres and hardly any rubber round them. rim: how large the rim
// stays; the sidewall grows inwards to meet it, and the tyre keeps its size on the road.
export function fitWheels(id,parts){
 const k=cars[id]?.body?.sidewall,tyre=parts['wheel.tyre'];if(!k||!tyre||tyre.fitted)return parts
 tyre.fitted=true;const p=tyre.attributes.position;let low=9,big=0
 for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getY(i));low=Math.min(low,r);big=Math.max(big,r)}
 for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getY(i)),to=(big-(big-r)*(big-low*k)/(big-low))/r;p.setX(i,p.getX(i)*to);p.setY(i,p.getY(i)*to)}
 for(const n in parts)if(n.startsWith('wheel.')&&n!=='wheel.tyre'){parts[n].scale(k,k,k);parts[n].computeBoundingBox();parts[n].computeBoundingSphere()}
 return parts
}
// Draws nothing itself, but casts the shadow of the light body in place of the full one.
const silhouette=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide})
function build(id,{parts,plates,turned,slim},rig,caster){
 fitWheels(id,parts);if(caster)fitWheels(id,caster)
 const c=cars[id],look=c.body||{},root=new T.Group(),body=group(root)
 const mudColour=new T.Color(0x925332),uniforms={mudAmount:{value:0},mudColour:{value:mudColour},mudLine:{value:look.mudLine??.12}}
 const mud={visible:false,material:{color:mudColour,get opacity(){return uniforms.mudAmount.value},set opacity(v){uniforms.mudAmount.value=v}}}
 const paint=soiled(vehicleFinish(c.paint??0xe43415,'paint'),{uniforms},'paint'),drivingLights=basic(0xffefd7),beamLights=basic(0xffefd7),rearLights=basic(0xff3514);rearLights.onBeforeCompile=steady;rearLights.customProgramCacheKey=()=>'rear lamps';for(const g of [parts.red,parts.taillens])if(g)slender(g)
 const steel=(color,rough=.3)=>{const m=vehicleFinish(color,'steel');m.roughness=rough;return m}
 // Alloy wheels are silver paint under lacquer: flakes that shine softly, not a mirror like chrome.
 const alloy=color=>{const m=vehicleFinish(color,'paint');m.metalness=.74;m.roughness=.46;const l=m.color.r>.12&&m.userData.look;if(l){l.gloss.value=.35;l.spread.value=5.1;l.haze.value=2.9;m.clearcoatRoughness=.3;m.clearcoat=.5}return m}
 const finishes={
  paint,roof:soiled(vehicleFinish(look.roof??c.paint??0xe43415,'paint'),{uniforms},'paint'),gloss:vehicleFinish(0x0b0c0e,'paint'),
  chrome:steel(look.chrome??0xa6aaad,.15),satin:steel(look.satin??0x3c3f43,.42),glass:vehicleFinish(look.glass??0x0c1418,'tint'),lens:Object.assign(vehicleFinish(look.smoke?0x040506:0x1a1e21,'lens'),look.smoke?{opacity:.3}:{}),
  matte:soiled(new T.MeshStandardMaterial({vertexColors:true,roughness:.78}),{uniforms},'matte'),grille:honeycomb(look.mesh??.032),carbon:parts.carbon&&carbon(),
  taillens:look.smoke?Object.assign(vehicleFinish(0x2c0203,'taillens'),{opacity:.6}):look.cover?Object.assign(vehicleFinish(look.haze??0x7a0407,'taillens'),{opacity:look.cover}):vehicleFinish(0x8c0508,'taillens'),lamp:drivingLights,red:rearLights,amber:new T.MeshStandardMaterial(look.smoke?{color:0x1d120a,roughness:.18}:{color:0xd8650c,roughness:.25,emissive:0x3a1400})
 }
 for(const m of Object.values(finishes))if(m)m.side=T.DoubleSide
 const lights=[],beam=[],signals=[],reverse=[],put=(g,geo,mat)=>{
  const m=new T.Mesh(geo,mat);m.castShadow=mat===silhouette||!caster&&!mat.isMeshBasicMaterial&&!mat.transparent;m.receiveShadow=!mat.isMeshBasicMaterial
  // Glass is drawn after the sea, so water shows through the windows, and before smoke and spray.
  if(mat.transparent)m.renderOrder=2
  g.add(m);return m
 }
 const eyes=(units[id]?.beam||[]).filter(b=>b[0]==='lamp')
 for(const [name,geo] of Object.entries(parts))if(finishes[name]){
  const [own,rest]=name==='lamp'&&eyes.length?parted(geo,eyes,.004):[null,geo]
  if(own)put(body,own,beamLights);if(rest)put(body,rest,finishes[name])
 }
 for(const [name,geo] of Object.entries(caster||{}))if(finishes[name]&&!finishes[name].transparent&&!finishes[name].isMeshBasicMaterial)put(body,geo,silhouette)
 const box=new T.Box3();for(const [n,g] of Object.entries(parts))if(!n.startsWith('wheel.')&&n!=='whip')box.union(g.boundingBox)
 // Day lights as a ring in two halves round each headlamp: [x, y, z of its middle, radius].
 if(look.rings){const [x,y,z,r]=look.rings;for(const s of [-1,1])for(const k of [0,1]){const g=new T.TorusGeometry(r,.0085,12,48,Math.PI*.94);g.rotateZ(k*Math.PI+Math.PI*.03);g.rotateY(Math.PI/2);g.translate(x,y,z*s);put(body,g,drivingLights)}}
 // Every lamp shines from the model's own unit: its pieces light up and the bloom of the picture follows their
 // outline.
 const front=v=>v.x>0,rear=v=>v.x<0,middle=b=>b?.getCenter(new T.Vector3()).toArray()
 const headBox=parts.lamp&&spread(parts.lamp,1,front),tailBox=parts.red&&spread(parts.red,1,v=>v.x<0&&v.y>-.25&&v.z>box.max.z*.45)
 const head=look.head||middle(headBox)||[box.max.x-.1,-.1,box.max.z*.7],tail=look.tail||middle(tailBox)||[box.min.x,-.05,box.max.z*.7]
 const amber=new T.Color(1,.3,.012).multiplyScalar(5),white=new T.Color(.95,.98,1).multiplyScalar(3.6),{turn=[],reverse:back=[],beam:ahead=[]}=units[id]||{}
 const shine=(geo,colour,b)=>{const m=put(body,geo,lit(colour,b));m.castShadow=m.receiveShadow=m.visible=false;m.renderOrder=1;return m}
 for(const s of [-1,1]){
  for(const b of ahead){const g=b[0]!=='lamp'&&parts[b[0]]&&reaching(parts[b[0]],b,s);if(g)beam.push(shine(g,white,b))}
  for(const b of back){const g=parts[b[0]]&&reaching(parts[b[0]],b,s);if(g)reverse.push(shine(g,white,b))}
  for(const b of turn){const g=parts[b[0]]&&reaching(parts[b[0]],b,s);if(g)signals.push({s,indicator:shine(g,amber,b)})}
  if(parts.amber)signals.push({s,indicator:shine(half(parts.amber,v=>v.z*s>0),amber,[0,-9,9,-9,9,0,9])})
 }
 // Number plates.
 for(const [x,y,w,h,tilt,face,z=0] of look.plates||plates||[]){
  const at=group(body,x,y,z);at.rotation.set(0,face*Math.PI/2,0);const holder=group(at);holder.rotation.x=tilt
  plate(holder,id,w,h,face<0)
 }
 // The aerial bends with the wind about its foot.
 const whip=group(root)
 if(parts.whip){
  const b=parts.whip.boundingBox;whip.position.set(b.max.x,b.min.y,0)
  const m=put(whip,parts.whip,new T.MeshStandardMaterial({color:0x17181a,roughness:.6}));m.position.copy(whip.position).negate()
  const lean=group(whip);lean.rotation.z=-.13;lean.add(m)
 }
 // One modelled wheel, turned round for the left side. The caliper steers but does not spin.
 const wheelMats={'wheel.tyre':turned?new T.MeshStandardMaterial({map:treadOf(look.tread||'road'),bumpMap:treadOf(look.tread||'road'),bumpScale:7,roughness:.84}):rubber(),'wheel.rim':alloy(look.rim??0xb9bdc1),'wheel.dark':steel(0x1b1c1e,.58),'wheel.bright':steel(0xd4d8da,.12),'wheel.disc':steel(0x7d8084,.36),'wheel.caliper':vehicleFinish(look.caliper??0xb01218,'paint')}
 // The car you drive has moulded tyres; the light bodies keep the smooth ones with a picture on them.
 const tyre=turned&&caster&&moulded(parts['wheel.tyre'],look.tread||'road',!!globalThis.driveApp)
 if(tyre){parts['wheel.tread']=tyre.tread;[parts['wheel.right'],parts['wheel.left']]=tyre.walls}
 for(const m of [...Object.values(wheelMats),...tyre?[tyre.wall,...tyre.face.shielded?[]:[tyre.face]]:[]]){m.shielded=true;m.side=T.DoubleSide;shielded(m)}
 const wheels=[],hubs=[]
 for(const [i,[x,z]] of [[-1,-1],[1,-1],[-1,1],[1,1]].entries()){
  // Smaller front wheels hang lower by as much as they are smaller, so they still touch the road.
  const own=x>0?look.front??1:1,seat=own===1?root:group(root,0,-(1-own)*c.tyre,0)
  const wheel=group(seat,x*c.base/2,-REST+c.tyre,z*c.track/2),hub=group(seat,wheel.position.x,wheel.position.y,wheel.position.z)
  for(const [name,mat,geo] of [...Object.entries(wheelMats).flatMap(([n,m])=>tyre&&n==='wheel.tyre'?[[n,tyre.face,tyre.tread],[n,tyre.wall,tyre.walls[z>0?0:1]]]:[[n,m,parts[n]]]),...Object.keys(caster?wheelMats:{}).map(n=>[n,silhouette,caster[n]])]){
   if(!geo)continue
   const m=put(name==='wheel.caliper'?hub:wheel,geo,mat)
   m.scale.x=m.scale.y=own;if(z<0)m.scale.z=-1
   // Many sports cars have narrower wheels in front. The outer face stays where it is.
   if(slim!==1&&x>0){m.scale.z*=slim;m.position.z=Math.sign(z)*(1-slim)*.14}
   // inset: how far the front and the rear wheels stand further in, under the edge of the arch.
   if(look.inset)m.position.z-=Math.sign(z)*look.inset[x>0?0:1]
   if(look.wheel&&name!=='wheel.caliper')m.scale.multiplyScalar(look.wheel)
  }
  wheels.push(wheel);hubs.push(hub)
 }
 const [long,wide]=c.size,ratio=c.tyre/.457
 const pipes=(look.pipes||[[box.min.x,-.42,.4]]).flatMap(p=>[-1,1].map(s=>[p[0],p[1],s*p[2]])).slice(0,2)
 return {chassis:root,body,wheels,hubs,lights,signals,
  // The red light hangs behind the bumper: nothing blocks it, so any closer it would shine on the tyres.
  layout:{size:1,seat:0,gauge:1,tyre:c.tyre,top:-REST+c.tyre+c.travel[0]+.02,head,tail:[Math.min(tail[0],box.min.x)-.42,tail[1],tail[2]*.85],pipes,flame:look.flame??.55,
   shade:[long/4.8*size,wide/2.12*gauge],patch:[size*ratio,gauge*ratio]},
  skin:{paint,roof:parts.roof&&finishes.roof,chrome:parts.chrome&&finishes.chrome,rim:parts['wheel.rim']&&wheelMats['wheel.rim'],caliper:parts['wheel.caliper']&&wheelMats['wheel.caliper'],glass:finishes.glass},
  extras:{paint,roof:parts.roof&&finishes.roof,whip,struts:[],reverse,mud,footprints:rig.extras.footprints,drivingLights,beamLights,beam,rearLights}}
}

// Everything the car can wear. The Highland's own body is always there, the
// others are unpacked on demand and kept.
export class Wardrobe{
 constructor(rig){
  const {chassis,body,wheels,lights,signals,layout,extras,skin}=rig
  this.full=true;this.rig=rig;this.looks=new Map([['highland',Promise.resolve({chassis,body,wheels,hubs:null,lights,signals,layout,extras,skin})]]);this.on='highland'
 }
 load(id,lite=false){
  lite&&=lites.has(id);const key=id+(lite?' lite':'')
  if(!this.looks.has(key))this.looks.set(key,Promise.all([fetched(id,lite).then(unpack),!lite&&lites.has(id)?this.load(id,true):null]).then(([data,light])=>({...build(id,data,this.rig,light?.data.parts),data})))
  return this.looks.get(key)
 }
 // Full bodies are large: only the last few stay in memory.
 async tidy(id){
  this.kept=[id,...(this.kept||[]).filter(k=>k!==id)]
  for(const old of this.kept.splice(3)){const look=await this.looks.get(old);this.looks.delete(old);if(look)for(const g of Object.values(look.data.parts))g.dispose()}
 }
 // Resolves once a body is on the car, or to false when another was chosen meanwhile. The light body goes
 // on first and the full one replaces it when it has arrived; `dressed` is called each time.
 async wear(id,dressed=()=>{}){
  id=bodied.has(id)?id:'highland';this.on=id
  if(!this.full)return this.put(id,true,dressed)
  if(!lites.has(id)||this.looks.has(id))return this.put(id,false,dressed)
  const on=await this.put(id,true,dressed);if(on)this.put(id,false,dressed).then(()=>this.tidy(id))
  return on
 }
 async put(id,lite,dressed){
  let look
  try{look=await this.load(id,lite)}catch(e){console.error(e);this.looks.delete(id+(lite&&lites.has(id)?' lite':''));if(!lite&&lites.has(id))return false;look=await this.load(id='highland')}
  if(this.on!==id&&id!=='highland')return false
  const {rig}=this
  rig.car.remove(rig.chassis);Object.assign(rig,look);rig.car.add(rig.chassis)
  rig.shade.scale.set(...rig.layout.shade,1)
  for(const p of rig.extras.footprints)p.scale.set(...rig.layout.patch,1)
  this.on=id;dressed()
  return true
 }
}
