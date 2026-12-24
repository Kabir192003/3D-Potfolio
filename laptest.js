import {buildWorld,gates} from './src/world.js'
import {Motor,dt,ready} from './src/motor.js'
import {V,height,stops,track,hypot,PI,clamp} from './src/land.js'
import {Lap} from './src/lap.js'
import assert from 'node:assert/strict'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
await ready
buildWorld()
let m=new Motor(),lap=new Lap();m.reset(5);lap.start()
let last=5,maxD=0
lap.onGate=()=>console.log('gate passed',lap.next,lap.time.toFixed(2))
for(let j=0;j<90*65&&lap.active;j++){
 let p=m.body.translation(),v=m.body.linvel(),s=m.speed
 let a=V(1,0,0).applyQuaternion(m.body.rotation())
 let len=1e3
 for(let i=last;i<=last+3;i++){
 let n=track[i%310],d=hypot(p.x-n.x,p.z-n.z)
 if(d<len){last=i;len=d}
 }
 if(!j)console.log(last)
 let next=track[(last+5)%310],dx=next.x-p.x,dz=next.z-p.z
 let angle=Math.atan2(a.z*dx-a.x*dz,a.x*dx+a.z*dz),turn=clamp(angle*1.7,-1,1)
 maxD=Math.max(maxD,len)
 m.step({gas:s<8.5?1:0,turn,brake:false})
 lap.update(m.body.translation(),m.body.linvel(),dt)
 if(j%180===0)console.log(last,Math.round(p.x),Math.round(p.z),s.toFixed(1),len.toFixed(1))
 if(len>6.5||j>180&&s<.5){console.log("stop",j,last,p);break}
}
console.log('lap',lap.last,maxD)
console.log(m.movers.filter(v=>V().copy(v.b.translation()).distanceTo(v.pos)>1).map(v=>v.pos.toArray()))
assert(lap.last&&maxD<5.2)
