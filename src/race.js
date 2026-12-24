// Racing against other drivers. Rivals follow the racing line with the same
// tyres, brakes and engine figures as the car they are matched to. Close to the
// player they are solid bodies, so they can be leaned on and pushed wide.
import R from '@dimforge/rapier3d-compat'
import {races,track,kinds} from './series.js'
import {pace,locate,thrust,GAP} from './raceline.js'
import {cars,surfaces,G} from './cars.js'
import {groundBelow} from './land.js'
const {hypot,min,max,abs,sign,floor,atan2,cos,sin,exp,PI}=Math,clamp=(v,a,b)=>min(b,max(a,v)),UNIT=86/2650
export const levels=[['Relaxed',.8,.7],['Balanced',.88,1],['Quick',.945,1.25],['Expert',1,1.6]]
const names=['Aiko','Mateo','Priya','Jonas','Zanele','Luca','Freya','Omar','Mei','Tomas','Ines','Kofi','Hana','Elias','Noor','Rafa']
export const paints=[0x1c6dd0,0xf2b90f,0x0f8a4b,0xf1f1ee,0x16181c,0x8f2fd0,0xe86a12,0x35b5c9,0xc2185b,0x7a8794]
const ROW=8.5,moves=['x','y','z','pitch','roll','steer','spin']
class Rival{
 constructor(race,n,slot){
  this.race=race;this.n=n;this.name=race.cast[n];this.colour=paints[(n*3+race.seed)%paints.length];this.id=race.models[n%race.models.length]
  // A spread of drivers: the front of the grid is a touch quicker.
  this.skill=race.skill*(1.012-.012*n/max(1,race.count-1)*2+(((n*7+race.seed)%5)-2)*.004)
  this.pose={x:0,y:0,z:0,yaw:0,pitch:0,roll:0,steer:0,spin:0,brake:false};this.old={...this.pose};this.shown={...this.pose};this.vx=this.vz=this.vy=this.turning=0;this.lap=0;this.lane=0;this.v=0;this.slot=slot;this.done=0;this.stuck=0;this.gapT=0
  this.place(race.gridAt(slot))
 }
 place({x,z,yaw,i,side}){
  const p=this.pose;p.x=x;p.z=z;p.yaw=yaw;this.i=i;this.side=side;this.s=i*this.race.track.step;this.lane=side
  p.y=groundBelow(x,z,(this.race.track.mid[i].y??999)+1);this.vx=this.vz=this.vy=this.turning=0;this.v=0;this.lap=this.s>this.race.track.length*.8&&this.race.track.closed?-1:0
  if(this.body){this.body.setTranslation({x,y:p.y+this.mid,z},true);this.body.setLinvel({x:0,y:0,z:0},true)}
  Object.assign(this.old,p)
 }
 // The pose for a frame that falls between the last two steps.
 view(k){const a=this.old,b=this.pose,o=this.shown;for(const n of moves)o[n]=a[n]+(b[n]-a[n])*k;o.yaw=a.yaw+atan2(sin(b.yaw-a.yaw),cos(b.yaw-a.yaw))*k;o.brake=b.brake;return o}
 get mid(){return .75}
 // Solid only near the player. The box stays level and follows the road by itself,
 // so it passes over the ground: on a slope its nose would dig in.
 solid(on,dt=0){
  const {world}=this.race.motor,c=cars[this.id],[L,W,H]=c.size
  if(on&&!this.body){
   // The step that follows reads its place from the body, so it starts one step ahead.
   const b=this.body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(this.pose.x+this.vx*dt,this.pose.y+this.mid,this.pose.z+this.vz*dt).setGravityScale(0).setAngularDamping(1.5).setCanSleep(false))
   b.setEnabledRotations(false,true,false,true)
   world.createCollider(R.ColliderDesc.roundCuboid(L/2-.14,H*.3-.1,W/2-.12,.1).setMass(c.mass*UNIT).setFriction(.18).setRestitution(.1).setCollisionGroups(0x0002fffe),b)
   b.setRotation({x:0,y:sin(this.pose.yaw/2),z:0,w:cos(this.pose.yaw/2)},true);b.setLinvel({x:this.vx,y:0,z:this.vz},true)
  }else if(!on&&this.body){world.removeRigidBody(this.body);this.body=null}
 }
 step(dt,go){
  const {race,pose:p}=this,{track:t}=race,{mid,line,step,wrap,count,closed}=t
  Object.assign(this.old,p)
  if(this.body){const a=this.body.translation(),v=this.body.linvel(),q=this.body.rotation();p.x=a.x;p.z=a.z;this.vx=v.x;this.vz=v.z;p.yaw=2*atan2(q.y,q.w)}
  const at=locate(t,p.x,p.z,this.i,14);
  if(closed&&this.i>count*.75&&at.i<count*.25)this.lap++
  else if(closed&&this.i<count*.25&&at.i>count*.75)this.lap--
  this.i=at.i;this.side=at.side;this.s=at.s;const m=mid[at.i],half=m.half
  const v=this.v=this.vx*m.tx+this.vz*m.tz,kind=surfaces[m.kind]
  // Look ahead for the line, further at speed.
  // The aim slides along the line: from point to point it would jerk the wheel.
  const ahead=4+max(0,v)*.42,aim=(at.s+ahead)/step,j=wrap(floor(aim)),j1=wrap(floor(aim)+1),f=aim-floor(aim),limit=race.pace.limit[wrap(at.i+1)]
  // Rivals close to the player drive at the player's rhythm, a little more so on easier levels.
  const gap=(race.progress(this)-race.player.progress),pull=1-clamp(gap/260,-1,1)*(gap>0?.055:.035)*(race.level<3?1:.5)
  let want=limit*this.skill*pull,push=0
  if(!go||this.done&&!closed&&at.i>count-12)want=0
  else if(this.done)want*=.72
  // Traffic on the track: go round when there is room, otherwise wait.
  let side=(t.off[j]+(t.off[j1]-t.off[j])*f)*clamp((this.lap*t.length+this.s-t.gridS-25)/50,0,1)+(1-clamp((this.lap*t.length+this.s-t.gridS-25)/50,0,1))*this.lane
  const edge=max(.3,half-1.05)
  for(const o of race.bodies){
   if(o===this)continue
   let ds=o.s-this.s;if(closed)ds-=Math.round(ds/t.length)*t.length
   const dl=o.side-this.side
   if(ds>0&&ds<8+max(0,v-o.v)*1.5&&abs(o.side-side)<2.35&&v>o.v-1.5){
    const left=o.side-2.45,right=o.side+2.45,a=left>-edge,b=right<edge
    if(a||b)side=a&&(!b||abs(left-this.side)<abs(right-this.side))?left:right
    if(ds<6+max(0,v-o.v)*.55&&abs(dl)<2)want=min(want,max(0,ds<5?o.v*.86-1.5:o.v-.6))
   }else if(abs(ds)<5&&abs(dl)<2.5)push+=(dl>0?-1:1)*(2.5-abs(dl))
  }
  side=clamp(side+push*.8,-edge,edge)
  const g=mid[j],h=mid[j1],tx=g.x+(h.x-g.x)*f-(g.tz+(h.tz-g.tz)*f)*side-p.x,tz=g.z+(h.z-g.z)*f+(g.tx+(h.tx-g.tx)*f)*side-p.z,tl=hypot(tx,tz)||1
  // Speed along the way to the aim point, held back by grip.
  const speed=hypot(this.vx,this.vz),power=thrust(race.pace.tables[m.kind],speed)*(.82+.18*this.skill)*(race.boost??1),grip=race.pace.brake[at.i]*1.06
  let a=clamp((want-speed)*5,-grip,power);if(!go)a=-speed*4
  p.brake=a<-2.2||!go
  const next=max(0,speed+a*dt),dirx=tx/tl,dirz=tz/tl
  let dx=dirx*next-this.vx,dz=dirz*next-this.vz,need=hypot(dx,dz);const cap=(grip*1.7+3)*dt*(this.hit>0?.45:1);if(need>cap){dx*=cap/need;dz*=cap/need}
  if(this.hit>0)this.hit-=dt
  this.vx+=dx;this.vz+=dz
  const heading=speed>.6?atan2(-this.vz,this.vx):p.yaw,turn=atan2(sin(heading-p.yaw),cos(heading-p.yaw))
  // A car has weight: it takes a moment to start and to stop turning, and it can not turn on the spot.
  const tight=min(3.4,.2+speed*.25)
  this.turning+=(clamp(turn*9,-tight,tight)-this.turning)*(1-exp(-24*dt))
  const ground=groundBelow(p.x,p.z,(m.y??999)+1)
  if(this.body){
   const b=this.body,y=b.translation().y;b.setLinvel({x:this.vx,y:clamp((ground+this.mid-y)*14,-9,9),z:this.vz},true);b.setAngvel({x:0,y:this.turning,z:0},true);p.y=y-this.mid
  }else{p.x+=this.vx*dt;p.z+=this.vz*dt;p.yaw+=this.turning*dt;p.y+=(ground-p.y)*(1-exp(-16*dt))}
  // Body movement on the springs, for the eye.
  const c=cos(p.yaw),s=-sin(p.yaw),fy=groundBelow(p.x+c*1.4,p.z+s*1.4,p.y+1),by=groundBelow(p.x-c*1.4,p.z-s*1.4,p.y+1),ly=groundBelow(p.x-s*.8,p.z+c*.8,p.y+1),ry=groundBelow(p.x+s*.8,p.z-c*.8,p.y+1)
  const lat=(turn/max(dt,.001)*.0+t.bend[at.i]*speed*speed)/G
  p.pitch+=(clamp(atan2(fy-by,2.8),-.5,.5)+clamp(a/G,-1,1)*.026-p.pitch)*(1-exp(-10*dt));p.roll+=(clamp(atan2(ly-ry,1.6),-.3,.3)+clamp(lat,-1.1,1.1)*.045-p.roll)*(1-exp(-8*dt))
  p.steer+=(clamp(atan2(tx*-s*-1+tz*c,tx*c+tz*s),-.5,.5)-p.steer)*(1-exp(-10*dt));p.spin-=speed*dt/cars[this.id].tyre
  // Left behind or knocked far off: put back on the road out of sight.
  this.stuck=go&&!this.done&&(at.off>13||speed<1.2)?this.stuck+dt:0
  if(this.stuck>3.5&&hypot(p.x-race.player.x,p.z-race.player.z)>45||this.stuck>9){const i=at.i;this.place({x:mid[i].x,z:mid[i].z,yaw:atan2(-mid[i].tz,mid[i].tx),i,side:0});this.v=8;this.vx=mid[i].tx*8;this.vz=mid[i].tz*8;this.stuck=0;this.lap=max(this.lap,floor(this.lap))}
 }
}
export class Race{
 constructor(motor){this.motor=motor;this.event=null;this.rivals=[];this.bodies=[]}
 get active(){return !!this.event}
 // Two by two, set back from the line. Drag cars stand side by side.
 gridAt(k){
  const t=this.track,e=this.event
  let i,side
  if(e.kind==='drag'){i=Math.round((40-3)/t.step);side=[-1.9,-5.7,1.9,5.7][k]}
  else if(t.closed){i=t.wrap(-3-Math.round((floor(k/2)*ROW+(k%2)*ROW/2)/t.step));side=(k%2?1:-1)*min(1.75,t.mid[i].half-1.3)}
  else{const back=floor((this.count)/2);i=clamp(Math.round(((back-floor(k/2))*ROW+(1-k%2)*ROW/2+4)/t.step),1,t.count-2);side=(k%2?1:-1)*min(1.75,t.mid[i].half-1.3)}
  const m=t.mid[i];return {x:m.x-m.tz*side,z:m.z+m.tx*side,yaw:atan2(-m.tz,m.tx),i,side,name:e.name}
 }
 start(id,spec,level=1,car='highland',models=['highland'],seed=Date.now()%997){
  this.stop()
  const e=this.event=races.find(r=>r.id===id);this.track=track(id);this.level=level;this.skill=levels[level][1];this.spec=spec;this.seed=seed
  this.pace=pace(this.track,spec,1);this.count=(e.field??7)+1;this.models=models
  const pool=[...names];this.cast=Array.from({length:this.count},(_,i)=>pool.splice((seed*(i+3)+i*5)%pool.length,1)[0])
  this.time=0;this.countdown=e.kind==='drag'?3.6:4.2;this.running=false;this.finished=false;this.result=null
  // The player starts towards the back and has to pass.
  const slot=e.kind==='drag'?0:this.count-2
  this.grid=this.gridAt(slot);const t=this.track
  t.gridS=0
  this.player={player:true,name:'You',s:this.grid.i*t.step,i:this.grid.i,side:this.grid.side,v:0,lap:t.closed?-1:0,progress:0,x:this.grid.x,z:this.grid.z,gate:0,missed:false,done:0,wrong:0}
  this.player.progress=this.progress(this.player)
  let n=0;this.rivals=[];for(let k=0;k<this.count;k++)if(k!==slot)this.rivals.push(new Rival(this,n++,k))
  this.bodies=[this.player,...this.rivals];this.order();return this.grid
 }
 stop(){for(const r of this.rivals)r.solid(false);this.rivals=[];this.bodies=[];this.event=null;this.running=false}
 progress(q){return q.lap*this.track.length+q.s}
 get total(){const t=this.track;return t.closed?t.length*this.event.laps:t.finish}
 order(){this.standings=[...this.bodies].sort((a,b)=>(a.done||1e9)-(b.done||1e9)||this.progress(b)-this.progress(a));this.place=this.standings.indexOf(this.player)+1}
 // The next gate for the player, in world coordinates.
 get gate(){return this.gateAt(this.player.gate)}
 gateAt(number){
  const t=this.track,g=t.gates,n=g.length;if(number>=n*this.event.laps)return null
  const k=number%n,i=t.wrap(Math.round(g[k]/t.step)),m=t.mid[i]
  return {x:m.x,z:m.z,y:m.y,half:m.half,yaw:atan2(-m.tz,m.tx),last:number===n*this.event.laps-1,number:number+1,of:n*this.event.laps,i}
 }
 step(dt,pos,vel){
  if(!this.event)return
  const t=this.track,p=this.player
  if(this.countdown>0){
   const before=Math.ceil(this.countdown);this.countdown-=dt
   if(this.countdown<=0){this.running=true;this.onGo?.()}else if(Math.ceil(this.countdown)!==before&&this.countdown<3)this.onCount?.(Math.ceil(this.countdown))
  }
  if(this.running&&!this.finished)this.time+=dt;else if(this.finished)this.after=(this.after||0)+dt
  p.x=pos.x;p.z=pos.z
  const at=locate(t,pos.x,pos.z,p.i,24),m=t.mid[at.i]
  if(t.closed&&p.i>t.count*.75&&at.i<t.count*.25)p.lap++
  else if(t.closed&&p.i<t.count*.25&&at.i>t.count*.75)p.lap--
  p.i=at.i;p.s=at.s;p.side=at.side;p.off=at.off;p.v=vel.x*m.tx+vel.z*m.tz;p.progress=this.progress(p)
  p.wrong=p.v<-4&&this.running?p.wrong+dt:0
  if(this.running&&!this.finished){
   const g=this.gate,lap=floor(p.gate/t.gates.length),goal=(t.closed?lap*t.length:0)+t.gates[p.gate%t.gates.length]
   p.missed=p.progress>goal+18
   if(p.progress>=goal-1&&p.progress<goal+18&&at.off<g.half+5.5){
    p.gate++;p.missed=false
    if(g.last){p.done=this.time;this.finish()}
    else this.onGate?.(p.gate,t.closed&&p.gate%t.gates.length===0?floor(p.gate/t.gates.length)+1:0)
   }
  }
  for(const r of this.rivals){
   r.solid(hypot(r.pose.x-pos.x,r.pose.z-pos.z)<(r.body?48:38),dt)
   r.step(dt,this.running)
   if(!r.done&&this.running&&this.progress(r)>=this.total)r.done=this.time+(this.after||0)
  }
  this.order()
 }
 // Time for everybody else still on the road is estimated from their pace so far.
 finish(){
  this.finished=true;this.running=true;this.order()
  const e=this.event,place=this.place,rows=this.standings.map(q=>({name:q.name,you:!!q.player,car:q.player?null:q.id,colour:q.colour,time:q.done||this.time*this.total/max(60,this.progress(q))+.4}))
  rows.sort((a,b)=>a.time-b.time)
  const share=[1,.7,.5,.35,.25,.2,.15,.1][place-1]||.1,pay=Math.round(e.pay*share*levels[this.level][2]/50)*50
  this.result={event:e,place,of:this.count,time:this.player.done,rows,pay,xp:Math.round((place===1?350:place<=3?220:120)*(e.kind==='tour'?2:1)),level:this.level}
  this.onFinish?.(this.result)
 }
 // Back on the road, ahead of the gate that was missed.
 recover(){
  const t=this.track,p=this.player,n=t.gates.length;let i=p.i
  if(p.missed){const q=p.gate%n;i=t.wrap(Math.round(t.gates[q]/t.step)-9);p.lap=t.closed?floor(p.gate/n)-(q===n-1&&i>t.count*.75&&t.gates[q]<20?1:0):0;p.i=i;p.missed=false}
  const m=t.mid[i];return {x:m.x,z:m.z,y:m.y,yaw:atan2(-m.tz,m.tx),name:this.event.name}
 }
 snapshot(){return {time:this.time,p:{...this.player},r:this.rivals.map(r=>({pose:{...r.pose},vx:r.vx,vz:r.vz,i:r.i,s:r.s,lap:r.lap,side:r.side,v:r.v,done:r.done}))}}
 restore(q){
  this.time=q.time;Object.assign(this.player,q.p)
  this.rivals.forEach((r,k)=>{const o=q.r[k];Object.assign(r.pose,o.pose);Object.assign(r.old,o.pose);r.turning=0;Object.assign(r,{vx:o.vx,vz:o.vz,i:o.i,s:o.s,lap:o.lap,side:o.side,v:o.v,done:o.done});if(r.body){r.body.setTranslation({x:o.pose.x,y:o.pose.y+r.mid,z:o.pose.z},true);r.body.setRotation({x:0,y:sin(o.pose.yaw/2),z:0,w:cos(o.pose.yaw/2)},true);r.body.setLinvel({x:o.vx,y:0,z:o.vz},true)}})
  this.order()
 }
}
// Best result per event.
const key='coastal.races.v1'
export class RaceBook{
 constructor(){this.best={};try{const d=JSON.parse(localStorage.getItem(key));for(const r of races){const b=d?.[r.id];if(b&&Number.isInteger(b.place)&&Number.isFinite(b.time))this.best[r.id]={place:b.place,time:b.time}}}catch{}}
 record({event,place,time}){
  const b=this.best[event.id],first=!b,faster=!b||time<b.time
  this.best[event.id]={place:min(place,b?.place??99),time:min(time,b?.time??Infinity)}
  try{localStorage.setItem(key,JSON.stringify(this.best))}catch{}
  return {first,faster}
 }
 get wins(){return Object.values(this.best).filter(b=>b.place===1).length}
}
