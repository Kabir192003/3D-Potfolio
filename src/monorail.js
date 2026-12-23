// The Hoshimi Loop, an elevated monorail. Its beam rides on portal frames with their
// legs on the pavement, so nothing stands in the road. Two trains call at three stops.
import * as T from 'three'
import {scene} from './art.js'
import {solid,room} from './land.js'
import {metro,AVENUE,STREET,wideU,wideV,lines} from './metromap.js'
import {GLASS,PANE,PAINT,LIGHT,CONCRETE,LOUVRE,RIBBON,STEEL,STONE,wideUV,tallUV} from './metroface.js'
import {Y,KERB,part,put,batch,signPanel,meshOf,drum} from './metrokit.js'
import {moving} from './districts.js'

const {abs,min,max,floor,round,hypot,PI,sin,cos,atan2,sqrt}=Math
const W=-328,E=328,N=178,S=534,R=30,TOP=Y+9.7
// Centre line, one point per metre, clockwise from the north-west corner.
const track=[]
{
 const go=(x0,z0,x1,z1)=>{const l=hypot(x1-x0,z1-z0),n=round(l);for(let i=0;i<n;i++)track.push([metro.x+x0+(x1-x0)*i/n,metro.z+z0+(z1-z0)*i/n])}
 const bend=(cx,cz,a)=>{const n=round(R*PI/2);for(let i=0;i<n;i++){const q=a+i/n*PI/2;track.push([metro.x+cx+R*cos(q),metro.z+cz+R*sin(q)])}}
 go(W+R,N,E-R,N);bend(E-R,N+R,-PI/2);go(E,N+R,E,S-R);bend(E-R,S-R,0);go(E-R,S,W+R,S);bend(W+R,S-R,PI/2);go(W,S-R,W,N+R);bend(W+R,N+R,PI)
}
const len=track.length,at=s=>{const f=((s%len)+len)%len,i=floor(f),a=track[i],b=track[(i+1)%len],k=f-i;return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]}
const heading=s=>{const a=at(s-1),b=at(s+1);return atan2(-(b[1]-a[1]),b[0]-a[0])}
const nearestTo=(u,v)=>{let best=0,d=1e9;track.forEach((p,i)=>{const e=hypot(p[0]-metro.x-u,p[1]-metro.z-v);if(e<d){d=e;best=i}});return best}
export const stops=[nearestTo(-41,N),nearestTo(E,311),nearestTo(-123,S)]
// Portal frames: found first, so that street furniture can leave room for them.
export const portals=[]
export function planMonorail(){
 let due=0
 for(let s=8;s<len;s++){
  if(s<due)continue
  const [x,z]=at(s),r=heading(s),nx=sin(r),nz=cos(r),u=x-metro.x,v=z-metro.z,turning=abs(abs(cos(r))-abs(sin(r)))<.97
  const half=(abs(sin(r))>.7?wideU(round(u/82)*82):wideV(round(v/89)*89))?AVENUE:STREET,off=half+1.15,legs=[-off,off].map(o=>[x+nx*o,z+nz*o])
  if(turning||legs.some(p=>room(p[0],p[1])<.9)||lines.u.some(l=>abs(cos(r))>.5&&abs(u-l)<13)||lines.v.some(l=>abs(sin(r))>.5&&abs(v-l)<13))continue
  portals.push({x,z,r,off,legs});due=s+24
 }
}
export function monorail(){
 const white=0xe4e7e6,grey=0xa9a8a2
 for(const p of portals){
  const q=batch(p.x,p.z,420),g=q.base;g.seed=.5
  for(const [x,z] of p.legs){g.box(grey,x,(Y+TOP-2.6)/2,z,1.1,TOP-2.6-Y,1.1,CONCRETE);solid(x,Y,z,1.15,9,1.15,p.r)}
  put(g,part(k=>{k.seed=.5;k.box(grey,0,0,0,1.5,1.15,2*p.off+1.4,CONCRETE)}),p.x,TOP-2.05,p.z,p.r)
 }
 // Guide beam with a power rail, in lengths of three metres.
 let q=null;for(let s=0;s<len;s+=3){
  const [x,z]=at(s+1.5),r=heading(s+1.5);if(!q||hypot(q.x-x,q.z-z)>70)q=batch(x,z,420)
  put(q.base,part(k=>{k.seed=.5;k.box(0xb9b7b0,0,-.75,0,3.12,1.5,.86,CONCRETE)}),x,TOP,z,r);put(q.near,part(k=>{for(const e of [-1,1])k.box(0x5b6063,0,-.55,e*.47,3.1,.12,.08,PAINT)}),x,TOP,z,r)
 }
 for(const [n,s] of stops.entries())station(s,n)
 trains()
}
// Two side platforms under a bowed roof, a lift tower at each side.
function station(s,n){
 const [x,z]=at(s),r=heading(s),q=batch(x,z,520),L=58,lift=(n===1?AVENUE:STREET)+2.2
 const b=part(k=>{
  for(const e of [-1,1]){
   k.seed=.5;k.box(0xbdbab2,0,-.35,e*3.65,L,.5,3.7,CONCRETE);k.seed=.2;k.box(0xffcf4a,0,-.08,e*1.98,L,.03,.3,PAINT);k.box(0xf4faff,0,3.75,e*3.3,L-4,.08,.3,LIGHT)
   k.seed=.4;for(let i=0;i<14;i++){const a=-L/2+1+i*(L-2)/13;k.box(0xdfe3e3,a,1.9,e*5.35,.22,4.3,.22,PAINT);k.wire(0xdfe3e3,[a,4,e*5.35],[a,5.3,0],.12)}
   k.seed=.1;k.quad(0x59626a,GLASS,...(e>0?[[-L/2,-.1,5.45],[L/2,-.1,5.45],[L/2,2.4,5.45],[-L/2,2.4,5.45]]:[[L/2,-.1,-5.45],[-L/2,-.1,-5.45],[-L/2,2.4,-5.45],[L/2,2.4,-5.45]]),L,3.9)
   // Bowed roof in four strips.
   k.seed=.3;for(let i=0;i<4;i++){const p=f=>[f*6.1*e,4.05+1.35*(1-f*f)],[z0,y0]=p(i/4),[z1,y1]=p((i+1)/4);k.quad(0xe9ecea,PAINT,[-L/2-1,y0,z0],[L/2+1,y0,z0],[L/2+1,y1,z1],[-L/2-1,y1,z1],L,2)}
   k.box(0x2b8f93,0,3.95,e*6.15,L+2,.34,.14,PAINT)
   k.seed=.1;const w=e*lift;for(const [c,h] of [[-L/2+6,0]]){k.box(0x59626a,c,-(TOP-Y)/2+1.9,w,2.6,TOP-Y+3.6,2.4,GLASS);k.box(0xdfe3e3,c,3.75,w,2.8,.2,2.6,PAINT);k.box(0xbdbab2,c,-.35,e*(lift+4.2)/2,2.4,.4,lift-4,CONCRETE)}
   for(const c of [-14,14])k.box(0x7a5b3f,c,.35,e*4.8,3,.08,.5,PAINT)
  }
 })
 put(q.base,b,x,TOP+.35,z,r)
 for(const e of [-1,1]){const sx=x+cos(r)*(-L/2+6)+sin(r)*e*lift,sz=z-sin(r)*(-L/2+6)+cos(r)*e*lift;solid(sx,Y,sz,2.6,14,2.4,r)
  const sign=signPanel(wideUV([7,23,25][n]),7,1.6,.16);for(const c of [-1,1])put(q.near,sign,x+cos(r)*c*17+sin(r)*e*6.35,TOP+3,z-sin(r)*c*17+cos(r)*e*6.35,r+(e>0?0:PI))}
}
// Four articulated cars, each following the beam on its own two bogies.
const CAR=13.4,CARS=4
function carriage(front){
 return part(k=>{
  const L=CAR/2-.25,W=1.46,shape=[[.92,-1.35],[W,-.9],[W,1.05],[1.36,2.55],[1.0,3.02],[0,3.12]],ring=x=>{const f=front&&x>L-2.2?(x-L+2.2)/2.2:0,s=1-.30*f*f;return [...shape.map(([z,y])=>[x,y>1?1+(y-1)*(1-.55*f*f):y,z*s]),...shape.slice(0,-1).reverse().map(([z,y])=>[x,y>1?1+(y-1)*(1-.55*f*f):y,-z*s])]}
  const st=front?[-L,-L+2,0,L-2.2,L-1.6,L-1,L-.5,L]:[-L,0,L],n=ring(0).length
  for(let i=1;i<st.length;i++){const a=ring(st[i-1]),b=ring(st[i]);for(let j=0;j<n-1;j++){k.seed=.05;k.quad(j===1||j===n-3?0x1c8a90:0xf0f2f1,PAINT,a[j],b[j],b[j+1],a[j+1],1,1)}}
  for(const x of [-L,L]){const r=ring(x);for(let j=1;j<n-1;j++){k.seed=.05;k.quad(front&&x>0?0x101417:0x33393c,front&&x>0?PANE:PAINT,r[0],r[j],r[j+1],null)}}
  k.seed=.1;for(const s of [-1,1])for(let i=0;i<5;i++){const x=-L+1.1+i*2.35,door=i===1||i===3;if(front&&x>L-3.4)continue;const z=s*1.475,p=[[x,door?-.7:.45,z],[x+(door?1.3:1.9),door?-.7:.45,z],[x+(door?1.3:1.9),1.95,z*.985],[x,1.95,z*.985]];if(s<0)p.reverse();k.quad(0,PANE,...p,1,1);k.box(0xfff3da,x+.8,1.8,s*1.3,1.4,.08,.1,LIGHT)}
  k.box(0x3b4043,0,3.2,0,3.4,.3,1.5,LOUVRE);k.box(0x2a2e30,0,-1.45,0,2*L-1,.5,2.2,PAINT)
  if(front)for(const s of [-1,1]){k.box(0xf6faff,L-.02,.15,s*.62,.12,.2,.42,LIGHT);k.box(0xf6faff,L-.3,2,s*.2,.1,.1,.2,LIGHT)}
 })
}
function trains(){
 const a=meshOf(carriage(true)),b=meshOf(carriage(false));if(!a)return
 const ends=new T.InstancedMesh(a.geometry,a.material,4),mids=new T.InstancedMesh(b.geometry,b.material,4)
 for(const m of [ends,mids]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.userData.unfaded=true;scene.add(m)}
 const list=[{s:stops[0],v:0,wait:3,to:0},{s:(stops[1]+stops[2])/2,v:12,wait:0,to:2}],M=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1),p=new T.Vector3()
 let last=0
 // Placed on the track straight away: unplaced instances would sit at the world origin.
 const run={x:metro.x,z:metro.z+356,reach:1500,step(time){
  const dt=min(.1,max(0,time-last));last=time
  for(const [n,t] of list.entries()){
   const o=list[1-n],gap=((o.s-t.s)%len+len)%len-CAR*CARS-30
   if(t.wait>0){t.wait-=dt;if(t.wait<=0)t.to=(t.to+1)%stops.length}
   else{const d=((stops[t.to]-t.s)%len+len)%len,want=min(16,sqrt(2*.85*max(0,d-.05)),max(0,gap)*.5);t.v+=max(-1.6*dt,min(.9*dt,want-t.v));if(want<t.v)t.v=max(want,t.v-1.6*dt);t.s=(t.s+t.v*dt)%len;if(d<.25||d>len-2){t.v=0;t.wait=9;t.s=stops[t.to]}}
   for(let c=0;c<CARS;c++){
    const m=t.s+(1.5-c)*CAR,f=at(m+4),r=at(m-4),yaw=atan2(-(f[1]-r[1]),f[0]-r[0]);p.set((f[0]+r[0])/2,TOP+.35,(f[1]+r[1])/2);q.setFromAxisAngle(up,c===CARS-1?yaw+PI:yaw);M.compose(p,q,one)
    if(c===0||c===CARS-1)ends.setMatrixAt(n*2+(c?1:0),M);else mids.setMatrixAt(n*2+c-1,M)
   }
  }
  ends.instanceMatrix.needsUpdate=mids.instanceMatrix.needsUpdate=true
 }}
 run.step(0);moving.push(run)
}
