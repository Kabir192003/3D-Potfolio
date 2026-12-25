// The Hoshimi Loop, an elevated monorail. Its beam rides on portal frames with their
// legs on the pavement, so nothing stands in the road. Two trains call at three stops.
import * as T from 'three'
import {scene} from './art.js'
import {solid,room} from './land.js'
import {metro,lane,AVENUE,STREET,wideU,wideV,lines} from './metromap.js'
import {GLASS,PANE,PAINT,LIGHT,CONCRETE,LOUVRE,STONE,SIGN,CLOTH,BODYWORK,CABIN,wideUV,posterUV} from './metroface.js'
import {Y,KERB,part,put,batch,signPanel,meshOf,drum,loft,kit} from './metrokit.js'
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
// The way into Akari Lane stays open: no foot of a frame may stand there.
const mouth=(x,z)=>abs(x-lane.x)<4.6&&z>lane.z0-9&&z<lane.z0+lane.length+20
// How near the closest train is to a point and how fast it runs, for the sound it makes.
export const passing={list:null,at(x,z){let best={d:999,v:0};for(const t of this.list||[]){for(const c of [-1,0,1]){const p=at(t.s+c*18),d=hypot(p[0]-x,p[1]-z);if(d<best.d)best={d,v:t.v}}}return best}}
// Where a stair and a lift tower meet the pavement, along and across from the middle of a stop.
const STAIR=[-27.5,-6],LIFT=20,footway=n=>(n===1?AVENUE:STREET)+2.7
export function planMonorail(){
 // The feet of the stations keep their places as well.
 for(const [n,s] of stops.entries()){
  const [x,z]=at(s),r=heading(s),o=footway(n),legs=[];for(const e of [-1,1]){for(let a=STAIR[0]-1.5;a<STAIR[1];a+=1.1)legs.push([a,e*o]);for(const a of [LIFT-1,LIFT,LIFT+1])legs.push([a,e*(o+.3)])}
  portals.push({x,z,r,station:true,legs:legs.map(([a,b])=>[x+cos(r)*a+sin(r)*b,z-sin(r)*a+cos(r)*b])})
 }
 let due=0
 for(let s=8;s<len;s++){
  if(s<due)continue
  const [x,z]=at(s),r=heading(s),nx=sin(r),nz=cos(r),u=x-metro.x,v=z-metro.z,turning=abs(abs(cos(r))-abs(sin(r)))<.97
  const half=(abs(sin(r))>.7?wideU(round(u/82)*82):wideV(round(v/89)*89))?AVENUE:STREET,off=half+1.15,legs=[-off,off].map(o=>[x+nx*o,z+nz*o])
  if(turning||legs.some(p=>room(p[0],p[1])<.9||mouth(p[0],p[1]))||lines.u.some(l=>abs(cos(r))>.5&&abs(u-l)<13)||lines.v.some(l=>abs(sin(r))>.5&&abs(v-l)<13))continue
  portals.push({x,z,r,off,legs});due=s+24
 }
}
// A shape drawn through a list of places: every ring is an outline [across, up] at a station of the track.
function drawn(g,c,type,shape,rows,closed=true){
 for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i];for(let j=0;j<(closed?shape.length:shape.length-1);j++){const p=shape[j],q=shape[(j+1)%shape.length],w=(o,[z,y])=>[o.x+o.nx*z,TOP+y,o.z+o.nz*z];g.quad(c,type,w(a,p),w(a,q),w(b,q),w(b,p),hypot(q[0]-p[0],q[1]-p[1]),b.s-a.s,0,a.s)}}
}
const spot=s=>{const [x,z]=at(s),r=heading(s);return {x,z,s,nx:sin(r),nz:cos(r),r}}
// Concrete beam: wide at the head and the foot, slimmer between, where the guide wheels run.
const beam=[[-.425,0],[-.425,-.24],[-.35,-.36],[-.35,-1.14],[-.425,-1.26],[-.425,-1.5],[.425,-1.5],[.425,-1.26],[.35,-1.14],[.35,-.36],[.425,-.24],[.425,0]]
// Steel frame over the street: tapering legs that curve into the crossbeam, seen from the front as [across, up].
function frame(off){
 const H=TOP-Y-1.62,R=1.9,out=[],inn=[],n=8 // foot of the leg to the middle of the beam
 out.push([off+.36,0]);inn.push([off-.36,0]);out.push([off+.47,H-R-.1]);inn.push([off-.47,H-R-1.15])
 for(let i=0;i<=n;i++){const a=i/n*PI/2;out.push([off+.47-R*(1-cos(a)),H-R+R*sin(a)]);inn.push([off-.47-1.5*(1-cos(a)),H-R-1.15+1.5*sin(a)])}
 out.push([0,H]);inn.push([0,H-.98]);return {out,inn}
}
export function monorail(){
 const steel=0xd3d8d8,dark=0x4b5155
 for(const [m,p] of portals.entries()){
  if(p.station)continue
  const q=batch(p.x,p.z,420),b=q.base,{out,inn}=frame(p.off),t=.42
  put(b,part(k=>{
   for(const e of [-1,1]){
    for(let i=1;i<out.length;i++){
     const [a,c]=[out[i-1],out[i]],[d,f]=[inn[i-1],inn[i]],w=(o,x)=>[x,o[1],e*o[0]],q4=(...v)=>{if(e<0)v.reverse();k.quad(steel,PAINT,...v,1,1)};k.seed=.55
     q4(w(a,t),w(d,t),w(f,t),w(c,t));q4(w(d,-t),w(a,-t),w(c,-t),w(f,-t));q4(w(a,-t),w(a,t),w(c,t),w(c,-t));q4(w(d,t),w(d,-t),w(f,-t),w(f,t))
    }
    // Welded joints, a drain, a hatch and the number of the frame.
    k.seed=.6;for(const y of [3.1,TOP-Y-4.9])k.box(0xb9bfbf,0,y,e*p.off,.90,.05,1.0,PAINT);k.box(0x8b9193,-.47,3.6,e*(p.off+.12),.07,7.2,.07,PAINT);k.box(0xbcc2c2,.435,1.9,e*p.off,.03,.62,.40,PAINT)
    k.seed=.2;const uv=wideUV(24);k.quad(0xffffff,CLOTH,[.45,2.62,e*p.off+.3],[.45,2.62,e*p.off-.3],[.45,2.77,e*p.off-.3],[.45,2.77,e*p.off+.3],uv[2],uv[3],uv[0],uv[1])
    // Concrete foot with a striped guard for the bumpers of passing cars.
    k.seed=.5;k.box(0xa9a8a2,0,.45,e*p.off,1.2,.9,1.15,CONCRETE);for(let i=0;i<5;i++)k.box(i%2?0x1a1c1d:0xf0b400,0,.24+i*.13,e*p.off,1.23,.13,1.18,PAINT)
    // A light in the elbow washes the frame at night.
    k.box(0xbfeaf0,0,TOP-Y-3.0,e*(p.off-1.02),.5,.05,.05,LIGHT)
   }
   // Two bearings carry the beam.
   k.seed=.3;for(const x of [-.24,.24])k.box(dark,x,TOP-Y-1.56,0,.3,.12,1.0,PAINT);for(const e of [-1,1]){k.box(dark,0,TOP-Y-1.25,e*.56,.7,.6,.10,PAINT);k.wire(0x8b9193,[0,TOP-Y-1.6,e*.95],[0,TOP-Y-1.0,e*.6],.04)}
  }),p.x,Y,p.z,p.r)
  for(const [x,z] of p.legs)solid(x,Y,z,1.2,9,1.15,p.r)
  // Every other frame carries a round mirror-black signal beside the beam.
  if(m%2)put(q.near,part(k=>{k.seed=.4;k.box(0x2a2e31,0,TOP-Y-.4,1.35,.18,.7,.32,PAINT);k.box(0x39e59a,.1,TOP-Y-.22,1.35,.02,.16,.16,LIGHT);k.box(0x4a1512,.1,TOP-Y-.55,1.35,.02,.16,.16,PAINT);k.wire(0x55595b,[0,TOP-Y-1.55,1.2],[0,TOP-Y-.75,1.35],.04)}),p.x,Y,p.z,p.r)
 }
 // The beam in spans of about 24 m with steel finger plates between them, bent smoothly round the corners.
 const joints=[...portals.filter(p=>!p.station).map(p=>nearestTo(p.x-metro.x,p.z-metro.z))].sort((a,b)=>a-b)
 for(const [i,a] of joints.entries()){
  const e=i+1<joints.length?joints[i+1]:joints[0]+len;let s=a
  while(s<e-.5){
   const to=min(e,s+48),mid=spot((s+to)/2),q=batch(mid.x,mid.z,420),rows=[],n=max(2,round((to-s)/2));for(let j=0;j<=n;j++)rows.push(spot(s+(to-s)*j/n))
   q.base.seed=.5;drawn(q.base,0xd6d3ca,CONCRETE,beam,rows)
   // Power rails in the hollow of each side, on insulators, and a cable tray below the foot.
   q.near.seed=.3;for(const e_ of [-1,1]){drawn(q.near,0x9fa6a8,PAINT,[[e_*.36,-.70],[e_*.36,-.80],[e_*.43,-.80],[e_*.43,-.70]],rows);drawn(q.near,0x2f3437,PAINT,[[e_*.35,-.95],[e_*.35,-1.0],[e_*.39,-1.0],[e_*.39,-.95]],rows)}
   for(let v=s;v<to;v+=3){const o=spot(v);put(q.near,part(k=>{k.seed=.4;for(const e_ of [-1,1])k.box(0x7a4a34,0,-.75,e_*.375,.10,.18,.05,PAINT)}),o.x,TOP,o.z,o.r)}
   s=to
  }
  const o=spot(a),q=batch(o.x,o.z,300);put(q.near,part(k=>{k.seed=.3;k.box(0x7d8386,0,.006,0,.34,.02,.84,PAINT);for(let i=-3;i<4;i++)k.box(0x2b2f31,0,.018,i*.12,.30,.004,.03,PAINT);for(const e_ of [-1,1])k.box(0x33383b,0,-.75,e_*.43,.06,1.5,.02,PAINT)}),o.x,TOP,o.z,o.r)
 }
 for(const [n,s] of stops.entries())station(s,n)
 trains()
}
// A stop: two side platforms with glass screens and sliding doors, a vaulted roof of ribs and glass, a covered
// stair and a lift on each pavement.
const HALL=27,DECK=.35 // half the length, floor of the platform above the top of the beam
function station(s,n){
 const [x,z]=at(s),r=heading(s),q=batch(x,z,620),o=footway(n),L=HALL,F=DECK,white=0xe6eaea,dark=0x3a4044,teal=0x1d8a92
 const arc=(f,e)=>[4.35+1.75*(1-f*f),e*f*6.0],DOOR=[-1.5,-.5,.5,1.5].flatMap(c=>[-3.35,3.35].map(d=>c*CAR+d))
 const b=part(k=>{
  for(const e of [-1,1]){
   const flip=(...v)=>e<0?v.reverse():v
   // Floor on two edge beams and cross ribs, the tactile strip, joints in the paving.
   k.seed=.5;k.box(0xb8b6ae,0,F-.16,e*3.72,2*L,.32,3.9,CONCRETE);for(const w of [1.95,5.45])k.box(0xcdd2d2,0,F-.62,e*w,2*L,.62,.22,PAINT);for(let i=0;i<=9;i++)k.box(0xcdd2d2,-L+.2+i*(2*L-.4)/9,F-.55,e*3.7,.2,.5,3.4,PAINT)
   k.seed=.6;k.box(0xc9c4b8,0,F+.01,e*3.72,2*L,.02,3.86,STONE);k.box(0xf2b81c,0,F+.025,e*2.35,2*L-1,.012,.32,PAINT)
   // Platform screens: glass panels between posts, and a pair of leaves with a yellow edge at every train door.
   k.seed=.1;let a=-L+.4;for(const d of [...DOOR,L+1.25]){const to=min(L-.4,d-.85);if(to-a>.3){k.box(0xa9c0c4,(a+to)/2,F+.72,e*1.86,to-a,1.1,.03,PAINT);k.box(white,(a+to)/2,F+1.32,e*1.86,to-a,.10,.12,PAINT);k.box(teal,(a+to)/2,F+.12,e*1.86,to-a,.24,.10,PAINT);for(let v=a;v<=to+.01;v+=(to-a)/max(1,round((to-a)/1.6)))k.box(0x9aa2a6,v,F+.7,e*1.86,.06,1.4,.12,PAINT)}
    if(d<L){for(const h of [-1,1]){k.box(0xb7cbce,d+h*.40,F+.72,e*1.80,.78,1.14,.03,PAINT);k.box(0xf2b81c,d+h*.03,F+.72,e*1.80,.04,1.2,.045,PAINT);k.box(white,d+h*.95,F+.70,e*1.86,.22,1.5,.24,PAINT);k.box(0x39e59a,d+h*.95,F+1.38,e*1.735,.10,.05,.01,LIGHT)}}a=d+.85}
   // Outer wall: a low panel, clear glass above it and the ribs of the roof, one piece from the floor to the ridge.
   k.box(white,0,F+.5,e*5.62,2*L,1,.10,PAINT);k.box(teal,0,F+1.02,e*5.62,2*L,.06,.14,PAINT);for(const y of [1.45,2.6])k.box(0x9aa2a6,0,F+y,e*5.64,2*L,.05,.05,PAINT)
   k.seed=.3;for(let i=0;i<=9;i++){const u=-L+.15+i*(2*L-.3)/9;k.box(white,u,F+1.9,e*5.86,.24,4.9,.30,PAINT);for(let j=0;j<6;j++){const [y0,z0]=arc(1-j/6,e),[y1,z1]=arc(1-(j+1)/6,e),l=hypot(y1-y0,z1-z0);k.box(white,u,(y0+y1)/2+F-.12,(z0+z1)/2,.22,.34,l+.08,PAINT,-atan2(y1-y0,z1-z0)*1+(e>0?PI:0))}}
   // The skin: white panels at the sides, glass along the crown.
   for(let j=0;j<6;j++){const [y0,z0]=arc(1-j/6,e),[y1,z1]=arc(1-(j+1)/6,e),glass=j>3;k.seed=.2;for(let i=0;i<9;i++){const u=-L+.15+i*(2*L-.3)/9,w=(2*L-.3)/9;if(glass){k.box(0xc9d0d1,u+w/2,(y0+y1)/2+F,(z0+z1)/2,w,.05,.07,PAINT);k.box(0xc9d0d1,u+w/2,y1+F,z1,w,.05,.07,PAINT);continue}k.quad(0xeef0ef,PAINT,...flip([u,y0+F,z0],[u+w,y0+F,z0],[u+w,y1+F,z1],[u,y1+F,z1]),w,1)}}
   k.box(teal,0,F+4.22,e*6.12,2*L+.9,.40,.16,PAINT);k.box(0xdff6fa,0,F+4.0,e*6.10,2*L+.7,.05,.06,LIGHT)
   // Lines of light above the platform edge.
   for(const w of [2.7,4.6]){k.box(0xf3f8ff,0,F+3.95,e*w,2*L-3,.05,.12,LIGHT);k.box(dark,0,F+4.02,e*w,2*L-2.8,.10,.2,PAINT);for(let i=0;i<8;i++)k.box(dark,-L+3+i*(2*L-6)/7,F+4.5,e*w,.03,.95,.03,PAINT)}
   // Seats back to back, drinks, posters, the name of the stop.
   for(const c of [-10,2,12]){k.seed=.4;for(let i=0;i<4;i++){k.box(teal,c-1+i*.62,F+.45,e*4.95,.52,.06,.46,PAINT);k.box(teal,c-1+i*.62,F+.76,e*5.17,.52,.52,.05,PAINT)}k.box(dark,c-.07,F+.38,e*4.95,2.5,.07,.10,PAINT);for(const d of [-1,.9])k.box(dark,c+d,F+.18,e*4.95,.07,.36,.4,PAINT)}
   for(const c of [-15.5,-14.4,7.6])put(k,kit.vending(),c,F+.02,e*5.1,e>0?PI:0)
   for(const [i,c] of [-19,-6,17].entries()){const uv=posterUV((i*5+n*3+(e>0?8:0))%16),m=e*5.52;k.seed=.8;k.quad(0xffffff,CLOTH,...flip([c+.62,F+1.15,m],[c-.62,F+1.15,m],[c-.62,F+2.9,m],[c+.62,F+2.9,m]),1,1);const h=k.finish.length-16,u=[[0,0],[1,0],[1,1],[0,1]];(e<0?u.reverse():u).forEach(([a,c_],j)=>{k.finish[h+j*4]=uv[0]+uv[2]*a;k.finish[h+j*4+1]=uv[1]+uv[3]*c_})}
   // Clock and departures.
   for(const c of [-8,9]){k.seed=.4;k.box(0x14181b,c,F+3.25,e*3.6,.18,.52,1.9,PAINT);for(const d of [-1,1]){k.box(0xffa63a,c+d*.095,F+3.38,e*3.6,.006,.08,1.5,LIGHT);k.box(0x6fe0a0,c+d*.095,F+3.14,e*3.75,.006,.08,1.1,LIGHT)}k.box(dark,c,F+3.75,e*3.6,.04,.5,.04,PAINT)}
  }
  // Two rows of columns under the hall, like the frames along the line.
 })
 put(q.base,b,x,TOP,z,r)
 for(let u of [-L+3,-L/3+1,L/3+1.5,L-2]){const {out,inn}=frame(o-1.75),foot=(u,e)=>[x+cos(r)*u+sin(r)*e*(o-1.75),z-sin(r)*u+cos(r)*e*(o-1.75)];while([-1,1].some(e=>mouth(...foot(u,e))))u+=.5;const [cx,cz]=[x+cos(r)*u,z-sin(r)*u];if([-1,1].some(e=>room(cx+sin(r)*e*(o-1.75),cz+cos(r)*e*(o-1.75))<.6))continue
  put(q.base,part(k=>{for(const e of [-1,1])for(let i=1;i<out.length;i++){const a=out[i-1],c=out[i],d=inn[i-1],f=inn[i],t=.4,w=(v,x_)=>[x_,v[1]-.1,e*v[0]],q4=(...v)=>{if(e<0)v.reverse();k.quad(0xd3d8d8,PAINT,...v,1,1)};k.seed=.55;q4(w(a,t),w(d,t),w(f,t),w(c,t));q4(w(d,-t),w(a,-t),w(c,-t),w(f,-t));q4(w(a,-t),w(a,t),w(c,t),w(c,-t));q4(w(d,t),w(d,-t),w(f,-t),w(f,t))}}),cx,Y,cz,r)
  for(const e of [-1,1])solid(cx+sin(r)*e*(o-1.75),Y,cz+cos(r)*e*(o-1.75),.95,8,.95,r)}
 for(const e of [-1,1]){
  // Stair along the pavement under a glass roof, with a light under every flight, and the lift tower.
  const rise=TOP+F-Y-KERB,[a0,a1]=STAIR,N=46,wide=1.5
  const st=part(k=>{
   const Z=e*(o+.05),pitch=atan2(rise,a1-a0),l=hypot(rise,a1-a0),mx=(a0+a1)/2,my=rise/2
   for(let i=0;i<N;i++){k.seed=.6;k.box(0xb9b6ae,a0+(i+.5)*(a1-a0)/N,(i+1)*rise/N-.09,Z,(a1-a0)/N+.02,.18,wide,STONE)}
   k.seed=.4;for(const d of [-1,1]){k.box(0xcdd2d2,mx,my-.28,Z+d*(wide/2+.05),l,.62,.10,PAINT,0,pitch);k.box(0xa9c0c4,mx,my+.72,Z+d*(wide/2+.05),l,.72,.03,PAINT,0,pitch);k.box(0x9aa2a6,mx,my+1.15,Z+d*(wide/2-.04),l,.05,.05,PAINT,0,pitch);for(let i=0;i<=8;i++){const u=a0+i*(a1-a0)/8,y=rise*i/8;k.box(0xe6eaea,u,y+1.35,Z+d*(wide/2+.08),.10,2.9,.10,PAINT)}}
   k.box(0xeef0ef,mx,my+2.95,Z,l+.6,.10,wide+.6,PAINT,0,pitch);k.box(0xf3f8ff,mx,my+2.87,Z,l-1,.04,.14,LIGHT,0,pitch);k.box(0x1d8a92,mx,my+2.95,Z+e*(wide/2+.32),l+.6,.24,.06,PAINT,0,pitch)
   // Landing from the stair to the platform, and the entrance sign.
   k.seed=.5;k.box(0xb8b6ae,a1+1.1,rise-.14,Z,2.4,.28,wide+.3,CONCRETE);k.box(0x1b5fae,a0-.25,2.95,Z,.16,.62,1.9,PAINT);k.seed=.15;const uv=wideUV(7);k.quad(0xffffff,SIGN,[a0-.34,2.68,Z-.9],[a0-.34,2.68,Z+.9],[a0-.34,3.22,Z+.9],[a0-.34,3.22,Z-.9],uv[2],uv[3],uv[0],uv[1])
   // Lift: a glass shaft in a steel cage.
   const X=LIFT,w=1.05;k.seed=.1;k.box(0x59666c,X,(rise+3)/2,e*(o+.3),2*w-.08,rise+3,2*w-.08,GLASS);k.seed=.3;for(const c of [-1,1])for(const d of [-1,1])k.box(0xe6eaea,X+c*w,(rise+3.2)/2,e*(o+.3)+d*w,.14,rise+3.2,.14,PAINT);for(let y=2.9;y<rise+3;y+=2.45)for(const d of [-1,1]){k.box(0xe6eaea,X,y,e*(o+.3)+d*w,2*w,.12,.10,PAINT);k.box(0xe6eaea,X+d*w,y,e*(o+.3),.10,.12,2*w,PAINT)}k.box(0xeef0ef,X,rise+3.25,e*(o+.3),2*w+.5,.14,2*w+.5,PAINT);k.box(0xdff6fa,X,rise+3.12,e*(o+.3),2*w+.3,.06,2*w+.3,LIGHT);k.box(0xc3cacc,X-w-.02,1.1,e*(o+.3),.05,2.2,1.2,PAINT)
  });put(q.base,st,x,Y+KERB,z,r)
  const P=(a,c)=>[x+cos(r)*a+sin(r)*c,z-sin(r)*a+cos(r)*c];for(let i=0;i<5;i++){const [sx,sz]=P(a0+(i+.5)*(a1-a0)/5,e*(o+.05));solid(sx,Y,sz,(a1-a0)/5+.05,min(9,1.2+rise*(i+1)/5),wide+.3,r)}const [lx,lz]=P(LIFT,e*(o+.3));solid(lx,Y,lz,2.3,12,2.3,r)
  const sign=signPanel(wideUV([7,23,25][n]),6.4,1.46,.16);for(const c of [-1,1]){const [sx,sz]=P(c*14,e*6.35);put(q.near,sign,sx,TOP+F+3.05,sz,r+(e>0?0:PI))}
 }
}
// Four cars with a rounded nose at both ends. Each follows the beam on its own two bogies.
const CAR=13.4,CARS=4
function carriage(front){
 return part(k=>{
  const L=CAR/2-.22,body=0xeef1f0,teal=0x12808a,half=[[1.22,-1.38],[1.38,-1.28],[1.45,-.95],[1.475,-.35],[1.48,.34],[1.48,.46],[1.47,1.0],[1.45,1.62],[1.41,1.98],[1.31,2.30],[1.12,2.55],[.84,2.71],[.45,2.78],[0,2.80]]
  // The nose leans back and draws in, more at the roof than at the lamps.
  const ring=x=>{const f=front?max(0,(x-L+2.7)/2.7):0;return [...half.map(([w,y])=>{const up=max(0,(y-.3)/2.5),lean=f*f*(.24+.42*up),back=f*f*f*up*1.15;return [x-back,y>.3?.3+(y-.3)*(1-.30*f*f):y+(y<-.5?.14*f*f:0),w*(1-lean)]}),...half.slice(0,-1).reverse().map(([w,y])=>{const up=max(0,(y-.3)/2.5),lean=f*f*(.24+.42*up),back=f*f*f*up*1.15;return [x-back,y>.3?.3+(y-.3)*(1-.30*f*f):y+(y<-.5?.14*f*f:0),-w*(1-lean)]})]}
  const st=front?[-L,0,L-2.7,L-2.2,L-1.75,L-1.35,L-1,L-.7,L-.45,L-.22,L-.08,L]:[-L,0,L],n=half.length*2-1
  k.seed=.05;loft(k,st.map(ring),(i,j)=>{const m=min(j,n-2-j),x=st[i];if(front&&x>=L-1.8&&m>=5&&m<=9)return [0x0b0d0f,PANE];if(m===3||m===2&&front&&x>L-1.8)return [teal,BODYWORK];if(m===4)return [0xf2f4f3,BODYWORK];return [m<2?0x4a5054:m>=11?0xb9c0c1:body,BODYWORK]})
  if(front){
   // A flat face closes the nose: black glass above, the painted apron with lamps below.
   const r=ring(L).map(p=>[p[0]+.012,p[1],p[2]]),a=r.slice(0,half.length);k.seed=.05;for(let j=0;j<half.length-1;j++){const m=(q)=>[q[0],q[1],-q[2]];k.quad(j>=5&&j<=10?0x0b0d0f:j===2||j===3?teal:j<2?0x4a5054:body,j>=5&&j<=10?PANE:BODYWORK,m(a[j]),m(a[j+1]),a[j+1],a[j])}
   k.seed=.2;for(const s of [-1,1]){k.box(0xf3f8ff,L+.01,.12,s*.70,.05,.07,.44,LIGHT);k.box(0xf3f8ff,L+.0,.24,s*.88,.05,.05,.12,LIGHT);k.box(0xff2a18,L+.01,-.02,s*.74,.045,.04,.34,LIGHT)}
   const uv=wideUV(7);k.quad(0xffffff,SIGN,[L-.62,1.80,.46],[L-.62,1.80,-.46],[L-.72,2.0,-.46],[L-.72,2.0,.46],uv[2],uv[3],uv[0],uv[1]);k.wire(0x17191b,[L+.0,.56,.12],[L-.38,1.45,.40],.014)
  }else{k.box(0x24282a,L+.16,.55,0,.34,3.3,2.5,LOUVRE)}
  k.box(0x24282a,-L-.16,.55,0,.34,3.3,2.5,LOUVRE)
  // Sides: a band of dark glass with the lit saloon behind it, two pairs of doors, seams and handles.
  for(const s of [-1,1]){
   const band=(x0,x1,y0,y1,out=.012)=>{const w=y=>s*((y<1?1.478:1.478-(y-1)*.055)+out),p=[[x0,y0,w(y0)],[x1,y0,w(y0)],[x1,y1,w(y1)],[x0,y1,w(y1)]];if(s<0)p.reverse();const h=k.finish.length;k.quad(0x0d1012,CABIN,...p,1,1);p.forEach((v,j)=>{k.finish[h+j*4]=(s>0?v[0]:-v[0])+20;k.finish[h+j*4+1]=v[1]+.95})},end=front?L-3.0:L-.35
   k.seed=.1+.1*(s>0);const doors=[-3.35,3.35];let a=-L+.35;for(const d of [...doors,99]){const to=min(end,d-.80);if(to-a>.4){const n_=max(1,round((to-a)/1.9)),w=(to-a)/n_;for(let i=0;i<n_;i++)band(a+i*w+.03,a+(i+1)*w-.03,.50,1.72)}a=d+.80}
   for(const d of doors){if(d+.8>end+.9)continue;k.seed=.1;k.box(0x2a2e30,d,.62,s*1.468,1.54,2.92,.02,PAINT);for(const h of [-1,1]){k.box(0xe9eceb,d+h*.375,.60,s*1.482,.71,2.84,.02,BODYWORK);k.seed=.1;band(d+h*.375-.23,d+h*.375+.23,.12,1.72,.026)}k.seed=.3;k.box(0xffc45a,d,2.10,s*1.455,.10,.05,.02,LIGHT);k.box(0x8e9698,d,-.90,s*1.48,1.5,.05,.06,PAINT)}
   k.seed=.4;for(const x of [-L+.08,...(front?[]:[L-.08])])k.box(0x9aa2a4,x,.5,s*1.47,.03,3.0,.02,PAINT);for(let i=0;i<5;i++)k.box(0x33393c,-L+1.6+i*2.1,-1.0,s*1.462,1.7,.02,.02,PAINT)
  }
  // Cooling on the roof, an aerial, the dark works round the beam.
  k.seed=.3;for(const x of front?[-3.2,.4]:[-3.4,3.4]){k.box(0xaab1b3,x,2.86,0,2.6,.30,1.5,PAINT);k.box(0x5b6265,x,3.015,0,2.2,.02,1.1,LOUVRE)}k.box(0x15181a,0,-1.30,0,2*L-.4,.14,2.3,PAINT)
 })
}
function trains(){
 const a=meshOf(carriage(true)),b=meshOf(carriage(false));if(!a)return
 const ends=new T.InstancedMesh(a.geometry,a.material,4),mids=new T.InstancedMesh(b.geometry,b.material,4)
 for(const m of [ends,mids]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.userData.unfaded=true;scene.add(m)}
 const list=[{s:stops[0],v:0,wait:3,to:0},{s:(stops[1]+stops[2])/2,v:12,wait:0,to:2}],M=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1),p=new T.Vector3()
 let last=0;passing.list=list
 // Placed on the track straight away: unplaced instances would sit at the world origin.
 const run={x:metro.x,z:metro.z+356,reach:1500,step(time){
  const dt=min(.1,max(0,time-last));last=time
  for(const [n,t] of list.entries()){
   const o=list[1-n],gap=((o.s-t.s)%len+len)%len-CAR*CARS-30
   if(t.wait>0){t.wait-=dt;if(t.wait<=0)t.to=(t.to+1)%stops.length}
   else{const d=((stops[t.to]-t.s)%len+len)%len,want=min(16,sqrt(2*.85*max(0,d-.05)),max(0,gap)*.5);t.v+=max(-1.6*dt,min(.9*dt,want-t.v));if(want<t.v)t.v=max(want,t.v-1.6*dt);t.s=(t.s+t.v*dt)%len;if(d<.25||d>len-2){t.v=0;t.wait=9;t.s=stops[t.to]}}
   for(let c=0;c<CARS;c++){
    const m=t.s+(1.5-c)*CAR,f=at(m+4),r=at(m-4),yaw=atan2(-(f[1]-r[1]),f[0]-r[0]);p.set((f[0]+r[0])/2,TOP+DECK,(f[1]+r[1])/2);q.setFromAxisAngle(up,c===CARS-1?yaw+PI:yaw);M.compose(p,q,one)
    if(c===0||c===CARS-1)ends.setMatrixAt(n*2+(c?1:0),M);else mids.setMatrixAt(n*2+c-1,M)
   }
  }
  ends.instanceMatrix.needsUpdate=mids.instanceMatrix.needsUpdate=true
 }}
 run.step(0);moving.push(run)
}
