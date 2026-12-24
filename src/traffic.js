// Everyday traffic in Hoshimi City. Cars keep left on fixed lanes, follow the car in
// front, brake for the player and become loose bodies when somebody hits them.
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {metro,metroShore,lots,decks,lines,half,ramped,AVENUE,STREET} from './metromap.js'
import {kinds} from './crowd.js'
import {G} from './cars.js'

const {hypot,atan2,PI,cos,sin,min,max,abs,floor,sqrt}=Math,wrap=a=>atan2(sin(a),cos(a))
let seed=4711
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
const STEP=1.5,NEAR=360,POOL=10
// Numbers for every point of a lane: x, z, y and the speed that suits the bend there.
export const FIELDS=4
const F=FIELDS

// A closed lane as evenly spaced points. Every loop is laid out so that no two lanes
// of the city cross each other: around each block, and around the shore outside them.
function lane(points,speed){
 const out=[];let left=0
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],len=hypot(b[0]-a[0],b[1]-a[1]);if(len<1e-6)continue
  let d=left;while(d<len){const f=d/len;out.push(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,(a[2]??metro.level)+((b[2]??metro.level)-(a[2]??metro.level))*f,speed);d+=STEP}
  left=d-len
 }
 const n=out.length/F,pts=new Float32Array(out),at=(i,k)=>pts[(i+n)%n*F+k]
 // A driver winds the wheel on and off: straights ease into the corners.
 for(let k=0;k<4;k++){const old=pts.slice();for(let i=0;i<n;i++)for(let q=0;q<3;q++)pts[i*F+q]=old[i*F+q]*.5+(old[(i+n-1)%n*F+q]+old[(i+1)%n*F+q])*.25}
 // Corners are taken at the speed their radius allows, and braked for in good time.
 for(let i=0;i<n;i++){
  const bend=abs(wrap(atan2(at(i+2,1)-at(i,1),at(i+2,0)-at(i,0))-atan2(at(i,1)-at(i-2,1),at(i,0)-at(i-2,0))))/(2*STEP)
  if(bend>1e-4)pts[i*F+3]=min(speed,max(3,sqrt((speed>16?6:3.4)/bend)))
 }
 for(let i=2*n-1;i>=0;i--)pts[i%n*F+3]=min(pts[i%n*F+3],sqrt(at(i%n+1,3)**2+2*1.9*STEP))
 return {pts,n,length:n*STEP,speed,cars:[]}
}
// A point on the smooth curve through a lane, and the direction of the curve there.
function along(l,s,o){
 const f=s/STEP,i=floor(f),k=f-i,m=1-k,n=l.n,p=l.pts,a=((i-1)%n+n)%n*F,b=(i%n+n)%n*F,c=((i+1)%n+n)%n*F,d=((i+2)%n+n)%n*F
 const A=m*m*m/6,B=(3*k*k*k-6*k*k+4)/6,C=(3*m*m*m-6*m*m+4)/6,D=k*k*k/6,P=-m*m/2,Q=(3*k*k-4*k)/2,R=-(3*m*m-4*m)/2,S=k*k/2
 o.x=A*p[a]+B*p[b]+C*p[c]+D*p[d];o.z=A*p[a+1]+B*p[b+1]+C*p[c+1]+D*p[d+1];o.y=A*p[a+2]+B*p[b+2]+C*p[c+2]+D*p[d+2]
 o.tx=P*p[a]+Q*p[b]+R*p[c]+S*p[d];o.tz=P*p[a+1]+Q*p[b+1]+R*p[c+1]+S*p[d+1];return o
}
const nose={x:0,z:0,y:0,tx:0,tz:0},tail={...nose}
// Counter-clockwise seen from above, so the block is always on the left hand.
function ring(x0,x1,z0,z1,radii,flip){
 const p=[]
 for(const [sx,sz,a0,r] of [[1,1,PI/2,radii[0]],[1,-1,0,radii[1]],[-1,-1,-PI/2,radii[2]],[-1,1,PI,radii[3]]]){
  const cx=(sx>0?x1:x0)-sx*r,cz=(sz>0?z1:z0)-sz*r
  for(let i=0;i<=24;i++){const a=a0-i/24*PI/2;p.push([metro.x+cx+r*cos(a),metro.z+cz+r*sin(a)])}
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
  const total=kinds.reduce((a,v)=>a+v.city,0)
  const choose=short=>{for(;;){let k=rnd()*total;const v=kinds.find(v=>(k-=v.city)<=0)||kinds[0];if(!(short&&v.L>6))return v}}
  for(const l of this.lanes){
   const gap=l.speed>18?64:l.speed>14?52:58,n=max(2,floor(l.length/gap))
   for(let i=0;i<n;i++){
    // Buses need the wide turns of the shore road and the expressway.
    const v=choose(l.block),car={v,lane:l,s:(i+rnd()*.5)*l.length/n,speed:l.speed,want:l.speed*(.94+.12*rnd()),x:0,y:0,z:0,yaw:0,tilt:0,ox:0,oy:0,oz:0,oyaw:0,otilt:0,olean:0,ospin:0,osteer:0,slot:null,loose:0,dive:0,lean:0,spin:0,steer:0,slow:0,colour:v.colours[floor(rnd()*v.colours.length)],n:this.cars.length}
    l.cars.push(car);this.cars.push(car)
   }
   l.cars.sort((a,b)=>a.s-b.s);l.cars.forEach((c,i)=>{c.at=i})
  }
  for(let i=0;i<POOL;i++){
   const b=motor.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0,-200-i*20,0).setLinearDamping(.05).setAngularDamping(.4).setGravityScale(G/20))
   b.setEnabled(false);this.pool.push({b,collider:null,car:null})
  }
  for(const c of this.cars){this.place(c);this.keep(c)}
 }
 // Both axles stand on the lane, so the car turns as steadily as the curve does and its
 // front wheels point along it.
 place(c){
  const l=c.lane,h=c.v.L*.3;along(l,c.s+h,nose);along(l,c.s-h,tail)
  const dx=nose.x-tail.x,dz=nose.z-tail.z
  c.x=(nose.x+tail.x)/2;c.z=(nose.z+tail.z)/2;c.y=(nose.y+tail.y)/2;c.yaw=atan2(-dz,dx);c.tilt=atan2(nose.y-tail.y,hypot(dx,dz)||1);c.steer=wrap(atan2(-nose.tz,nose.tx)-c.yaw)
 }
 // The pose before a step. Frames fall between two steps, so they show a blend of both.
 keep(c){c.ox=c.x;c.oy=c.y;c.oz=c.z;c.oyaw=c.yaw;c.otilt=c.tilt+c.dive;c.olean=c.lean;c.ospin=c.spin;c.osteer=c.steer}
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
   this.keep(c)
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
   const q=floor(c.s/STEP),e=c.s/STEP-q,bend=c.lane.pts,ease=bend[q%c.lane.n*F+3]*(1-e)+bend[(q+1)%c.lane.n*F+3]*e
   const want=min(c.want*ease/c.lane.speed,max(0,room)*.9),slow=want<c.speed
   const was=c.speed,facing=c.yaw
   c.speed+=max(-9*dt,min(2.4*dt,want-c.speed));if(slow&&room<=0)c.speed=max(0,c.speed-9*dt)
   if(c.speed>.01){c.s=(c.s+c.speed*dt)%c.lane.length;c.spin+=c.speed*dt/.36;if(c.spin>1e3){c.spin-=320*PI;c.ospin-=320*PI}if(d<430||(tick+c.n)%24===0)this.place(c)}
   // The body dives under braking and leans out of a bend, on soft springs.
   if(d<150){
    const bend=wrap(c.yaw-facing)*c.speed/dt,k=1-Math.exp(-5*dt)
    c.dive+=(max(-.05,min(.03,(c.speed-was)/dt*.005))-c.dive)*k;c.lean+=(max(-.05,min(.05,bend*.007))-c.lean)*k
    // Brake lights follow the driver's right foot.
    c.slow=(was-c.speed)/dt>1.2||c.speed<.3?.35:max(0,c.slow-dt)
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
 crash(c,fx,fz){const b=c.slot.b;c.was??={p:new T.Vector3(),q:new T.Quaternion()};c.was.p.copy(b.translation());c.was.q.copy(b.rotation());b.setBodyType(R.RigidBodyType.Dynamic,true);b.setLinvel({x:fx*c.speed,y:0,z:fz*c.speed},true);b.setAngvel({x:0,y:0,z:0},true);c.loose=.001;c.speed=0}
 // A struck car rides on four springs with its brakes on until it has slid to rest,
 // and rejoins its lane once the player has left.
 drift(c,p,dt){
  const t=c.slot.b.translation(),r=c.slot.b.rotation();c.was.p.copy(t);c.was.q.copy(r);c.loose+=dt;this.stand(c,dt)
  c.x=t.x;c.z=t.z;c.yaw=atan2(2*(r.w*r.y+r.x*r.z),1-2*(r.y*r.y+r.z*r.z))
  if(hypot(p.x-t.x,p.z-t.z)>130||t.y<-4){this.free(c);this.place(c);this.keep(c)}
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
 // Hands every vehicle in sight to the crowd, which draws them. k: how far the frame is
 // between the last two steps.
 draw(crowd,eye,camera,k=1){
  if(this.away)return
  for(const c of this.cars){
   const d=hypot(c.x-eye.x,c.z-eye.z);if(d>NEAR)continue
   // A vehicle that queues up behind the player must not stand in front of the camera.
   if(camera&&d<16&&blocks(c,camera.position,eye))continue
   if(c.loose){const b=c.slot.b,h=.34+(c.v.H-.34)/2;spin.copy(c.was.q).slerp(whole.copy(b.rotation()),k);spot.set(0,-h,0).applyQuaternion(spin).add(shift.copy(c.was.p).lerp(b.translation(),k))}
   else{
    spot.set(c.ox+(c.x-c.ox)*k,c.oy+(c.y-c.oy)*k+.01,c.oz+(c.z-c.oz)*k)
    euler.set(c.olean+(c.lean-c.olean)*k,c.oyaw+wrap(c.yaw-c.oyaw)*k,c.otilt+(c.tilt+c.dive-c.otilt)*k);spin.setFromEuler(euler)
   }
   state.plate=c.n;state.spin=c.ospin+(c.spin-c.ospin)*k;state.steer=c.osteer+(c.steer-c.osteer)*k;state.brake=c.loose||c.slow>0?1:0;crowd.put(c.v.id,spot.x,spot.y,spot.z,spin,c.colour,state)
  }
 }
}
const spot=new T.Vector3(),shift=new T.Vector3(),whole=new T.Quaternion(),state={}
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
