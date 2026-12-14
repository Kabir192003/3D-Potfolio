import {Motor,dt,ready} from './src/motor.js'
import {groundGeometry,stops,height,distance,track,shore,hypot,PI} from './src/land.js'
await ready;groundGeometry();let m=new Motor()
let run=(n,q)=>{for(let i=0;i<n;i++)m.step(q)}
for(let i=0;i<stops.length;i++){m.reset(i);run(140,{});let p=m.body.translation(); console.log(i,stops[i].name,...[height(stops[i].x,stops[i].z),p.x,p.y,p.z,m.speed].map(v=>v.toFixed(2)),m.ground)}
for(let op of ['accel','brake','coast','steer','jump','boost','water']){
 m.reset(op==='water'?6:5);run(90,{})
 let peak=0,wet=0,turn=0
 for(let i=0;i<270;i++){
 m.step({gas:op==='jump'?0:i<58||!['brake','coast'].includes(op)?1:0,turn:op==='steer'?1:0,jump:op==='jump',brake:op==='brake'&&i>=58,boost:op==='boost'})
 let p=m.body.translation(),v=m.body.linvel();peak=Math.max(peak,p.y);wet=Math.max(wet,m.depth);turn+=m.body.angvel().y*dt
 if([57,99,150,269].includes(i)) console.log(op,i,...[p.x,p.z,hypot(v.x,v.z),turn*180/PI,peak,wet].map(v=>v.toFixed(2)))
 }
}
console.log('track',Math.min(...track.map(p=>height(p.x,p.z))))
