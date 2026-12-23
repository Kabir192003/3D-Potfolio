// Everyday traffic in Hoshimi City. Cars keep left on fixed lanes, follow the car in
// front, brake for the player and become loose bodies when somebody hits them.
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {scene} from './art.js'
import {metro,metroShore,lots,decks,lines,half,ramped,AVENUE,STREET} from './metromap.js'
import {vehicles,vehicleMesh} from './metro.js'
import {G} from './cars.js'

const {hypot,atan2,PI,cos,sin,min,max,abs,floor}=Math
let seed=4711
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
const STEP=1.5,NEAR=360,POOL=10

// A closed lane as evenly spaced points. Every loop is laid out so that no two lanes
// of the city cross each other: around each block, and around the shore outside them.
function lane(points,speed){
 const out=[];let left=0
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],len=hypot(b[0]-a[0],b[1]-a[1]);if(len<1e-6)continue
  let d=left;while(d<len){const f=d/len;out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,(a[2]??metro.level)+((b[2]??metro.level)-(a[2]??metro.level))*f]);d+=STEP}
  left=d-len
 }
 return {pts:out,length:out.length*STEP,speed,cars:[]}
}
// Counter-clockwise seen from above, so the block is always on the left hand.
function ring(x0,x1,z0,z1,radii,flip){
 const p=[]
 for(const [sx,sz,a0,r] of [[1,1,PI/2,radii[0]],[1,-1,0,radii[1]],[-1,-1,-PI/2,radii[2]],[-1,1,PI,radii[3]]]){
  const cx=(sx>0?x1:x0)-sx*r,cz=(sz>0?z1:z0)-sz*r
  for(let i=0;i<=8;i++){const a=a0-i/8*PI/2;p.push([metro.x+cx+r*cos(a),metro.z+cz+r*sin(a)])}
 }
 return flip?p.reverse():p
}
const offset=STREET-2.95
export function lanes(){
 const list=[],taken=new Set(),ring_=(l,i)=>i===0||i===l.length-1
 for(const lot of lots){
  if(taken.has(lot))continue
  let {i,j,I,J}=lot
  // Where a ramp closes the street between two blocks, one lane goes around both.
  const r=ramped.find(([k,row])=>row>=j&&row<J&&(k===I||k===i))
  if(r){
   if(lots.some(l=>l.estate&&(l.i===r[0]||l.I===r[0])&&r[1]>=l.j&&r[1]<l.J))continue
   const mate=lots.find(l=>l.j===j&&l.i===I);taken.add(mate);I=mate.I
  }
  const [u0,u1,v0,v1]=[lines.u[i],lines.u[I],lines.v[j],lines.v[J]],wide=(a,k)=>half(a,k)>STREET?AVENUE-2.45:offset
  const outer=(u,v)=>ring_(lines.u,u)&&ring_(lines.v,v)?26-offset:7.5
  const l=lane(ring(u0+wide('u',i),u1-wide('u',I),v0+wide('v',j),v1-wide('v',J),[outer(I,J),outer(I,j),outer(i,j),outer(i,J)]),10+rnd()*3);l.block=true;list.push(l)
 }
 const o=offset,{west,east,north,south}=metro
 list.push(lane(ring(west-o,east+o,north-o,south+o,[26+o,26+o,26+o,26+o],true),15))
 // The expressway, out on the left and back on the other side, turning at the bridge heads.
 const main=decks[0].line,side=s=>main.map((p,i)=>{const a=main[max(0,i-1)],b=main[min(main.length-1,i+1)],l=hypot(b.x-a.x,b.z-a.z)||1;return [p.x+(b.z-a.z)/l*2.9*s,p.z-(b.x-a.x)/l*2.9*s,p.y]})
 const cut=a=>a.slice(14,-14);list.push(lane([...cut(side(1)),...cut(side(-1)).reverse()],21))
 return list
}
export class Traffic{
 constructor(motor){
  this.motor=motor;this.lanes=lanes();this.cars=[];this.pool=[];this.pos=new T.Vector3(Infinity,0,0)
  const total=vehicles.reduce((a,v)=>a+v.share,0)
  const choose=short=>{for(;;){let k=rnd()*total;const v=vehicles.find(v=>(k-=v.share)<=0)||vehicles[0];if(!(short&&v.L>6))return v}}
  for(const l of this.lanes){
   const gap=l.speed>18?64:l.speed>14?52:58,n=max(2,floor(l.length/gap))
   for(let i=0;i<n;i++){
    // Buses need the wide turns of the shore road and the expressway.
    const v=choose(l.block),car={v,lane:l,s:(i+rnd()*.5)*l.length/n,speed:l.speed,want:l.speed*(.94+.12*rnd()),x:0,y:0,z:0,yaw:0,tilt:0,slot:null,loose:0,dive:0,lean:0,n:this.cars.length}
    l.cars.push(car);this.cars.push(car)
   }
   l.cars.sort((a,b)=>a.s-b.s);l.cars.forEach((c,i)=>{c.at=i})
  }
  for(let i=0;i<POOL;i++){
   const b=motor.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0,-200-i*20,0).setLinearDamping(.05).setAngularDamping(.4).setGravityScale(G/20))
   b.setEnabled(false);this.pool.push({b,collider:null,car:null})
  }
  for(const c of this.cars)this.place(c)
 }
 place(c){
  const p=c.lane.pts,n=p.length,f=c.s/STEP,i=floor(f)%n,k=f-floor(f),a=p[i],b=p[(i+1)%n]
  c.x=a[0]+(b[0]-a[0])*k;c.z=a[1]+(b[1]-a[1])*k;c.y=a[2]+(b[2]-a[2])*k
  // Heading and slope over the wheelbase.
  const q=max(1,Math.round(c.v.L*.32/STEP)),r=p[(i-q+n)%n],t=p[(i+1+q)%n],l=hypot(t[0]-r[0],t[1]-r[1])||1
  c.yaw=atan2(-(t[1]-r[1]),t[0]-r[0]);c.tilt=atan2(t[2]-r[2],l)
 }
 take(c){
  const s=this.pool.find(s=>!s.car);if(!s)return
  const {L,W,H}=c.v;s.car=c;c.slot=s
  if(s.collider)this.motor.world.removeCollider(s.collider,false)
  s.collider=this.motor.world.createCollider(R.ColliderDesc.roundCuboid(L/2-.12,(H-.34)/2-.1,W/2-.1,.1).setDensity(0).setFriction(.4).setRestitution(.15),s.b)
  // The weight of a car sits low: engine, floor and wheels.
  const m=L*W*7;s.b.setAdditionalMassProperties(m,{x:0,y:-(H-.34)*.27,z:0},{x:m*(W*W+H*H)/13,y:m*(L*L+W*W)/12,z:m*(L*L+H*H)/12},{x:0,y:0,z:0,w:1},true)
  s.b.setBodyType(R.RigidBodyType.KinematicPositionBased,true)
  s.b.setTranslation(this.middle(c),true);s.b.setRotation(turn(c),true);s.b.setEnabled(true)
 }
 free(c){const s=c.slot;if(!s)return;s.b.setEnabled(false);s.car=null;c.slot=null;c.loose=0}
 middle(c){return {x:c.x,y:c.y+.34+(c.v.H-.34)/2,z:c.z}}
 // One physics step. The player is a box of 4.8 by 2.2 metres.
 step(dt){
  const p=this.motor.body.translation(),v=this.motor.body.linvel()
 // Off during races.
  if(this.off||metroShore(p.x,p.z)<-420){for(const s of this.pool)if(s.car)this.free(s.car);this.away=true;return}
  this.away=false
  const wrecks=this.pool.filter(s=>s.car?.loose).map(s=>s.car)
  const speed=hypot(v.x,v.z),tick=this.tick=(this.tick??0)+1
  for(const c of this.cars){
   if(c.loose){this.drift(c,p,dt);continue}
   const dx=p.x-c.x,dz=p.z-c.z,d=hypot(dx,dz),fx=cos(c.yaw),fz=-sin(c.yaw)
   // Keep a gap to the next car in the lane, and to the player when in the way.
   const list=c.lane.cars,next=list[(c.at+1)%list.length]
   let room=(next.s-c.s+c.lane.length)%c.lane.length-(next.v.L+c.v.L)/2-2
   if(next.loose)room=min(room,hypot(next.x-c.x,next.z-c.z)>14?99:0)
   if(d<34&&abs(p.y-c.y)<3.5){const ahead=dx*fx+dz*fz,across=abs(dx*fz-dz*fx);if(ahead>0&&across<2.5)room=min(room,ahead-c.v.L/2-4.4)}
   // Drivers stop for a crash on the road, and one who can't becomes part of it.
   let hit=false
   if(d<150)for(const w of wrecks){
    const x=w.x-c.x,z=w.z-c.z,ahead=x*fx+z*fz,across=abs(x*fz-z*fx);if(ahead<0||ahead>70||abs(w.y-c.y)>3)continue
    const turned=abs(sin(w.yaw-c.yaw)),long=w.v.L/2*(1-turned)+w.v.W/2*turned,wide=w.v.W/2*(1-turned)+w.v.L/2*turned,gap=ahead-c.v.L/2-long
    if(across<c.v.W/2+wide+.25){room=min(room,gap-1.2);if(gap<.25+c.speed*dt*3&&c.speed>.4)hit=true}
   }
   const want=min(c.want,max(0,room)*.9),slow=want<c.speed
   const was=c.speed,facing=c.yaw
   c.speed+=max(-9*dt,min(2.4*dt,want-c.speed));if(slow&&room<=0)c.speed=max(0,c.speed-9*dt)
   if(c.speed>.01){c.s=(c.s+c.speed*dt)%c.lane.length;if(d<430||(tick+c.n)%24===0)this.place(c)}
   // The body dives under braking and leans out of a bend, on soft springs.
   if(d<150){
    const bend=atan2(sin(c.yaw-facing),cos(c.yaw-facing))*c.speed/dt,k=1-Math.exp(-5*dt)
    c.dive+=(max(-.05,min(.03,(c.speed-was)/dt*.005))-c.dive)*k;c.lean+=(max(-.05,min(.05,bend*.007))-c.lean)*k
   }
   if(d<42&&!c.slot)this.take(c);else if(c.slot&&d>52)this.free(c)
   if(!c.slot)continue
   if(hit){this.crash(c,fx,fz);continue}
   if(d<9&&abs(p.y-c.y)<3){
    // Let go of the lane just before contact, so the collision is between two free bodies.
    const lx=dx*fx+dz*fz,lz=dx*-fz+dz*fx,reach=.28+speed*dt*3,closing=(v.x-fx*c.speed)*-dx+(v.z-fz*c.speed)*-dz
    if(abs(lx)<c.v.L/2+2.45+reach&&abs(lz)<c.v.W/2+1.25+reach&&closing>0){
     this.crash(c,fx,fz);continue
    }
   }
   c.slot.b.setNextKinematicTranslation(this.middle(c));c.slot.b.setNextKinematicRotation(turn(c))
  }
 }
 crash(c,fx,fz){const b=c.slot.b;b.setBodyType(R.RigidBodyType.Dynamic,true);b.setLinvel({x:fx*c.speed,y:0,z:fz*c.speed},true);b.setAngvel({x:0,y:0,z:0},true);c.loose=.001;c.speed=0}
 // A struck car rides on four springs with its brakes on until it has slid to rest,
 // and rejoins its lane once the player has left.
 drift(c,p,dt){
  c.loose+=dt;this.stand(c,dt)
  const t=c.slot.b.translation(),r=c.slot.b.rotation();c.x=t.x;c.z=t.z;c.yaw=atan2(2*(r.w*r.y+r.x*r.z),1-2*(r.y*r.y+r.z*r.z))
  if(hypot(p.x-t.x,p.z-t.z)>130||t.y<-4){this.free(c);this.place(c)}
 }
 stand(c,dt){
  const b=c.slot.b,{L,W,H}=c.v,q=b.rotation(),o=b.translation(),v=b.linvel(),w=b.angvel(),m=L*W*7,high=.34+(H-.34)/2,share=m/4
  spin.set(q.x,q.y,q.z,q.w);const up=new T.Vector3(0,1,0).applyQuaternion(spin)
  // A crash shoves a car along the road; it never throws it into the air.
  if(v.y>1.6){v.y=1.6;b.setLinvel(v,true)}
  const roll=hypot(w.x,w.z);if(roll>1.5){w.x*=1.5/roll;w.z*=1.5/roll;b.setAngvel(w,true)}
  if(up.y<.4)return
  const k=(2*PI*1.7)**2*share,damp=2*.4*Math.sqrt(k*share)
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]]){
   const arm=new T.Vector3(x*L*.31,0,z*W*.42).applyQuaternion(spin),from={x:o.x+arm.x,y:o.y+arm.y,z:o.z+arm.z}
   const hit=this.motor.world.castRay(new R.Ray(from,{x:-up.x,y:-up.y,z:-up.z}),high+.16,true,undefined,0x00010001,undefined,b);if(!hit)continue
   const foot=arm.clone().addScaledVector(up,-hit.toi),at=new T.Vector3(w.x,w.y,w.z).cross(foot.clone().addScaledVector(up,(H-.34)*.27)).add(v),load=max(0,min(share*G*3.5,share*G+k*(high-hit.toi)-damp*at.dot(up)))
   // Locked wheels scrub off speed in every direction, up to the grip of the tyre.
   const slip=at.addScaledVector(up,-at.dot(up)),s=slip.length(),drag=s>1e-4?min(load*.8,s*share/dt*.8)/s:0
   const push=up.clone().multiplyScalar(load).addScaledVector(slip,-drag).multiplyScalar(dt)
   b.applyImpulseAtPoint(push,{x:o.x+foot.x,y:o.y+foot.y,z:o.z+foot.z},true)
  }
 }
 // One instanced mesh per vehicle type, filled with the cars in view. Close ones are
 // always kept, because their shadows can fall into the picture.
 draw(eye,camera){
  if(!this.fleet){this.fleet=new Map();for(const v of vehicles){const m=vehicleMesh(v);if(!m)return;const n=this.cars.filter(c=>c.v===v).length;const f=new T.InstancedMesh(m.geometry,m.material,max(1,n));f.castShadow=f.receiveShadow=true;f.userData.unfaded=true;f.frustumCulled=false;f.count=0;scene.add(f);this.fleet.set(v,f)}}
  if(this.away){if(!this.hidden){for(const f of this.fleet.values())f.visible=false;this.hidden=true}return}
  this.hidden=false;for(const f of this.fleet.values())f.count=0
  if(camera){camera.updateMatrixWorld();view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);cone.setFromProjectionMatrix(view)}
  for(const c of this.cars){
   const d=hypot(c.x-eye.x,c.z-eye.z);if(d>NEAR)continue
   if(camera&&d>45&&!cone.intersectsSphere(ball.set(spot.set(c.x,c.y+1.5,c.z),7)))continue
   // A vehicle that queues up behind the player must not stand in front of the camera.
   if(camera&&d<16&&blocks(c,camera.position,eye))continue
   if(c.loose){const b=c.slot.b,t=b.translation(),q=b.rotation(),h=.34+(c.v.H-.34)/2;spin.set(q.x,q.y,q.z,q.w);spot.set(0,-h,0).applyQuaternion(spin).add(t)}
   else{spot.set(c.x,c.y+.01,c.z);turn(c)}
   const f=this.fleet.get(c.v);f.setMatrixAt(f.count++,view.compose(spot,spin,one))
  }
  for(const f of this.fleet.values()){f.visible=f.count>0;f.instanceMatrix.needsUpdate=true}
 }
}
const view=new T.Matrix4(),cone=new T.Frustum(),ball=new T.Sphere(),spot=new T.Vector3(),one=new T.Vector3(1,1,1)
// Does the line of sight from the camera to the player pass through this vehicle?
function blocks(c,from,to){
 const p=c.loose?c.slot.b.translation():c,cs=Math.cos(c.yaw),sn=Math.sin(c.yaw),low=c.loose?p.y-c.v.H/2-.2:c.y
 const local=q=>{const x=q.x-p.x,z=q.z-p.z;return [x*cs-z*sn,q.y-low-c.v.H/2,x*sn+z*cs]}
 const a=local(from),b=local(to),reach=[c.v.L/2+.5,c.v.H/2+.35,c.v.W/2+.5]
 let near=0,far=.8
 for(let i=0;i<3;i++){
  const step=b[i]-a[i]
  if(Math.abs(step)<1e-6){if(Math.abs(a[i])>reach[i])return false;continue}
  const u=(-reach[i]-a[i])/step,v=(reach[i]-a[i])/step
  near=max(near,Math.min(u,v));far=Math.min(far,max(u,v))
  if(near>far)return false
 }
 return true
}
const euler=new T.Euler(0,0,0,'YXZ'),spin=new T.Quaternion()
function turn(c){euler.set(c.lean||0,c.yaw,c.tilt+(c.dive||0));return spin.setFromEuler(euler)}
