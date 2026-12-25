// Keeps the rhythm of the pictures even. A rate that jumps between 60 and 120 looks worse than a steady 60, so the
// game runs on every refresh of the screen, or on every second one where the view is too heavy for that, and
// chooses how many pixels to draw so that each picture is ready in time.
export class Pace{
 // sharp: every pixel comes first. The rate is halved before the picture gets any softer.
 constructor(last=4,sharp=false){Object.assign(this,{last,sharp,tier:0,every:1,refresh:0,seen:[],late:0,n:0,calm:0,wait:240,tried:0,cost:0})}
 reset(){Object.assign(this,{tier:0,every:1,late:0,n:0,calm:0,wait:240,tried:0})}
 // Called at every refresh of the screen, with the ms since the last one. Finds how fast the screen is.
 beat(ms){
  if(ms>3&&ms<40&&this.seen.push(ms)>=90){const s=this.seen.sort((a,b)=>a-b);const r=s[9];if(!this.refresh||r<this.refresh||s[80]-r<1.2)this.refresh=r;this.seen=[]} // slower only when the beat is even: a new screen, not a heavy view
 }
 // True when this refresh is left out, to keep an even beat.
 skip(since){return this.every===2&&this.refresh>0&&since<this.refresh*1.5}
 get goal(){return this.refresh*this.every}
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
   if(this.sharp&&this.every===1&&this.refresh<12){this.every=2;this.tier=0;return true}
   if(this.tier<this.last){this.tier++;return true}
   if(this.every===1&&this.refresh<12){this.every=2;this.tier=1;return true}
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
