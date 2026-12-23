// Car bodies converted from openly licensed models by tools/cars/convert.py.
// Each file is unpacked the first time its car is driven.
import * as T from 'three'
import {basic,glow,group,label} from './art.js'
import {vehicleFinish} from './materials.js'
import {cars} from './cars.js'
import {size,gauge} from './motor.js'
import {V,max} from './land.js'
// Bodies are separate files beside the page, fetched when a car is first needed.
const REST=.8,fetched=async id=>{const r=await fetch('cars/'+id+'.car?'+__BUILD__);if(!r.ok)throw Error('No body for '+id+': '+r.status);return r.arrayBuffer()}
export const bodied=new Set(['highland',...(typeof __BODIES__==='undefined'?[]:__BODIES__)])

// Undo the converter: planar, delta-coded columns behind a JSON header.
async function unpack(raw){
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
  geo.setAttribute('normal',new T.BufferAttribute(slim(g.v,3,Int8Array),3,true))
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
 return {parts,credit:head.credit}
}

// Clay, sand or snow collects on the lower flanks and behind the wheels.
function soiled(mat,mud,key){
 const old=mat.onBeforeCompile
 mat.customProgramCacheKey=()=>'soiled-'+key
 mat.onBeforeCompile=(s,r)=>{
  old.call(mat,s,r);Object.assign(s.uniforms,mud.uniforms)
  s.vertexShader='varying vec3 hullPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n hullPoint=position;')
  s.fragmentShader='varying vec3 hullPoint;uniform float mudAmount,mudLine;uniform vec3 mudColour;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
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

let tread=null
function rubber(){
 if(!tread&&typeof __TYRE__!=='undefined'){
  tread=new T.TextureLoader().load(__TYRE__);tread.wrapS=tread.wrapT=T.RepeatWrapping;tread.anisotropy=8;tread.colorSpace=T.SRGBColorSpace
 }
 return new T.MeshStandardMaterial({color:tread?0xb9babd:0x1a1b1d,map:tread,bumpMap:tread,bumpScale:3,roughness:.88,side:T.DoubleSide})
}
const midpoint=(geo,side,pick)=>{ // middle of the pieces on one side of the car
 const p=geo.attributes.position,box=new T.Box3(),v=new T.Vector3()
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);if(v.z*side>0&&(!pick||pick(v)))box.expandByPoint(v)}
 return box.isEmpty()?null:box.getCenter(new T.Vector3())
}
const half=(geo,keep)=>{ // the triangles whose corners all pass the test
 const p=geo.attributes.position,ix=geo.index.array,out=[],v=new T.Vector3()
 for(let i=0;i<ix.length;i+=3)if([0,1,2].every(k=>keep(v.fromBufferAttribute(p,ix[i+k]))))out.push(ix[i],ix[i+1],ix[i+2])
 const g=new T.BufferGeometry();g.attributes=geo.attributes;g.setIndex(out);g.boundingSphere=geo.boundingSphere;return g
}

function build(id,{parts},rig){
 const c=cars[id],look=c.body||{},root=new T.Group(),body=group(root)
 const mudColour=new T.Color(0x925332),uniforms={mudAmount:{value:0},mudColour:{value:mudColour},mudLine:{value:look.mudLine??.12}}
 const mud={visible:false,material:{color:mudColour,get opacity(){return uniforms.mudAmount.value},set opacity(v){uniforms.mudAmount.value=v}}}
 const paint=soiled(vehicleFinish(c.paint??0xe43415,'paint'),{uniforms},'paint'),drivingLights=basic(0xffefd7),rearLights=basic(0xff3514)
 const steel=color=>vehicleFinish(color,'steel')
 const finishes={
  paint,accent:soiled(vehicleFinish(look.accent??0xf2f0ea,'paint'),{uniforms},'paint'),gloss:vehicleFinish(0x0b0c0e,'paint'),
  chrome:steel(0xd4d8da),satin:steel(0x3c3f43),glass:vehicleFinish(look.glass??0x0c1418,'tint'),lens:vehicleFinish(0xdfe8ec,'lens'),
  matte:soiled(new T.MeshStandardMaterial({vertexColors:true,roughness:.78}),{uniforms},'matte'),grille:honeycomb(look.mesh??.032),
  taillens:vehicleFinish(0x8c0508,'taillens'),lamp:drivingLights,red:rearLights,amber:new T.MeshStandardMaterial({color:0xd8650c,roughness:.25,emissive:0x3a1400})
 }
 for(const m of Object.values(finishes))m.side=T.DoubleSide
 const lights=[],signals=[],reverse=[],flash=basic(0xffb000),put=(g,geo,mat)=>{
  const m=new T.Mesh(geo,mat);m.castShadow=!mat.isMeshBasicMaterial&&!mat.transparent;m.receiveShadow=!mat.isMeshBasicMaterial
  // Glass is drawn after the sea, so water shows through the windows, and before smoke and spray.
  if(mat.transparent)m.renderOrder=2
  g.add(m);return m
 }
 for(const [name,geo] of Object.entries(parts))if(finishes[name])put(body,geo,finishes[name])
 const box=new T.Box3();for(const [n,g] of Object.entries(parts))if(!n.startsWith('wheel.')&&n!=='whip')box.union(g.boundingBox)
 // Beams, glows and indicators sit on the model's own lamps.
 const front=v=>v.x>0,rear=v=>v.x<0
 const head=look.head||(parts.lamp?midpoint(parts.lamp,1,front):null)?.toArray()||[box.max.x-.1,-.1,box.max.z*.7]
 const tail=look.tail||(parts.red?midpoint(parts.red,1,v=>v.x<0&&v.y>-.25):null)?.toArray()||[box.min.x,-.05,box.max.z*.7]
 for(const s of [-1,1]){
  lights.push(glow(body,tail[0]-.12,tail[1],s*tail[2],.95,0xff1700))
  reverse.push(glow(body,tail[0]-.1,tail[1]-.14,s*(tail[2]-.06),.42,0xf4f8ff))
  for(const pick of [front,rear]){
   const at=parts.amber&&midpoint(parts.amber,s,pick)
   if(at){
    const lit=put(body,half(parts.amber,v=>v.z*s>0&&pick(v)),flash);lit.renderOrder=1
    flash.polygonOffset=true;flash.polygonOffsetFactor=-2;flash.polygonOffsetUnits=-2
    signals.push({s,indicator:lit})
   }
   const [x,y,z]=at?at.toArray():pick===front?head:tail
   signals.push({s,indicator:glow(body,x+(pick===front?.08:-.08),y,s*Math.abs(z),.62,0xff8a02)})
  }
 }
 // Number plates.
 for(const [x,y,w,h,tilt,face] of look.plates||[]){
  const at=group(body,x,y,0);at.rotation.set(0,face*Math.PI/2,0);const holder=group(at);holder.rotation.x=tilt
  label(holder,'CD 19',0,0,0,w,h,'#17181d','#f4f3ec',.74)
 }
 // The aerial bends with the wind about its foot.
 const whip=group(root)
 if(parts.whip){
  const b=parts.whip.boundingBox;whip.position.set(b.max.x,b.min.y,0)
  const m=put(whip,parts.whip,new T.MeshStandardMaterial({color:0x17181a,roughness:.6}));m.position.copy(whip.position).negate()
  const lean=group(whip);lean.rotation.z=-.13;lean.add(m)
 }
 // One modelled wheel, turned round for the left side. The caliper steers but does not spin.
 const wheelMats={'wheel.tyre':rubber(),'wheel.rim':steel(look.rim??0xb9bdc1),'wheel.dark':steel(0x2a2c2f),'wheel.disc':steel(0x7d8084),'wheel.caliper':vehicleFinish(look.caliper??0xb01218,'paint')}
 for(const m of Object.values(wheelMats))m.side=T.DoubleSide
 const wheels=[],hubs=[]
 for(const [i,[x,z]] of [[-1,-1],[1,-1],[-1,1],[1,1]].entries()){
  const wheel=group(root,x*c.base/2,-REST+c.tyre,z*c.track/2),hub=group(root,wheel.position.x,wheel.position.y,wheel.position.z)
  for(const [name,mat] of Object.entries(wheelMats)){
   if(!parts[name])continue
   const m=put(name==='wheel.caliper'?hub:wheel,parts[name],mat)
   if(z<0)m.scale.z=-1
   if(look.wheel&&name!=='wheel.caliper')m.scale.multiplyScalar(look.wheel)
  }
  wheels.push(wheel);hubs.push(hub)
 }
 const [long,wide]=c.size,ratio=c.tyre/.457
 const pipes=(look.pipes||[[box.min.x,-.42,.4]]).flatMap(p=>[-1,1].map(s=>[p[0],p[1],s*p[2]])).slice(0,2)
 return {chassis:root,body,wheels,hubs,lights,signals,aux:{lens:basic(0xffcc66)},
  layout:{size:1,seat:0,gauge:1,tyre:c.tyre,top:-REST+c.tyre+c.travel[0]+.02,head,tail,aux:null,pipes,flame:look.flame??.55,
   shade:[long/4.8*size,wide/2.12*gauge],patch:[size*ratio,gauge*ratio]},
  skin:{paint,accent:finishes.accent,rim:wheelMats['wheel.rim'],caliper:wheelMats['wheel.caliper'],glass:finishes.glass},
  extras:{paint,whip,struts:[],reverse,mud,footprints:rig.extras.footprints,drivingLights,rearLights}}
}

// Everything the car can wear. The Highland's own body is always there, the
// others are unpacked on demand and kept.
export class Wardrobe{
 constructor(rig){
  const {chassis,body,wheels,lights,signals,layout,aux,extras,skin}=rig
  this.rig=rig;this.looks=new Map([['highland',Promise.resolve({chassis,body,wheels,hubs:null,lights,signals,layout,aux,extras,skin})]]);this.on='highland'
 }
 load(id){
  if(!this.looks.has(id))this.looks.set(id,fetched(id).then(unpack).then(data=>({...build(id,data,this.rig),data})))
  return this.looks.get(id)
 }
 // Resolves once the body is on the car, or to false when another was chosen meanwhile.
 async wear(id){
  id=bodied.has(id)?id:'highland';this.on=id
  let look
  try{look=await this.load(id)}catch(e){console.error(e);this.looks.delete(id);look=await this.load('highland')}
  if(this.on!==id)return false
  const {rig}=this
  rig.car.remove(rig.chassis);Object.assign(rig,look);rig.car.add(rig.chassis)
  rig.shade.scale.set(...rig.layout.shade,1)
  for(const p of rig.extras.footprints)p.scale.set(...rig.layout.patch,1)
  return true
 }
}
