// Everything that happens between the car and the menus: races, stunts, skill
// chains, money and the look of the car.
import {cars} from './cars.js'
import {Garage,simulate,rating} from './tuning.js'
import {Race,RaceBook,levels} from './race.js'
import {races,kinds,startOf} from './series.js'
import {Stunts,stunts,types} from './stunts.js'
import {Skills} from './skills.js'
import {Fleet} from './fleet.js'
import {DriveLine,Gates} from './driveline.js'
import {Signs} from './signs.js'
import {Sound} from './sound.js'
import {credits,stars} from './hud.js'
import {bodied} from './bodies.js'
const {hypot,min,max,round,abs,cos,sin}=Math
const key='coastal.options.v1'
export const prize=level=>5000+1000*level
export class Play{
 constructor({motor,career,hud,wardrobe,traffic,light,rich,crowd}){
  Object.assign(this,{motor,career,hud,traffic,light})
  this.garage=new Garage();this.race=new Race(motor);this.book=new RaceBook();this.stunts=new Stunts();this.skills=new Skills();this.sound=new Sound()
  this.options={level:1,line:'full',miles:false,manual:false,slim:false,light:'auto',chain:0,rumble:'1',wet:false,blur:true,fps:'auto',people:true,cars:true}
  try{const d=JSON.parse(localStorage.getItem(key))||{};if(levels[d.level])this.options.level=d.level;if(['full','braking','off'].includes(d.line))this.options.line=d.line;if(['auto','day','dusk','night'].includes(d.light))this.options.light=d.light;this.options.miles=!!d.miles;this.options.wet=!!d.wet;this.options.people=d.people!==false;this.options.cars=d.cars!==false;if(['auto','60','90','120','max'].includes(d.fps))this.options.fps=d.fps;this.options.manual=!!d.manual;this.options.slim=!!d.slim;if(['1','0.5','0'].includes(d.rumble))this.options.rumble=d.rumble;if(d.chain>0)this.options.chain=round(d.chain)}catch{}
  // The marks in the world need the full renderer.
  if(rich){this.signs=new Signs();this.fleet=new Fleet(wardrobe,crowd);this.line=new DriveLine();this.gates=new Gates()}
  this.icons=[...stunts.map(s=>({x:s.x,z:s.z,colour:types[s.type].colour})),...races.map(r=>({...startOf(r.id),colour:kinds[r.kind].colour,big:true}))]
  traffic.none=!this.options.cars
  this.near=[];this.here=null;this.held=false
  const {race,skills,sound}=this
  race.onCount=n=>{sound.count();hud.show(String(n),'',900,'count')}
  race.onGo=()=>{sound.go();hud.show('Go','',1100,'count')}
  race.onGate=(n,lap)=>{sound.gate();this.onPulse?.(.3,80);this.mark();if(lap)hud.show(lap===race.event.laps?'Final lap':'Lap '+lap,'',1700)}
  race.onFinish=r=>{sound.bank();this.onPulse?.(.6,260);this.mark();hud.show(r.place===1?'Winner':'Finished','Place '+r.place+' of '+r.of,3200);this.ending=3.3}
  skills.onSkill=(name,points)=>{hud.skill=name+' +'+points}
  skills.onLost=total=>{if(total<200)return;sound.lost();hud.endChain(total,true)}
  skills.onBank=total=>{
   if(total<100)return
   hud.endChain(total);sound.bank();if(total>this.options.chain){this.options.chain=total;this.save();if(total>3000)hud.toast('Best skill chain',total.toLocaleString('en-GB'))}
   this.pay(min(6000,round(total/8/10)*10));const xp=min(400,round(total/40));if(xp>4)career.award('Skill chain',xp)
  }
  this.stunts.onStart=s=>hud.show(s.name,types[s.type].name,1700)
  this.stunts.onFail=s=>hud.show(s.name,'Left the zone',1800)
  this.stunts.onResult=r=>{
   const u=r.stunt.type==='drift'?'':' km/h',next=r.stunt.goals[r.stars];sound.gate()
   hud.show(r.value.toLocaleString('en-GB')+u,stars(r.stars)+'<br>'+r.stunt.name+(r.best?', new best':next?', '+next.toLocaleString('en-GB')+u+' for the next star':''),3000)
   if(r.gained){this.pay(2000*r.gained);career.award('Stunt star',60*r.gained)}
  }
  this.wallet()
 }
 save(){try{localStorage.setItem(key,JSON.stringify(this.options))}catch{}}
 pay(n){if(!n)return;this.garage.earn(n);this.hud.toast('Credits','+'+credits(n));this.wallet()}
 span(){const t=l=>50*(l-1)*(l+2);return [t(this.career.level),t(this.career.level+1)]}
 wallet(){const [a,b]=this.span();this.hud.wallet(this.career.level,this.garage.credits,(this.career.xp-a)/(b-a))}
 awarded(name,points,up){
  if(up){const n=prize(this.career.level);this.garage.earn(n);this.hud.show('Level '+this.career.level,'+'+credits(n),2800);this.sound.buy()}
  else this.hud.toast(name,'+'+points+' XP')
  this.wallet()
 }
 // Rivals drive the five cars closest to yours in performance that have a body of their own. Supercars only meet supercars.
 async grid(id){
  const e=races.find(r=>r.id===id),mine=this.motor.car,rate=c=>rating(simulate(this.garage.spec(c))),near=rate(mine),fast=c=>cars[c].group==='super',others=[...bodied].filter(c=>c!==mine&&fast(c)===fast(mine)).map(c=>[c,Math.abs(rate(c)-near)]).sort((a,b)=>a[1]-b[1]).slice(0,5).map(c=>c[0]),models=others.length?[...others,mine]:[mine]
  await this.fleet?.ready(models)
  const pose=this.race.start(id,this.garage.spec(mine),this.options.level,mine,models)
  const m=this.race.track.mid[pose.i]
  this.traffic.off=true;this.skills.reset();this.stunts.on=null;this.ending=0
  if(e.light)this.light.mode=e.light
  this.gates?.setArch(this.race.track);this.mark();this.hud.last.place=null;this.hud.wait=0
  return {...pose,y:m.y}
 }
 mark(){const g=this.race.active&&!this.race.finished?this.race.gate:null;this.gates?.show(g,g&&this.race.gateAt(this.race.player.gate+1))}
 leave(){
  if(!this.race.active)return
  this.race.stop();this.traffic.off=false;this.gates?.setArch(null);this.gates?.show(null);this.line?.hide();this.fleet?.hide();this.light.mode=this.options.light;this.skills.reset();this.hud.race(this.race)
 }
 // Saves the outcome and returns what the results screen shows.
 settle(){
  const r=this.race.result,b=this.book.record(r);this.garage.earn(r.pay);this.career.award('Race',r.xp);this.leave();this.wallet();return {...r,...b}
 }
 // One physics tick, after the car has moved.
 step(dt,free){
  const {motor:m,race}=this,p=m.body.translation()
  if(race.active){race.step(dt,p,m.body.linvel());if(this.ending>0)this.ending-=dt}
  if(!race.active||race.running&&!race.finished)this.skills.step(m,dt,this.near)
  this.stunts.step(m,dt,race.active||!free)
  const v=abs(m.speed);if(m.ground&&!m.water&&v>4){const c=this.career,k=c.metres;c.metres+=v*dt;if(Math.floor(c.metres/2000)>Math.floor(k/2000))c.award('Distance',40)}
 }
 // Once a frame: nearby cars, for close passes, slipstream and the sound of the closest rivals.
 look(pos,yaw){
  const fx=cos(yaw),fz=-sin(yaw),out=[],loud=[]
  if(this.race.active)for(const r of this.race.rivals){
   const x=r.pose.x-pos.x,z=r.pose.z-pos.z,d=hypot(x,z);if(d>60)continue
   const side=-x*fz+z*fx;loud.push({id:r.id,key:r.n,d,side:side/max(4,d),v:hypot(r.vx,r.vz)})
   out.push({x:r.pose.x,z:r.pose.z,v:abs(r.v),key:'r'+r.n,rival:true,ahead:x*fx+z*fz,across:abs(side)})
  }else for(const c of this.traffic.cars)if(abs(c.x-pos.x)<30&&abs(c.z-pos.z)<30)out.push({x:c.x,z:c.z,v:c.speed,key:c.n})
  this.near=out;this.loud=loud.sort((a,b)=>a.d-b.d).slice(0,3)
 }
 // Once a frame, for the eye.
 draw(pos,t,speed,extras,night,free,part=1){
  const {race,hud}=this,on=race.active
  this.here=this.signs?.draw(pos,t,on||!free)||null
  if(on){
   this.fleet?.draw(race.rivals,pos,extras,night,part);this.line?.draw(race.track,race.pace,race.player.i,speed,race.finished?'off':this.options.line)
   if(race.running&&!race.finished){
    if(race.player.wrong>1.1&&!(this.told>t)){this.told=t+2.4;hud.show('Wrong way','Turn around',2000)}
    else if(race.player.missed&&!(this.told>t)){this.told=t+3;hud.show('Checkpoint missed',document.body.classList.contains('pad')?'Hold D-pad left to go back to it':'Press R to go back to it',2400)}
   }
  }
  hud.race(race);hud.chain(this.skills);const a=this.stunts.on;hud.stunt(a&&a.value!=null?a:null,a&&types[a.s.type])
 }
}
