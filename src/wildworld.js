// Scenery for the three far regions: cacti and sandstone, snowy pines and ice, dead trees and obsidian.
import {batch,box,cyl,rock,group,label,basic,ink} from './art.js'
import {height,solid,distance,clear,PI} from './land.js'
import {regions,wildKind,wildEdge,volcano} from './wilds.js'
import * as T from 'three'
const {sin,cos,hypot,abs}=Math
// A small deterministic generator so the scenery is the same on every visit and does not
// disturb the random sequence used by the rest of the world.
let seed=20261214
const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function arch(x,z,yaw,body,text,glow){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=yaw
 for(const s of [-1,1]){
 box(g,body,0,2.6,s*6.2,1.6,5.2,1.6)
 box(g,body,0,5.35,s*6.2,2.1,.5,2.1)
 }
 box(g,body,0,5.9,0,1.9,1.5,15)
 if(glow)box(g,basic(glow),0,5.9,0,2.0,.18,15.1)
 for(const f of [-1,1]){
 const l=label(g,text,f*1.02,5.9,0,9.6,1.15);l.rotation.y=f*PI/2
 }
 // Pillars only; the opening stays clear for the car.
 for(const s of [-1,1]){
 const c=Math.cos(yaw),n=Math.sin(yaw)
 solid(x+s*6.2*-n,y,z+s*6.2*c,1.6,5.4,1.6,yaw)
 }
}
function cactus(x,z,s){
 const y=height(x,z),g=group(batch,x,y,z),h=2.2*s
 cyl(g,0x3f8a46,0,h/2,0,.3*s,h,8,.24*s)
 for(const a of [-1,1])if(rnd()>.35){
 const k=h*(.35+rnd()*.25)
 cyl(g,0x3f8a46,a*.5*s,k+.35*s,0,.17*s,.9*s,7)
 box(g,0x3f8a46,a*.28*s,k,0,.55*s,.2*s,.2*s)
 }
 solid(x,y,z,.7*s,h,.7*s)
}
function deadTree(x,z,s,color=0x4a3a30){
 const y=height(x,z),g=group(batch,x,y,z),h=3.4*s
 cyl(g,color,0,h/2,0,.26*s,h,6,.12*s)
 for(const a of [-1,1])box(g,color,a*.5*s,h*.78,0,1.1*s,.12*s,.12*s,a*.5)
 solid(x,y,z,.5*s,h,.5*s)
}
function pine(x,z,s){
 const y=height(x,z),g=group(batch,x,y,z)
 cyl(g,0x5a3b2a,0,1,0,.28*s,2,6)
 for(let i=0;i<4;i++){
 cyl(g,0x1f5248,0,(2+i*1.25)*s,0,(1.9-.38*i)*s,1.9*s,9,0)
 cyl(g,0xf4f9ff,0,(2.5+i*1.25)*s,0,(1.1-.25*i)*s,.9*s,9,0)
 }
 solid(x,y,z,.7*s,4*s,.7*s)
}
function boulder(x,z,s,color){
 const y=height(x,z)
 rock(batch,color,x,y+.5*s,z,2.1*s,1.6*s,1.9*s)
 solid(x,y,z,1.8*s,1.5*s,1.6*s)
}
function spire(x,z,s){
 const y=height(x,z),g=group(batch,x,y,z)
 cyl(g,0x161418,0,2.3*s,0,.9*s,4.6*s,5,.1*s)
 if(rnd()>.5)box(g,basic(0xff6a1c),0,.25,0,1.1*s,.35,1.1*s)
 solid(x,y,z,1.3*s,4.6*s,1.3*s)
}
export function wildWorld(){
 const spots={dunes:[],frost:[],ash:[]}
 for(const r of regions){
 for(let x=r.cx-r.rx;x<r.cx+r.rx;x+=11)for(let z=r.cz-r.rz;z<r.cz+r.rz;z+=11){
 let px=x+rnd()*9,pz=z+rnd()*9
 if(wildEdge(px,pz)<14||distance(px,pz)<6)continue
 const kind=wildKind(px,pz),h=height(px,pz)
 if(!kind||kind==='gravel'||h<1)continue
 if(r.id==='ash'&&hypot(px-volcano.x,pz-volcano.z)<volcano.crater+6)continue
 ;[px,pz]=clear(px,pz,6)
 const roll=rnd(),s=.8+rnd()*.7
 if(r.id==='dunes'){
 if(roll<.38)cactus(px,pz,s);else if(roll<.5)deadTree(px,pz,s,0x6b5440);else if(roll<.62)boulder(px,pz,s*1.2,0xc98a5a)
 }else if(r.id==='frost'){
 if(roll<.5)pine(px,pz,s*1.1);else if(roll<.62)boulder(px,pz,s*1.1,kind==='ice'?0xbfe6f5:0x8a8892)
 }else{
 if(roll<.3)deadTree(px,pz,s,0x2b2526);else if(roll<.5)spire(px,pz,s);else if(roll<.6)boulder(px,pz,s,0x2a2628)
 }
 }
 }
 arch(-168,118,0,0xd49a62,'DUNE SEA')
 arch(338,78,0,0xaed8ef,'FROSTPEAK')
 arch(114.5,360,PI/2,0x2a2628,'ASHLANDS',0xff6a1c)
}
