import {buildWorld,gates,floatBuoys} from './src/world.js'
import {scene,buildCar} from './src/art.js'
import {Meadow} from './src/nature.js'
import {Motor,dt,ready} from './src/motor.js'
import {V,height,stops,track,hypot,PI} from './src/land.js'
import assert from 'node:assert/strict'
import {stories} from './src/content.js'
assert(stories.length===stops.length)
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
await ready
console.time('world');buildWorld()
let rig=buildCar(),m=new Motor(),field=new Meadow(),coast=(n,q={})=>{for(let j=0;j<n;j++)m.step(q)}
m.draw(rig,false);field.tick(rig.car,true,0);floatBuoys(rig.car,0,dt)
console.timeEnd('world');console.log('objects',scene.children.length,m.movers.length)
for(let i=0;i<stops.length;i++){m.reset(i);coast(100);let p=m.body.translation(); assert(m.ground&&hypot(p.x-stops[i].x,p.z-stops[i].z)<.38);console.log('park',i,p.x.toFixed(2),p.z.toFixed(2),m.ground)}
for(let i of [0,5,6,9,10]){
 m.restoreProps();m.reset(i);coast(60)
 let peak=0,wet=0,air=0,crates=0
 for(let j=0;j<225;j++){
 m.step({gas:1,boost:i===10})
 let p=m.body.translation();peak=Math.max(peak,p.y);if(!m.ground)air++;wet=Math.max(wet,m.depth)
 if(j%45===44)console.log(i,j,p.x.toFixed(1),p.z.toFixed(1),m.speed.toFixed(2),peak.toFixed(2),wet.toFixed(2))
 }
 console.log('air',air,'moved',m.movers.filter(v=>V().copy(v.b.translation()).distanceTo(v.pos)>1).length)
}
m.reset(5);coast(90);coast(58,{gas:1})
let start=m.body.translation().x
coast(181)
let free=m.body.translation().x-start
m.reset(5);coast(90);coast(58,{gas:1})
start=m.body.translation().x
coast(100,{brake:true})
let braking=m.body.translation().x-start
assert(braking<free*.35&&braking>.6)
m.reset(6);coast(90)
let rescued=false,maxDepth=0
m.onRescue=()=>{rescued=true}
for(let j=0;j<390;j++){m.step({gas:1});maxDepth=Math.max(maxDepth,m.depth)}
assert(!rescued&&m.body.translation().z>100&&maxDepth>.6&&maxDepth<=.695)
// On full lock an off-roader comes round in a tight circle: most of a quarter turn in a second and a half.
m.reset(5);coast(90);coast(133,{gas:1,turn:1})
let f=V(1,0,0).applyQuaternion(m.body.rotation())
let degrees=(Math.atan2(-f.z,f.x)*180/PI+360)%360
assert(degrees>68&&degrees<215,'turned '+degrees)
let put=V(1,.7,8.52)
rig.car.position.copy(put);rig.car.quaternion.identity()
field.tick(rig.car,true,1)
let cuts=Array.from(field.pressed)
assert(cuts.length>20&&cuts.every(b=>Math.abs(b.z-put.z)>.51))
field.tick(rig.car,false,21);assert(field.pressed.size===0)
console.log({braking,free,rescued,degrees,flattenedAndRestored:cuts.length})
// Opposite steering should reverse the yaw of a real SUV within about 0.4 s.
m.reset(5);coast(75);coast(23,{gas:1})
coast(60,{gas:1});assert(m.speed>4.5)
coast(30,{gas:1,turn:1})
assert(m.body.angvel().y>.5,'yaw '+m.body.angvel().y)
coast(36,{gas:1,turn:-1})
assert(m.body.angvel().y<-.3,'yaw '+m.body.angvel().y)
