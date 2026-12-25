import assert from 'node:assert/strict'
import {PerspectiveCamera,Group,Scene,Mesh,BoxGeometry,MeshStandardMaterial} from 'three'
import {Motor,ready,dt} from './src/motor.js'
import {terrain,props,V} from './src/land.js'
import {verge} from './src/impacts.js'
import {Expedition} from './src/expedition.js'
import {RearCamera,clearView} from './src/chase.js'
import {Career,threshold} from './src/career.js'
import {SpeedTraps,cameras} from './src/events.js'
import {CollisionGrid} from './src/streaming.js'

const saved=new Map()
globalThis.localStorage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)}
const camera=new PerspectiveCamera(),truck=new Group(),focus=V()
let chase=new RearCamera()
// Scenery between the camera and the car fades. The car never does, also not a body
// fitted later, or after the car has left the scene for the garage and come back.
{
 const world=new Scene(),car=new Group(),box=new BoxGeometry(),part=()=>new Mesh(box,new MeshStandardMaterial()),fades=m=>m.material.customProgramCacheKey().endsWith('-rear')
 const first=part(),later=part(),tree=part(),wall=part();car.add(first);world.add(car,tree);clearView(world,camera,car)
 world.remove(car);car.add(later);world.add(car);world.add(wall)
 assert(fades(tree)&&fades(wall)&&!fades(first)&&!fades(later),'only scenery may fade')
}
const follow=()=>chase.update(camera,focus,truck,()=>0,1/60,true)
follow()
assert(camera.position.x<0)
chase.adjust(.87,.13,.8)
chase.save()
follow()
const view=camera.position.clone().sub(focus)
truck.rotation.y=1.5
truck.position.set(145,0,-109)
for(let i=0;i<240;i++)chase.update(camera,focus,truck,()=>0,1/60)
assert(camera.position.clone().sub(focus).applyAxisAngle(V(0,1,0),-1.5).distanceTo(view)<.00001)
chase=new RearCamera()
assert.equal(chase.yaw,.87)
chase.reset()
assert.equal(chase.zoom,1)
assert.equal(chase.yaw,0)
const career=new Career(),traps=new SpeedTraps()
traps.onTarget=i=>career.award('Speed target',100,'speed'+i)
for(let j=0;j<3;j++){
 traps.sample(cameras[0],110,true)
 traps.sample({x:0,z:0},0,true)
}
assert.equal(career.xp,100)
career.award('Finish',threshold(2)-100)
assert.equal(new Career().level,2)
assert.equal(new Career().xp,threshold(2))
const trip=new Expedition(career)
assert(trip.unlocked(8)&&!trip.unlocked(9))
trip.repaint(8)
assert.equal(new Expedition(new Career()).finish,8)
const live=new Set()
const grid=new CollisionGrid({removeCollider:c=>{assert(live.delete(c))}})
for(let i=20;i<52;i++)grid.register(i*35,0,()=>{live.add(i);return i})
for(const i of [25,26,27,28,44,43,40,25]){
 grid.sync(i*35,0)
 assert(live.has(i)&&live.has(i-2)&&live.has(i+2)&&live.size<=7)
}
await ready
// Long, flat dynamometer, centred on the West Head start line.
terrain.push([new Float32Array([-100,0,45,-100,0,95,300,0,95,300,0,45]),new Uint32Array([0,1,2,2,3,0])])
const m=new Motor()
for(const boost of [false,true]){
 m.reset(5)
 let kph=0,launchTime=0
 for(let i=0;i<620;i++){
  const p=m.body.translation()
  if(p.x>-26)m.body.setTranslation(V(-45,p.y,p.z),true)
  m.step({gas:+(i>60),boost})
  kph=m.speed*3.6
  if(!launchTime&&kph>=100)launchTime=(i-60)*dt
 }
 console.log('sport',boost,'0–100 km/h',launchTime.toFixed(2),'s, after 6.2 s',kph.toFixed(1),'km/h')
 // The house car is a V8 off-roader. Published figures of the others are in performance-test.js.
 assert(launchTime>4&&launchTime<5.8&&kph>105&&kph<140)
}
const stopping=mode=>{
 m.reset(5);for(let i=0;i<60;i++)m.step()
 m.body.setTranslation(V(-45,.8,70),true)
 m.body.setLinvel(V(100/3.6,0,0),true);m.drive.reset(100/3.6);m.drive.gear=4
 let ticks=0,metres=0
 while(m.body.linvel().x>.5&&ticks<900){m.step(mode);metres+=m.body.linvel().x*dt;ticks++;const p=m.body.translation();if(p.x>-26)m.body.setTranslation(V(-45,p.y,p.z),true)}
 console.log('100–0 km/h',mode,(ticks*dt).toFixed(2),'s',metres.toFixed(1),'m');return metres
}
const pedal=stopping({gas:-1}),handbrake=stopping({brake:true})
// 15% shorter than on road tyres of its class: the game's brakes bite harder on purpose.
assert(pedal>24&&pedal<31.5&&handbrake>pedal&&handbrake<110)
// By hand the car stays in the gear it is given, up to the limiter, and takes any lower one at any speed.
{
 const hold=(n,gas)=>{for(let i=0;i<n;i++){m.step({gas});const p=m.body.translation();if(p.x>-26)m.body.setTranslation(V(-45,p.y,p.z),true)}}
 m.reset(5);m.byHand(true);hold(60,0);hold(450,1)
 const first=m.speed*3.6
 assert.equal(m.drive.gear,1);assert(first<66&&m.drive.rpm>m.spec.redline*.96&&m.drive.rpm<m.spec.redline*1.03,'held on the limiter in first')
 assert.equal(m.drive.change(1,m.speed),'');hold(200,1);assert.equal(m.drive.gear,2);assert(m.speed*3.6>first+15,'second goes on where first ran out')
 // Down again at full speed: the wheels drag the engine past its red line, and it holds the car back until the speed fits.
 const free=m.speed;hold(45,0);const lost=free-m.speed;hold(200,1);assert.equal(m.drive.change(-1),'');const quick=m.speed;hold(12,0)
 assert.equal(m.drive.gear,1);assert(m.drive.rpm>m.spec.redline*1.05&&m.drive.rpm<m.spec.redline*1.34,'over the red line: '+m.drive.rpm);hold(33,0);assert(quick-m.speed>lost*1.5,'the engine brakes harder: '+(quick-m.speed)+' against '+lost)
 hold(1100,1);assert(m.drive.rpm<m.spec.redline*1.03,'and settles on the limiter');assert.equal(m.drive.change(1),'');hold(200,1)
 for(let i=0;i<9;i++)m.drive.change(1,m.speed)
 assert.equal(m.drive.gear,m.spec.gears.length);assert.equal(m.drive.change(1,m.speed),'top')
 const slow=m.speed;hold(90,1);assert(m.speed-slow<2.5,'top gear pulls weakly at town speed')
 hold(400,-1);assert.equal(m.drive.gear,-1,'reverse still follows the brake')
 hold(300,0);m.reset(5);hold(30,0);m.setCar(m.car);assert(m.drive.manual,'the choice outlives a change of car')
 m.byHand(false);m.reset(5);hold(60,0);hold(450,1);assert(m.drive.gear>2,'automatic again')
}
// A glancing push should move a cone without breaking it. A fast direct
// impact should produce real rigid bodies and never leave an invisible box.
const scene=new Group()
for(const [type,width,h,mass] of [['cone',.58,.92,1.05],['crate',1.04,1.04,6.7],['tyres',1.036,1.056,4.66]]){
 props.length=0
 const g=new Group();scene.add(g);g.position.set(-39,h/2+.01,70)
 props.push([g,width,h,mass,type])
 const car=new Motor()
 const run=speed=>{
  car.reset(5)
  for(let i=0;i<60;i++)car.step()
  car.body.setLinvel(V(speed,0,0),true)
  for(let i=0;i<100&&g.visible;i++)car.step({gas:speed>10?1:.1})
 }
 run(4)
 assert(g.visible&&car.movers[0].b.translation().x>-38.95)
 car.restoreProps()
 run(20)
 assert(!g.visible&&!car.movers[0].b.isEnabled(),type)
 const pieces=car.impacts.active
 assert(pieces.length>=3&&pieces.some(f=>f.body.linvel().y>1))
 for(let i=0;i<20;i++)car.step()
 car.impacts.draw(car.clock)
 assert(car.impacts.meshes.some(mesh=>mesh.visible&&mesh.count>0))
 for(const m of car.impacts.meshes)assert(m.instanceMatrix.array.every(Number.isFinite))
 car.restoreProps()
 assert(!pieces.length&&g.visible&&car.movers[0].b.isEnabled())
 console.log(type,'low speed, fracture, restore passed')
}
const stake={},fence={}
verge(stake,8,-40,0,69,0);verge(fence,10,-39,0,71,0)
m.reset(5)
for(let i=0;i<150;i++)m.step({gas:1})
assert(stake.broken&&fence.broken)
m.restoreProps()
assert(!stake.broken&&!fence.broken)
// Blinkers: the hazards light both sides, a blinker goes off by itself after its bend, and not before it.
{
 const left={s:-1,indicator:{visible:false,material:{userData:{}}}},right={s:1,indicator:{visible:false,material:{userData:{}}}},seen=()=>{let l=0,r=0;for(let i=0;i<120;i++){m.step({gas:.3});for(const o of [left,right])o.indicator.visible=(m.signal===2||m.signal===-o.s)&&m.phase<.335;l+=left.indicator.visible;r+=right.indicator.visible}return [l>20&&l<100,r>20&&r<100]}
 m.reset(0);m.hazard=true;assert.deepEqual(seen(),[true,true]);m.hazard=false;assert.deepEqual(seen(),[false,false])
 m.reset(0);m.blink=1;m.swung=0;assert.deepEqual(seen(),[true,false]);assert(m.blink===1,'stays on along a straight')
 for(let i=0;i<900&&m.swung<.7;i++)m.step({gas:.4,turn:1});assert(m.swung>.5&&m.blink===1,'on through the bend, to the left')
 for(let i=0;i<270;i++)m.step({gas:.3});assert(m.blink===0,'off after the bend')
 m.reset(0);console.log('blinkers passed')
}
