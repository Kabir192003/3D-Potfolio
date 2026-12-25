// How every car behaves when it brakes into a bend, on a flat asphalt pad: the tail steps out a little and the car
// turns in harder, then it all comes back by itself. It never spins and never leans over. Usage: node handling-test.js [car]
import assert from 'node:assert/strict'
import {Motor,ready,dt} from './src/motor.js'
import {terrain,V} from './src/land.js'
import {cars} from './src/cars.js'
await ready
terrain.length=0
terrain.push([new Float32Array([-130,0,-60,-130,0,200,300,0,200,300,0,-60]),new Uint32Array([0,1,2,2,3,0])])
const m=new Motor();m.pad='asphalt'
const {abs,max,PI}=Math,deg=180/PI,home=()=>{const p=m.body.translation();if(abs(p.x)>25||abs(p.z-70)>25)m.body.setTranslation(V(0,p.y,70),true)}
const lean=()=>abs(Math.asin(V(0,0,1).applyQuaternion(m.body.rotation()).y))*deg
function run(kmh,plan,seconds){
 const v=kmh/3.6,c=m.spec;m.reset(0,{x:0,z:70,yaw:0});for(let i=0;i<90;i++)m.step();m.body.setLinvel(V(v,0,0),true);m.drive.reset(v)
 m.drive.gear=c.gears.findIndex((g,i)=>v/c.tyre*m.drive.ratio(i+1)*9.55<c.redline*.8)+1||c.gears.length;for(let i=0;i<30;i++){m.step({gas:.3});home()}
 const r={turned:0,slip:0,lean:0,at:[]};let fast=0
 for(let i=0;i<seconds/dt;i++){const t=i*dt;m.step(plan(t));home();const y=m.body.angvel().y;r.turned+=y*dt*deg;const b=m.speed>4?Math.atan2(m.slip,m.speed)*deg:0;r.slip=max(r.slip,b);r.low=Math.min(r.low||0,b);r.lean=max(r.lean,lean());r.at.push(b);r.peak=max(r.peak||0,y);if(!fast&&y>.25)fast=r.quick=t;r.v=m.speed*3.6}
 return r
}
export const measure=id=>{
 m.setCar(id)
 return {plain:run(110,()=>({turn:1,gas:.35}),1.2),trail:run(110,()=>({turn:1,gas:-.5}),1.2),hard:run(110,()=>({turn:1,gas:-1}),1.2),
  fast:run(190,()=>({turn:1,gas:-.6}),1.6),back:run(110,t=>t<.9?{turn:1,gas:-.6}:{turn:t<1.5?.5:0,gas:.7},3.4),straight:run(150,()=>({turn:0,gas:-1}),2)}
}
const show=r=>`${r.turned.toFixed(0).padStart(4)}° slip ${r.slip.toFixed(1).padStart(4)}/${(r.low||0).toFixed(0)} ${r.v.toFixed(0)}`
for(const id of Object.keys(cars)){
 if(process.argv[2]&&process.argv[2]!==id)continue
 const r=measure(id);console.log(id.padEnd(9),'turn',show(r.plain),r.plain.quick?.toFixed(2),'| half brake',show(r.trail),'| full',show(r.hard),'| 190',show(r.fast),'| after',show(r.back),'end',r.back.at.at(-1).toFixed(1),'lean',max(r.plain.lean,r.trail.lean,r.hard.lean,r.fast.lean).toFixed(1))
 for(const k of ['trail','hard','fast'])assert(r[k].slip>5&&r[k].slip<20,`${id} ${k}: the tail steps out a little, not a spin: ${r[k].slip.toFixed(1)}`)
 assert(r.trail.turned>r.plain.turned*.98&&r.trail.v<r.plain.v-30,id+' turns in as it slows')
 assert(abs(r.back.at.at(-1))<1.5&&r.back.low>-4,id+' comes back in line by itself')
 assert(abs(r.straight.turned)<1,id+' brakes straight, '+r.straight.turned.toFixed(2))
 for(const k in r)assert(r[k].lean<8,`${id} ${k} leans ${r[k].lean}`)
}
console.log('handling passed')
