// Racing lines. A course is a road as evenly spaced points with the fastest line
// across its width, and the speed a given car can hold at each point.
import {Drivetrain} from './drivetrain.js'
import {surfaces,G} from './cars.js'
import {cornering} from './tuning.js'
const {hypot,min,max,abs,sqrt,floor,atan2}=Math,clamp=(v,a,b)=>min(b,max(a,v))
export const GAP=2
// points: [{x,z,y?,half?,kind?}] along the middle of the road.
export function course(points,{closed=false,half=3.1,kind='asphalt',smooth=3}={}){
 let src=points.filter((p,i)=>!i||hypot(p.x-points[i-1].x,p.z-points[i-1].z)>.05)
 if(closed&&hypot(src[0].x-src.at(-1).x,src[0].z-src.at(-1).z)<1)src=src.slice(0,-1)
 if(closed)src=[...src,src[0]]
 let total=0;const at=src.map((p,i)=>i?total+=hypot(p.x-src[i-1].x,p.z-src[i-1].z):0)
 const n=max(4,Math.round(total/GAP)),step=total/n,count=closed?n:n+1,mid=[]
 for(let i=0,j=1;i<count;i++){
  const d=i*step;while(j<at.length-1&&at[j]<d)j++
  const a=src[j-1],b=src[j],f=clamp((d-at[j-1])/(at[j]-at[j-1]||1),0,1)
  mid.push({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,y:a.y!=null&&b.y!=null?a.y+(b.y-a.y)*f:null,half:(a.half??half)+((b.half??half)-(a.half??half))*f,kind:a.kind??kind})
 }
 const wrap=i=>closed?(i+count)%count:clamp(i,0,count-1)
 for(let k=0;k<smooth;k++){const old=mid.map(p=>[p.x,p.z]);for(let i=closed?0:1;i<count-(closed?0:1);i++){const a=old[wrap(i-1)],b=old[wrap(i+1)];mid[i].x=old[i][0]*.5+(a[0]+b[0])*.25;mid[i].z=old[i][1]*.5+(a[1]+b[1])*.25}}
 // Where two roads meet the planned line can kink. Ease it until a car can follow it.
 for(let k=0;k<60;k++){
  const tight=[];for(let i=closed?0:3;i<count-(closed?0:3);i++){const a=mid[wrap(i-3)],b=mid[i],c=mid[wrap(i+3)],t=atan2(c.z-b.z,c.x-b.x)-atan2(b.z-a.z,b.x-a.x);if(abs(atan2(Math.sin(t),Math.cos(t)))>.72)tight.push(i)}
  if(!tight.length)break
  const near=new Set(tight.flatMap(i=>[-4,-3,-2,-1,0,1,2,3,4].map(d=>wrap(i+d)))),old=mid.map(p=>[p.x,p.z])
  for(const i of near)if(closed||i>0&&i<count-1){const a=old[wrap(i-1)],b=old[wrap(i+1)];mid[i].x=old[i][0]*.4+(a[0]+b[0])*.3;mid[i].z=old[i][1]*.4+(a[1]+b[1])*.3}
 }
 for(let i=0;i<count;i++){const a=mid[wrap(i-2)],b=mid[wrap(i+2)],l=hypot(b.x-a.x,b.z-a.z)||1;mid[i].tx=(b.x-a.x)/l;mid[i].tz=(b.z-a.z)/l}
 // Pull the line tight between the edges of the road: wide in, clip the apex, wide out.
 const off=new Float64Array(count),line=i=>{i=wrap(i);const p=mid[i];return [p.x-p.tz*off[i],p.z+p.tx*off[i]]}
 for(const reach of [24,12,6,3,1])for(let pass=0;pass<70;pass++)for(let i=0;i<count;i++){
  if(!closed&&(i<reach||i>=count-reach))continue
  const p=mid[i],a=line(i-reach),b=line(i+reach),want=((a[0]+b[0])/2-p.x)*-p.tz+((a[1]+b[1])/2-p.z)*p.tx,edge=max(.2,p.half-1.25)
  off[i]=clamp(off[i]+(want-off[i])*.8,-edge,edge)
 }
 const best=mid.map((p,i)=>{const [x,z]=line(i);return {x,z}})
 // Curvature of the racing line over a car length on either side.
 const bend=mid.map((p,i)=>{
  const a=best[wrap(i-3)],b=best[i],c=best[wrap(i+3)],u=atan2(b.z-a.z,b.x-a.x),v=atan2(c.z-b.z,c.x-b.x),d=(hypot(b.x-a.x,b.z-a.z)+hypot(c.x-b.x,c.z-b.z))/2
  let t=v-u;t=atan2(Math.sin(t),Math.cos(t));return d>.1?t/d:0
 })
 const smoothBend=bend.map((b,i)=>(bend[wrap(i-2)]+bend[wrap(i-1)]*2+b*3+bend[wrap(i+1)]*2+bend[wrap(i+2)])/9)
 return {mid,line:best,off,bend:smoothBend,closed,step,length:closed?step*count:step*(count-1),count,wrap}
}
// Full-throttle acceleration of a car by speed, in steps of 2 m/s.
const pulls=new Map()
export function pull(c,kind='asphalt'){
 const id=JSON.stringify([c.torque,c.gears,c.final,c.mass,c.grip,c.split,c.drag,c.limit,c.loose,kind]);if(pulls.has(id))return pulls.get(id)
 const s=surfaces[kind],grip=s.grip<1?min(1,s.grip*c.loose):s.grip,d=new Drivetrain(c),h=1/60,table=[];let v=0,ax=0
 for(let i=0;i<60*75&&table.length<60;i++){
  const shift=c.mass*ax*c.cg/c.base,w=[1-c.front,c.front].map((k,f)=>max(0,c.mass*G*k+(f?-shift:shift))/2)
  const f=d.step(h,[0,1,2,3].map(k=>({load:w[k%2],vx:v,vy:0,kind,grip})),{gas:1,sport:true,speed:v}).reduce((a,o)=>a+o.fx,0)-.6*c.drag*v*v-c.mass*G*s.roll
  ax+=(f/c.mass-ax)*.2;v+=f/c.mass*h
  if(v>=table.length*2)table.push(max(0,ax))
  if(i>600&&ax<.03)break
 }
 pulls.set(id,table);return table
}
export const thrust=(table,v)=>{const f=max(0,v)/2,i=floor(f);return i>=table.length-1?0:table[i]+(table[i+1]-table[i])*(f-i)}
// The fastest speed at every point of a course: cornering grip, then braking backwards
// and acceleration forwards. pace scales the whole driver.
export function pace(track,c,k=1){
 const {count,bend,mid,closed,step,wrap}=track,v=new Float64Array(count),brake=new Float64Array(count),tables={}
 for(let i=0;i<count;i++){
  const kind=mid[i].kind,s=surfaces[kind],b=max(abs(bend[i]),1e-5);let u=30
  for(let j=0;j<3;j++)u=min(c.limit/3.6,sqrt(cornering(c,u,kind)*.93*G/b))
  v[i]=u*k;brake[i]=min(c.brakes,c.grip[0]*(c.halt||1)*(s.grip<1?min(1,s.grip*c.loose):s.grip))*G*.82*k*k;tables[kind]??=pull(c,kind)
 }
 const n=closed?count*2:count
 for(let q=n-2;q>=0;q--){const i=q%count,j=wrap(i+1);v[i]=min(v[i],sqrt(v[j]*v[j]+2*brake[i]*step))}
 const free=Float64Array.from(v)
 if(!closed)v[0]=min(v[0],6)
 for(let q=1;q<n;q++){const i=q%count,j=wrap(i-1);v[i]=min(v[i],sqrt(v[j]*v[j]+2*thrust(tables[mid[i].kind],v[j])*k*step))}
 let time=0;for(let i=0;i<count;i++)time+=step/max(v[i],1)
 // limit: what the corners allow. v: what the car reaches from a rolling start.
 return {limit:free,v,brake,tables,time}
}
// Distance along the course and to the left or right of it, searched near the last place.
export function locate(track,x,z,near=-1,reach=30){
 const {mid,count,closed,wrap,step}=track;let best=Infinity,at=0
 const from=near<0?0:near-reach,to=near<0?count-1:near+reach
 for(let q=from;q<=to;q++){
  if(!closed&&(q<0||q>=count))continue
  const i=wrap(q),p=mid[i],d=(x-p.x)**2+(z-p.z)**2;if(d<best){best=d;at=i}
 }
 const p=mid[at],dx=x-p.x,dz=z-p.z,along=clamp(dx*p.tx+dz*p.tz,-step,step)
 return {i:at,s:at*step+along,side:dx*-p.tz+dz*p.tx,off:sqrt(best)}
}
