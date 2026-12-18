// Skill awards are evaluated on fixed physics ticks, never on render frames.
const key='coastal.driver.v1'
export const threshold=level=>50*(level-1)*(level+2)
export class Career{
 constructor(){
  this.xp=0;this.metres=0;this.challenges=new Set()
  try{
   const d=JSON.parse(localStorage.getItem(key))
   if(Number.isSafeInteger(d?.xp)&&d.xp>=0)this.xp=d.xp
   if(Number.isFinite(d?.metres)&&d.metres>=0)this.metres=d.metres
   if(Array.isArray(d?.challenges))this.challenges=new Set(d.challenges)
  }catch{}
  this.level=1
  while(this.level<1000&&this.xp>=threshold(this.level+1))this.level++
  this.reset()
 }
 reset(){
  this.air=0;this.slide=0;this.clean=0;this.wasGround=false;this.cooldown=0
 }
 save(){
  try{localStorage.setItem(key,JSON.stringify({xp:this.xp,metres:this.metres,challenges:[...this.challenges]}))}catch{}
 }
 award(name,points,id){
  if(id&&this.challenges.has(id))return
  if(id)this.challenges.add(id)
  const before=this.level
  this.xp+=points
  while(this.level<1000&&this.xp>=threshold(this.level+1))this.level++
  this.save()
  this.onAward?.(name,points,this.level>before)
 }
 step(m,dt){
  this.cooldown=Math.max(0,this.cooldown-dt)
  const speed=m.speed
  if(m.stuck||m.water||m.bonk>3){this.reset();return}
  if(!m.ground){
   if(this.wasGround)this.air+=dt
   return
  }
  if(this.air>.44&&speed>7)this.award('Clean landing',Math.min(70,Math.floor(35*this.air)))
  this.air=0;this.wasGround=true
  if(speed>4){
   const prev=this.metres
   this.metres+=speed*dt
   if(Math.floor(this.metres/500)>Math.floor(prev/500))this.award('Distance · 500 m',35)
  }
  this.slide=speed>7&&Math.abs(m.slip)>3.6&&Math.abs(m.turn)>.23?this.slide+dt:0
  if(this.slide>=.48&&this.cooldown===0){
   this.award('Power slide',25);this.cooldown=3;this.slide=0
  }
  this.clean=speed>24&&Math.abs(m.slip)<4?this.clean+speed*dt:0
  if(this.clean>=110){this.award('Clean sprint',40);this.clean=0}
 }
}
