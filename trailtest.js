import {buildWorld} from './src/world.js'
import {Motor,dt,ready} from './src/motor.js'
import {StageRun,stages,sector,point,nearest,trailStop,length} from './src/trail.js'
import {V,clamp} from './src/land.js'
import assert from 'node:assert/strict'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
await ready
buildWorld()
const m=new Motor(),race=new StageRun(),seen=new Set()
m.reset(trailStop);race.start()
let drift=0,articulation=0,braked=0,water=0
race.onGate=()=>console.log(stages[race.next-1].name,race.time.toFixed(2))
for(let j=0;j<90*160&&race.active;j++){
 const p=m.body.translation(),f=V(1,0,0).applyQuaternion(m.body.rotation())
 const q=nearest(p.x,p.z)
 assert(q)
 // Pick the firmer line marked by the green stakes, rejoining before the gate.
 const stage=sector(q.m)
 let line=0
 if(stage.type==='slush'){
 const entry=(q.m-stage.m)/6,exit=(stages[stage.i+1].m-1-q.m)/7
 line=stage.firmSide*2.2*clamp(Math.min(entry,exit),0,1)
 }
 const target=point(q.m+4.4,line),dx=target.x-p.x,dz=target.z-p.z
 const yaw=Math.atan2(f.z*dx-f.x*dz,f.x*dx+f.z*dz)
 // Look ahead and slow down for the tight bends, as a driver would.
 let pace=8.5
 for(let k=2;k<=14;k+=3){
  const a=point(q.m+k-2.5),b=point(q.m+k),c=point(q.m+k+2.5),turnBy=Math.atan2((b.x-a.x)*(c.z-b.z)-(b.z-a.z)*(c.x-b.x),(b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z))
  pace=Math.min(pace,Math.max(3,Math.sqrt(4/Math.max(.01,Math.abs(turnBy)/2.5)+2*3*Math.max(0,k-4))))
 }
 m.step({gas:m.speed<pace?1:m.speed>pace+1?-.6:0,turn:clamp(yaw*1.9,-1,1)})
 race.update(m.body.translation(),m.body.linvel(),dt)
 drift=Math.max(drift,q.d)
 if(m.water)water++
 for(const c of m.contacts){
 seen.add(c.kind)
 if(c.obstacle){
 seen.add(c.obstacle)
 articulation=Math.max(articulation,Math.max(...m.heights)-Math.min(...m.heights))
 }
 }
 if(m.speed<.5)braked++
 else braked=0
 if(braked>100||race.off&&j>100||race.time>144){console.log('interrupted',p,m.speed,q,race.next,race.progress);break}
}
console.log(race.time.toFixed(2),drift,articulation,seen,water)
assert(race.last&&race.progress>length-2&&race.resets===0)
assert(drift<4.2&&articulation>.12&&water>150)
for(const name of ['rock','log','slush','gravel','mud'])assert(seen.has(name))
race.start();race.update(point(100),V(3,0,0),dt)
assert(race.off&&race.next===1)
assert.equal(race.recover().m,0)
assert(race.time>=5)
// A wide line outside the flag must never advance the route or lock out a retry.
race.start()
for(let i=1;i<=61;i++)race.update(point(i,5.1),V(3,0,0),dt)
assert(race.off&&race.missed&&race.next===1&&race.progress<=stages[1].m)
race.update(point(40),V(3,0,0),dt)
race.update(point(43),V(3,0,0),dt)
assert(!race.off&&!race.missed&&race.next===2)
// Access from the main island must remain open after scenery changes.
m.reset(13,{x:108,z:153,yaw:-Math.PI/2})
for(let j=0;j<460&&m.body.translation().z<196;j++)m.step({gas:1})
console.log('Copper Strand arrival',m.body.translation())
assert(m.body.translation().z>=196)
for(const s of stages){
 m.reset(trailStop,s)
 for(let j=0;j<90;j++)m.step()
 const xyz=m.body.translation()
 assert(Math.hypot(xyz.x-s.x,xyz.z-s.z)<1.5&&m.ground,s.name)
}
// Centred and stationary in deep silt, throttle spin should bury the axles.
// Neither boost nor jump may bypass recovery, and reset must restore drive.
for(const s of stages.filter(g=>g.type==='slush')){
 m.reset(trailStop,point(s.m+16))
 for(let i=0;i<320&&!m.stuck;i++)m.step({brake:true})
 assert(m.stuck&&m.bog===1,s.name)
 const fixed=V().copy(m.body.translation()),spin=m.spin
 for(let i=0;i<90;i++)m.step({gas:1,boost:true,jump:i%20===0,turn:1})
 assert(m.stuck&&fixed.distanceTo(m.body.translation())<.01&&m.spin!==spin)
 m.reset(trailStop,s)
 for(let i=0;i<130;i++)m.step({gas:1})
 assert(!m.stuck&&m.bog===0&&m.speed>4,s.name+' '+m.speed)
 console.log(s.name,'immobilisation and reset passed')
}
