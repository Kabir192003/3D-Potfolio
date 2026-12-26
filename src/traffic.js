// Everyday traffic in Hoshimi City, on the highway and on the country roads. Cars keep left on fixed lanes, follow the car in
// front, brake for the player and become loose bodies when somebody hits them.
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {metro,metroShore,lots,decks,lines,half,ramped,AVENUE,STREET} from './metromap.js'
import {kinds} from './crowd.js'
import {G} from './cars.js'
import {countryLanes} from './country.js'
import {roadLines,height,groundBelow} from './land.js'

const {hypot,atan2,PI,cos,sin,min,max,abs,floor,round,sqrt}=Math,wrap=a=>atan2(sin(a),cos(a))
let seed=4711
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
const STEP=1.5,NEAR=430,POOL=10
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
 if(l.open)return onward(l,s,o)
 const f=s/STEP,i=floor(f),k=f-i,m=1-k,n=l.n,p=l.pts,a=((i-1)%n+n)%n*F,b=(i%n+n)%n*F,c=((i+1)%n+n)%n*F,d=((i+2)%n+n)%n*F
 const A=m*m*m/6,B=(3*k*k*k-6*k*k+4)/6,C=(3*m*m*m-6*m*m+4)/6,D=k*k*k/6,P=-m*m/2,Q=(3*k*k-4*k)/2,R=-(3*m*m-4*m)/2,S=k*k/2
 o.x=A*p[a]+B*p[b]+C*p[c]+D*p[d];o.z=A*p[a+1]+B*p[b+1]+C*p[c+1]+D*p[d+1];o.y=A*p[a+2]+B*p[b+2]+C*p[c+2]+D*p[d+2]
 o.tx=P*p[a]+Q*p[b]+R*p[c]+S*p[d];o.tz=P*p[a+1]+Q*p[b+1]+R*p[c+1]+S*p[d+1];return o
}
// The same on a lane with two ends, which runs on straight beyond them.
function onward(l,s,o){
 const f=max(0,min(l.n-1e-6,s/l.step)),i=floor(f),k=f-i,m=1-k,p=l.pts,over=s-f*l.step
 const at=(j,q)=>j<0?2*p[q]-p[F+q]:j>l.n?2*p[l.n*F+q]-p[(l.n-1)*F+q]:p[j*F+q]
 const A=m*m*m/6,B=(3*k*k*k-6*k*k+4)/6,C=(3*m*m*m-6*m*m+4)/6,D=k*k*k/6,P=-m*m/2,Q=(3*k*k-4*k)/2,R=-(3*m*m-4*m)/2,S=k*k/2
 const v=q=>A*at(i-1,q)+B*at(i,q)+C*at(i+1,q)+D*at(i+2,q);o.tx=P*at(i-1,0)+Q*at(i,0)+R*at(i+1,0)+S*at(i+2,0);o.tz=P*at(i-1,1)+Q*at(i,1)+R*at(i+1,1)+S*at(i+2,1)
 const w=hypot(o.tx,o.tz)||1;o.x=v(0)+o.tx/w*over;o.z=v(1)+o.tz/w*over;o.y=v(2);return o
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
 // Over the bridges the expressway becomes the highway round the coast, so its traffic never has to turn back.
 const road=roadLines.find(r=>r.highway).a,flat=s=>road.map((p,i)=>{const a=road[max(0,i-1)],b=road[min(road.length-1,i+1)],l=hypot(b.x-a.x,b.z-a.z)||1,o=(2.35+min(1,max(0,((p.half||11.4)-8.4)/2.9)))*s,x=p.x+(b.z-a.z)/l*o,z=p.z-(b.x-a.x)/l*o;return [x,z,height(x,z)]})
 // Keeping left, one side runs one way round and the other side the other way.
 const e=main.at(-1),meets=hypot(road[0].x-e.x,road[0].z-e.z)<60;for(const s of [1,-1]){const l=lane(s>0?[...side(1),...(meets?flat(1):flat(-1).reverse())]:[...side(-1),...(meets?flat(-1):flat(1).reverse())].reverse(),25);list.push(l)}
 return list
}
// Room in metres that makes a driver brake evenly to a stop, instead of late and hard.
const gently=d=>min(d,sqrt(max(0,d)*8)/.9)
// Behind a car that moves, the room it needs to stop itself counts too. Never less than none.
const behind=(d,o)=>o.loose?gently(d):min(max(0,d),sqrt(max(0,d)*7+o.speed*o.speed*.85)/.9)
// Is there space for the whole car behind this one, or will there be by the time it gets there?
const leaves=(o,from,c)=>!o||o.speed>5||o.s-o.v.L/2-from>c.v.L+3.5
const full=l=>l.cars.length*24>l.length+24
// Where country lanes cross the highway at the same level.
function crossings(lanes,mains){
 const cells=new Map(),key=(x,z)=>floor(x/8)*8192+floor(z/8)
 for(const lane of mains){lane.crosses=[];for(let i=0;i<lane.n;i++){const k=key(lane.pts[i*F],lane.pts[i*F+1]);if(!cells.has(k))cells.set(k,[]);cells.get(k).push({lane,i})}}
 for(const l of lanes){
  const near=[];for(let i=0;i<=l.n;i++){const x=l.pts[i*F],z=l.pts[i*F+1],y=l.pts[i*F+2];for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const m of cells.get(key(x+a*8,z+b*8))||[]){const p=m.lane.pts,d=hypot(p[m.i*F]-x,p[m.i*F+1]-z);if(d<3&&abs(p[m.i*F+2]-y)<3)near.push({s:i*l.step,d,...m})}}
  if(!near.length)continue
  const x={s0:min(...near.map(n=>n.s))-1,s1:max(...near.map(n=>n.s))+1,in:new Set(),main:[]}
  for(const lane of mains){const best=near.filter(n=>n.lane===lane).sort((a,b)=>a.d-b.d)[0];if(best){const m={lane,s:best.i*STEP,x};x.main.push(m);lane.crosses.push(m)}}
  l.crosses=[x]
 }
}
// Most drivers stay on the road they are on, and few turn into one that is busy: so cars never gather in one corner.
const appeal=q=>q.odds/(1+(q.into.cars.length*75/q.into.length)**2)
function pickTurn(l){let k=rnd()*l.exits.reduce((a,q)=>a+appeal(q),0);return l.exits.find(q=>(k-=appeal(q))<=0)||l.exits[0]}
function fresh(v,lane,s,n){const eager=.94+.12*rnd();return {v,lane,s,speed:lane.open?8:lane.speed,want:lane.speed*eager,eager,x:0,y:0,z:0,yaw:0,tilt:0,ox:0,oy:0,oz:0,oyaw:0,otilt:0,olean:0,ospin:0,osteer:0,slot:null,loose:0,dive:0,lean:0,spin:0,steer:0,slow:0,colour:v.colours[floor(rnd()*v.colours.length)],n}}
export class Traffic{
 constructor(motor){
  this.motor=motor;this.lanes=lanes();const {roads,turns}=countryLanes();this.roads=roads;this.turns=turns;crossings([...roads,...turns],this.lanes.filter(l=>l.speed>24))
  this.cars=[];this.pool=[];this.pos=new T.Vector3(Infinity,0,0)
  const total=kinds.reduce((a,v)=>a+v.city,0)
  const choose=short=>{for(;;){let k=rnd()*total;const v=kinds.find(v=>(k-=v.city)<=0)||kinds[0];if(!(short&&v.L>6))return v}}
  for(const l of this.lanes){
   const gap=l.speed>24?170:l.speed>14?52:58,n=max(2,floor(l.length/gap))
   for(let i=0;i<n;i++){
    // Buses need the wide turns of the shore road and the expressway.
    const car=fresh(choose(l.block),l,(i+rnd()*.5)*l.length/n,this.cars.length)
    l.cars.push(car);this.cars.push(car)
   }
   l.cars.sort((a,b)=>a.s-b.s);l.cars.forEach((c,i)=>{c.at=i})
  }
  // On country roads the cars come one by one, with long clear stretches between them.
  const rural=kinds.reduce((a,v)=>a+v.country,0)
  for(const l of roads){
   this.lanes.push(l);for(let s=15+rnd()*150;s<l.length-15;s+=70+rnd()*300){if(l.crosses?.some(x=>s>x.s0-30&&s<x.s1+8))continue;let k=rnd()*rural;const v=kinds.find(v=>(k-=v.country)<=0)||kinds[0];const car=fresh(v,l,s,this.cars.length);car.turn=pickTurn(l);l.cars.push(car);this.cars.push(car)}
   l.cars.forEach((c,i)=>{c.at=i})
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
  // At a junction the front axle is already on the next lane, or the back one still on the last.
  const l=c.lane,h=c.v.L*.3;if(l.open&&c.s+h>l.length)along(c.turn,c.s+h-l.length,nose);else along(l,c.s+h,nose);if(l.open&&c.s<h&&c.last)along(c.last,c.last.length+c.s-h,tail);else along(l,c.s-h,tail)
  const dx=nose.x-tail.x,dz=nose.z-tail.z
  c.x=(nose.x+tail.x)/2;c.z=(nose.z+tail.z)/2;c.y=(nose.y+tail.y)/2;c.yaw=atan2(-dz,dx);c.tilt=atan2(nose.y-tail.y,hypot(dx,dz)||1);c.roll=0
  // In sight it stands on the ground under its four wheels, and leans with the slope of the road.
  if(c.near){
   const u=c.v.L*.3,w=c.v.W*.42,cs=cos(c.yaw),sn=sin(c.yaw),on=(a,b)=>groundBelow(c.x+cs*a+sn*b,c.z-sn*a+cs*b,c.y+1),a=on(u,w),b=on(u,-w),d=on(-u,w),e=on(-u,-w)
   const y=(a+b+d+e)/4;if(abs(y-c.y)<.6){c.y=y;c.tilt=atan2(a+b-d-e,4*u);c.roll=atan2(b+e-a-d,4*w)}
  }
  c.steer=wrap(atan2(-nose.tz,nose.tx)-c.yaw)
 }
 // The pose before a step. Frames fall between two steps, so they show a blend of both.
 keep(c){c.ox=c.x;c.oy=c.y;c.oz=c.z;c.oyaw=c.yaw;c.otilt=c.tilt+c.dive;c.olean=c.lean+c.roll;c.ospin=c.spin;c.osteer=c.steer}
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
 // The next car ahead, and how much room there is up to it and up to a junction that is taken.
 space(c){
  const l=c.lane,left=l.length-c.s,reach=c.v.L/2;let next=l.cars[c.at+1],way=0
  if(next)way=next.s-c.s;else{const a=c.turn,b=a.into||null;if(a.cars.length){next=a.cars[0];way=left+next.s}else if(b?.cars.length){next=b.cars[0];way=left+a.length+next.s}}
  let gap=next?way-(next.v.L+c.v.L)/2:999,room=next?behind(gap-2,next):999
  // Somebody who has just turned off the same lane may still be in the way.
  if(!next||l.into||way>left)for(const q of (l.into?l.from:l).exits)if(q!==l)for(const o of q.cars)if(o!==c&&o.s<14&&(!l.into||o.s>c.s||o.s===c.s&&o.n<c.n))room=min(room,behind((l.into?-c.s:left)+o.s-(o.v.L+c.v.L)/2-2,o))
  // The highway has the right of way: wait for a gap wide enough to get across. Only the first in the queue may go, and
  // only once there is space for it on the far side: a car that claims the crossing and cannot use it stops everybody.
  for(const x of l.crosses||[])if(!x.in.has(c)){
   const to=x.s0-c.s-reach;if(to<-1||to>c.speed*c.speed/4+16)continue
   const ahead=l.cars[c.at+1],first=!ahead||ahead.s>x.s1||x.in.has(ahead)&&ahead.speed>3
   if(first&&leaves(ahead,x.s1,c)&&x.main.every(({lane,s})=>lane.cars.every(o=>{const d=(s-o.s+lane.length)%lane.length;return d>95&&d<lane.length-14})))x.in.add(c);else room=min(room,gently(to-1))
  }
  if(l.into)return [next,room,gap]
  // The same at a junction: first in the queue, and never into a road that is full.
  if(left-l.wait<c.speed*c.speed/4+14&&!c.pass&&c.at===l.cars.length-1&&!c.turn.cars.some(o=>o.speed<2)&&!full(c.turn.into)&&leaves(c.turn.into.cars[0],c.turn.into.free||0,c)){const holds=c.turn.node.holds;if(!holds.some(o=>c.turn.foes.has(o.pass)))holds.push(c),c.pass=c.turn}
  // Whoever waits for a road that stays full takes another one.
  if(!c.pass&&c.speed<.3&&c.at===l.cars.length-1&&full(c.turn.into)&&(this.tick+c.n*7)%180<8&&c.s+c.v.L*.3<l.length)c.turn=pickTurn(l)
  if(!c.pass)room=min(room,gently(left-l.wait-reach-1))
  return [next,room,gap]
 }
 // On to the next lane. The junction is free again once the whole car has left it.
 pass(c){
  const l=c.lane;for(const x of l.crosses||[])if(c.s>x.s1+c.v.L/2)x.in.delete(c)
  if(c.last?.crosses&&c.s>c.v.L/2+1)for(const x of c.last.crosses)x.in.delete(c)
  if(c.pass&&!l.into&&c.last===c.pass&&c.s>c.v.L/2+1+l.free){const h=c.pass.node.holds;h.splice(h.indexOf(c),1);c.pass=null}
  if(c.s<l.length)return
  const to=c.turn;c.s-=l.length;l.cars.pop();c.lane=to;c.last=l;to.cars.unshift(c);to.cars.forEach((o,i)=>{o.at=i});c.turn=to.into||pickTurn(to)
 }
 // A queue behind a parked player would grow for ever. Whoever has stood in it for a while, too far off to be drawn,
 // carries on from another road, also out of sight.
 elsewhere(c,p,tries=6){
  // A car of the city or the highway stays on lanes of its own kind.
  const fast=c.lane.speed>24,own=c.lane.open?this.roads:this.lanes.filter(l=>!l.open&&l.speed>24===fast)
  for(let i=0;i<tries;i++){
   const l=own[floor(rnd()*own.length)],s=20+rnd()*(l.length-40),k=round(s/(l.step||STEP))*F
   if(l.open?full(l)||l.length<120:l.cars.length*26>l.length)continue
   if(l.crosses?.some(x=>s>x.s0-40&&s<x.s1+12)||hypot(l.pts[k]-p.x,l.pts[k+1]-p.z)<NEAR+60||l.cars.some(o=>abs(o.s-s)<40))continue
   const from=c.lane;from.cars.splice(c.at,1);from.cars.forEach((o,j)=>{o.at=j});for(const q of [from,c.last])for(const x of q?.crosses||[])x.in?.delete(c)
   if(c.pass){const h=c.pass.node.holds;h.splice(h.indexOf(c),1);c.pass=null}
   c.lane=l;c.want=l.speed*c.eager;c.last=null;c.s=s;c.stood=0;l.cars.push(c);l.cars.sort((a,b)=>a.s-b.s);l.cars.forEach((o,j)=>{o.at=j});if(l.open)c.turn=pickTurn(l);c.near=false;this.place(c);this.keep(c);return true
  }
 }
 free(c){c.back=null;const s=c.slot;if(!s)return;s.b.setEnabled(false);s.car=null;c.slot=null;c.loose=0}
 middle(c){return {x:c.x,y:c.y+.34+(c.v.H-.34)/2,z:c.z}}
 // One physics step. The player is a box of 4.8 by 2.2 metres.
 step(dt){
  const p=this.motor.body.translation(),v=this.motor.body.linvel()
 // Off during races.
  if(this.off||this.none){for(const s of this.pool)if(s.car)this.free(s.car);this.away=true;return}
  this.away=false
  const wrecks=this.pool.filter(s=>s.car?.loose||s.car?.back).map(s=>s.car)
  const speed=hypot(v.x,v.z),tick=this.tick=(this.tick??0)+1,one=dt
  for(const c of this.cars){
   // Far beyond sight a car takes one long step instead of eight short ones.
   if(!c.slot&&abs(p.x-c.x)+abs(p.z-c.z)>900){if((tick+c.n)%8)continue;dt=one*8}else dt=one
   if(c.loose){this.drift(c,p,dt);continue}
   if(c.back){this.rejoin(c,p,dt);continue}
   this.keep(c)
   c.stood=c.speed<.3?(c.stood||0)+dt:0;if(c.stood>50&&c.lane.open&&!c.lane.into&&hypot(p.x-c.x,p.z-c.z)>NEAR+20)this.elsewhere(c,p)
   const dx=p.x-c.x,dz=p.z-c.z,d=hypot(dx,dz),fx=cos(c.yaw),fz=-sin(c.yaw)
   // Keep a gap to the next car in the lane, and to the player when in the way.
   const list=c.lane.cars,open=c.lane.open;let next=list[(c.at+1)%list.length],room,gap=999
   if(open)[next,room,gap]=this.space(c);else if(list.length>1){gap=(next.s-c.s+c.lane.length)%c.lane.length-(next.v.L+c.v.L)/2;room=behind(gap-2,next)}
   // On the highway drivers brake for a car that is still crossing.
   if(!open&&c.lane.crosses)for(const {s,x} of c.lane.crosses)if(x.in.size){const to=(s-c.s+c.lane.length)%c.lane.length;if(to<140&&to>c.v.L/2+2)room=min(room,gently(to-c.v.L/2-7))}
   if(next?.loose||next?.back)room=min(room,hypot(next.x-c.x,next.z-c.z)>14?99:0)
   if(d<34&&abs(p.y-c.y)<3.5){const ahead=dx*fx+dz*fz,across=abs(dx*fz-dz*fx);if(ahead>0&&across<2.5)room=min(room,gently(ahead-c.v.L/2-4.4))}
   // Drivers stop for a crash on the road, and one who can't becomes part of it.
   let hit=false
   if(d<150)for(const w of wrecks){
    const x=w.x-c.x,z=w.z-c.z,ahead=x*fx+z*fz,across=abs(x*fz-z*fx);if(ahead<0||ahead>70||abs(w.y-c.y)>3)continue
    const turned=abs(sin(w.yaw-c.yaw)),long=w.v.L/2*(1-turned)+w.v.W/2*turned,wide=w.v.W/2*(1-turned)+w.v.L/2*turned,gap=ahead-c.v.L/2-long
    if(across<c.v.W/2+wide+.25){room=min(room,gently(gap-1.2));if(gap<.25+c.speed*dt*3&&c.speed>.4)hit=true}
   }
   const unit=c.lane.step||STEP,wrap_=c.lane.n+(open?1:0),q=floor(c.s/unit),e=c.s/unit-q,bend=c.lane.pts;let ease=bend[q%wrap_*F+3]*(1-e)+bend[(q+1)%wrap_*F+3]*e
   // Slow down in time for the curve through the next junction.
   if(open)ease=min(ease,sqrt(c.turn.pts[3]**2+3.8*(c.lane.length-c.s)))
   const want=min(open?ease*c.eager:c.want*ease/c.lane.speed,max(0,room)*.9),slow=want<c.speed
   const was=c.speed,facing=c.yaw
   c.speed+=max(-9*dt,min(2.4*dt,want-c.speed));if(slow&&room<=0)c.speed=max(0,c.speed-9*dt)
   // Whatever happens, nobody drives into the car ahead.
   if(c.speed*dt>gap-.6)c.speed=max(0,(gap-.6)/dt)
   const near=d<150,came=near!==!!c.near;c.near=near
   if(came)this.place(c)
   if(c.speed>.01){c.s+=c.speed*dt;if(open)this.pass(c);else c.s%=c.lane.length;c.spin+=c.speed*dt/.36;if(c.spin>1e3){c.spin-=320*PI;c.ospin-=320*PI}if(d<430||(tick+c.n)%24===0)this.place(c)}
   // Brake lights follow the driver's right foot, as far off as a car can be seen: on for a real brake, held until it
   // stops slowing down, never in short flashes. slow runs down after the last push; wish has to build up first.
   if(d<440){
    const slowing=(was-c.speed)/dt;c.wish=slowing>1.4?(c.wish||0)+dt:max(0,(c.wish||0)-dt)
    c.slow=c.speed<.3||c.wish>.12||c.slow>0&&slowing>.3?.8:max(0,c.slow-dt)
   }
   // The body dives under braking and leans out of a bend, on soft springs.
   if(d<150){
    const bend=wrap(c.yaw-facing)*c.speed/dt,k=1-Math.exp(-5*dt)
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
 crash(c,fx,fz){const b=c.slot.b;c.was??={p:new T.Vector3(),q:new T.Quaternion()};c.was.p.copy(b.translation());c.was.q.copy(b.rotation());b.setBodyType(R.RigidBodyType.Dynamic,true);b.setLinvel({x:fx*c.speed,y:0,z:fz*c.speed},true);b.setAngvel({x:0,y:0,z:0},true);c.loose=.001;c.speed=0}
 // A struck car rides on four springs with its brakes on until it has slid to rest,
 // and is back in its lane within 15 seconds, or as soon as the player has left.
 drift(c,p,dt){
  const t=c.slot.b.translation(),r=c.slot.b.rotation();c.was.p.copy(t);c.was.q.copy(r);c.loose+=dt;this.stand(c,dt)
  c.x=t.x;c.z=t.z;c.yaw=atan2(2*(r.w*r.y+r.x*r.z),1-2*(r.y*r.y+r.z*r.z))
  const d=hypot(p.x-t.x,p.z-t.z)
  if(d>130||t.y<-4){this.free(c);this.place(c);this.keep(c);return}
  const v=c.slot.b.linvel();if(c.loose<6||c.loose<11&&hypot(v.x,v.z)>.4)return
  // It drives back into its lane at the nearest free place, once nobody stands there. When that takes too long it
  // carries on somewhere out of sight, so that no wreck ever closes a road.
  const at=this.berth(c,p);if(at!==null)this.steer(c,at);else if(c.loose>13&&this.elsewhere(c,p,60))this.free(c)
 }
 // The nearest place in the lane, between the cars ahead and behind, or null while someone is in the way.
 berth(c,p){
  const l=c.lane,list=l.cars,open=l.open,try_={v:c.v,lane:l,turn:c.turn,last:c.last,near:true},room=o=>(o.v.L+c.v.L)/2+1.5
  const ahead=list[open?c.at+1:(c.at+1)%list.length],rear=list[open?c.at-1:(c.at+list.length-1)%list.length]
  let best=null,least=1e9
  for(let k=-16;k<=16;k+=2){
   const s=c.s+k;if(open?s<1||s>l.length-1:s<0||s>=l.length)continue
   if(ahead&&ahead!==c&&(open?ahead.s-s:(ahead.s-s+l.length)%l.length)<room(ahead))continue
   if(rear&&rear!==c&&(open?s-rear.s:(s-rear.s+l.length)%l.length)<room(rear))continue
   if(l.crosses?.some(x=>open?s>x.s0-4&&s<x.s1+4&&!x.in.has(c):false))continue
   try_.s=s;this.place(try_);const d=hypot(try_.x-c.x,try_.z-c.z);if(d<least){least=d;best={s,x:try_.x,z:try_.z,y:try_.y}}
  }
  if(!best||hypot(best.x-p.x,best.z-p.z)<c.v.L/2+4.2)return null
  for(const o of this.cars)if(o!==c&&abs(o.x-best.x)+abs(o.z-best.z)<12&&abs(o.y-best.y)<3&&hypot(o.x-best.x,o.z-best.z)<(o.v.L+c.v.L)/2+.6&&(o.loose||o.lane!==c.lane&&abs(sin(o.yaw-c.yaw))>.4))return null
  return best.s
 }
 steer(c,s){
  const b=c.slot.b,h=.34+(c.v.H-.34)/2,q=new T.Quaternion().copy(b.rotation()),up=new T.Vector3(0,-h,0).applyQuaternion(q)
  c.s=s;c.loose=0;c.speed=0;c.stood=0;b.setBodyType(R.RigidBodyType.KinematicPositionBased,true)
  c.back={k:0,q,p:up.add(b.translation())};c.near=true;this.place(c);c.back.time=max(1.6,min(3.2,hypot(c.x-c.back.p.x,c.z-c.back.p.z)/3.5))
  this.rejoin(c,{x:1e9,z:0},0);this.keep(c)
 }
 // The way back from where it came to rest. It waits while the player is in the way, and drives on when it is there.
 rejoin(c,p,dt){
  const w=c.back;this.keep(c);if(!c.slot){c.back=null;this.place(c);this.keep(c);return}
  this.place(c);const X=c.x,Y=c.y,Z=c.z;let t=(w.wait||0)
  if(hypot(p.x-(w.p.x+(X-w.p.x)*w.k),p.z-(w.p.z+(Z-w.p.z)*w.k))<c.v.L/2+2.6&&t<5)w.wait=t+dt;else w.k=min(1,w.k+dt/w.time)
  const k=w.k*w.k*(3-2*w.k);spin.copy(w.q).slerp(whole.copy(turn(c)),k);euler.setFromQuaternion(spin,'YXZ')
  c.x=w.p.x+(X-w.p.x)*k;c.z=w.p.z+(Z-w.p.z)*k;c.y=w.p.y+(Y-w.p.y)*k;c.yaw=euler.y;c.tilt=euler.z;c.roll=euler.x;c.dive=c.lean=0;c.slow=k<.9?.3:0
  c.slot.b.setNextKinematicTranslation(this.middle(c));c.slot.b.setNextKinematicRotation(turn(c))
  if(w.k>=1)c.back=null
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
    euler.set(c.olean+(c.lean+c.roll-c.olean)*k,c.oyaw+wrap(c.yaw-c.oyaw)*k,c.otilt+(c.tilt+c.dive-c.otilt)*k);spin.setFromEuler(euler)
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
function turn(c){euler.set((c.lean||0)+(c.roll||0),c.yaw,c.tilt+(c.dive||0));return spin.setFromEuler(euler)}
