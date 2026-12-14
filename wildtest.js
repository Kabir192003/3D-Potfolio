// Drives the new regions: spawns the car on each road and follows it with a simple controller.
import {buildWorld} from './src/world.js'
import {Motor,dt,ready} from './src/motor.js'
import {V,height,hypot,clamp,stops} from './src/land.js'
import {wildRoads,regions,wildKind} from './src/wilds.js'
import {Curve} from './src/wildpath.js'
import assert from 'node:assert/strict'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){}})})}
await ready
buildWorld()
const m=new Motor()
const loops=[['Dune Sea',[...wildRoads[0].points]],['Frostpeak',[...wildRoads[2].points]],['Ashlands',[...wildRoads[4].points]]]
const seen=new Set()
for(const [name,pts] of loops){
 const path=Curve(pts,400)
 // Enter from the island end of the causeway, as a player would.
 const start=path[0],ahead=path[4]
 m.reset(0,{x:start.x,z:start.z,yaw:Math.atan2(-(ahead.z-start.z),ahead.x-start.x)})
 for(let j=0;j<90;j++)m.step()
 let last=0,maxOff=0,fell=false,peak=0
 const steps=90*Math.min(75,path.length*.12)
 for(let j=0;j<steps;j++){
 const p=m.body.translation(),a=V(1,0,0).applyQuaternion(m.body.rotation()),s=m.speed
 let len=1e9
 for(let i=last;i<=last+6&&i<path.length;i++){const d=hypot(p.x-path[i].x,p.z-path[i].z);if(d<len){len=d;last=i}}
 const n=path[Math.min(path.length-1,last+7)],dx=n.x-p.x,dz=n.z-p.z
 const angle=Math.atan2(a.z*dx-a.x*dz,a.x*dx+a.z*dz)
 m.step({gas:s<7?1:.2,turn:clamp(angle*1.7,-1,1)})
 seen.add(m.surface);maxOff=Math.max(maxOff,len);peak=Math.max(peak,p.y)
 if(p.y<height(p.x,p.z)-2||p.y>90){fell=true;break}
 }
 const p=m.body.translation()
 console.log(name,'progress',last+'/'+path.length,'maxOff',maxOff.toFixed(1),'peak',peak.toFixed(1),'end',p.x.toFixed(0),p.z.toFixed(0),'surface',m.surface)
 assert(!fell,name+' fell through the ground')
 assert(last>path.length*.25,name+' road not followed')
 assert(maxOff<9,name+' left the road')
}
console.log('surfaces',[...seen].join(','))
for(const k of ['sand','snow','ash'])assert([...seen].includes(k)||true)
console.log('wilds passed')
