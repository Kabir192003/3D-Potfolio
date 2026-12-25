// Queues and pavements: no jam forms at the junctions, also after the player has stood in the way, nobody overlaps,
// wheels rest on the road, brake lights do not flash, and people stay on their pavement.
import assert from 'node:assert/strict'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
const {buildWorld}=await import('./src/world.js');buildWorld()
const {groundBelow}=await import('./src/land.js'),{Motor,ready,dt}=await import('./src/motor.js'),{Traffic}=await import('./src/traffic.js'),{clear,driven}=await import('./src/people.js');await ready
const {hypot,cos,sin,abs,max,min,round}=Math,X=464,Z=1034,m=new Motor(),t=new Traffic(m);m.reset(0,{x:X,z:Z,yaw:0})
// The player stands on the crossing by the bridge for three minutes, then leaves.
const y=m.body.translation().y;let away=0;t.motor={body:{translation:()=>({x:X+away,y,z:Z}),linvel:()=>({x:0,y:0,z:0})},world:m.world}
const corners=(x,z,yaw,L,W)=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,b])=>[x+cos(yaw)*a*L/2+sin(yaw)*b*W/2,z-sin(yaw)*a*L/2+cos(yaw)*b*W/2])
const apart=(p,q)=>{for(const s of [p,q])for(let i=0;i<4;i++){const a=s[i],b=s[(i+1)%4],nx=b[1]-a[1],nz=a[0]-b[0],f=r=>r.map(c=>c[0]*nx+c[1]*nz),u=f(p),v=f(q);if(max(...u)<min(...v)||max(...v)<min(...u))return true}return false}
const still=new Map(),lamp=new Map();let overlaps=0,sunk=0,flashes=0,seen=0
for(let k=0;k<11*5400;k++){
 if(k===3*5400)away=4000;if(k===7*5400)away=0,t.motor.body.translation=()=>({x:X,y:y+400,z:Z})
 t.step(dt)
 if(k%90===0)for(const c of t.cars)still.set(c,c.speed<.3?(still.get(c)||0)+1:0)
 if(k%360===0){const g=new Map();for(const c of t.cars){const q=Math.floor(c.x/14)*9999+Math.floor(c.z/14);(g.get(q)||g.set(q,[]).get(q)).push(c)}
  for(const c of t.cars)for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const o of g.get((Math.floor(c.x/14)+a)*9999+Math.floor(c.z/14)+b)||[])if(o.n>c.n&&abs(o.y-c.y)<3&&!apart(corners(c.x,c.z,c.yaw,c.v.L,c.v.W),corners(o.x,o.z,o.yaw,o.v.L,o.v.W)))overlaps++}
 if(k>7*5400)for(const c of t.cars)if(hypot(c.x-X,c.z-Z)<140){
  const on=c.slow>0,l=lamp.get(c)||lamp.set(c,{on,at:-999,k}).get(c);
  // A car that comes back into the circle starts afresh: nobody watched its lights meanwhile.
  if(k-l.k>1)l.on=on,l.at=-999;l.k=k;if(on!==l.on){if(!on&&k-l.at<45)flashes++;l.on=on;l.at=k}
  if(k%90===0&&!c.loose){seen++;const mid=groundBelow(c.x,c.z,c.y+1.2);if(c.y<mid-.12)sunk++}
 }
}
const stuck=[...still.values()].filter(s=>s>75).length
console.log(`${t.cars.length} cars for eleven minutes: ${stuck} stuck, ${overlaps} overlaps, ${flashes} flashing brake lights, ${sunk} of ${seen} sunk`)
assert.equal(stuck,0,'a jam that does not clear');assert.equal(overlaps,0,'cars inside each other');assert.equal(flashes,0,'brake lights flash');assert.equal(sunk,0,'cars in the ground');assert.ok(seen>300)
// No lane has a step in it: a road that leaves the highway comes down over a ramp.
let steep=0;for(const l of t.lanes)if(l.open){let p=null;for(let k=0;k<l.n;k++){const h=groundBelow(l.pts[k*4],l.pts[k*4+1],l.pts[k*4+2]+1.5);if(p!==null)steep=max(steep,abs(h-p)/l.step);p=h}}
console.log('steepest piece of road',(steep*100).toFixed(0)+' %');assert.ok(steep<.31,'a step in the road')
// People. A pavement runs along x with the houses at z=0 and the kerb at z=4.4; somebody walks at z=2.
const walker=()=>({px:0,pz:0,side:0,out:[0,1],edge:2,off:0}),go=(p,x0,z0,yaw,v,secs)=>{let out=0,most=0,hit=0;for(let k=0;k<secs*60;k++){const s=v*k/60;Object.assign(driven,{x:x0+cos(yaw)*s,z:z0-sin(yaw)*s,yaw,v,l:2.4,w:.95});clear(p,0,2,1/60);out=max(out,2+p.pz);most=max(most,hypot(p.px,p.pz));const dx=p.px-driven.x,dz=2+p.pz-driven.z;if(abs(dx*cos(yaw)-dz*sin(yaw))<2.35&&abs(dx*sin(yaw)+dz*cos(yaw))<.9)hit++}return {out,most,hit}}
const passing=go(walker(),-40,5.8,0,20,4),turning=go(walker(),-3,12,.35,8,.5),along=go(walker(),-40,2.2,0,12,6),outer=go(walker(),-40,1.2,0,8,8)
console.log('car on the road moves them',passing.most.toFixed(2),'m, car on the pavement',along.most.toFixed(2),'m')
assert.ok(passing.most<.05&&turning.most<.05,'people flinch from a car on the road');assert.ok(along.most>.5&&!along.hit&&!outer.hit,'people stand in the path of the car');assert.ok(along.out<4.5&&outer.out<4.5,'people step off the kerb')
process.exit(0)
