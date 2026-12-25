// However hard a car brakes, turns or lands, stock or lowered all the way, its tyres stand on the road
// and stay under the arches. Usage: node suspension-test.js [car]
import assert from 'node:assert/strict'
import {Motor,ready} from './src/motor.js'
import {terrain,V} from './src/land.js'
import {cars} from './src/cars.js'
await ready;terrain.length=0;terrain.push([new Float32Array([-130,0,-60,-130,0,200,300,0,200,300,0,-60]),new Uint32Array([0,1,2,2,3,0])])
const m=new Motor(),{min,max,abs}=Math;m.pad='asphalt'
for(const id of Object.keys(cars))for(const drop of [0,.079]){
 if(process.argv[2]&&process.argv[2]!==id)continue
 const c={...cars[id],lower:(cars[id].lower||0)+drop,cg:cars[id].cg-drop};m.setCar(id,false,c);m.reset(0,{x:0,z:70,yaw:0});for(let i=0;i<120;i++)m.step()
 let sunk=0,arch=-1;let q,p;const pose=()=>{q=m.body.rotation();p=m.body.translation()},look=()=>{for(let i=0;i<4;i++){const [x,z]=m.anchors[i],y=m.heights[i]-.621+c.tyre;sunk=min(sunk,V(x,y,z).applyQuaternion(q).y+p.y-c.tyre);arch=max(arch,y-(c.tyre-.8+c.travel[0]+.02))}}
 m.body.setLinvel(V(25,0,0),true);m.drive.reset(25)
 for(let i=0;i<520;i++){if(i===400)m.body.setLinvel(V(12,-2.5,0),true);pose();m.step(i<130?{turn:1,gas:.5}:i<260?{gas:-1,turn:.3}:i<400?{brake:true}:{gas:.3});look();const at=m.body.translation();if(abs(at.x)>25||abs(at.z-70)>25)m.body.setTranslation(V(0,at.y,70),true)}
 console.log(id.padEnd(9),drop?'lowered':'stock  ','lowest point of a tyre',(sunk*100).toFixed(1),'cm, into the arch',(arch*100).toFixed(1),'cm')
 assert(sunk>-.012,id+' tyres stand on the road');assert(arch<.095,id+' wheels stay under the arches')
}
console.log('suspension passed')
