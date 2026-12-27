// The camera never enters a building: the car stands and drives in narrow streets while the view swings all the way
// round it, at every zoom, and the camera is always outside every wall with the car in clear sight.
import assert from 'node:assert/strict'
import {Vector3,Quaternion,PerspectiveCamera} from 'three'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
global.localStorage={getItem:()=>null,setItem(){}}
const {buildWorld}=await import('./src/world.js');buildWorld()
const {solids,groundBelow}=await import('./src/land.js'),{lane,laneMiddle,metro,hangings}=await import('./src/metromap.js'),{Motor,ready,dt}=await import('./src/motor.js'),{RearCamera}=await import('./src/chase.js');await ready
const {abs,cos,sin,PI,max,min,hypot}=Math,m=new Motor('ranger'),rear=new RearCamera(),camera=new PerspectiveCamera(60,1.6,.24,5000),follow=new Vector3(),car={position:new Vector3(),quaternion:new Quaternion()}
const spots=[];for(let z=lane.z0+8;z<lane.z0+lane.length-8;z+=9)spots.push([laneMiddle(z),z,PI/2]);for(const [u,v] of [[0,0],[-150,-60],[130,120],[40,-140]])for(const yaw of [0,PI/2])spots.push([metro.x+u,metro.z+v,yaw])
let inside=0,hidden=0,seen=0,low=9,jump=0;const bad=new Set()
for(const [x,z,yaw] of spots){
 if(!m.free(x,z,yaw))continue
 m.reset(0,{x,z,yaw});for(let i=0;i<20;i++)m.step({});const p=m.body.translation(),q=m.body.rotation();car.position.set(p.x,p.y,p.z);car.quaternion.set(q.x,q.y,q.z,q.w)
 const near=solids.filter(o=>hypot(o.x-p.x,o.z-p.z)<hypot(o.w,o.d)/2+16&&!o.tilt)
 const signs=hangings.filter(o=>hypot(o.x-p.x,o.z-p.z)<16)
 for(const zoom of [.7,1,1.6]){
  rear.zoom=zoom;rear.tilt=0;rear.pull=0;let last=null
  for(let k=0;k<240;k++){
   rear.yaw=k/240*2*PI;rear.update(camera,follow,car,(a,b)=>groundBelow(a,b,p.y),1/60,k===0);rear.inside(camera,follow,(a,b,f)=>m.room(a,b,f),1/60,k===0)
   const c=camera.position;seen++;low=min(low,c.distanceTo(follow));if(last)jump=max(jump,c.distanceTo(last));last=c.clone()
   for(const o of near){const s=sin(o.r||0),g=cos(o.r||0),dx=c.x-o.x,dz=c.z-o.z;if(c.y>o.y&&c.y<o.y+o.h&&abs(dx*g-dz*s)<o.w/2+.1&&abs(dx*s+dz*g)<o.d/2+.1&&max(o.w,o.d)>3.2){inside++;bad.add(o.x.toFixed(1)+' '+o.z.toFixed(1)+' '+[o.w,o.h,o.d].map(v=>v.toFixed(1)))}}
   for(const o of signs){const s=sin(o.r),g=cos(o.r),dx=c.x-o.x,dz=c.z-o.z;if(abs(c.y-o.y)<o.h/2+.1&&abs(dx*g-dz*s)<o.w/2+.1&&abs(dx*s+dz*g)<o.d/2+.1){inside++;bad.add('sign '+o.x.toFixed(1)+' '+o.z.toFixed(1))}}
   const way=c.clone().sub(follow),far=way.length();if(m.room(follow,way.normalize(),far,.42)<far-.6)hidden++
  }
 }
}
console.log(spots.length,'spots,',hangings.length,'signs and awnings,',seen,'views:',inside,'inside a wall,',hidden,'behind one; never closer than',low.toFixed(1),'m, largest move in one picture',jump.toFixed(2),'m')
for(const b of [...bad].slice(0,8))console.log('inside',b)
// On an open road the check changes nothing, whatever the car does: full throttle, hard braking, a bend.
let off=0;{const drive=wall=>{const r=new RearCamera(),out=[];let v=0,yaw=0;car.position.set(0,.8,0);for(let i=0;i<900;i++){const t=i/60,a=t<5?7:t<8?0:t<10?-11:6,w=t>8.5&&t<11?.5:0;v=max(0,v+a/60);yaw+=w/60;car.quaternion.setFromAxisAngle(new Vector3(0,1,0),yaw);car.position.x+=cos(yaw)*v/60;car.position.z-=sin(yaw)*v/60;r.update(camera,follow,car,()=>0,1/60,!i,{ax:a,ay:w*v});if(wall)r.inside(camera,follow,(p,d,f)=>f,1/60,!i);out.push([camera.position.clone(),camera.quaternion.clone()])}return out},a=drive(false),b=drive(true);for(let i=0;i<900;i++)if(a[i][0].distanceTo(b[i][0])>1e-6||a[i][1].angleTo(b[i][1])>1e-4)off++}
console.log(off,'of 900 pictures moved by the wall check on an open road')
assert.equal(off,0);assert.equal(inside,0);assert(hidden<seen*.002);assert(low>1.6);process.exit(0)
