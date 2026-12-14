import {gates} from './world.js'
import {V} from './land.js'
export function clock(t){return Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0')}
export class Lap{
 constructor(){
 this.active=false;this.best=Infinity;this.last=null
 try{this.best=Number(localStorage.getItem('coastal.best.v1'))||Infinity}catch{}
 }
 start(){this.stop();this.active=true;this.time=0;this.next=1;gates[1].light.visible=true}
 stop(){this.active=false;this.running=false;gates.forEach(q=>q.light.visible=false)}
 update(p,v,dt){
 if(!this.active)return
 if(Math.hypot(v.x,v.z)>.57)this.running=true
 if(this.running)this.time+=dt
 const target=gates[this.next],d=V().copy(p).sub(target.pos)
 const along=d.dot(target.n)
 if(d.length()<5.68&&Math.abs(along)<1.17&&v.x*target.n.x+v.z*target.n.z>.12){
 if(!this.next){
 this.stop();this.last=this.time
 if(this.time<this.best){this.best=this.time;try{localStorage.setItem('coastal.best.v1',this.best)}catch{}}
 this.onFinish?.(this.time)
 }else{
 target.light.visible=false;this.next=(this.next+1)%gates.length;gates[this.next].light.visible=true;this.onGate?.()
 }
 }
 }
}
