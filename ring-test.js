// Hoshimi Ring: the lap is clear and level, its run-off grips as it looks, and the city's streets lead to it.
import assert from 'node:assert/strict'
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(t,k)=>/Gradient/.test(k)?()=>({addColorStop(){}}):/ImageData/.test(k)?(a,b,c,d)=>({data:new Uint8ClampedArray((c||a)*(d||b)*4)}):k==='measureText'?()=>({width:10}):()=>{},set:()=>true})})}
const {buildWorld}=await import('./src/world.js'),{solids,height,sampleLand,onAsphalt}=await import('./src/land.js')
const {lap,lapLength,ring,pitLane,access,behind,avenues,trap,barrierAt,ringSurface,circuitRoadX}=await import('./src/circuitmap.js')
const {wildKind,inPlay}=await import('./src/surfaces.js'),{metroShore}=await import('./src/metromap.js'),{track}=await import('./src/series.js'),{route}=await import('./src/nav.js')
buildWorld()
const {hypot,abs,max,min}=Math
assert(lapLength>2900&&lapLength<3400,'a lap is about three kilometres')
let step=0;for(let i=0;i<lap.length;i++){const a=lap[i],b=lap[(i+1)%lap.length];step=max(step,abs(b.y-a.y)/hypot(b.x-a.x,b.z-a.z))}
assert(step<.24,'no gradient is steeper than the Alps allow: '+step.toFixed(3))
let rough=0;for(const q of lap)for(const o of [-6,-3,0,3,6]){const x=q.x+q.nx*o,z=q.z+q.nz*o;rough=max(rough,abs(sampleLand(x,z)-q.y));assert.equal(wildKind(x,z),'asphalt');assert(inPlay(x,z))}
assert(rough<.22,'the tarmac is level from edge to edge: '+rough.toFixed(2))
// Nothing solid stands on the tarmac or its kerbs, in the pit lane or on the roads that lead there.
const list=solids.filter(s=>s.x<-240&&s.z>1190),walls=[]
for(const [line,half,name] of [[lap,ring.half+1.4,'lap'],[pitLane,3.6,'pit lane'],[access,4.8,'Harbour Avenue'],[behind,4.8,'Circuit Road']])for(const p of line)for(const {x,y,z,w,h,d,r=0} of list){
 const dx=p.x-x,dz=p.z-z;if(abs(dx)+abs(dz)>60)continue
 const u=abs(dx*Math.cos(r)-dz*Math.sin(r))-w/2,v=abs(dx*Math.sin(r)+dz*Math.cos(r))-d/2,gap=hypot(max(u,0),max(v,0))+min(max(u,v),0)
 if(gap<half&&y+h>p.y+.12&&y<p.y+3)walls.push([name,p.x.toFixed(0),p.z.toFixed(0),'solid at',x.toFixed(1),z.toFixed(1),'gap',gap.toFixed(1)].join(' '))
}
for(const w of [...new Set(walls)].slice(0,12))console.log(w)
assert.equal(walls.length,0,'solids in the way')
let beds=0;for(let i=0;i<lap.length;i+=4)for(const k of [0,1]){const t=trap(i,k);if(!t||t[1]-t[0]<3)continue;const q=lap[i],o=(k?1:-1)*(t[0]+t[1])/2;beds++;assert.equal(ringSurface(q.x+q.nx*o,q.z+q.nz*o),'gravel')}
assert(beds>40,'gravel outside the bends')
// One land with the city: no water between the old quay and the pit straight.
for(let z=1300;z<2090;z+=10)for(let x=-370;x<-240;x+=5)assert(sampleLand(x,z)>1.5||metroShore(x,z)>-3,'land at '+x+' '+z)
for(const z of avenues)for(let x=-250;x>circuitRoadX+20;x-=2)assert(onAsphalt(x,z)&&abs(height(x,z)-3)<.12,'the avenue runs through at '+x+' '+z)
const way=route(330,1432,-384,1590);assert(way&&way.points.every(([x,z])=>sampleLand(x,z)>-.4),'the navigator finds the way')
const t=track('ring');assert(t.closed&&t.length>2900&&abs(t.mid[0].x+384)<4)
console.log('ring passed,',lapLength.toFixed(0),'m,',list.length,'solids,',beds,'gravel stations, steepest',(100*step).toFixed(1)+'%')
process.exit(0)
