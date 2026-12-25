// Donuts, burnouts and launch control for every car, on a flat pad. Usage: node stunts-test.js [car]
import assert from 'node:assert/strict'
import {Motor,ready,dt} from './src/motor.js'
import {terrain,V} from './src/land.js'
import {cars} from './src/cars.js'
await ready
terrain.length=0;terrain.push([new Float32Array([-130,0,-60,-130,0,200,300,0,200,300,0,-60]),new Uint32Array([0,1,2,2,3,0])])
const m=new Motor(),{abs,max,min,PI,hypot}=Math,deg=180/PI
const start=(v=0)=>{m.reset(0,{x:0,z:70,yaw:0});for(let i=0;i<120;i++)m.step();if(v){m.body.setLinvel(V(v,0,0),true);m.drive.reset(v);for(let i=0;i<20;i++)m.step({gas:.3})}}
const lean=()=>abs(Math.asin(V(0,0,1).applyQuaternion(m.body.rotation()).y))*deg,rim=()=>max(abs(m.drive.wheel[0]),abs(m.drive.wheel[2]))*m.spec.tyre
const run=(secs,plan,see)=>{let l=0;for(let i=0;i<secs/dt;i++){m.step(plan(i*dt));l=max(l,lean());see?.(i*dt)}return l}
const sprint=launch=>{start();if(launch)run(1.5,()=>({both:1}));const held=m.drive.rpm,p0=m.body.translation().x,armed=m.armed;let t60=0,t100=0,x=0;run(16,()=>({gas:1}),t=>{if(!t60&&m.speed>16.67)t60=t;if(!t100&&m.speed>27.8){t100=t;}if(t100||m.body.translation().x>250)m.body.setTranslation(V(0,m.body.translation().y,70),true)});return {held,armed,crept:p0,t60,t100}}
for(const id of Object.keys(cars)){
 if(process.argv[2]&&process.argv[2]!==id)continue
 m.setCar(id);const out=[id.padEnd(9)]
 for(const way of [1,-1])for(const pad of way>0?['asphalt','gravel']:['asphalt']){
  m.pad=pad;start();let turned=0,late=0,spin=9e9,box=[9e9,-9e9,9e9,-9e9],first=0
  const l=run(12,()=>({gas:1,turn:way}),t=>{const y=m.body.angvel().y*way;turned+=y*dt*deg;if(!first&&m.donut>.9)first=t;if(t>5){late+=y*dt*deg;spin=min(spin,rim());const p=m.body.translation();box=[min(box[0],p.x),max(box[1],p.x),min(box[2],p.z),max(box[3],p.z)]}})
  const wide=max(box[1]-box[0],box[3]-box[2]);out.push(`donut ${pad} from ${first.toFixed(1)} s, ${(late/7).toFixed(0)} deg/s, ${wide.toFixed(1)} m across, tyres ${(spin*3.6).toFixed(0)} km/h, lean ${l.toFixed(1)}`)
  assert(first>.3&&first<4&&late/7>45&&late/7<135,id+' keeps turning on the spot');assert(wide<11,id+' stays in its circle');assert(spin>5,id+' spins its tyres');assert(l<11,id+' stays flat')
  run(3,()=>({}));assert(abs(m.body.angvel().y)<.15&&abs(m.speed)<9&&m.donut===0,id+' stops turning when the driver lets go')
 }
 m.pad='asphalt'
 // Ordinary driving is left alone: a right-angle corner, and a half-turned wheel.
 start(9);let wound=0;run(1.2,()=>({gas:1,turn:1}),()=>wound=max(wound,m.donut));run(2,()=>({gas:1,turn:.6}),()=>wound=max(wound,m.donut));assert.equal(wound,0,id+' takes a corner without spinning')
 start();const from=m.body.translation().x;let slow=9e9,moved=0;const lb=run(4,()=>({gas:1,brake:true}),t=>{if(t>1)slow=min(slow,rim());moved=max(moved,abs(m.body.translation().x-from))})
 out.push(`burnout ${(slow*3.6).toFixed(0)} km/h, moved ${moved.toFixed(2)} m, turned ${(m.body.angvel().y*deg).toFixed(1)}`);assert(slow>7&&moved<2.5&&lb<8,id+' burns its rear tyres on the spot')
 run(1,()=>({brake:true}));assert(rim()<1.5,id+' stops spinning')
 start();run(1.5,()=>({both:1}));run(1,()=>({gas:-1}));assert(abs(m.speed)<.3,id+' stays put when only the brake is kept');run(.3,()=>({}));run(1.2,()=>({gas:-1}));assert(m.speed<-1,id+' reverses on a fresh press')
 run(2,()=>({both:1}));assert(abs(m.speed)<1.6,id+' brakes with both pedals in reverse')
 const a=sprint(false),b=sprint(true);out.push(`launch revs ${b.held.toFixed(0)}, 0-60 ${a.t60.toFixed(2)} > ${b.t60.toFixed(2)}, 0-100 ${a.t100.toFixed(2)} > ${b.t100.toFixed(2)}`)
 assert(b.armed&&abs(b.crept)<.3,id+' waits on its brakes');assert(b.t60<a.t60&&b.t100<a.t100&&b.t100>a.t100*.7,id+' gets away faster')
 console.log(out.join('\n   '))
}
console.log('stunts passed');process.exit(0)
