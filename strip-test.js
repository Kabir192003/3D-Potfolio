// The drag strip: dead straight, level and empty from end to end, on an island with two bridges, and long enough for every car.
import assert from 'node:assert/strict'
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(t,k)=>/Gradient/.test(k)?()=>({addColorStop(){}}):/ImageData/.test(k)?(a,b,c,d)=>({data:new Uint8ClampedArray((c||a)*(d||b)*4)}):k==='measureText'?()=>({width:10}):()=>{},set:()=>true})})}
const {buildWorld}=await import('./src/world.js'),{solids,props,sampleLand,onAsphalt,shore,places,height}=await import('./src/land.js')
const {strip,stripLine,atStrip,harbourBridge,coastBridge}=await import('./src/strip.js'),{route}=await import('./src/nav.js'),{Motor,ready,dt}=await import('./src/motor.js'),{cars}=await import('./src/cars.js'),{wildKind}=await import('./src/surfaces.js')
buildWorld();await ready
const {abs,max}=Math
assert(strip.length>4400,'four and a half kilometres')
for(const p of stripLine){assert.equal(p.x,strip.x);for(const o of [-8,-4,0,4,8]){assert(abs(sampleLand(p.x+o,p.z)-strip.level)<.02,'level at '+o+' '+p.z.toFixed(0));assert(onAsphalt(p.x+o,p.z)&&wildKind(p.x+o,p.z)==='asphalt','tarmac at '+p.z.toFixed(0))}}
for(let z=strip.north;z<=strip.south;z+=10){assert(shore(strip.x-20,z)>8&&shore(strip.x+20,z)>8);for(const x of [1425,1440,1460,1490])if(abs(z-coastBridge.z)>45||x>1440)assert(sampleLand(x,z)<-3,'open water towards the mainland at '+z)}
assert.equal(solids.filter(s=>s.x>strip.x-strip.half-8).length+props.filter(s=>s.x>strip.x-strip.half-8).length,0,'nothing stands there')
for(const [x,z,far] of [[330,1432,1500],[1340,-560,1000]]){const r=route(x,z,strip.x,z);assert(r.connected&&r.length<far,'a bridge leads there from '+x)}
const way=route(strip.x,-1800,strip.x,2500);assert(way.connected&&abs(way.length-4300)<60)
const at=places.find(p=>p.name===strip.name);assert(at)
const m=new Motor()
// The fastest, a heavy one and an electric one. 'all' runs the whole garage.
for(const id of process.argv[2]==='all'?Object.keys(cars):['mclaren','gls','hondae']){
 m.setCar(id);m.reset(0,{x:at.x,z:at.z,yaw:at.yaw});for(let i=0;i<60;i++)m.step()
 let t=0,top=0,where=0,wild=0,hop=0,stop=0
 for(;t<150;t+=dt){const p=m.body.translation();if(p.z>strip.south-650)break;m.step({gas:1,turn:max(-.2,Math.min(.2,-.03*(p.x-strip.x)-.09*m.body.linvel().x))});m.grid?.sync?.(p.x,p.z);if(m.speed>top+.03){top=m.speed;where=p.z-at.z}wild=max(wild,abs(p.x-strip.x));if(t>3)hop=max(hop,abs(m.body.linvel().y))}
 for(let k=0;k<20&&m.speed>1;k+=dt){m.step({gas:-1});stop=m.body.translation().z}
 // Hands off, a car wanders a little, as a real one does. A light touch holds it in the middle.
 assert(wild<2.5,id+' stays on the tarmac');assert(where<strip.length-1500,id+' runs out of speed before it runs out of road');assert(hop<.6,id+' stays on the ground');assert(stop<strip.south-20&&m.speed<=1.01,id+' stops before the end')
}
console.log('strip passed',strip.length+' m');process.exit(0)
