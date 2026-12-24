// Whole races in the real physics: an automatic driver follows the racing line
// with the same controls a player has.
import assert from 'node:assert/strict'
import {ready,Motor,dt} from './src/motor.js'
import {buildWorld} from './src/world.js'
import {Race,RaceBook} from './src/race.js'
import {races,track} from './src/series.js'
import {Garage,parts,sliders,simulate,rating,tuned,empty} from './src/tuning.js'
import {locate} from './src/raceline.js'
import {onRoad,runUp} from './src/atlas.js'
import {highway} from './src/mainland.js'
import {prepareStunts,Stunts,posts} from './src/stunts.js'
import {Rewind} from './src/rewind.js'
import {Skills} from './src/skills.js'
import {groundBelow,roadGap} from './src/land.js'
import {metro} from './src/metromap.js'
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))}
const {hypot,cos,sin,atan2,min,max,abs,PI}=Math
const only=process.argv[2]
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
await ready;buildWorld()
const motor=new Motor('highland')
// Steers at a point on the line ahead and brakes for what is coming.
export function pilot(race,m,care=.86){
 const t=race.track,p=m.body.translation(),q=m.body.rotation(),yaw=atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z)),v=m.speed,i=race.player.i,ahead=t.wrap(i+Math.round((5+max(0,v)*.42)/t.step)),a=t.line[ahead]
 const c=cos(yaw),s=-sin(yaw),x=a.x-p.x,z=a.z-p.z,side=-x*s+z*c,front=x*c+z*s
 let want=1e9;for(let k=0;k<70;k++){const j=t.wrap(i+k);want=min(want,Math.sqrt((race.pace.limit[j]*care)**2+2*race.pace.brake[j]*.72*k*t.step))}
 return {gas:v<want-.6?1:v>want+.8?-1:.25,turn:max(-1,min(1,-atan2(side,front)*2.3)),brake:false,boost:false,jump:false}
}
function drive(id,spec,level,limit=420){
 motor.setCar('highland',false,spec)
 const race=new Race(motor),grid=race.start(id,spec,level,'highland',['highland','g63'],11);let result=null,far=0,still=0,resets=0;race.onFinish=r=>result=r
 motor.reset(motor.last,{...grid,y:race.track.mid[grid.i].y})
 for(let k=0;k<limit*90&&!result;k++){
  const go=race.countdown<=0;motor.step(go?pilot(race,motor):{gas:0,turn:0,brake:true,boost:false,jump:false})
  race.step(dt,motor.body.translation(),motor.body.linvel());far=max(far,race.player.off||0)
  // Pushed off into something solid, or past a gate: back to the road, as with the R key.
  still=go&&Math.abs(motor.speed)<.8?still+dt:0
  if((still>2||race.player.missed)&&!result){if(++resets>3)break;still=0;motor.reset(motor.last,race.recover())}
 }
 // Let the rivals come home too.
 for(let k=0;k<60*90&&result&&race.rivals.some(r=>!r.done);k++){motor.step({gas:0,turn:0,brake:true,boost:false,jump:false});race.step(dt,motor.body.translation(),motor.body.linvel())}
 const home=race.rivals.filter(r=>r.done).length,all=race.rivals.length,missed=race.player.missed,left=race.player.gate;race.stop();return {result,far,home,all,missed,left,resets}
}
const tests={
 // A race from every kind of road.
 loop(){const e=drive('rowan',tuned('highland',empty()),1);assert(e.result,'finished rowan '+JSON.stringify(e));assert(e.home===e.all,'all rivals finish: '+e.home);assert(e.result.pay>0&&e.result.rows.length===8);console.log('rowan',e.result.time.toFixed(1),'place',e.result.place,'off',e.far.toFixed(1))},
 city(){const e=drive('bayside',tuned('highland',empty()),1);assert(e.result,'finished bayside '+JSON.stringify(e));assert(e.home===e.all,'all rivals finish: '+e.home);console.log('bayside',e.result.time.toFixed(1),'place',e.result.place,'off',e.far.toFixed(1))},
 // Three laps of the race circuit, with the whole field coming home.
 ring(){const e=drive('ring',tuned('highland',empty()),1);assert(e.result,'finished the ring '+JSON.stringify(e));assert(e.home===e.all,'all rivals finish: '+e.home);assert(e.resets===0,'nobody needs putting back on the track');console.log('ring',e.result.time.toFixed(1),'place',e.result.place,'off',e.far.toFixed(1))},
 dirt(){const e=drive('heather',tuned('highland',empty()),0);assert(e.result,'finished heather '+JSON.stringify(e));console.log('heather',e.result.time.toFixed(1),'place',e.result.place,'off',e.far.toFixed(1))},
 deck(){const e=drive('skyway',tuned('highland',empty()),1);assert(e.result,'finished skyway '+JSON.stringify(e));console.log('skyway',e.result.time.toFixed(1),'place',e.result.place,'off',e.far.toFixed(1))},
 // Upgrades and tuning change how the car really drives.
 upgrades(){
  const kit={parts:{engine:3,intake:3,boost:2,tyres:2,brakes:3,weight:3,gearbox:2},tune:{}},stock=tuned('highland',empty()),race=tuned('highland',kit)
  const sprint=spec=>{motor.setCar('highland',false,spec);motor.reset(0,{x:330-560,z:1432+356,yaw:0,y:3});for(let k=0;k<90;k++)motor.step({gas:0,turn:0,brake:false});let t=0;while(motor.speed<100/3.6&&t<20){motor.step({gas:1,turn:0,brake:false});t+=dt}const from=motor.body.translation().x,v=motor.speed;while(motor.speed>.5)motor.step({gas:-1,turn:0,brake:false});const d=(motor.body.translation().x-from)*(27.78/v)**2;return {t,d}}
  const a=sprint(stock),b=sprint(race);console.log('stock',a.t.toFixed(2),'s',a.d.toFixed(1),'m; built',b.t.toFixed(2),'s',b.d.toFixed(1),'m')
  assert(b.t<a.t*.87,'an upgraded car is clearly quicker');assert(b.d<a.d*.95,'and stops shorter')
  const x=drive('rowan',race,1);assert(x.result,'finished in the upgraded car');console.log('rowan upgraded',x.result.time.toFixed(1),'place',x.result.place)
  assert(rating(simulate(race))>rating(simulate(stock))+120)
 },
 // The shop: money, ownership and saving.
 garage(){
  const g=new Garage();assert.equal(g.credits,60000);const cost=g.price('g63','engine',1);assert(cost>0);assert(g.fit('g63','engine',1));assert.equal(g.credits,60000-cost);assert.equal(g.price('g63','engine',1),0);assert(g.fit('g63','engine',0)&&g.fit('g63','engine',1));assert.equal(g.credits,60000-cost)
  g.credits=10;assert(!g.fit('g63','boost',2),'no credit, no part');g.set('g63','springF',.4);const h=new Garage();assert.equal(h.setup.g63.tune.springF,.4);assert.equal(h.setup.g63.parts.engine,1)
  store.set('coastal.garage.v1','{"credits":-4,"setup":{"g63":{"parts":{"engine":99},"tune":{"springF":"x"}}}}');const b=new Garage();assert.equal(b.credits,60000);assert.equal(b.setup.g63.parts.engine??0,0)
  // Every slider at both ends still gives a car that can be driven.
  for(const s of sliders)for(const v of [-1,1]){const c=tuned('highland',{parts:{},tune:{[s.id]:v}});assert(Object.values(c).every(q=>typeof q!=='number'||Number.isFinite(q)),s.id);assert(rating(simulate(c))>100,s.id)}
  const book=new RaceBook();assert.deepEqual(book.record({event:races[0],place:3,time:90}),{first:true,faster:true});book.record({event:races[0],place:1,time:95});assert.deepEqual(new RaceBook().best[races[0].id],{place:1,time:90})
 },
 // Every course follows its road, every start and stunt stands on one.
 places(){
  for(const r of races){const t=track(r.id);assert(t.gates.length>=1,r.id);for(const g of t.gates)assert(g>0&&g<=t.length,r.id)}
  for(const s of prepareStunts()){const p=runUp(s,s.type==='trap'?230:90);assert([p.x,p.z,p.yaw].every(Number.isFinite),s.name);assert(hypot(p.x-s.x,p.z-s.z)>25,s.name+' has a run-up');assert(s.goals[0]<s.goals[1]&&s.goals[1]<s.goals[2],s.name);if(s.type!=='drift')assert(s.goals[0]>=35,s.name+' '+s.goals)}
  // The posts of a stunt stand beside the tarmac, never in a lane.
  // The car is set down in a lane, beside the barrier of the highway and in the city's lanes.
  for(let i=40;i<highway.length-40;i+=97)for(const yaw of [0,PI]){const h=highway[i],p=onRoad(h.x,h.z,null,yaw),off=min(...highway.map(q=>hypot(q.x-p.x,q.z-p.z)));assert(off>2.1&&off<5,'set down '+off.toFixed(1)+' m from the middle of the highway')}
  let posted=0;for(const s of prepareStunts())for(const q of [s,...(s.end?[{...s,...s.end}]:[])])if(!(s.y>5))for(const [x,z] of posts(q)){posted++;assert(roadGap(x,z)>0,s.name+' has a post in a lane')}
  assert(posted>70,'stunts are marked: '+posted);console.log('stunt posts',posted)
  // Pavement carries a car round the four wide bends of the city too, not only along its straights.
  motor.setCar('mclaren');for(const a of [-1,1])for(const e of [-1,1])for(const t of [.2,.8,1.4]){const x=metro.x+a*(548+44*cos(t)),z=metro.z+(e>0?686+44*sin(t):-152-44*sin(t));motor.reset(0,{x,z,y:3.15,yaw:0});for(let i=0;i<90;i++)motor.step({brake:true});const y=motor.body.translation().y-motor.rest;assert(abs(y-3.15)<.05,'a wheel sinks into the pavement at '+[x,z,y].map(v=>v.toFixed(2)))}
  const p=onRoad(346,1450,3,0);assert(abs(groundBelow(p.x,p.z,8)-3)<.6)
 },
 // Rewinding gives back the place, the speed and the race clock.
 rewind(){
  motor.setCar('highland',false,tuned('highland',empty()));const race=new Race(motor),grid=race.start('neon',motor.spec,1,'highland',['g63'],5);motor.reset(motor.last,{...grid,y:3});const back=new Rewind(motor,race),log=[]
  for(let k=0;k<12*90;k++){const go=race.countdown<=0;motor.step(go?pilot(race,motor):{gas:0,turn:0,brake:true});race.step(dt,motor.body.translation(),motor.body.linvel());back.record(dt);log.push({x:motor.body.translation().x,t:race.time})}
  assert(back.start());for(let k=0;k<40;k++)back.play(1/60);back.stop();const x=motor.body.translation().x,i=log.reduce((b,q,k)=>abs(q.x-x)<abs(log[b].x-x)?k:b,0)
  assert(race.time<log.at(-1).t-1,'the clock went back');assert(abs(log[i].t-race.time)<.2,'clock and place agree');const v=motor.speed;for(let k=0;k<45;k++)motor.step({gas:1,turn:0,brake:false});assert(motor.speed>v-1,'drives on');race.stop()
 },
 // A stunt is measured where it stands, a drift chain pays out and a crash loses it.
 stunts(){
  const s=prepareStunts().find(s=>s.name==='Harbour Avenue'),st=new Stunts();let got=null;st.onResult=r=>got=r;motor.setCar('g63',false);const p=runUp(s,230);motor.reset(0,p);for(let k=0;k<30*90&&!got;k++){motor.step({gas:1,turn:0,brake:false});st.step(motor,dt)}assert(got&&got.value>100,'trap measured '+JSON.stringify(got?.value));assert.equal(new Stunts().best[s.id],got.value)
  const k=new Skills();let bank=0,lost=0;k.onBank=n=>bank=n;k.onLost=n=>lost=n;const car={speed:20,slip:9,ground:true,bonk:0,stuck:false,water:false,body:{translation:()=>({x:0,y:0,z:0})}}
  for(let i=0;i<120;i++)k.step(car,1/90);car.slip=0;for(let i=0;i<400;i++)k.step(car,1/90);assert(bank>150,'banked '+bank);car.slip=9;for(let i=0;i<120;i++)k.step(car,1/90);car.slip=0;for(let i=0;i<60;i++)k.step(car,1/90);car.bonk=6;k.step(car,1/90);assert(lost>0&&!k.score)
 }
}
for(const [name,test] of Object.entries(tests))if(!only||only.split(',').includes(name)){const t=performance.now();test();console.log('ok',name,((performance.now()-t)/1000).toFixed(1)+' s')}
