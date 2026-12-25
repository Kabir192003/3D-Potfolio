// Measures every car on a flat test pad and compares it with published road
// tests. Usage: node performance-test.js [car]
import assert from 'node:assert/strict'
import {Motor,ready,dt} from './src/motor.js'
import {terrain,V} from './src/land.js'
import {cars,feel} from './src/cars.js'
import {tuned} from './src/tuning.js'
await ready
terrain.length=0
terrain.push([new Float32Array([-130,0,-60,-130,0,200,300,0,200,300,0,-60]),new Uint32Array([0,1,2,2,3,0])])
// Edmunds: G 63 (2025 and 2021). Top speeds are the makers'.
// [target, allowed difference as a share]. Braking in metres, from the speed in mph.
export const published={
 g63:{sixty:[4.15,.06],quarter:[12.45,.04],trap:[108.5,.05],top:[220,.02],stop:[60,35.8,.07],pad:[.81,.07]},
 highland:{},
 // Fortuner: Auto. (South Africa). Ranger V6: The Citizen. Hilux: between the two 2.8
 // versions tested by HeadLight Magazine, 8.95 s for the low 4x2 and 10.35 s for the 4x4.
 // Everest: no test found, so held near the Ranger with the same engine.
 fortuner:{hundred:[9.79,.07],top:[180,.02]},
 hilux:{hundred:[9.8,.07],top:[195,.03]},
 ranger:{hundred:[9.79,.07],top:[180,.02]},
 everest:{hundred:[9.8,.08],top:[180,.02]},
 // Honda e Advance: the maker's figures, as listed by EV Database.
 hondae:{hundred:[8.3,.07],top:[145,.02]},
 // McLaren 765LT: the maker's 0-100 km/h, top speed and stop from 100 km/h; its quarter mile claim of 10 s.
 mclaren:{hundred:[2.8,.07],quarter:[10.1,.04],top:[330,.02],stop:[62.14,29.5,.07]},
 // GLS 580: the maker's 0-100 km/h of 5.3 s, less a foot of rollout, and MBWorld's quarter mile. S 65: the maker's 4.3 s
 // less rollout, Car and Driver's quarter mile of the 2018 saloon, and the top speed with the driver's package.
 gls:{hundred:[5.05,.07],quarter:[13.2,.04],top:[250,.02]},
 s65:{hundred:[4.1,.07],quarter:[12,.04],trap:[122,.05],top:[300,.02]},
 // The makers' 0-100 km/h less a foot of rollout, and their top speeds. Quarter miles follow from weight and power,
 // and are held only where a car's class gives a firm figure.
 defender:{hundred:[5.85,.07],top:[191,.02]},wrangler:{hundred:[7.4,.08],top:[177,.02]},
 m4:{hundred:[3.7,.07],quarter:[11.8,.04],top:[290,.02]},csl:{hundred:[3.5,.07],quarter:[11.4,.04],top:[307,.02]},rs7:{hundred:[3.35,.07],quarter:[11.4,.04],top:[305,.02]},
 gt3rs:{hundred:[3,.07],quarter:[11,.04],top:[296,.02]},sp3:{hundred:[2.7,.07],quarter:[10.2,.04],top:[340,.02]}
}
// The game brakes and corners harder than the road tests by a set amount (feel in cars.js), on purpose.
// A stop takes in the time the brakes need to build up, so it shortens by less than the bite grows.
for(const g of Object.values(published)){if(g.stop)g.stop[1]/=1+(feel.halt-1)*.72;if(g.pad)g.pad[0]*=feel.corner}
const m=new Motor(),MPH=.44704
m.pad='pad'
// The pad is short, so the car is carried back while its motion continues.
const home=()=>{const p=m.body.translation();if(p.x>0)m.body.setTranslation(V(p.x-60,p.y,p.z),true);if(p.x<-60)m.body.setTranslation(V(p.x+60,p.y,p.z),true);if(p.z>100)m.body.setTranslation(V(p.x,p.y,p.z-40),true);if(p.z<60)m.body.setTranslation(V(p.x,p.y,p.z+40),true)}
const start=()=>{m.reset(0,{x:-45,z:70,yaw:0});for(let i=0;i<120;i++)m.step()}
const rolling=v=>{start();m.body.setLinvel(V(v,0,0),true);m.drive.reset(v);const c=m.spec;m.drive.gear=c.gears.findIndex((g,i)=>v/c.tyre*m.drive.ratio(i+1)*9.55<c.redline*.8)+1||c.gears.length;for(let i=0;i<20;i++){m.step({gas:.3});home()}}
export function measure(id){
 m.setCar(id);const r={}
 // Launch with the best start each car has, timed after one foot of rollout.
 start();let x=0,t=0,go=false,pitch=0,gears=[]
 for(let i=0;i<90*95;i++){
  m.step({gas:1,boost:true});home();const v=m.speed;x+=v*dt;if(go)t+=dt
  if(!go&&x>.3048)go=true
  if(!r.sixty&&v>=60*MPH)r.sixty=t
  if(!r.hundred&&v>=100/3.6)r.hundred=t
  if(!r.quarter&&x>=402.34+.3048){r.quarter=t;r.trap=v/MPH}
  if(gears.at(-1)!==m.drive.gear)gears.push(m.drive.gear)
  r.top=Math.max(r.top||0,v*3.6)
  if(r.quarter&&i%450===0){if(Math.abs(r.last-v)<.05)break;r.last=v}
 }
 delete r.last;r.gears=gears.join('')
 const [mph=60,...rest]=published[id].stop||[]
 for(const [name,from] of [['stop',mph*MPH],['stop100',100/3.6]]){
  rolling(from+1);x=0;let on=false
  for(let i=0;i<900&&m.speed>.15;i++){m.step({gas:-1});home();if(m.speed<=from)on=true;if(on)x+=Math.max(0,m.speed)*dt}
  r[name]=x
 }
 // Held at the limit of the front tyres on a 200 ft circle (30.48 m radius).
 rolling(10);let side=0,lean=0,gas=.4
 for(let i=0;i<90*24;i++){
  const v=m.speed,w=Math.max(.01,m.body.angvel().y),radius=v/w
  gas=Math.max(0,Math.min(.8,gas+(30.48-radius)*.0012-(m.speed-(m.was??v))*.9));m.was=v
  m.step({turn:1,gas});home()
  if(i>90*14){side+=v*w/9.81/(90*10-1);lean=Math.max(lean,Math.abs(Math.asin(V(0,0,1).applyQuaternion(m.body.rotation()).y))*57.3);r.radius=(r.radius||0)+radius/(90*10-1)}
 }
 r.pad=side;r.lean=lean
 return r
}
const only=process.argv[2],bad=[]
for(const id of Object.keys(cars)){
 if(only&&only!==id)continue
 const r=measure(id),goal=published[id]
 console.log(cars[id].name.padEnd(26),Object.entries(r).map(([k,v])=>k+' '+(typeof v==='number'?v.toFixed(2):v)+(goal[k]?' ('+goal[k].at(-2)+')':'')).join(' · '))
 for(const [k,g] of Object.entries(goal)){const [want,by]=g.slice(-2);if(Math.abs(r[k]-want)>want*by)bad.push(cars[id].name+' '+k+' '+r[k].toFixed(2)+' instead of '+want)}
}
// On slicks and race springs a car still slides long before it tips, however long the corner.
if(!only)for(const id of Object.keys(cars)){
 m.setCar(id,false,tuned(id,{parts:{tyres:3,suspension:2,bars:2},tune:{}}));let lean=0
 for(const kmh of [80,120]){start();m.body.setLinvel(V(kmh/3.6,0,0),true);m.drive.reset(kmh/3.6);for(let i=0;i<450;i++){m.step({turn:1,gas:1});home();lean=Math.max(lean,Math.abs(Math.asin(V(0,0,1).applyQuaternion(m.body.rotation()).y))*57.3)}}
 assert(lean<6,cars[id].name+' leans '+lean.toFixed(0)+' degrees on race tyres')
}
for(const b of bad)console.log(b)
assert.equal(bad.length,0,bad.length+' figures miss the published road tests')
