import {pass,districts,skylarkBends,cedarRun,reedBanks,southLight,eastBends,oceanRoad} from './mainland.js'
const length=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const tangent=(line,k)=>{
 const p=line[k],a=line[Math.max(0,k-1)],q=line[Math.min(k+2,line.length-1)]
 return {x:p.x,z:p.z,yaw:Math.atan2(a.z-q.z,q.x-a.x)}
}
function sector(name,start,end,step){
 const indices=[]
 for(let i=start;i<end-13;i+=step)indices.push(i)
 indices.push(end)
 return stage(name,4,pass,indices)
}
function stage(name,region,road,indices){
 const line=road.slice(indices[0],indices.at(-1)+1)
 const gates=indices.map((i,k)=>({
  ...tangent(road,i),index:i-indices[0],
  name:k===0?'Start':k===indices.length-1?'Finish':'Gate '+k
 }))
 return {name,region,line,gates}
}
const summit=pass.reduce((k,p,i)=>p.y>pass[k].y?i:k,0)
export const specials=[sector('High Tor hill climb',0,summit,40),sector('North face descent',summit,pass.length-2,41)]
// Short technical stages use the exact sampled centreline of the new lanes.
// Gates are spaced by arc length. Recovery faces the next bend.
export const sprints=[
 ['Skylark hairpins',1,skylarkBends],['Cedar run',2,cedarRun],['Reed banks',6,reedBanks],
 ['South Light sprint',7,[...southLight,...eastBends.slice(1)]],['Ocean road',2,oceanRoad]
].map(([name,region,line])=>{
 const count=Math.ceil(km(line)/.042)
 const indices=Array.from({length:count+1},(_,i)=>Math.round(i*(line.length-1)/count))
 return stage(name,region,line,indices)
})
// Record slots 0–7 are the original rallies and 8–15 are reserved for
// hill stages and sprints. Expansion records are always appended.
const firstNewRace=16
export const districtRace=i=>i<8?i:firstNewRace+i-8
export const eventCount=districtRace(districts.length)
const grandTours=districts.slice(8).map(({line,name,id})=>{
 // Use the entire loop on the navigator. Additional gates prevent a
 // side road across the middle becoming the preferred race line.
 const count=Math.ceil(km(line)/.123)
 const indices=Array.from({length:count+1},(_,i)=>Math.round(i*(line.length-1)/count))
 return stage(name+' rally',id,line,indices)
})
export const cameras=districts.map(({line,name,id})=>{
 let k,goal
 if(id<8){
  k=Math.floor(line.length*[.36,.32,.44,.69,.86,.27,.39,.61][id])
  goal=[60,66,65,56,60,67,62,69][id]
 }else{
  // Locate the straightest 80 m run outside the village, leaving enough
  // room to brake for the next turn after clearing the timing posts.
  let score=-Infinity
  for(let i=72;i<line.length-72;i+=3){
   const span=length(line[i-32],line[i+12])
   if(span>score){score=span;k=i}
  }
  goal=[86,91,95,101,108,94,98][(id-8)%7]
 }
 return {...tangent(line,k),name,goal}
})
const key='coastal.highland.speed.v1'
export class SpeedTraps {
 constructor(){
  this.best={}
  try{const b=JSON.parse(localStorage.getItem(key));if(b&&typeof b==='object')this.best=b}catch{}
  this.inside=-1
 }
 sample(p,kph,valid){
  const i=cameras.findIndex(c=>length(c,p)<5.4)
  if(i<0){this.inside=-1;return}
  if(!valid||i===this.inside||kph<5)return
  this.inside=i
  const c=cameras[i],v=Math.round(kph),best=Math.max(v,this.best[i]||0)
  if(v>=c.goal)this.onTarget?.(i)
  this.best[i]=best
  try{localStorage.setItem(key,JSON.stringify(this.best))}catch{}
  return c.name+' · '+v+' km/h  ·  '+(v>=c.goal?'Target beaten':'Target '+c.goal)+'  ·  Best '+best
 }
}
export function eventRoute(id,stops){
 if(id>=firstNewRace)return grandTours[id-firstNewRace]
 if(id>=11)return sprints[id-11]
 if(id<8){
  const i=20+4*id
  return {name:districts[id].name+' rally',gates:[i,i+1,i+2,i+3].map(k=>stops[k]),region:id}
 }
 if(id<10)return specials[id-8]
 return {name:'Coast to crest',gates:[42,41,34,32,22,21,24,25,31,30,39,38].map(k=>stops[k]),region:5}
}
export function km(line){let v=0;for(let i=1;i<line.length;i++)v+=length(line[i-1],line[i]);return v/1000}
export function eventsMenu(records,traps){
 const names=[...specials.map(s=>s.name),'Coast to crest']
 const stages=sprints.map(({name,line},i)=>'<button data-rally="'+(11+i)+'">'+name+'<small>'+Math.round(km(line)*1000)+' m · '+(records[i+11]?records[i+11].toFixed(2)+' s':'Start sprint')+'</small></button>').join('')
 return '<div class="specials">'+names.map((n,i)=>'<button data-rally="'+(8+i)+'">'+n+(records[8+i]?' · '+records[8+i].toFixed(2)+'s':'')+'</button>').join('')+'</div><p>Drive through the amber gates in order. Speed traps cleared '+cameras.filter((c,i)=>traps.best[i]>=c.goal).length+' / '+cameras.length+'.</p><h2>Country sprints</h2><div class="events">'+stages+'</div><h2>District rallies</h2>'
}
