// The timing gear of the drag strip. Every start from a standstill is timed by itself, in either direction:
// 0 to 60 mph, the quarter, half and full mile. The best of each car is kept, one set as it left the works and one upgraded.
import {strip,onStrip} from './strip.js'
const {abs,hypot}=Math,KEY='downtown.drag.v1',MILE=1609.344,SIXTY=60*MILE/3600
export const marks=[['sixty','0 to 60 mph',0],['quarter','¼ mile',MILE/4],['half','½ mile',MILE/2],['mile','1 mile',MILE]]
export const seconds=t=>t==null?'–':t<60?t.toFixed(2)+' s':Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')
export class DragTimes{
 constructor(){this.best={};try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&typeof d==='object')this.best=d}catch{};this.reset()}
 // state: off (not on the strip), ready (standing still), run, done, void (rolled backwards or left the tarmac).
 reset(){this.state='off';this.time=0;this.times={};this.speeds={};this.fresh={};this.id=null}
 save(){try{localStorage.setItem(KEY,JSON.stringify(this.best))}catch{}}
 // Called for every step of the physics. v is the speed forwards in m/s, id names the car and whether it was upgraded.
 update(p,v,dt,id,firm=true){
  if(!onStrip(p.x))return this.state==='off'||this.reset()
  if(this.last&&hypot(p.x-this.last.x,p.z-this.last.z)>4)this.reset()
  const from=this.last;this.last={x:p.x,z:p.z,v}
  if(id!==this.id){this.reset();this.id=id}
  // Standing still sets the gear for the next run. The slip of the last one stays up until the car moves off.
  if(abs(v)<.12&&firm){this.start={x:p.x,z:p.z};if(this.state!=='ready'){this.shown=this.times;this.state='ready'}this.time=0;return}
  if(this.state==='ready'){
   if(hypot(p.x-this.start.x,p.z-this.start.z)<.02)return
   this.times={};this.speeds={};this.fresh={};this.shown=null;this.time=0;this.state=v>0?'run':'void'
  }
  if(this.state!=='run')return
  if(v<-.2||abs(p.x-strip.x)>strip.turn+1)return this.state='void'
  const t0=this.time,gone=abs(p.z-this.start.z),before=from?abs(from.z-this.start.z):gone;this.time+=dt
  for(const [k,,metres] of marks){
   if(this.times[k]!=null||(metres?gone<metres:v<SIXTY))continue
   // The line lies somewhere between two steps.
   const part=metres?(metres-before)/(gone-before||1):from&&v>from.v?(SIXTY-from.v)/(v-from.v):1,t=t0+dt*Math.min(1,Math.max(0,part))
   this.times[k]=t;this.speeds[k]=v
   const own=this.best[id]??={},old=own[k]
   if(!old||t<old[0]){own[k]=[+t.toFixed(3),+(v*3.6).toFixed(1)];this.fresh[k]=true;this.save()}
   this.onMark?.(k,t,v,!!this.fresh[k],old?.[0])
  }
  if(this.times.mile!=null)this.state='done'
 }
 // All cars that hold a time over one distance, fastest first.
 board(k){return Object.entries(this.best).filter(([,b])=>b[k]).map(([id,b])=>({id,car:id.replace('+',''),upgraded:id.endsWith('+'),b})).sort((a,c)=>a.b[k][0]-c.b[k][0])}
}
