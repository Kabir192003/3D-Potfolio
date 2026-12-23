// Skill chains. Drifting, jumping, close passes and clean speed add to a chain
// that multiplies as it grows. Drive cleanly for a moment to bank it, crash and it is gone.
const {abs,min,max,hypot,floor,atan2,PI}=Math
export const HOLD=2.6,TOP=6
export class Skills{
 constructor(){this.reset();this.best=0}
 reset(){this.score=0;this.count=0;this.idle=0;this.slide=null;this.air=0;this.wasGround=true;this.fast=0;this.flash=null;this.cool={};this.live=null}
 get chain(){return min(TOP,1+floor(this.count/3))}
 add(name,points){
  this.score+=points;this.count++;this.idle=0;this.onSkill?.(name,points,this.chain)
 }
 lose(){if(this.score>0)this.onLost?.(this.score*this.chain);this.reset()}
 bank(){const total=floor(this.score*this.chain);this.reset();if(total){this.best=max(this.best,total);this.onBank?.(total)}}
 // One physics tick. cars: other vehicles near by as {x,z,v,key,rival}.
 step(m,dt,cars=[]){
  const v=abs(m.speed),p=m.body.translation()
  if(m.stuck||m.water&&v<1){if(this.score)this.bank();return}
  if(m.bonk>3.4){this.lose();this.cool.crash=1;return}
  for(const k in this.cool)if((this.cool[k]-=dt)<=0)delete this.cool[k]
  // Power slides, graded by how long and how far sideways.
  const angle=v>5?abs(atan2(m.slip,max(1,abs(m.speed))))*180/PI:0
  this.live=null
  if(m.ground&&angle>9&&hypot(m.speed,m.slip)>7.5){
   const s=this.slide??={t:0,score:0,peak:0};s.t+=dt;s.peak=max(s.peak,angle);s.score+=dt*min(45,angle)*min(45,v)*.42;s.off=0;this.idle=0
   if(s.t>.35)this.live=['Drift',floor(s.score)]
  }else if(this.slide){
   const s=this.slide;s.off=(s.off||0)+dt
   if(s.off>.3){if(s.t>.45&&s.score>40)this.add(s.score>900?'Ultimate drift':s.score>380?'Great drift':'Drift',floor(s.score));this.slide=null}
  }
  // Air time.
  if(!m.ground)this.air+=dt
  else{if(this.air>.42&&v>6)this.add(this.air>1.3?'Huge air':this.air>.8?'Big air':'Air',floor(this.air*220));this.air=0}
  // Holding a high speed.
  if(m.ground&&v>38){this.fast+=dt;if(this.fast>2.4){this.add(v>62?'Ultimate speed':v>50?'Great speed':'Speed',floor(v*2.4));this.fast=0}}else this.fast=0
  // Threading past other cars.
  for(const c of cars){
   const d=hypot(c.x-p.x,c.z-p.z),k='n'+c.key
   if(d<3.1&&v>13&&abs(v-(c.v||0))>6&&!this.cool[k]){this.cool[k]=4;this.pass=(this.pass||0);this.add(c.rival?'Close pass':'Near miss',d<2.6?160:100)}
   if(c.rival&&c.ahead>4&&c.ahead<16&&c.across<1.3&&v>24){this.draft=(this.draft||0)+dt;if(this.draft>1.6){this.draft=0;this.add('Slipstream',90)}}
  }
  if(this.score>0||this.count){this.idle+=dt;if(this.idle>HOLD&&!this.slide)this.bank()}
 }
}
