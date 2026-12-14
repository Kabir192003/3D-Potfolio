// Scenery for the open world: forest, boulders, fallen logs and patch details on the new land.
import {batch,box,cyl,rock,group,basic} from './art.js'
import {height,solid,distance,clear,shore,hypot,PI,sin,cos} from './land.js'
import {lands,landEdge,patches,patchWeight} from './open.js'
import {tree} from './nature.js'
// Deterministic, separate from the generator used by the rest of the world.
let seed=88123
const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const noise=(x,z)=>sin(x*.045+z*.03)*.5+sin(z*.081-x*.052+2)*.5
const KINDS=[0,0,1,2,3,6,7,1,2]
function boulder(x,z,s,color=0x8a7b72){
 const y=height(x,z)
 rock(batch,color,x,y+.45*s,z,2*s,1.5*s,1.8*s)
 solid(x,y,z,1.7*s,1.4*s,1.5*s)
}
function log(x,z,s){
 const y=height(x,z),a=rnd()*PI,g=group(batch,x,y+.4*s,z);g.rotation.y=a
 cyl(g,0x7a4a2e,0,0,0,.36*s,3.6*s,8).rotation.z=PI/2
 cyl(g,0xd9a46a,1.8*s,0,0,.31*s,.04,8).rotation.z=PI/2
 solid(x,y,z,3.2*s*Math.abs(cos(a))+.8,.8*s,3.2*s*Math.abs(sin(a))+.8,0)
}
export function openWorld(){
 for(const l of lands){
 for(let x=l.cx-l.rx;x<l.cx+l.rx;x+=8)for(let z=l.cz-l.rz;z<l.cz+l.rz;z+=8){
 let px=x+rnd()*8,pz=z+rnd()*8
 const e=landEdge(px,pz)
 if(e<7||height(px,pz)<1||shore(px,pz)<5)continue
 const forest=.1+.55*Math.max(0,noise(px*.8,pz*.8)),r=rnd()
 if(distance(px,pz)<5.5)continue
 ;[px,pz]=clear(px,pz,5)
 const {w,kind}=patchWeight(px,pz)
 if(w>.3){
 if(kind==='rocks'&&r<.12)boulder(px,pz,.7+rnd()*.7)
 else if(kind==='mud'&&r<.12)log(px,pz,.8+rnd()*.5)
 continue
 }
 if(r<forest)tree(px,pz,.8+rnd()*.6,KINDS[Math.floor(rnd()*KINDS.length)])
 else if(r<forest+.04)boulder(px,pz,.7+rnd()*1.2)
 else if(r<forest+.06)log(px,pz,.8+rnd()*.5)
 }
 }
}
