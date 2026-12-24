// British number plates: white in front, yellow behind, black letters of one width. Electric cars have a green band.
import * as T from 'three'
const letters='BCDFGHJKLMNPRSTVWXY',ages=[15,16,17,18,19,20,21,22,23,24,65,66,67,68,69,70,71,72,73,74],COLS=4,ROWS=16,MADE=COLS*ROWS,GREEN=52
const mix=n=>{n=Math.imul(n^n>>>15,0x2c1b3c6d);n=Math.imul(n^n>>>12,0x297a2d39);return (n^n>>>15)>>>0}
// The same number always gives the same registration.
export function registration(n){
 let s=n|0;const pick=l=>l[(s=mix(s+0x9e3779b9|0))%l.length]
 return pick(letters)+pick(letters)+pick(ages)+' '+pick(letters)+pick(letters)+pick(letters)
}
// Your own cars keep their registration.
let own
export function registered(id){
 if(own===undefined){
  try{own=+localStorage.getItem('coastal.plate.v1')||0}catch{}
  if(!own){own=1+Math.floor(Math.random()*2e9);try{localStorage.setItem('coastal.plate.v1',own)}catch{}}
 }
 let h=own;for(const c of id)h=Math.imul(h,31)+c.charCodeAt(0)|0;return registration(h)
}
// Measures are those of a real plate, 520 by 111 mm.
function draw(g,x,y,w,h,text,rear,green){
 const k=w/520,v=h/111,left=green?68:41;g.save();g.translate(x,y);g.scale(k,v)
 g.fillStyle=rear?'#f3bd12':'#ecece8';g.fillRect(0,0,520,111);g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=2;g.strokeRect(1,1,518,109)
 if(green){g.fillStyle='#0b8a3c';g.fillRect(2,2,40,107)}
 g.fillStyle=g.strokeStyle='#0d0d0f';g.lineWidth=3.4;g.lineJoin='miter';g.font='700 109px Arial,sans-serif';g.textAlign='center';g.textBaseline='alphabetic'
 let at=left;for(const c of text){if(c===' '){at+=22;continue}
  g.save();g.translate(at+25,95);g.scale(.62,1);g.fillText(c,0,0);g.strokeText(c,0,0);g.restore();at+=61}
 g.restore()
}
const surfaceOf=(w,h,paint)=>{
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:0,roughness:.42,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
}
// A small lamp lights the rear plate at night.
const rears=new Set()
export function lightPlates(night){for(const m of rears)m.emissiveIntensity=night*.3}
export function plate(holder,id,w,h,rear){
 const m=surfaceOf(1024,Math.round(1024*h/w),g=>draw(g,0,0,1024,Math.round(1024*h/w),registered(id),rear,id==='hondae'));if(rear)rears.add(m)
 const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.receiveShadow=true;o.userData.plate=true;holder.add(o);return o
}
// Everybody else's, all in two draws: one instance for each plate, with its place on a sheet of registrations.
export class Plates{
 constructor(scene,n=140){
  this.sides=[false,true].map(rear=>{
   const mat=surfaceOf(COLS*256,ROWS*64,g=>{for(let i=0;i<MADE;i++)draw(g,i%COLS*256,Math.floor(i/COLS)*64,256,64,registration(i*7919+31),rear,i>=GREEN)});if(rear)rears.add(mat)
   mat.customProgramCacheKey=()=>'plates'
   mat.onBeforeCompile=s=>{s.vertexShader='attribute vec2 cell;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vMapUv=vEmissiveMapUv=(uv+vec2(cell.x,${ROWS-1}.-cell.y))/vec2(${COLS}.,${ROWS}.);`)}
   const geo=new T.PlaneGeometry(1,1);geo.setAttribute('cell',new T.InstancedBufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage))
   const m=new T.InstancedMesh(geo,mat,n);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.receiveShadow=true;m.userData.unfaded=true;m.count=0;m.visible=false;scene.add(m);return m
  })
 }
 begin(){for(const m of this.sides)m.count=0}
 put(rear,matrix,n,green){
  const m=this.sides[+rear],i=m.count;if(i>=m.instanceMatrix.count)return
  const k=green?GREEN+mix(n)%(MADE-GREEN):mix(n)%GREEN;m.setMatrixAt(i,matrix);m.geometry.attributes.cell.setXY(i,k%COLS,Math.floor(k/COLS));m.count++
 }
 end(){for(const m of this.sides){m.visible=m.count>0;m.instanceMatrix.needsUpdate=m.geometry.attributes.cell.needsUpdate=true}}
}
