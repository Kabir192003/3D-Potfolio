// Every bridge and expressway ramp must join its roads without a step or a hole:
// five lines across each deck, from the coast road to the city streets.
import assert from 'node:assert/strict'
import RAP from '@dimforge/rapier3d-compat'
import {buildWorld} from './src/world.js'
import {Motor,ready} from './src/motor.js'
import {groundBelow,height} from './src/land.js'
import {arches,decks} from './src/metromap.js'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
buildWorld();await ready
const {hypot,ceil,abs}=Math,motor=new Motor('highland'),point=([x,z])=>({x,z}),bad=[];let probes=0
for(const [n,line] of [...arches.map(a=>[...a.spur,...a.deck].map(point)),...decks.map(d=>d.line)].entries())for(const side of [-3.8,-1.9,0,1.9,3.8]){
 let last=null,at=null
 for(let i=1;i<line.length;i++){
  const p=line[i-1],q=line[i],l=hypot(q.x-p.x,q.z-p.z)||1,k=ceil(l/.7)
  for(let j=0;j<k;j++){
   const f=j/k,x=p.x+(q.x-p.x)*f-(q.z-p.z)/l*side,z=p.z+(q.z-p.z)*f+(q.x-p.x)/l*side,top=p.y!=null?p.y+(q.y-p.y)*f:groundBelow(x,z,1e3)
   if(!at||hypot(at.x-x,at.z-z)>10){motor.grid.sync(x,z);motor.world.updateSceneQueries();at={x,z}}
   const hit=motor.world.castRay(new RAP.Ray({x,y:top+1.5,z},{x:0,y:-1,z:0}),30,true,undefined,0x00010001,undefined,motor.body),y=hit?top+1.5-hit.toi:-99,d=last?hypot(x-last.x,z-last.z):9
   if(d<3&&abs(y-last.y)>.07+.2*d)bad.push([n,side,x,z,y-last.y])
   last={x,y,z};probes++
  }
 }
}
for(const [n,side,x,z,step] of bad.slice(0,30))console.log('join',n,'line',side,'at',x.toFixed(1),z.toFixed(1),'step of',step.toFixed(2),'m')
// A side road meets the first metres of a bridge at its own level: no ditch beside the deck.
let sides=0
for(const [n,{line,half}] of decks.entries())for(const way of n?[line]:[line,[...line].reverse()]){
 if(way[0].z>1100)continue
 let r=0;for(let i=1;i<way.length&&r<15;i++){
  const p=way[i-1],q=way[i],l=hypot(q.x-p.x,q.z-p.z);r+=l;if(r>15)break
  for(const side of [-1,1])for(const w of [.1,.5,1,1.6]){const o=side*(half+w),x=q.x-(q.z-p.z)/l*o,z=q.z+(q.x-p.x)/l*o,step=q.y-height(x,z);sides++;if(abs(step)>.12)bad.push([n,o.toFixed(1),x,z,step])}
 }
}
assert(sides>100,'the sides of the bridges are looked at')
for(const [n,side,x,z,step] of bad.slice(0,30))console.log('side',n,'line',side,'at',x.toFixed(1),z.toFixed(1),'step of',(+step).toFixed(2),'m')
assert(probes>20000,'the scan covers every deck');assert.equal(bad.length,0,'a deck or ramp has a step in it')
console.log('joins passed,',probes,'points on',decks.length,'decks')
process.exit(0)
