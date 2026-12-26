// Every upgrade shows: on every car each level moves the performance number or a bar, on a car as it left the
// works and on one with everything fitted, and each part does what its description says.
import assert from 'node:assert/strict'
import {tuned,fitted,simulate,rating,bars,partsOf,parts,changes,feel,sliders} from './src/tuning.js'
import {cars} from './src/cars.js'
const known=new Map(),look=(id,p)=>{const k=id+JSON.stringify(p);if(!known.has(k)){const r=simulate(tuned(id,{parts:p,tune:{}}));r.pi=rating(r);known.set(k,r)}return known.get(k)}
const full={engine:3,intake:3,boost:3,tyres:3,brakes:3,suspension:2,bars:2,weight:3,gearbox:3,differential:2,aero:2},numbers=[],list=[]
const say=c=>c.map(([n,d,k])=>n+' '+(d>0?'+':'')+d.toFixed(k)).join(', ')
for(const id of Object.keys(cars)){
 const stock=look(id,{});numbers.push(id+' '+stock.pi)
 for(const [k,p] of Object.entries(partsOf(cars[id]))){
  let last=stock
  p.levels.forEach((l,i)=>{
   if(p.has?.(cars[id],i+1))return
   const now=look(id,{[k]:i+1}),c=changes(stock,now),get=n=>c.find(q=>q[0]===n)?.[1]||0,up=(...n)=>n.forEach(q=>assert(get(q)>0,id+' '+k+' '+l[0]+' raises '+q+': '+say(c))),down=(...n)=>n.forEach(q=>assert(get(q)<0,id+' '+k+' '+l[0]+' lowers '+q+': '+say(c)))
   if(!c.length)list.push(id+' '+k+' '+l[0]);if(!p.choice&&now.pi<=last.pi)list.push(id+' '+k+' '+l[0]+' is no step up');last=now
   if(k==='tyres')i<3?up('Performance','Braking','Handling'):(up('Off-road'),down('Performance','Handling'));if(k==='tyres'&&(i===1||i===2))down('Off-road')
   if(k==='brakes'){up('Performance','Braking')}if(k==='suspension')i<2?(up('Performance'),down('Off-road')):(up('Off-road'),down('Performance'))
   if(['engine','boost'].includes(k)&&i>0)up('Performance','Speed','Acceleration');if(k==='weight'&&i>0)up('Performance','Braking','Handling')
   if(k==='aero'&&i)(up('Performance','Handling'),down('Speed'));if(k==='drive')i?up('Off-road'):down('Launch','Off-road')
  })
 }
 // From a car with everything on it, taking any one part off is noticed too.
 const all=look(id,full);for(const k of Object.keys(partsOf(cars[id])).filter(k=>full[k])){const c=changes(look(id,{...full,[k]:0}),all);if(!c.some(q=>q[0]==='Performance'&&q[1]>0))list.push(id+' '+k+' on top of everything: '+(say(c)||'nothing'))}
 for(const [n,v] of [...bars(stock),...bars(all)])if(v<=0||v>=10)list.push(id+' '+n+' stands at '+v)
}
// Every tuning slider shows too, half way and all the way, on cars that have it.
for(const id of Object.keys(cars)){
 const kit={aero:1},of=tune=>{const c=tuned(id,{parts:kit,tune}),r=simulate(c);return {...r,pi:rating(r),feel:feel(c)}},zero=of({}),base=fitted(id,{parts:kit})
 for(const s of sliders)if(!s.when||s.when(base))for(const v of [-1,-.5,.5,1]){const c=changes(zero,of({[s.id]:v}));if(!c.length&&(Math.abs(v)===1||s.id!=='spread'))list.push(id+' slider '+s.name+' at '+v+': '+(say(c)||'nothing'))}
 for(const [n,v] of zero.feel)if(!(v>.3&&v<9.7))list.push(id+' '+n+' stands at '+v)
}
console.log(numbers.join(', '));for(const l of list)console.log(l);assert.equal(list.length,0,list.length+' upgrades without effect')
console.log('upgrades passed');process.exit(0)
