// Akari Lane: nothing solid stands in the clear way, and a wide pickup drives it end to end, both ways, without a knock.
import assert from 'node:assert/strict'
import {Euler,Quaternion} from 'three'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
const {buildWorld}=await import('./src/world.js'),{solids}=await import('./src/land.js'),{lane,laneMiddle}=await import('./src/metromap.js')
buildWorld()
const {Motor,ready,dt}=await import('./src/motor.js');await ready
const {abs,cos,sin,hypot,max,min,PI}=Math
// 1. Points every half metre across the clear way, against every collider a car could touch.
const near=solids.filter(o=>abs(o.x-lane.x)<30&&o.z>lane.z0-20&&o.z<lane.z0+lane.length+20&&!o.tilt&&o.y<6&&o.y+o.h>3.6),bad=new Set()
for(let z=lane.z0-5;z<lane.z0+lane.length+5;z+=.5)for(let a=-2.9;a<=2.9;a+=.29){
 const x=laneMiddle(z)+a
 for(const o of near){const c=cos(o.r||0),s=sin(o.r||0),dx=x-o.x,dz=z-o.z;if(abs(dx*c-dz*s)<o.w/2&&abs(dx*s+dz*c)<o.d/2)bad.add(`${o.x.toFixed(1)} ${o.z.toFixed(1)} (${o.w.toFixed(1)} x ${o.h.toFixed(1)} x ${o.d.toFixed(1)})`)}
}
for(const b of [...bad].slice(0,12))console.log('in the way:',b)
assert.equal(bad.size,0,'something solid stands in the lane')
// 2. The drive.
const m=new Motor('ranger'),e=new Euler(),q=new Quaternion()
for(const way of [1,-1]){
 const from=way>0?lane.z0-6:lane.z0+lane.length+6,to=way>0?lane.z0+lane.length:lane.z0
 m.reset(0,{x:laneMiddle(from),z:from,yaw:-way*PI/2});for(let i=0;i<60;i++)m.step({})
 let ticks=0,off=0,shock=0,last=null,sign=0
 while(ticks++<90*60){
  const p=m.body.translation(),r=m.body.rotation(),v=m.body.linvel(),speed=hypot(v.x,v.z);if((to-p.z)*way<0)break
  e.setFromQuaternion(q.set(r.x,r.y,r.z,r.w),'YXZ')
  const ahead=p.z+way*(5+speed*.5),want=Math.atan2(-(ahead-p.z),laneMiddle(ahead)-p.x);let d=want-e.y;while(d>PI)d-=2*PI;while(d<-PI)d+=2*PI
  m.step({gas:speed<9?.6:0,turn:max(-1,min(1,(process.env.FLIP?-1:1)*d*2.2))})
  if(p.z>lane.z0&&p.z<lane.z0+lane.length)off=max(off,abs(p.x-laneMiddle(p.z)))
  if(last!==null&&ticks>30)shock=max(shock,(last-speed)/dt);last=speed
 }
 const p=m.body.translation();console.log(way>0?'southbound':'northbound',(ticks*dt).toFixed(1)+' s, furthest from the middle',off.toFixed(2),'m, hardest slowing',shock.toFixed(1),'m/s²')
 assert((to-p.z)*way<=0,'stuck at '+p.x.toFixed(1)+' '+p.z.toFixed(1));assert(off<1.6,'left the clear way');assert(shock<14,'hit something')
}
