// City traffic: every lane is free of walls, piers and posts, neighbouring lanes never
// touch, cars stop for a parked player, and a struck car becomes a loose body.
import assert from 'node:assert/strict'
import {Euler} from 'three'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
const {buildWorld}=await import('./src/world.js')
const {solids,V}=await import('./src/land.js')
buildWorld()
const {Motor,ready,dt}=await import('./src/motor.js')
const {Traffic,FIELDS}=await import('./src/traffic.js')
const {metro,metroShore}=await import('./src/metromap.js')
await ready
const {hypot,cos,sin,abs}=Math
const m=new Motor(),t=new Traffic(m)
// 1. Sweep something the size of a bus along the wide loops and a van along the others.
const cells=new Map(),key=(x,z)=>Math.floor(x/20)*10000+Math.floor(z/20)
for(const o of solids){
 const r=hypot(o.w,o.d)/2+7
 for(let x=Math.floor((o.x-r)/20);x<=Math.floor((o.x+r)/20);x++)for(let z=Math.floor((o.z-r)/20);z<=Math.floor((o.z+r)/20);z++){const k=x*10000+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(o)}
}
const corners=(x,z,yaw,L,W)=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,b])=>[x+cos(yaw)*a*L/2+sin(yaw)*b*W/2,z-sin(yaw)*a*L/2+cos(yaw)*b*W/2])
const apart=(p,q)=>{for(const s of [p,q])for(let i=0;i<4;i++){const a=s[i],b=s[(i+1)%4],nx=b[1]-a[1],nz=a[0]-b[0],f=r=>r.map(c=>c[0]*nx+c[1]*nz),u=f(p),v=f(q);if(Math.max(...u)<Math.min(...v)||Math.max(...v)<Math.min(...u))return true}return false}
const bad=new Set();let checked=0
for(const [li,lane] of [...t.lanes,...t.turns].entries()){
 const v=lane.open?{L:5.37,W:1.95,H:2}:lane.length<900?{L:4.8,W:1.88,H:2.08}:{L:10.8,W:2.5,H:3.05}
 for(let i=0;i<lane.n;i+=lane.open?1:2){
  const c={v,lane,s:i*(lane.step||1.5),turn:lane.into||lane.exits?.[0]};t.place(c);const box=corners(c.x,c.z,c.yaw,v.L,v.W);checked++
  for(const o of cells.get(key(c.x,c.z))||[]){
   if(o.tilt||o.y+o.h<c.y+.4||o.y>c.y+v.H)continue
   if(!apart(box,corners(o.x,o.z,o.r||0,o.w,o.d)))bad.add(`lane ${li} at ${c.x.toFixed(1)} ${c.z.toFixed(1)} meets a collider at ${o.x.toFixed(1)} ${o.z.toFixed(1)} (${o.w.toFixed(1)} x ${o.h.toFixed(1)} x ${o.d.toFixed(1)})`)
  }
 }
}
console.log(t.lanes.length,'lanes,',t.cars.length,'vehicles,',checked,'positions checked')
for(const b of [...bad].slice(0,20))console.log(b)
assert.equal(bad.size,0,'traffic lanes run into scenery')
// 2. Let the city run: no two cars may overlap, whichever lanes they use.
const far=t.lanes[0].cars[0];m.reset(0,{x:metro.x+3,z:metro.z-20,yaw:Math.PI/2})
let closest=9
const start=new Map(t.cars.filter(c=>c.lane.open).map(c=>[c,[c.x,c.z]])),crowded=new Set();let lanesSeen=0
for(let k=0;k<90*60;k++){
 t.step(dt)
 if(k%45===0)for(let i=0;i<t.cars.length;i++)for(let j=i+1;j<t.cars.length;j++){
  const a=t.cars[i],b=t.cars[j];if(abs(a.y-b.y)>3||hypot(a.x-b.x,a.z-b.z)>12)continue
  if(!apart(corners(a.x,a.z,a.yaw,a.v.L,a.v.W),corners(b.x,b.z,b.yaw,b.v.L,b.v.W)))crowded.add(`cars overlap at ${a.x.toFixed(0)} ${a.z.toFixed(0)} ${a.lane.into?'turn':a.lane.open?'road':'loop'} ${b.lane.into?'turn':b.lane.open?'road':'loop'}`)
 }
}
for(const b of [...crowded].slice(0,24))console.log(b)
assert.equal(crowded.size,0,'cars overlap')
{
 const still=[...start].filter(([c,[x,z]])=>hypot(c.x-x,c.z-z)<60);console.log(start.size,'cars on country roads,',still.length,'of them have hardly moved in a minute')
 assert(start.size>150&&start.size<420&&still.length<start.size*.04,'country traffic is stuck')
}
// Motion on the screen: at any frame rate a car moves on evenly and turns as steadily as
// the road does. Frames fall between the physics steps, so they must show a blend of both.
const wrap=a=>Math.atan2(sin(a),cos(a)),turned=new Euler(),smooth=(name,film,hz,most,twist)=>{
 let speed=0,turn=0,frames=0
 for(const P of film)for(let i=2;i<P.length;i++){
  const [a,b,c]=[P[i-2],P[i-1],P[i]];if(!a||!b||!c)continue
  const v0=hypot(b[0]-a[0],b[1]-a[1])*hz,v1=hypot(c[0]-b[0],c[1]-b[1])*hz;if(v0<1&&v1<1||v1>150||v0>150)continue
  frames++;speed=Math.max(speed,abs(v1-v0)*3.6);turn=Math.max(turn,abs(wrap(c[2]-b[2])-wrap(b[2]-a[2]))*hz*57.3)
 }
 console.log(name,'at',hz,'Hz:',frames,'frames, speed changes by at most',speed.toFixed(2),'km/h and yaw rate by',turn.toFixed(1),'deg/s from one to the next')
 assert(frames>2000);assert(speed<most&&turn<twist,name+' moves in jerks')
}
const shown=[],camera={put(id,x,y,z,q){turned.setFromQuaternion(q,'YXZ');shown.push(x,z,turned.y)}},watched=t.cars.filter(c=>c.lane.block&&hypot(c.x-metro.x,c.z-metro.z)<150),every=t.cars
for(const hz of [60,120]){
 const film=watched.map(()=>[]);let acc=0
 for(let f=0;f<hz*14;f++){
  for(acc+=1/hz;acc>=dt;acc-=dt)t.step(dt)
  watched.forEach((c,i)=>{t.cars=[c];shown.length=0;t.draw(camera,{x:metro.x,z:metro.z},null,acc/dt);film[i].push(shown.length?[...shown]:null)});t.cars=every
 }
 smooth(watched.length+' cars in the streets',film,hz,1.2,4)
}
{
 const {Race}=await import('./src/race.js'),race=new Race(m);race.start('neon',(await import('./src/cars.js')).cars.highland,1,'highland',['highland'],5)
 for(const hz of [60,120]){
  const film=race.rivals.map(()=>[]);let acc=0
  for(let f=0;f<hz*20;f++){
   for(acc+=1/hz;acc>=dt;acc-=dt){m.step({});race.step(dt,m.body.translation(),m.body.linvel())}
   if(f>hz*8)race.rivals.forEach((r,i)=>{const v=r.view(acc/dt);film[i].push([v.x,v.z,v.yaw])})
  }
  smooth(film.length+' rivals',film,hz,8,45)
 }
 race.stop()
}
// 3. A car behind a parked player waits.
const lane=t.lanes.find(l=>l.length<700&&!l.open),c=lane.cars[0];
// The rest of its lane is moved out of the way, so nothing else stands between them.
lane.cars.forEach((o,i)=>{if(i){o.s=110+i*24;o.speed=o.want=0;t.place(o)}})
c.s=60;c.speed=c.want;t.place(c)
const at={v:c.v,lane,s:84};t.place(at);m.reset(0,{x:at.x,z:at.z,yaw:at.yaw})
for(let k=0;k<90*6;k++){t.step(dt);m.step({})}
const gap=hypot(c.x-m.body.translation().x,c.z-m.body.translation().z)
console.log('stopped',gap.toFixed(1),'m behind the player at',(c.speed*3.6).toFixed(1),'km/h')
assert(!c.loose&&c.speed<.5&&gap>3.5,'traffic must stop for the player')
// 4. Ram it: the car is pushed away as a loose body.
const q=m.body.translation(),x0=c.x,z0=c.z;m.body.setLinvel(V((c.x-q.x)*2.4,0,(c.z-q.z)*2.4),true)
for(let k=0;k<90*2;k++){t.step(dt);m.step({})}
console.log('pushed',hypot(c.x-x0,c.z-z0).toFixed(2),'m')
assert(c.loose&&hypot(c.x-x0,c.z-z0)>.4,'a struck car must move')
let hits=0
// 5. Hard hits shove every kind of vehicle along the road, and it ends up standing on its wheels.
for(const v of new Set(t.cars.map(c=>c.v))){
 const flat=l=>!l.open&&l.length<900&&l.pts.every((y,i)=>i%FIELDS!==2||abs(y-l.pts[2])<.05),c=t.cars.find(c=>c.v===v&&flat(c.lane));if(!c)continue
 const want=c.want;for(const o of t.cars)if(o.slot)t.free(o)
 c.loose=0;c.speed=c.want=0;t.place(c);const back=v.L/2+6;m.reset(0,{x:c.x-back*cos(c.yaw),z:c.z+back*sin(c.yaw),yaw:c.yaw})
 for(let k=0;k<45;k++){t.step(dt);m.step({})}
 if(!c.slot||c.loose)continue
 const y=c.slot.b.translation().y;let high=0;m.body.setLinvel(V(cos(c.yaw)*20,0,-sin(c.yaw)*20),true)
 for(let k=0;k<90*4;k++){t.step(dt);m.step({brake:k>40});if(c.slot)high=Math.max(high,c.slot.b.translation().y-y)}
 if(c.slot){const u=c.slot.b.rotation();hits++;assert(high<.8&&1-2*(u.x*u.x+u.z*u.z)>.9,`a ${v.L} m vehicle is thrown ${high.toFixed(1)} m up`)}
 c.want=want
}
assert(hits>4);console.log(hits,'kinds of vehicle stay on their wheels')
process.exit(0)
