import {buildWorld} from './src/world.js'
import {Motor,dt,ready} from './src/motor.js'
import {V,height,stops,track,hypot,PI,clamp,tide,bridges,green,solids,roadHeight} from './src/land.js'
import {Quaternion} from 'three'
import assert from 'node:assert/strict'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){}})})}
await ready
buildWorld()
let m=new Motor(),b=m.body
for(let [x,z,r] of bridges)for(let d of [-1,1]){
 let a=r+(d>0?0:PI),dx=Math.cos(a),dz=-Math.sin(a)
 m.reset();b.setTranslation(V(x-dx*13,.72,z-dz*13),true);b.setRotation(new Quaternion().setFromAxisAngle(V(0,1,0),a),true)
 let n=0,floor=10,wet=false,travel=0,peak=-10
 for(let j=0;j<390;j++){
 m.step({gas:j>30?1:0,boost:d===1})
 let p=b.translation()
 travel=(p.x-x)*dx+(p.z-z)*dz
 if(Math.abs(travel)<8){floor=Math.min(floor,p.y);peak=Math.max(peak,p.y);wet||=m.water;n++;assert(green(p.x,p.z)===0)}
 if(travel>=11)break
 }
 console.log('bridge',x,z,d,n,floor,peak,wet,travel)
 assert(n>35&&floor>.655&&peak<1.01&&!wet&&travel>=11)
}
for(let boost of [false,true]){
 m.reset(6);let deepest=0,wet=0,cleared=false
 for(let j=0;j<940;j++){
 m.step({gas:1,boost,jump:j===75&&boost})
 let p=b.translation(),depth=tide(p.x,p.z,m.clock)+.66-p.y
 deepest=Math.max(deepest,depth);if(m.water)wet++
 if(p.z>126&&p.y>.54){cleared=true;break}
 }
 console.log('ford',boost,deepest,wet,cleared,b.translation())
 assert(deepest<=.696&&wet>120&&cleared)
}
