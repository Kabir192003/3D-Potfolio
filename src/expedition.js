import {stops as valley,places} from './land.js'
const stops=[...valley,...places]
import {eventRoute,eventCount} from './events.js'
export const finishes=[
 ['Vermilion',0xe43415,0],['Atlantic blue',0x127dad,0],['Alpine',0x16695b,1],
 ['Saffron',0xf3a221,2],['Orchid',0x8e4787,4],['Moonstone',0xd6e0d9,6],['Champagne',0xd7b56c,8],['Sea glass',0x1bbca3,0,52],
 ['Copper pearl',0xc0562e,0,0,2],['Glacier',0x85cad7,0,0,4],['Midnight',0x303149,0,0,7],
 ['Peregrine silver',0x9ca8b8,0,stops.length],['Racing green',0x15493e,eventCount]
]
const key='coastal.expedition.v2'
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
export class Expedition{
 constructor(career){
  this.career=career
  this.visited=new Set();this.records={};this.finish=0;this.stop()
  // Keep the old records under v1. The routes have different lengths.
  try{
   const data=JSON.parse(localStorage.getItem(key))
   const old=JSON.parse(localStorage.getItem('coastal.expedition.v1'))
   this.earned=data?.earned??Object.keys(old?.records||{}).length
   for(const i of data?.visited||old?.visited||[])if(Number.isInteger(i)&&stops[i])this.visited.add(i)
   for(const [id,t] of Object.entries(data?.records||{}))if(/^(0|[1-9]\d*)$/.test(id)&&Number(id)<eventCount&&Number.isFinite(t)&&t>0)this.records[id]=t
   const paint=data?.finish??old?.finish
   if(this.unlocked(paint))this.finish=paint
  }catch{}
 }
 unlocked(id){
  return Number.isInteger(id)&&!!finishes[id]&&Math.max(this.earned||0,Object.keys(this.records).length)>=finishes[id][2]&&this.visited.size>=(finishes[id][3]||0)&&(this.career?.level||1)>=(finishes[id][4]||1)
 }
 repaint(id){if(this.unlocked(id)){this.finish=id;this.save()}}
 save(){try{localStorage.setItem(key,JSON.stringify({visited:[...this.visited],records:this.records,finish:this.finish,earned:this.earned}))}catch{}}
 stop(){this.target=null;this.rally=null;this.time=0;this.running=false}
 mark(p){this.stop();this.target=p}
 start(id){
  this.stop()
  const route=eventRoute(id,stops)
  this.rally={...route,id,checkpoints:route.gates.slice(1),next:0}
  this.target=this.rally.checkpoints[0]
  return route.gates[0]
 }
 recover(){
  if(!this.rally)return null
  if(this.running)this.time+=5
  return this.rally.gates[this.rally.next]
 }
 update(p,v,dt,ground){
  const speed=Math.hypot(v.x,v.z)
  if(this.rally&&speed>.72)this.running=true
  if(this.running)this.time+=dt
  if(ground&&speed>.86)for(let i=0;i<stops.length;i++){
   if(this.visited.has(i)||gap(stops[i],p)>7.4)continue
   this.visited.add(i);this.save()
   this.onStamp?.(stops[i])
  }
  if(!this.target||gap(this.target,p)>7.35)return
  const race=this.rally
  if(!race){this.stop();this.onArrive?.();return}
  if(!ground||!this.running)return
  race.next++
  if(race.next<race.checkpoints.length){
   this.target=race.checkpoints[race.next];this.onGate?.(race.next)
  }else{
   const t=this.time,best=t<(this.records[race.id]||Infinity)
   if(best){this.records[race.id]=t;this.save()}
   this.stop();this.onFinish?.(race.id,t,best)
  }
 }
}
