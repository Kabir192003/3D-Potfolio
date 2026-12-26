// Hands things to the graphics card before they come into view. The first time a surface or a shape is
// drawn, its program is compiled and its data copied, which can hold up a frame for a tenth of a second.
// Surfaces are all prepared behind the loading screen; shapes follow a little every frame, nearest first,
// well ahead of the car.
import * as T from 'three'
import {prepareSkins} from './skins.js'
import {probe} from './materials.js'

const CELL=70,AHEAD=560,tiny={start:0,count:3}
const layouts=new WeakMap()
let ids=0
const names=new WeakMap(),id=o=>{let n=names.get(o);if(!n)names.set(o,n=++ids);return n}
// Two shapes that share this text are drawn by the same program with the same layout.
function layout(geo){
 let s=layouts.get(geo)
 if(!s){s=Object.keys(geo.attributes).sort().map(k=>{const a=geo.attributes[k],b=a.data?.array||a.array;return k[0]+k.length+a.itemSize+(a.data?.stride||'')+(a.normalized?'n':'')+(b?.BYTES_PER_ELEMENT||0)}).join()+(geo.index?.array?.BYTES_PER_ELEMENT||'');layouts.set(geo,s)}
 return s
}
export class Warmer{
 constructor(graphics){
  Object.assign(this,{graphics,renderer:graphics.renderer,scene:graphics.scene})
  this.seen=new Set();this.sent=new WeakSet();this.cells=new Map();this.queue=[];this.at=new T.Vector3(1e9,0,0)
  // The stage borrows the lights of the world, so that programs come out identical.
  this.stage=new T.Scene();this.stage.matrixAutoUpdate=this.stage.matrixWorldAutoUpdate=false
  this.eye=new T.PerspectiveCamera(40,1,.1,10);this.eye.layers.enableAll();this.eye.position.set(0,-4000,0);this.eye.updateMatrixWorld()
  this.pad=new T.WebGLRenderTarget(4,4,{type:graphics.frame.texture.type,samples:graphics.own.frame.samples})
  // Upscaled pictures have one sample per pixel, which the graphics card prepares separately.
  this.plain=this.pad.clone();this.plain.samples=0
 }
 lights(){const list=[];this.scene.traverseVisible(o=>{if(o.isLight)list.push(o)});return list}
 // Draw three corners of each of these once.
 draw(objects,shadows,...targets){
  const {renderer,stage,scene}=this,auto=renderer.shadowMap.autoUpdate,old=renderer.getRenderTarget(),kept=[],ranges=new Map()
  for(const o of objects){
   kept.push([o,o.visible,o.frustumCulled,o.count,o.castShadow,o.children,o.layers.mask]);o.layers.mask||=1;o.visible=true;o.frustumCulled=false;o.children=[]
   if(o.isInstancedMesh)o.count=1
   if(shadows&&o.isMesh&&!o.material.transparent&&!o.material.isMeshBasicMaterial)o.castShadow=true
   if(o.geometry&&!ranges.has(o.geometry)){ranges.set(o.geometry,o.geometry.drawRange);o.geometry.drawRange=tiny}
  }
  stage.fog=scene.fog;stage.environment=scene.environment;stage.background=null;stage.children=[...this.lights(),...objects]
  const far=renderer.light?.far,mirrored=probe.value
  try{for(const [t,face] of targets){
   renderer.shadowMap.autoUpdate=shadows;if(shadows&&far)far.shadow.needsUpdate=true
   // Nothing can look at the reflections while they are the picture being painted.
   probe.value=t===this.graphics.probe.buffer?null:mirrored
   renderer.setRenderTarget(t,face);renderer.render(stage,this.eye);shadows=false
  }}finally{
   probe.value=mirrored
   for(const [o,v,f,n,c,k,l] of kept){o.layers.mask=l;o.visible=v;o.frustumCulled=f;o.castShadow=c;o.children=k;if(o.isInstancedMesh)o.count=n}
   for(const [g,r] of ranges)g.drawRange=r
   stage.children=[];renderer.shadowMap.autoUpdate=auto;renderer.setRenderTarget(old)
  }
 }
 // Prepare every surface that has not been drawn yet, on all kinds of picture it can appear in.
 async surfaces(...roots){
  const {renderer,graphics}=this,fresh=[]
  await prepareSkins(renderer,!renderer.shadowMap.enabled)
  const look=o=>{
   if(!(o.isMesh||o.isSprite||o.isPoints||o.isLine)||!o.geometry||o.count===0&&!o.geometry.attributes.position)return
   for(const m of [o.material].flat()){
    if(!m)continue
    const k=id(m)+(o.isInstancedMesh?'i':o.isMesh?'m':'s')+(o.instanceColor?'c':'')+layout(o.geometry)
    if(!this.seen.has(k)){this.seen.add(k);fresh.push(o);break}
   }
  }
  for(const r of [this.scene,...roots])r.traverse(look)
  if(!fresh.length)return 0
  // Compile side by side first; drawing them afterwards only fetches the results.
  this.stage.children=[...this.lights(),...fresh];this.stage.fog=this.scene.fog;this.stage.environment=this.scene.environment
  const old=renderer.getRenderTarget(),kids=fresh.map(o=>o.children);fresh.forEach(o=>o.children=[])
  renderer.setRenderTarget(this.pad);let ready
  try{ready=renderer.compileAsync(this.stage,this.eye)}finally{fresh.forEach((o,i)=>o.children=kids[i]);this.stage.children=[];renderer.setRenderTarget(old)}
  await ready
  this.draw(fresh,true,[this.pad],...(graphics.sets.length?[[this.plain]]:[]),[graphics.mirror.buffer],[graphics.probe.buffer,0])
  if(renderer.light)renderer.light.farHalf=0
  return fresh.length
 }
 // Remember where everything that comes and goes with distance stands.
 plot(objects){
  const c=new T.Vector3()
  for(const o of objects){
   if(!o.geometry)continue
   const s=o.boundingSphere||o.geometry.boundingSphere||(o.geometry.computeBoundingSphere(),o.geometry.boundingSphere);c.copy(s.center)
   if(!o.isInstancedMesh)c.applyMatrix4(o.matrixWorld)
   const k=Math.floor(c.x/CELL)*4096+Math.floor(c.z/CELL);if(!this.cells.has(k))this.cells.set(k,{x:(Math.floor(c.x/CELL)+.5)*CELL,z:(Math.floor(c.z/CELL)+.5)*CELL,list:[]})
   this.cells.get(k).list.push(o)
  }
 }
 near(pos,reach){
  const out=[];for(const c of this.cells.values())if(c.list.length){const d=Math.hypot(c.x-pos.x,c.z-pos.z);if(d<reach)out.push([d,c])}
  return out.sort((a,b)=>a[0]-b[0]).map(e=>e[1])
 }
 send(cells,limit,until){
  let batch=[],size=0
  for(const c of cells)while(c.list.length){
   const o=c.list.pop();if(this.sent.has(o))continue
   this.sent.add(o);batch.push(o);for(const k in o.geometry.attributes)size+=o.geometry.attributes[k].array?.byteLength||0;size+=(o.geometry.index?.array?.byteLength||0)+(o.instanceMatrix?.array?.byteLength||0)
   if(size>limit){this.draw(batch,false,[this.pad]);if(performance.now()>until)return false;batch=[];size=0}
  }
  if(batch.length)this.draw(batch,false,[this.pad]);return true
 }
 // All at once, behind a dark screen.
 around(pos,reach=340){this.send(this.near(pos,reach),4e6,Infinity);this.at.set(1e9,0,0)}
 // The whole world at once, a little per picture so that the loading screen keeps moving.
 async everything(told=()=>{}){
  const all=[...this.cells.values()],n=all.length;for(let i=0;i<n;i+=12){this.send(all.slice(i,i+12),4e6,Infinity);told(Math.min(1,(i+12)/n));await new Promise(requestAnimationFrame)}
 }
 // A slice per frame while driving.
 step(pos,ms=1.1){
  if(this.at.distanceToSquared(pos)>400){this.at.copy(pos);this.queue=this.near(pos,AHEAD)}
  while(this.queue.length&&!this.queue[0].list.length)this.queue.shift()
  if(this.queue.length)this.send(this.queue,3e5,performance.now()+ms)
 }
}
