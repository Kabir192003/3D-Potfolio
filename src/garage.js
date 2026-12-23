// The garage: choosing a car, its data sheet, and the dial that matches it.
import {cars,garage} from './cars.js'
const key='coastal.car.v1'
export const savedCar=(asked)=>{
 if(garage.includes(asked))return asked
 try{const id=localStorage.getItem(key);if(garage.includes(id))return id}catch{}
 return 'g63'
}
export const saveCar=id=>{try{localStorage.setItem(key,id)}catch{}}
const drive=c=>c.split===1?'Front':c.split===0?'Rear':'All wheels'
export function garageCards(current,bodies){
 return '<div class="garage">'+Object.entries(cars).map(([id,c])=>{
  const row=([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>'
  return '<article class="car"'+(id===current?' data-current':'')+'><small>'+c.kind+'</small><h2>'+c.name+'</h2><p>'+c.about+'</p><dl>'+
   [['0–100 km/h',c.sheet.zero.toFixed(1)+' s'],['Top speed',c.limit+' km/h'],['Power',c.sheet.power+' hp'],['Kerb weight',c.sheet.weight.toLocaleString('en-GB')+' kg'],['Gears',c.gears.length],['Drive',drive(c)]].map(row).join('')+'</dl>'+
   (bodies.has(id)?'':'<p class="pending">Its own 3D body is not in the game yet. It drives in the Highland’s body for now.</p>')+
   (c.credit&&bodies.has(id)?'<p class="credit">3D model: '+c.credit+'</p>':'')+
   '<button class="btn" data-car="'+id+'" '+(id===current?'disabled':'')+'>'+(id===current?'Driving now':'Drive this car')+'</button></article>'
 }).join('')+'</div>'
}
const arc=(r,from,to)=>{
 const p=a=>[60+r*Math.sin(a*Math.PI/180),60-r*Math.cos(a*Math.PI/180)].map(v=>v.toFixed(2)).join(' ')
 return 'M'+p(from)+'A'+r+' '+r+' 0 '+(to-from>180?1:0)+' 1 '+p(to)
}
const SWEEP=270,START=-135,R=41,LENGTH=2*Math.PI*R*SWEEP/360
// Speedometer scaled to the car's top speed, with the engine revs as an inner arc.
export class Dial{
 constructor($){
  this.ticks=$('#ticks');this.needle=$('#needle');this.digits=$('#digits');this.gear=$('#gear')
  this.revs=$('#revs');this.back=$('#revBack')
  this.back.setAttribute('d',arc(R,START,START+SWEEP));this.revs.setAttribute('d',arc(R,START,START+SWEEP))
 }
 fit(c){
  this.top=Math.ceil((c.limit+15)/20)*20;const steps=this.top/10
  this.ticks.innerHTML=Array.from({length:steps+1},(_,i)=>{
   const angle=START+SWEEP*i/steps,major=i%(this.top>280?4:2)===0
   return '<path d="M60 7V'+(major?16:11.5)+'" stroke="'+(i*10>c.limit?'#ff643c':'#fff8df')+'" stroke-width="'+(major?2.2:1.2)+'" transform="rotate('+angle.toFixed(2)+' 60 60)"/>'
  }).join('')
 }
 draw(speed,m){
  const kph=speed*3.6,d=m.drive,text=String(Math.round(kph)),gear=d.gear<0?'R':speed<.4&&!m.throttle?'N':String(d.gear)
  if(this.digits.textContent!==text)this.digits.textContent=text
  if(this.gear.textContent!==gear)this.gear.textContent=gear
  this.needle.setAttribute('transform','rotate('+(START+Math.min(1,kph/this.top)*SWEEP).toFixed(1)+' 60 60)')
  const part=Math.max(0,Math.min(1,d.rpm/m.spec.redline))
  this.revs.setAttribute('stroke-dasharray',(part*LENGTH).toFixed(1)+' 400')
  this.revs.setAttribute('stroke',part>.94?'#ff643c':'#8df0cf')
 }
}
