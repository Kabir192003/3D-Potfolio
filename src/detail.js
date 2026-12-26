import * as T from 'three'
import {bounds} from './mainland.js'

// Shared index buffers for the visual terrain. Every tile retains the full
// outer row, even against a higher-resolution neighbour. The Rapier meshes
// are independent arrays, created once by land.js and never edited here.
const grids=new Map()
export function terrainIndex(n,step){
 const key=n+':'+step
 if(grids.has(key))return grids.get(key)
 const ix=[],stride=n+1
 for(let y=0;y<n;y+=step)for(let x=0;x<n;x+=step){
  const a=y*stride+x,b=a+step*stride,c=b+step,d=a+step
  if(x&&y&&x+step<n&&y+step<n){
   ix.push(a,b,d,b,c,d)
   continue
  }
  const mid=a+(step/2)*(stride+1)
  function edge(start,end,inc){
   for(let p=start;p!==end;p+=inc)ix.push(p,p+inc,mid)
  }
  edge(a,b,x===0?stride:stride*step)
  edge(b,c,y+step===n?1:step)
  edge(c,d,x+step===n?-stride:-stride*step)
  edge(d,a,y===0?-1:-step)
 }
 const index=new T.Uint16BufferAttribute(ix,1)
 grids.set(key,index)
 return index
}

export const detailLayer=2
// One texel per terrain tile: 1 where the detailed ground is on screen.
const cols=Math.ceil((bounds.east-bounds.west)/35),lines=Math.ceil((bounds.south-bounds.north)/35),mask=new Uint8Array(cols*lines)
export const tileMask={value:new T.DataTexture(mask,cols,lines,T.RedFormat),size:[cols,lines]}
tileMask.value.needsUpdate=true
// How far things are drawn, compared to the usual distance. The Max setting looks further.
export const sight={k:1}
const waters=[]
export function seaTile(m,x,z){
 lockTransform(m)
 m.geometry.computeBoundingBox()
 waters.push({m,box:m.geometry.boundingBox,cell:Math.round((z-bounds.north)/35)*cols+Math.round((x-bounds.west)/35)})
}
const terrain=[],shoreline=[],groves=[],crowns=[],statics=[],texts=[]
// Tiles are kept in squares of 140 m. A square out of reach costs nothing: it is skipped as a whole, by the
// loop below and by the renderer. Nothing in it moves, so its place is worked out once.
const SIZE=140,REACH=338,squares=[]
export const still=o=>{o.updateMatrixWorld(true);o.updateMatrixWorld=()=>{};return o}
export const streamed=[]
export function arrange(){
 if(!terrain.length)return
 const found=new Map()
 const put=(kind,list,at)=>{for(const e of list.splice(0)){
  const {x,z}=at(e),i=Math.floor(x/SIZE),j=Math.floor(z/SIZE),k=i*4096+j
  if(!found.has(k)){const g=new T.Group();g.matrixAutoUpdate=false;found.set(k,{g,x:(i+.5)*SIZE,z:(j+.5)*SIZE,on:true,terrain:[],waters:[],shoreline:[],groves:[],crowns:[],statics:[]})}
  const s=found.get(k);s[kind].push(e);streamed.push(e.m)
  if(e.m.parent?.isScene)s.g.add(e.m)
 }}
 const middle=e=>({x:(e.box.min.x+e.box.max.x)/2,z:(e.box.min.z+e.box.max.z)/2}),centre=e=>e.center
 const home=terrain[0]?.m.parent
 put('terrain',terrain,middle);put('waters',waters,middle);put('shoreline',shoreline,centre);put('groves',groves,centre);put('crowns',crowns,centre);put('statics',statics,centre)
 for(const s of found.values()){home.add(s.g);still(s.g);squares.push(s)}
}
// All vertices of these batches are baked in world coordinates. Their
// transforms never change as the camera moves or the wind shader runs.
function lockTransform(m){
 m.updateMatrix()
 m.matrixAutoUpdate=false
}
export function groundTile(m){
 lockTransform(m)
 const geo=m.geometry,n=geo.parameters.widthSegments
 geo.computeBoundingBox()
 const {max}=geo.boundingBox
 // A flat field doesn't cast a shadow on itself. Cliffs still cast on
 // beaches, the lower road and water.
 m.castShadow=max.y>.18
 const cell=Math.round((geo.boundingBox.min.z-bounds.north)/35)*cols+Math.round((geo.boundingBox.min.x-bounds.west)/35)
 terrain.push({m,cell,box:geo.boundingBox,n,full:geo.index,empty:max.y<-.65})
}
export function wetTile(geo){
 const depth=geo.attributes.depthToBed
 const index=geo.index.array,ix=[]
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2]
  if(Math.max(depth.getX(a),depth.getX(b),depth.getX(c))>-.074)ix.push(a,b,c)
 }
 geo.setIndex(ix)
}
export function beachDetail(m,casts){
 lockTransform(m)
 m.computeBoundingSphere()
 shoreline.push({m,casts,center:m.boundingSphere.center})
}
export function pineDetail(m){
 lockTransform(m)
 m.geometry.computeBoundingSphere()
 groves.push({m,center:m.geometry.boundingSphere.center})
}
export function sceneryDetail(m){
 lockTransform(m)
 statics.push({m,center:m.geometry.boundingSphere.center})
}
// Lettering on signs, left out where a letter would be smaller than two dots on the screen.
export function textDetail(m){
 lockTransform(m)
 texts.push({m,reach:m.userData.reach,center:m.position})
}
export function crownDetail(m){
 lockTransform(m)
 m.geometry.computeBoundingSphere()
 m.geometry.boundingSphere.radius+=.7
 // Distribute the first third of the faces across every tree, so the far
 // draw can use a short prefix of the same mesh without removing branches.
 const ix=m.geometry.index.array,ordered=new ix.constructor(ix.length)
 let k=0
 for(let band=0;band<3;band++)for(let j=band*6;j<ix.length;j+=18){
  for(let i=0;i<6;i++)ordered[k++]=ix[j+i]
 }
 ix.set(ordered)
 // The vertex shader derives the matching leaf size from distance.
 crowns.push({m,center:m.geometry.boundingSphere.center,faces:ix.length/6})
}

export function updateDetail(camera,focus,tier){
 const pos=camera.position,far=sight.k,f2=far*far,drawn=203*far
 arrange()
 let changed=false
 const show=(cell,on)=>{const v=on?255:0;if(mask[cell]!==v){mask[cell]=v;changed=true}}
 for(const s of squares){
  const on=Math.hypot(s.x-pos.x,s.z-pos.z)<REACH*far
  if(!on){if(s.on){s.on=s.g.visible=false;for(const {cell} of s.waters)show(cell,false);for(const {cell} of s.terrain)show(cell,false)}continue}
  s.on=s.g.visible=true
  for(const {m,box,cell} of s.waters){
   m.visible=box.distanceToPoint(pos)<drawn
   show(cell,m.visible)
  }
  for(const {m,box,n,full,empty,cell} of s.terrain){
   const dist=box.distanceToPoint(pos)
   m.visible=dist<drawn&&(!empty||dist<47*far)
   show(cell,dist<drawn)
   if(!m.visible)continue
   const near=dist<(tier?32:44)*far||box.distanceToPoint(focus)<19
   m.geometry.setIndex(near?full:terrainIndex(n,dist<82*far?2:4))
   m.layers.set(dist>92*far?detailLayer:0)
  }
  for(const {m,center,casts} of s.shoreline){
   const d=pos.distanceToSquared(center)
   m.visible=d<64*64*f2
   m.castShadow=casts&&d<38*38
   m.layers.set(d>36*36*f2?detailLayer:0)
  }
  for(const {m,center} of s.groves){
   const d=pos.distanceToSquared(center)
   m.visible=d<199*199*f2
   m.layers.set(d>85*85*f2?detailLayer:0)
  }
  for(const {m,center} of s.statics){
   const d=pos.distanceToSquared(center)
   m.visible=d<211*211*f2
   m.layers.set(d>99*99*f2?detailLayer:0)
  }
  for(const {m,center,faces} of s.crowns){
   const d=pos.distanceToSquared(center)
   m.visible=d<195*195*f2
   m.layers.set(d>76*76*f2?detailLayer:0)
   const fraction=1-.67*T.MathUtils.smoothstep(Math.sqrt(d)/far,30,78)
   m.geometry.setDrawRange(0,6*Math.ceil(faces*fraction))
  }
 }
 const lens=Math.tan(camera.fov*Math.PI/360)/.55
 for(const {m,reach,center} of texts)m.layers.mask=pos.distanceTo(center)*lens<reach?1:0
 if(changed)tileMask.value.needsUpdate=true
}

// Prefer reducing GPU load to slowing the fixed-step simulation. Wait for
// sustained pressure, ignore tab switches and recover quality gradually.
export class FrameBudget {
 tier=0
 slow=0
 fast=0
 wait=180
 raised=false
 // goal: the ms a picture may take.
 observe(ms,goal=1000/60){
  if(ms<=0||ms>300)return false
  this.slow=ms>goal*1.32?this.slow+1:Math.max(0,this.slow-1)
  this.fast=ms<goal*1.14?this.fast+1:Math.max(0,this.fast-5)
  // A step up that did not hold is not tried again so soon.
  if(this.slow>=14&&this.tier<2){this.tier++;if(this.raised)this.wait=Math.min(this.wait*2,5760);this.raised=false}
  else if(this.fast>=this.wait&&this.tier>0){this.tier--;this.raised=true}
  else return false
  this.slow=this.fast=0
  return true
 }
}
