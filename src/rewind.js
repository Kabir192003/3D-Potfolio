// Takes the drive back a few seconds after a mistake. The last moments of the
// car, the drivetrain and the race are kept ten times a second.
import * as T from 'three'
const HZ=15,KEEP=HZ*14,{min,max,floor}=Math
export class Rewind{
 constructor(motor,race){this.motor=motor;this.race=race;this.list=[];this.wait=0;this.at=null}
 clear(){this.list.length=0;this.at=null}
 get ready(){return this.list.length>HZ*.8}
 record(dt){
  this.wait-=dt;if(this.wait>0)return;this.wait=1/HZ
  const m=this.motor,b=m.body,d=m.drive,c=v=>({x:v.x,y:v.y,z:v.z})
  if(m.stuck)return
  this.list.push({p:c(b.translation()),q:{...c(b.rotation()),w:b.rotation().w},v:c(b.linvel()),a:c(b.angvel()),wheel:[...d.wheel],gear:d.gear,rpm:d.rpm,steer:m.steer,heights:[...m.heights],spins:[...m.spins],race:this.race.active?this.race.snapshot():null})
  if(this.list.length>KEEP)this.list.shift()
 }
 // Plays backwards three times as fast as it happened, while the button is held.
 start(){if(!this.ready||this.at!=null)return false;this.at=this.list.length-1;this.from=this.at;return true}
 play(dt){
  this.at=max(0,this.at-dt*HZ*2.6);const i=floor(this.at),f=this.at-i,a=this.list[i],b=this.list[min(i+1,this.list.length-1)],m=this.motor,L=T.MathUtils.lerp
  m.body.setTranslation({x:L(a.p.x,b.p.x,f),y:L(a.p.y,b.p.y,f),z:L(a.p.z,b.p.z,f)},true)
  m.body.setRotation(new T.Quaternion().copy(a.q).slerp(new T.Quaternion().copy(b.q),f),true)
  m.heights=[...a.heights];m.spins=a.spins.map((s,k)=>L(s,b.spins[k],f));m.steer=a.steer;m.remember()
  if(a.race&&this.race.active)this.race.restore(a.race)
  return this.at>0
 }
 stop(){
  if(this.at==null)return
  const s=this.list[floor(this.at)],m=this.motor,d=m.drive;this.list.length=floor(this.at)+1;this.at=null
  m.grid.sync(s.p.x,s.p.z);m.world.updateSceneQueries()
  m.body.setTranslation(s.p,true);m.body.setRotation(s.q,true);m.body.setLinvel(s.v,true);m.body.setAngvel(s.a,true)
  d.reset();d.wheel=[...s.wheel];d.gear=s.gear;d.rpm=s.rpm;m.steer=s.steer;m.upset=0;m.bonk=0;m.lastSpeed=m.speed
  if(s.race&&this.race.active)this.race.restore(s.race);m.remember()
 }
}
