// Measures every car on a flat test pad and compares it with published road
// tests. Usage: node performance-test.js [car]
import assert from 'node:assert/strict'
import {Motor,ready,dt} from './src/motor.js'
import {terrain,V} from './src/land.js'
import {cars} from './src/cars.js'
await ready
terrain.length=0
terrain.push([new Float32Array([-130,0,-60,-130,0,200,300,0,200,300,0,-60]),new Uint32Array([0,1,2,2,3,0])])
// Edmunds: G 63 (2025 and 2021), Cooper S F56 (2015). Car and Driver: Raptor
// (2021). DragTimes, Wheels and Auto Zeitung: Huracán EVO. Top speeds are the makers'.
// [target, allowed difference as a share]. Braking in metres, from the speed in mph.
export const published={
 g63:{sixty:[4.15,.06],quarter:[12.45,.04],trap:[108.5,.05],top:[220,.02],stop:[60,35.8,.07],pad:[.81,.07]},
 raptor:{sixty:[5.2,.06],quarter:[13.9,.04],trap:[98,.05],top:[193,.02],stop:[70,65.2,.07],pad:[.69,.07]},
 huracan:{sixty:[2.68,.07],quarter:[10.6,.04],trap:[130,.05],top:[325,.02],stop:[62.14,30.7,.07]},
 mini:{sixty:[6.8,.06],quarter:[14.6,.05],top:[233,.02],stop:[60,30.8,.07],pad:[.92,.07]},
 highland:{},
 // Porsche 918 Spyder, McLaren Senna and 570S, 911 Turbo S, R8, SL 63, Polestar 1,
 // M4, Challenger, Civic, Defender, Plaid: Car and Driver. P1: Autocar and Motor
 // Trend. F8: Motor Trend. GT500, Charger, Plaid braking: Edmunds. GT S, M3:
 // MotorWeek. Astra: auto motor und sport, Auto Bild. The three without
 // independent tests (Sián, Centenario, Lykan) are held to the makers' figures.
 spyder918:{sixty:[2.2,.08],quarter:[9.8,.04],trap:[146,.05],top:[345,.02]},
 p1:{sixty:[2.65,.08],quarter:[9.9,.04],trap:[148.5,.05],top:[350,.02]},
 senna:{sixty:[2.8,.08],quarter:[10.05,.04],trap:[147,.05],top:[335,.03],stop:[70,37.4,.07]},
 sian:{hundred:[2.8,.08],top:[350,.02]},
 centenario:{hundred:[2.8,.08],top:[350,.02]},
 lykan:{hundred:[2.85,.1],top:[385,.03]},
 f8:{sixty:[2.85,.07],quarter:[10.35,.04],trap:[139.3,.05],top:[340,.02],stop:[60,29.9,.07],pad:[1.06,.07]},
 m570s:{sixty:[2.7,.08],quarter:[10.7,.04],trap:[133.5,.05],top:[328,.02],stop:[70,43.9,.07],pad:[1.05,.07]},
 r8:{quarter:[10.8,.04],trap:[129.5,.05],top:[330,.02]},
 turbos:{sixty:[2.2,.1],quarter:[10.1,.04],trap:[137,.05],top:[330,.02],stop:[70,42.4,.07],pad:[1.1,.07]},
 amggt:{sixty:[3.5,.07],quarter:[11.55,.04],trap:[125,.05],top:[310,.02],stop:[62.14,32,.07]},
 vantage:{sixty:[3.45,.07],quarter:[11.8,.04],top:[314,.02]},
 granturismo:{sixty:[4.8,.07],quarter:[12.9,.04],top:[295,.02]},
 sl63:{sixty:[3.05,.07],quarter:[11.22,.04],trap:[125,.05],top:[315,.02],stop:[70,45.7,.07],pad:[1.04,.07]},
 polestar1:{sixty:[3.75,.07],quarter:[11.95,.04],trap:[120,.05],top:[250,.02]},
 m3e46:{sixty:[5,.07],quarter:[13.6,.04],trap:[107,.05],top:[250,.02],stop:[60,34,.07],pad:[.88,.07]},
 m4:{sixty:[3.93,.07],quarter:[12.08,.04],trap:[118.7,.05],top:[250,.02]},
 rx7:{sixty:[5.4,.08],quarter:[13.9,.04],top:[251,.03]},
 gt500:{sixty:[3.5,.08],quarter:[11.3,.05],trap:[130.7,.05],top:[290,.02],stop:[60,29.9,.07],pad:[1.17,.07]},
 hellcat:{sixty:[3.6,.08],quarter:[11.7,.05],trap:[126,.05],top:[320,.02],stop:[70,48.5,.07],pad:[.92,.07]},
 charger:{sixty:[4.5,.08],quarter:[12.8,.04],trap:[110.3,.05],top:[282,.02],stop:[60,34.1,.07],pad:[.86,.07]},
 typer:{sixty:[4.9,.08],quarter:[13.5,.04],trap:[108,.05],top:[272,.02],stop:[70,43.3,.07],pad:[1.02,.07]},
 astra:{hundred:[6.2,.07],top:[250,.02],stop:[62.14,35.7,.07]},
 cooper68:{sixty:[10.8,.08],top:[156,.02]},
 rrsport:{sixty:[4.75,.07],top:[250,.02]},
 defender:{sixty:[6.3,.07],quarter:[14.8,.04],trap:[94,.05],top:[191,.02],stop:[70,62.2,.07],pad:[.7,.07]},
 plaid:{sixty:[2.1,.09],quarter:[9.4,.04],trap:[151,.05],top:[262,.02],stop:[60,32.9,.07],pad:[1.06,.07]}
}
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
for(const b of bad)console.log(b)
assert.equal(bad.length,0,bad.length+' figures miss the published road tests')
