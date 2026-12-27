// Keeps the rhythm of the pictures even. A rate that jumps between 60 and 120 looks worse than a steady 60, so the
// game runs on every refresh of the screen, or on every second one where the view is too heavy for that, and
// chooses how many pixels to draw so that each picture is ready in time.
const {abs,round}=Math
export class Pace{
 // sharp: every pixel comes first. The rate is halved before the picture gets any softer.
 constructor(last=4,sharp=false){Object.assign(this,{last,sharp,tier:0,every:1,refresh:0,seen:[],late:0,n:0,calm:0,wait:240,tried:0,cost:0,limit:0,free:false,due:0})}
 reset(){Object.assign(this,{tier:0,every:1,late:0,n:0,calm:0,wait:240,tried:0})}
 // Called at every refresh of the screen, with the ms since the last one. Finds how fast the screen is.
 beat(ms){
  if(ms>3&&ms<40&&this.seen.push(ms)>=90){const s=this.seen.sort((a,b)=>a-b);const r=s[9];if(!this.refresh||r<this.refresh||s[80]-r<1.2)this.refresh=r;this.seen=[]} // slower only when the beat is even: a new screen, not a heavy view
 }
 // True when this refresh is left out, to keep an even beat.
 // limit: the ms between pictures the player asked for, or 0. A rate that fits the screen gets an even beat; one that
 // does not, like 90 on a screen of 120, leaves out every few refreshes instead. free: the rate is never halved.
 skip(since,now=0){
  const r=this.refresh;if(!r)return false
  if(this.limit>r*1.08){
   const k=this.limit/r;if(abs(k-round(k))<.08)return since<r*(round(k)-.5)
   if(now<this.due-r*.5)return true
   this.due=Math.max(this.due+this.limit,now-this.limit);return false
  }
  return this.every===2&&since<r*1.5
 }
 get goal(){const r=this.refresh,k=this.limit/r;return r*(this.limit>r*1.08?abs(k-round(k))<.08?round(k):Math.ceil(k):this.every)}
 get halves(){return !this.free&&!this.limit}
 // After each picture, with the ms since the last one. shares: how much of the screen's width each step draws.
 // Returns true when something changed.
 observe(ms,shares){
  if(!this.refresh||ms<=0||ms>250)return false
  this.n++;if(ms>this.goal+this.refresh*.45)this.late++
  if(this.n<45&&this.late<4)return false
  const bad=this.late>3,clean=this.late===0;this.n=this.late=0
  if(bad){
   // The last step up was too much: wait longer before trying again.
   if(this.tried>0){this.wait=Math.min(this.wait*2,3600);this.hard=this.cost}
   this.calm=this.tried=0
   if(this.sharp&&this.halves&&this.every===1&&this.refresh<12){this.every=2;this.tier=0;return true}
   if(this.tier<this.last){this.tier++;return true}
   if(this.halves&&this.every===1&&this.refresh<12){this.every=2;this.tier=1;return true}
   return false
  }
  // The view has become much lighter since then: try again soon.
  if(this.hard&&this.cost<this.hard*.75){this.wait=240;this.hard=0}
  this.calm+=45;if(this.tried>0&&this.calm>360){this.tried=0;this.wait=Math.max(240,this.wait*.7)}
  if(!clean||this.calm<this.wait)return false
  // cost: the graphics card's own estimate, only good enough to rule out hopeless tries.
  const next=(i,goal)=>!this.cost||this.cost*(.5+.5*(shares[i]/shares[this.tier])**2)<goal*1.08
  if(this.tier>0&&next(this.tier-1,this.goal)){this.tier--;this.calm=0;this.tried=1;return true}
  const start=this.sharp?0:this.last
  if(this.tier===0&&this.every===2&&next(start,this.refresh)){this.every=1;this.tier=start;this.calm=0;this.tried=1;return true}
  return false
 }
}
// The clock of the browser trembles by a millisecond while the screen itself keeps an even beat. Moving the world by the
// even beat stops the road from trembling along; what the two differ by is made up over the next pictures.
export class Steady{
 constructor(){this.even=0;this.debt=0}
 step(ms){
  let use=ms;if(abs(ms-this.even)<2.5){this.even+=(ms-this.even)*.05;use=this.even}else this.even=ms
  this.debt+=ms-use;const pay=this.debt*.05;this.debt-=pay;return use+pay
 }
}
// How long the graphics card works on a picture. Its steps overlap, so the sum is scaled to what a picture really takes.
export class Meter{
 constructor(gl){this.gl=gl;this.x=gl.getExtension('EXT_disjoint_timer_query_webgl2');this.open=[];this.got=[];this.ms=0;this.k=0}
 begin(){if(!this.x||this.k++%6||this.open.length>4)return;const q=this.gl.createQuery();this.gl.beginQuery(this.x.TIME_ELAPSED_EXT,q);this.on=q}
 end(){
  const {gl,x,open,got}=this;if(this.on){gl.endQuery(x.TIME_ELAPSED_EXT);open.push(this.on);this.on=null}
  while(open.length&&gl.getQueryParameter(open[0],gl.QUERY_RESULT_AVAILABLE)){const q=open.shift();got.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1.78e6);gl.deleteQuery(q)}
  if(got.length>=9){this.ms=got.sort((a,b)=>a-b)[4];got.length=0}
 }
}
// Graphics that look after themselves: from the lightest picture to the fullest. A level has steps of its own, and
// only when those are used up and the rate still falls short does the next lighter level take over.
export const LADDER=['low','adaptive','rapid','max']
const store='coastal.auto.v1'
export class Auto{
 constructor(memory=globalThis.localStorage){this.memory=memory;this.on=false;this.at='adaptive';this.best='adaptive';this.known=false;this.clear()}
 clear(){Object.assign(this,{n:0,late:0,bad:0,calm:0,falls:0})}
 // What was measured before counts again for the same window and the same rate.
 recall(key){this.key=key;this.clear();try{const d=JSON.parse(this.memory.getItem(store));this.known=d?.key===key&&LADDER.includes(d.at);if(this.known){this.at=d.at;this.best=LADDER.includes(d.best)?d.best:d.at}}catch{this.known=false}return this.known}
 keep(){this.known=true;try{this.memory.setItem(store,JSON.stringify({key:this.key,at:this.at,best:this.best}))}catch{}}
 // Finds the fullest level that leaves room to spare. cost: draws at a level and gives back the ms of one picture.
 // The rest of the game needs time as well, and the road ahead can be heavier than what is measured.
 async measure(goal,cost){
  const need=async l=>await cost(l)*1.15+1;let t=await need('adaptive'),at='adaptive'
  if(t>goal*1.9)at='low';else if(t<goal*.85){t=await need('rapid');if(t<goal){at='rapid';if(await need('max')<goal*.95)at='max'}}
  this.at=this.best=at;this.keep();return at
 }
 // After each picture. low: the steps inside the level are used up. full: none of them is in use. Returns true when
 // the level changed.
 observe(ms,goal,low,full){
  if(!this.on||ms<=0||ms>250)return false
  this.n++;if(ms>goal*1.3)this.late++;if(this.n<90)return false
  const share=this.late/this.n,i=LADDER.indexOf(this.at);this.n=this.late=0
  if(share>.2&&low){this.calm=0;if(++this.bad>=3&&i>0){this.at=LADDER[i-1];this.bad=0;this.falls++;this.keep();return true}return false}
  this.bad=0;this.calm=share<.02&&full?this.calm+1:0
  // Calm for a minute and a half or longer: back up, as far as was measured. Not after two falls.
  if(this.calm>=60&&this.falls<2&&i<LADDER.indexOf(this.best)){this.at=LADDER[i+1];this.calm=0;this.keep();return true}
  return false
 }
}
