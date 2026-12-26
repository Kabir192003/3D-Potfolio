// Struck cars never close a road: each one is back in its lane, or gone, within about 15 seconds, and the traffic
// behind it flows again, even while the player stays nearby. And the highway runs both ways, keeping left.
import assert from 'node:assert/strict'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
const {buildWorld}=await import('./src/world.js');buildWorld()
const {V,roadLines}=await import('./src/land.js'),{Motor,ready,dt}=await import('./src/motor.js'),{Traffic}=await import('./src/traffic.js'),{kinds}=await import('./src/crowd.js'),{cars}=await import('./src/cars.js');await ready
const {hypot,cos,sin}=Math,m=new Motor(),t=new Traffic(m)
{
 const road=roadLines.find(r=>r.highway).a,main=t.lanes.filter(l=>l.speed>24);assert.equal(main.length,2);let right=0,seen=0;const ways=[0,0]
 for(let i=20;i<road.length-20;i+=25)main.forEach((l,j)=>{
  const a=road[i],b=road[i+1];let best=1e9,k=0;for(let q=0;q<l.n;q++){const d=hypot(l.pts[q*4]-a.x,l.pts[q*4+1]-a.z);if(d<best){best=d;k=q}}
  const n=(k+1)%l.n,dx=l.pts[n*4]-l.pts[k*4],dz=l.pts[n*4+1]-l.pts[k*4+1],ox=l.pts[k*4]-a.x,oz=l.pts[k*4+1]-a.z;seen++;if(ox*dz-oz*dx>0)right++;ways[j]+=Math.sign(dx*(b.x-a.x)+dz*(b.z-a.z))
 })
 console.log('highway:',seen,'places,',right,'on the left of the road');assert.equal(right,seen,'highway traffic must keep left');assert(ways[0]*ways[1]<0,'both sides run the same way')
}
const used=new Set(t.cars.map(c=>c.v.id));console.log(used.size,'models in',t.cars.length,'cars');assert.equal(used.size,kinds.length);for(const id of Object.keys(cars))if(id!=='highland')assert(used.has(id),id+' is not in the traffic')
const pick=[...[0,1,2,3].map(i=>t.cars.filter(c=>c.lane.block)[i*17]),...[0,1].map(i=>t.cars.filter(c=>c.lane.speed>24)[i*9+3]),...[0,1,2,3].map(i=>t.cars.filter(c=>c.lane.open&&!c.lane.into&&c.s>40&&c.s<c.lane.length-40&&c.speed>4)[i*23+5])].filter(Boolean)
let worst=0,home=0,hits=0
for(const c of pick){
 for(const o of t.cars)if(o.slot)t.free(o)
 const back=c.v.L/2+7;m.reset(0,{x:c.x-back*cos(c.yaw),z:c.z+back*sin(c.yaw),yaw:c.yaw,y:c.y});const v=c.speed+13+(pick.indexOf(c)%3)*4
 for(let k=0;k<3;k++){t.step(dt);m.step({})}
 m.body.setLinvel(V(cos(c.yaw)*v,0,-sin(c.yaw)*v),true)
 let hit=0,time=0,lane=c.lane;const down=new Map()
 for(let k=0;k<90*34;k++){
  t.step(dt);m.step({brake:hit&&k>25,gas:hit?0:1});if(c.loose)hit=1
  for(const o of t.cars){if(o.loose||o.back)down.set(o,(down.get(o)||0)+dt);else down.delete(o)}
  time=Math.max(time,...down.values(),0)
 }
 worst=Math.max(worst,time);hits+=hit;if(c.lane===lane)home++
 console.log(c.v.id.padEnd(9),lane.block?'city':lane.speed>24?'highway':'country',hit?'hit':'missed','longest wreck',time.toFixed(1)+' s, moving at',(c.speed*3.6).toFixed(0),'km/h')
 assert(time<19,'a wreck stays '+time.toFixed(1)+' s')
}
assert(hits>=8,'only '+hits+' cars were struck');console.log(home,'of',pick.length,'went on in their own lane');process.exit(0)
