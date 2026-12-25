// Hoshimi Ring, the race circuit at the west end of the city: kerbs, barriers, gravel-side tyre walls,
// the pits, grandstands, boards and lights, and the city blocks along Circuit Road.
import * as T from 'three'
import {solid,height} from './land.js'
import {scene} from './art.js'
import {air} from './sky.js'
import {pavement as roads} from './pavement.js'
import {ring,lap,pit,pitOffset,straightLevel,barrierAt,GATE,ACCESS,circuitRoadX,ringShore,nearLap,cityBlocks,blockWest} from './circuitmap.js'
import {CONCRETE,PAINT,LIGHT,STEEL,GLASS,ROOF,PAVING,LAWN,LOUVRE,wideUV} from './metroface.js'
import {perimeter} from './metro.js'
import {batch,put,part,drum,signPanel,model,rect,soft,prism,pavement,tower,flats,reseed,rnd,span,pick,Y,KERB} from './metrokit.js'

const {hypot,atan2,abs,min,max,floor,ceil,round,PI,sin,cos}=Math
export const racewayStats={kerbs:0,barriers:0,tyres:0,seats:0,boards:0,crowd:0}
const n=lap.length,at=i=>lap[(i%n+n)%n],yawOf=q=>atan2(-q.tz,q.tx),once=f=>{let v;return ()=>v??=part(f)}
const beside=(q,o)=>[q.x+q.nx*o,q.z+q.nz*o]
// Runs of neighbouring stations round the lap where test holds, as [first,last]; last may pass n.
function runs(test,least){
 const on=lap.map((_,i)=>!!test(i)),out=[];if(on.every(Boolean))return [[0,n]]
 const first=on.indexOf(false);let from=-1
 for(let k=0;k<=n;k++){const i=first+k,ok=k<n&&on[i%n];if(ok&&from<0)from=i;if(!ok&&from>=0){if(i-from>=least)out.push([from,i-1]);from=-1}}
 return out
}
const cells=[]
const cell=i=>cells[floor((i%n+n)%n/42)]??=(()=>{const p=at(floor((i%n+n)%n/42)*42+21),q=batch(p.x,p.z,900);q.far=1500;q.nearReach=380;return q})()
// Sweep a profile of [out, up] points between two stations. off: metres to the right of the middle.
function sweep(g,c,type,profile,a,b,oa,ob,side){
 const p3=(q,o,[u,v])=>{const [x,z]=beside(q,o+side*u);return [x,q.y+v+(q.sink||0),z]},len=hypot(b.x-a.x,b.z-a.z);let v=0
 for(let i=1;i<profile.length;i++){const p=profile[i-1],q=profile[i],h=hypot(q[0]-p[0],q[1]-p[1]),f=[p3(a,oa,p),p3(b,ob,p),p3(b,ob,q),p3(a,oa,q)];if(side<0)f.reverse();g.quad(c,type,...f,len,h,a.s,v);v+=h}
}
// ---- kerbs ----------------------------------------------------------------------------
// Painted concrete, worn grey where the tyres run over it. One mesh for the whole lap.
function kerbs(){
 const pos=[],col=[],lay=[],ix=[],red=[.52,.022,.016],white=[.80,.79,.75]
 const near=(i,k)=>{const q=at(i);return (k?q.line:-q.line)>ring.half-2.7&&[-44,-30,-16,0,16,30].some(d=>abs(at(i+d).bend)>1/140)||(k?q.bend:-q.bend)>1/95}
 const wide=[0,1].map(k=>lap.map((_,i)=>{let on=false;for(let d=-3;d<=3;d++)on||=near(i+d,k);return on}))
 for(const k of [0,1]){
  const s=k?1:-1
  for(const [from,to] of runs(i=>wide[k][i]&&!(abs(at(i).x-GATE.x)<4&&abs(at(i).z-GATE.z)<GATE.open&&!k),6)){
   racewayStats.kerbs+=(to-from)*1.85
   for(let i=from;i<to;i++){
    const a=at(i),b=at(i+1),c=floor(i/1)%2?white:red,e=j=>min(1,(j-from)/3,(to-j)/3)
    // Rises from the tarmac to a rounded back, and tapers in and out along the track.
    const profile=[[-.12,-.02],[.02,.018],[.55,.05],[1.05,.085],[1.22,.06],[1.3,-.12]],first=pos.length/3
    for(const [q,f] of [[a,e(i)],[b,e(i+1)]])for(const [o,h] of profile){const [x,z]=beside(q,s*(ring.half+o));pos.push(x,q.y+(h>0?h*f+.012:h),z);col.push(...c);lay.push(o,f)}
    for(let m=0;m<5;m++){const u=first+m,v=u+6;s>0?ix.push(u,v,u+1,v,v+1,u+1):ix.push(u,u+1,v,v,u+1,v+1)}
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('lay',new T.Float32BufferAttribute(lay,2));g.setIndex(ix);g.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.7,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,{tarMap:roads.tarMap,tarNormal:roads.tarNormal})
  s.vertexShader='attribute vec2 lay;varying vec2 kerbAt;varying vec3 spot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nkerbAt=lay;spot=(modelMatrix*vec4(position,1.)).xyz;')
  s.fragmentShader='uniform highp sampler2DArray tarMap,tarNormal;varying vec2 kerbAt;varying vec3 spot;vec3 kerbScan;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec3 base=texture(tarMap,vec3(spot.xz*.25,6.)).rgb*5.556,stone=texture(tarMap,vec3(spot.xz*.5,4.)).rgb*5.556,broad=texture(tarMap,vec3(spot.zx*.0334,1.)).rgb*5.556;
    kerbScan=texture(tarNormal,vec3(spot.xz*.25,6.)).xyz;
    float rubber=smoothstep(.95,.1,kerbAt.x)*(.35+.65*smoothstep(.75,1.25,broad.g)),chip=smoothstep(1.25,1.55,stone.g*.7+broad.g*.5);
    diffuseColor.rgb*=mix(vec3(1.),base,.8)*mix(vec3(1.),stone,.30);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.195,.185)*stone,chip*.75);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.045,.047)*stone,rubber*.62);`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(.36+.5*kerbScan.z,.35,.9);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{vec2 t=(kerbScan.xy*2.-1.)*.8;normal=normalize(normal+(viewMatrix*vec4(t.x,0.,-t.y,0.)).xyz);}')
 }
 const m=new T.Mesh(g,mat);m.receiveShadow=true;m.matrixAutoUpdate=false;m.userData.unfaded=true;scene.add(m)
}
// ---- barriers -------------------------------------------------------------------------
const beam=[[.02,.40],[.075,.46],[.075,.505],[.015,.545],[.015,.58],[.075,.62],[.075,.665],[.02,.725]],high=beam.map(([o,u])=>[o,u+.42])
const post=once(k=>{k.seed=.5;k.box(0x8f9699,0,.55,0,.13,1.3,.07,STEEL)}),fencePost=once(k=>{k.seed=.5;k.box(0x83898c,0,1.9,0,.09,4.2,.09,STEEL);k.wire(0x83898c,[0,3.9,0],[0,4.6,-.55],.045)})
const tyreTop=once(k=>{k.seed=.5;for(const z of [-.34,.34])drum(k,0x17181a,0,0,z,.33,1.02,10,PAINT)})
// Where the barrier is left out: at the gate to the city and along the garages.
const shut=(i,k)=>{const q=at(i),on=abs(q.x-GATE.x)<4&&q.tz>.9;return !k&&on&&abs(q.z-GATE.z)<GATE.open||k&&on&&q.z>pit.garages[0]-14&&q.z<pit.garages[1]+14}
const stands=[],nearStand=(i,k)=>stands.some(s=>s.k===k&&(((i-s.i+n/2)%n+n)%n-n/2)*1.85<s.len/2+8&&(((i-s.i+n/2)%n+n)%n-n/2)*1.85>-s.len/2-8)
function barriers(){
 for(const k of [0,1]){
  const s=k?1:-1
  for(const [from,to] of runs(i=>!shut(i,k),5)){
   const whole=to-from>=n,off=i=>s*barrierAt(at(i),k)
   for(let i=from;i<to;i++){
    const q=cell(i),g=q.base,a=at(i),b=at(i+1),oa=off(i),ob=off(i+1);g.seed=.5
    sweep(g,0xb4babd,STEEL,beam,a,b,oa,ob,-s);sweep(g,0xb4babd,STEEL,high,a,b,oa,ob,-s);racewayStats.barriers+=1.85
    if(i%2===0){const [x,z]=beside(a,oa+s*.08);put(g,post(),x,a.y-.1,z,yawOf(a))}
    const fenced=nearStand(i,k)||a.off[k]>.45
    if(fenced){
     for(let h=0;h<7;h++)q.trim.wire(0x8b9194,[beside(a,oa+s*.25)[0],a.y+1.35+h*.42,beside(a,oa+s*.25)[1]],[beside(b,ob+s*.25)[0],b.y+1.35+h*.42,beside(b,ob+s*.25)[1]],.012)
     if(i%2===0){const [x,z]=beside(a,oa+s*.25);put(q.trim,fencePost(),x,a.y,z,yawOf(a)+(k?0:PI))}
    }
    // Tyres behind a belt of painted rubber guard the outside of the bends.
    if(a.off[k]>.55&&b.off[k]>.55){
     g.seed=.6;const c=floor(i/2)%2?0xe9e7e0:0x1d4f9e
     sweep(g,c,PAINT,[[1.42,.02],[1.42,.98],[1.34,1.04]],a,b,oa,ob,-s)
     for(const f of [.25,.75]){const x=a.x+(b.x-a.x)*f+a.nx*(oa-s*.72),z=a.z+(b.z-a.z)*f+a.nz*(oa-s*.72);put(q.near,tyreTop(),x,a.y+.02,z,yawOf(a))}
     racewayStats.tyres++
    }
   }
   for(let i=from;i<to;i+=3){
    const a=at(i),j=min(to,i+3),b=at(j),deep=a.off[k]>.55?1.4:.3,oa=off(i)-s*(deep/2-.1),ob=off(j)-s*(deep/2-.1),[x0,z0]=beside(a,oa),[x1,z1]=beside(b,ob),l=hypot(x1-x0,z1-z0)
    if(l>.05)solid((x0+x1)/2,(a.y+b.y)/2-.3,(z0+z1)/2,l+.12,1.6,deep,atan2(-(z1-z0),x1-x0),atan2(b.y-a.y,l))
   }
  }
 }
}
// ---- stands ---------------------------------------------------------------------------
const shirts=[0xd9d4c8,0x1c2430,0xb3261e,0x1f4f94,0x3b3f45,0xe0a020,0x2f6b4a,0x8a8f96,0xefece4,0x5a2430],skins_=[0xc79272,0x8d5a3c,0xe0b394,0x5d3a28]
const ROWS=13,DEEP=.86,RISE=.44
// Local x runs along the stand, z away from the track.
function section(w,roofed){
 return {body:part(k=>{
  const top=1.5+ROWS*RISE,back=ROWS*DEEP
  k.seed=.5;k.box(0xaaa7a0,0,.2,-.06,w,2.9,.16,CONCRETE)
  for(let r=0;r<ROWS;r++){
   const y=1.5+r*RISE,z=r*DEEP;k.seed=.5
   k.quad(0x9c9a94,CONCRETE,[-w/2,y,z+DEEP],[-w/2,y,z],[w/2,y,z],[w/2,y,z+DEEP],DEEP,w)
   k.quad(0x8d8a84,CONCRETE,[w/2,y,z+DEEP],[-w/2,y,z+DEEP],[-w/2,y+RISE,z+DEEP],[w/2,y+RISE,z+DEEP],w,RISE)
   if(r){const c=(r+floor(w))%5<2?0xe6e8ea:0x9d1f1c;for(const m of [-1,1]){const x0=m<0?-w/2+.2:.6,x1=m<0?-.6:w/2-.2;k.seed=.5;k.box(c,(x0+x1)/2,y+.40,z+.52,x1-x0,.06,.42,PAINT);k.box(c,(x0+x1)/2,y+.62,z+.74,x1-x0,.42,.05,PAINT)}}
  }
  // Sides, a ribbed back wall and the walkway along the top.
  for(const s of [-1,1])k.quad(0xa7a49d,CONCRETE,[s*w/2,-7,0],[s*w/2,-7,back],[s*w/2,top,back],[s*w/2,1.5,0],back,top)
  k.seed=.3;k.box(0x7f868a,0,(top-7)/2,back+1.9,w,top+7,.2,LOUVRE);k.box(0x9c9a94,0,top-.1,back+1,w,.2,2,CONCRETE)
  if(roofed){
   k.seed=.4;for(const x of [-w/2+.3,0,w/2-.3]){k.box(0xdfe3e4,x,top+2.9,back+1.7,.34,6.2,.34,PAINT);k.wire(0xdfe3e4,[x,top+5.8,back+1.7],[x,top+4.9,-1.4],.16);k.wire(0xdfe3e4,[x,top+3.2,back+1.6],[x,top+5.3,back-4.2],.10)}
   for(const [y0,d] of [[0,0],[.12,0]])k.quad(0xe9ebea,PAINT,[-w/2,top+4.95+y0,-1.7],[w/2,top+4.95+y0,-1.7],[w/2,top+6.1+y0,back+2.2],[-w/2,top+6.1+y0,back+2.2],w,back)
   k.box(0x9d1f1c,0,top+4.95,-1.75,w,.5,.1,PAINT)
   for(const x of [-w/4,w/4])k.box(0xf4faff,x,top+4.8,-1.2,2.2,.06,.35,LIGHT)
  }
 }),people:part(k=>{
  for(let r=1;r<ROWS;r++)for(let x=-w/2+.5;x<w/2-.4;x+=.62){if(abs(x)<.8||rnd()<.42)continue
   const y=1.5+r*RISE+.44,z=r*DEEP+.5,h=span(.46,.58);k.seed=.7;k.box(pick(shirts),x+span(-.06,.06),y+h/2,z,.42,h,.27,PAINT);k.box(pick(skins_),x,y+h+.14,z-.02,.19,.24,.2,PAINT);racewayStats.crowd++}
 })}
}
const kinds=[null,null,null]
function stand(i,k,len,roofed=true,gap=4.5){
 const count=round(len/12),q0=at(i),s=k?1:-1;stands.push({i:(i%n+n)%n,k,len})
 for(let m=0;m<count;m++){
  const j=i+round(((m+.5)*12-len/2)/1.85),q=at(j),o=s*(barrierAt(q0,k)+gap),along=(m+.5)*12-len/2
  // Straight along the tangent of its middle.
  const x=q0.x+q0.tx*along+q0.nx*o,z=q0.z+q0.tz*along+q0.nz*o,y=abs(q0.x+384)<3&&q0.tz>.9?straightLevel(z):q.y,yaw=yawOf(q0)+(k?0:PI),b=cell(j),v=(m+i)%3
  kinds[v]??=section(12.02,true);const sec=roofed?kinds[v]:(kinds[v+3]??=section(12.02,false))
  put(b.base,sec.body,x,y,z,yaw);put(b.near,sec.people,x,y,z,yaw);racewayStats.seats+=ROWS*18
  const depth=ROWS*DEEP+2;solid(x+q0.nx*s*depth/2,y-7,z+q0.nz*s*depth/2,12.1,11,depth,yaw)
 }
}
// ---- the pits -------------------------------------------------------------------------
function pits(){
 const [z0,z1]=pit.garages,bay=10,count=(z1-z0)/bay,F=pit.front,B=pit.back,H=4.7
 for(let b=0;b<count;b+=5){
  const za=z0+b*bay,zb=za+5*bay,zc=(za+zb)/2,y=straightLevel(zc),q=batch(F-8,zc,900);q.far=1700;q.nearReach=420;const g=q.base,t=q.near
  g.seed=.5;g.box(0xd7d6d1,(F+B)/2,y-1,zc,F-B,2.1,zb-za,CONCRETE)
  // Garages: open fronts, lit and painted inside, with a car's width of doors on both sides.
  for(let i=0;i<5;i++){
   const zi=za+(i+.5)*bay,team=[0x9d1f1c,0x17407c,0xd9d6cc,0x1b5c4a,0xd98a12,0x33363b][(b+i)%6];g.seed=.4
   for(const s of [-1,1])g.box(0xe4e4e0,F-5,y+H/2,zi+s*(bay/2-.15),10,H,.3,CONCRETE)
   g.box(0xb8bab8,F-9.8,y+H/2,zi,.3,H,bay-.5,CONCRETE);g.box(team,F-9.6,y+2.6,zi,.05,2.2,bay-.9,PAINT);g.box(0x8f9496,F-5,y+.07,zi,9.8,.04,bay-.6,PAINT)
   for(const s of [-1,0,1])t.box(0xf6fbff,F-4.6,y+H-.12,zi+s*2.7,6,.05,.18,LIGHT)
   g.box(0x2a2d30,F+.05,y+H-.45,zi,.25,.9,bay-.3,PAINT);g.box(0xc9ccca,F-.6,y+H-1.1,zi,.7,.4,bay-1,STEEL)
   // Benches, tool chests, tyres and the crew's pit board.
   t.seed=.5;for(const s of [-1,1]){t.box(team,F-7.6,y+.55,zi+s*3.9,1.4,.95,.7,PAINT);t.box(0x23262a,F-5.4,y+.5,zi+s*4,1.6,.85,.65,PAINT);for(let h=0;h<3;h++)drum(t,0x15161a,F-2.6,y+.1+h*.31,zi+s*4.1,.33,.29,12)}
   if((b+i)%3===0)put(t,signPanel(wideUV((b+i)%28),3.6,.8,.12),F+.25,y+H-.45,zi,PI/2)
   // The marked box in front of every garage.
   for(const s of [-1,1])t.box(0xf0efe9,-403.9,y+.02,zi+s*3.1,4.2,.012,.12,PAINT);t.box(0xf0efe9,-405.9,y+.02,zi,.12,.012,6.3,PAINT)
  }
  // Upstairs: glazed hospitality suites behind a balcony, and a roof terrace.
  g.seed=.35;const up=y+H
  g.box(0xdedfdc,(F+B)/2+.8,up+.2,zc,F-B+1.6,.4,zb-za,CONCRETE)
  prism(g,0x59626a,GLASS,rect(B,F-2,za+.02,zb-.02),up+.4,up+4.3);prism(g,0x8a8f94,LOUVRE,rect(B,F-9.95,za,zb),y-.2,up,{cap:0})
  g.box(0xe9ebea,(F+B)/2+1,up+4.6,zc,F-B+3,.5,zb-za,PAINT);g.box(0x9d1f1c,F+2.45,up+4.6,zc,.12,.52,zb-za,PAINT)
  for(let z=za;z<zb;z+=2.5){t.box(0xdfe3e4,F+1.4,up+.9,z,.05,1.05,.05,STEEL)}t.box(0xdfe3e4,F+1.4,up+1.42,zc,.07,.06,zb-za,STEEL);t.box(0xdfe3e4,F+1.4,up+.95,zc,.04,.04,zb-za,STEEL)
  for(let j=0;j<5;j++)put(g,signPanel(wideUV((b*3+j*5)%28),7.4,1.5,.2),F+2.62,up+5.6,za+(j+.5)*bay,PI/2)
  solid((F-9.9+B)/2,y,zc,F-9.9-B,9,zb-za);for(let i=0;i<=5;i++)solid(F-5,y,za+i*bay,10,4,.5);solid((F+B)/2,y+H,zc,F-B+1.6,.5,zb-za)
 }
 // Race control: a glass drum over the start line end of the building.
 {const x=F-7,z=z0-13,y=straightLevel(z),q=batch(x,z,900);q.far=2200;const g=q.base;g.seed=.4;drum(g,0xdcdedb,x,y-1,z,5.6,17,24,CONCRETE);g.seed=.3;drum(g,0x3d444b,x,y+16,z,8.4,4.2,28,GLASS,9);g.seed=.5;drum(g,0xe9ebea,x,y+20.2,z,9.7,.7,28,PAINT);drum(g,0x9d1f1c,x,y+15.6,z,8.6,.45,28,PAINT);drum(g,0x8d9497,x,y+20.9,z,.16,9,8,STEEL,.05);for(const a of [0,PI/2])put(g,signPanel(wideUV(0),9,2.2,.3),x+(a?5.75:0),y+11,z+(a?0:-5.75),a?PI/2:PI);solid(x,y,z,10,21,10)}
 // The pit wall with its stands for the crews.
 for(let z=pit.from;z<pit.to;z+=12){
  const y=straightLevel(z+6),q=cell(lap.reduce((b,p,i)=>abs(p.x+384)<3&&abs(p.z-z)<abs(lap[b].z-z)?i:b,0)),g=q.base;g.seed=.5
  g.box(0xd9d7d0,pit.wall,y+.4,z+6,.42,1.5,12.02,CONCRETE);g.box(floor(z/12)%2?0x9d1f1c:0xe9e7e0,pit.wall+.22,y+.72,z+6,.03,.5,12,PAINT);solid(pit.wall,y-.4,z+6,.5,1.65,12.05)
  for(let h=0;h<5;h++)q.trim.box(0x9aa0a3,pit.wall,y+1.4+h*.4,z+6,.02,.02,12,STEEL);for(const a of [3,9])q.trim.box(0x8f9699,pit.wall,y+2,z+a,.07,2.4,.07,STEEL)
  if(z>z0&&z<z1-12&&floor((z-z0)/12)%2===0){const t=q.near;t.box(0x2b2f33,pit.wall-1,y+.5,z+6,1.1,.9,3.6,PAINT);t.box(0xe9ebea,pit.wall-.9,y+2.9,z+6,2.1,.1,4.2,PAINT);for(const a of [-1.9,1.9])t.box(0x9aa0a3,pit.wall-1.4,y+1.7,z+6+a,.07,2.4,.07,STEEL);t.box(0x9fd8ff,pit.wall-.55,y+1.5,z+6,.06,.6,3,LIGHT);solid(pit.wall-1,y,z+6,1.2,1.4,3.8)}
 }
 // Trucks and motorhomes in the paddock.
 for(let z=z0+12,i=0;z<z1-6;z+=13,i++){
  const y=straightLevel(z),q=batch(-446,z,560),g=q.base,c=[0x9d1f1c,0x17407c,0xe4e4e0,0x1b5c4a,0x26292d,0xd98a12][i%6];g.seed=.4
  g.box(c,-446,y+2.5,z,13.6,2.95,2.5,PAINT);g.box(0xe9e7e0,-446,y+2.4,z+1.27,13,.4,.03,PAINT);g.box(0x1a1c1e,-446,y+.85,z,13.2,.35,2.2,PAINT);g.box(c,-437.6,y+1.95,z,2.3,2.7,2.46,PAINT);g.box(0x1f262b,-436.5,y+2.45,z,.12,1.05,2.2,GLASS)
  for(const x of [-451,-449.7,-448.4,-439.6,-437])for(const s of [-1,1]){const w=part(k=>drum(k,0x15161a,0,0,0,.52,.32,14));for(let v=0;v<w.pos.length;v+=3){const a=w.pos[v+1],b=w.norm[v+1];w.pos[v+1]=w.pos[v+2];w.pos[v+2]=-a;w.norm[v+1]=w.norm[v+2];w.norm[v+2]=-b}put(g,w,x,y+.55,z+(s>0?1.27:-.95))}
  if(i%2===0){g.box(0xe9ebea,-446,y+3.7,z+4.4,10,.12,5,PAINT);for(const x of [-450.6,-441.4])g.box(0x9aa0a3,x,y+1.8,z+6.7,.09,3.6,.09,STEEL)}
  solid(-444.6,y,z,16.4,4,2.6)
 }
}
// ---- the start, boards and lights -------------------------------------------------------
function gantry(i,w,label,lights){
 const q=at(i),g=cell(i).base,y=q.y,left=-(barrierAt(q,0)+.9),right=pitOffset(q.z)&&abs(q.x+384)<3?-pit.wall-384:barrierAt(q,1)+.9,yaw=yawOf(q)
 put(g,part(k=>{
  k.seed=.5;for(const z of [left,right])for(const x of [-.6,.6])k.box(0x2c3034,x,3.9,z,.28,8.2,.28,PAINT)
  const mid=(left+right)/2,l=right-left;for(const h of [6.9,8.1])for(const x of [-.6,.6])k.box(0x2c3034,x,h,mid,.16,.16,l,PAINT)
  for(let z=left;z<right-1;z+=1.6)for(const x of [-.6,.6])k.wire(0x2c3034,[x,6.9,z],[x,8.1,min(right,z+1.6)],.05)
  for(const way of [-1,1]){const s=signPanel(wideUV(label),min(l-3,15),1.7,.14);put(k,s,way*.78,7.55,mid,way*PI/2)}
  if(lights)for(let j=0;j<5;j++){const z=(j-2)*1.5;k.box(0x121416,-.95,6.15,z,.22,1.15,.72,PAINT);for(const h of [-.27,.27]){k.box(0xff2414,-1.07,6.15+h,z,.03,.36,.36,LIGHT)}}
 }),q.x,y,q.z,yaw)
 for(const o of [left,right]){const [x,z]=beside(q,o);solid(x,y,z,1.6,8,.5,yaw)}
}
function furniture(){
 const start=0
 gantry(start+4,20,0,true)
 // Chequered line and staggered boxes of the grid.
 const g=cell(0).trim,flat=(i,o,l,w,c)=>{const q=at(i);put(g,part(k=>{k.seed=.5;k.box(c,0,.014,0,l,.012,w,PAINT)}),...(([x,z])=>[x,q.y,z])(beside(q,o)),yawOf(q))}
 for(let r=0;r<2;r++)for(let c=0;c<20;c++){const q=at(0),o=-5.9+c*.62;put(g,part(k=>{k.seed=.5;k.box((r+c)%2?0xf2f1ec:0x101214,r*.62,.014,0,.62,.012,.62,PAINT)}),...(([x,z])=>[x,q.y,z])(beside(q,o)),yawOf(q))}
 for(let k=0;k<20;k++){const i=-round((8+k*8)/1.85),o=(k%2?1:-1)*2.2;const q=at(i),b=cell(i).trim;put(b,part(m=>{m.seed=.5;m.box(0xf0efe9,2.5,.014,0,.14,.012,2.3,PAINT);for(const s of [-1,1])m.box(0xf0efe9,1.9,.014,s*1.15,1.2,.012,.12,PAINT)}),...(([x,z])=>[x,q.y,z])(beside(q,o)),yawOf(q))}
 // Corners: braking boards before them, a marshal's post, and arrows of light at night.
 const corners=runs(i=>abs(at(i).bend)>1/75,8)
 corners.forEach(([from,to],c)=>{
  const k=at((from+to)>>1).bend>0?0:1,s=k?1:-1
  let calm=true;for(let d=12;d<70;d+=6)calm&&=abs(at(from-d).bend)<1/140
  if(calm)for(const [m,d] of [[3,150],[2,100],[1,50]]){const i=from-round(d/1.85),q=at(i),o=s*(barrierAt(q,k)-.75);if(shut(i,k))continue;const [x,z]=beside(q,o)
   put(cell(i).trim,part(b=>{b.seed=.5;b.box(0x2c3034,.05,.9,0,.06,1.9,.06,STEEL);b.box(0xf2f1ec,0,1.75,0,.05,1.5,.95,PAINT);for(let j=0;j<m;j++)b.box(0x101214,-.03,1.35+j*.4,0,.02,.2,.8,PAINT,.5)}),x,q.y,z,yawOf(q));racewayStats.boards++}
  {const i=from-4,q=at(i),o=s*(barrierAt(q,k)+2.4),[x,z]=beside(q,o);if(!shut(i,k)&&!nearStand(i,k)){const y=height(x,z);put(cell(i).base,part(b=>{b.seed=.5;b.box(0xe07a16,0,1.9,0,2.6,1.1,2,PAINT);b.box(0x8d9296,0,.65,0,2.4,1.5,1.8,CONCRETE);for(const u of [-1.2,1.2])for(const v of [-.9,.9])b.box(0x2c3034,u,3,v,.08,1.3,.08,STEEL);b.box(0xe9ebea,0,3.7,0,3,.12,2.5,PAINT);b.box(0x18a84a,0,2.9,-s*1.05,1,.6,.08,LIGHT)}),x,y,z,yawOf(q));solid(x,y,z,2.6,3.6,2,yawOf(q))}}
 })
 // Sponsor boards along the barriers, in long runs outside the bends.
 for(let i=6;i<n;i+=5)for(const k of [0,1]){
  const q=at(i);if(!(q.off[k]>.3||nearStand(i,k)||floor(i/60)%4===k)||shut(i,k)||shut(i+4,k)||q.off[k]>.55)continue
  const s=k?1:-1,o=s*(barrierAt(q,k)+.34),[x,z]=beside(q,o);put(cell(i).trim,signPanel(wideUV((floor(i/20)*7+k*3)%28),7.6,.95,.08),x,q.y+1.62,z,yawOf(q)+(k?PI:0));racewayStats.boards++
 }
 // Advertising bridges over both straights.
 const far=lap.findIndex(q=>abs(q.x+880)<2.5&&q.z>1880&&q.tx<0),north=lap.findIndex(q=>abs(q.x+800)<2.5&&q.z<1360&&q.tx>0);if(far>0)gantry(far,18,20,false);if(north>0)gantry(north,18,14,false)
 // Floodlight masts, so that a race can run at night.
 for(let i=20;i<n;i+=34){
  const q=at(i),k=floor(i/34)%2,s=k?1:-1,o=s*(barrierAt(q,k)+3.2),[x,z]=beside(q,o);if(k&&abs(q.x+384)<3||nearStand(i,k)||nearLap(x,z).d<ring.half+5)continue
  const y=height(x,z);if(y<.4)continue
  put(cell(i).base,part(b=>{b.seed=.5;drum(b,0x9aa1a4,0,-1,0,.24,17,10,STEEL,.12);b.box(0x2c3034,0,16,-s*.3,3.6,1.5,.16,PAINT);for(let u=-1;u<=1;u++)for(const v of [-.36,.36])b.box(0xf4faff,u*1.1,16+v,-s*.42,.8,.5,.06,LIGHT)}),x,y,z,yawOf(q));solid(x,y,z,.5,15,.5)
 }
}
// ---- the new blocks of the city -----------------------------------------------------------
const WALK=3.2
function blocks(plant,reserve){
 const x0=circuitRoadX+ACCESS+.6,x1=-270.2,cx=(x0+x1)/2,edges=cityBlocks
 edges.forEach(([z0,z1,kind],i)=>{
  reseed(771203+i*7919);const west=blockWest(z0,z1),mx=(west+x1)/2,cz=(z0+z1)/2,q=batch(mx,cz,260),w=x1-west,d=z1-z0
  const edge=soft(west,x1,z0,z1,3,5),a=[west+WALK,x1-.6,z0+WALK,z1-WALK],inner=soft(...a,1.6,5);pavement(q.base,inner,edge)
  const y=Y+KERB;for(let k=1;k<inner.length-1;k++)q.base.quad(kind==='park'?0x466b28:0x9d9a94,kind==='park'?LAWN:PAVING,[inner[0][0],y,inner[0][1]],[inner[k][0],y,inner[k][1]],[inner[k+1][0],y,inner[k+1][1]],null,1,1)
  // Paving closes the gap to the old quay.
  q.base.quad(0x9d9a94,PAVING,[-271,y-.012,z1-3],[-269,y-.012,z1-3],[-269,y-.012,z0+3],[-271,y-.012,z0+3],null,1,1)
  const m=ceil(d/30);for(let k=0;k<m;k++)solid(mx,Y-.5,z0+(k+.5)*d/m,w-.06,.5+KERB,d/m)
  reserve(mx,cz,hypot(w,d)/2)
  const [xa,xb,za,zb]=a
  if(kind==='shops')perimeter(q,xa,xb-6,za,zb,i===1)
  else if(kind==='towers'){tower(q,xa+3,xb-7,za+4,cz-7,span(58,92),i%3);tower(q,xa+5,xb-8,cz+7,zb-4,span(44,70),(i+2)%4);for(let k=0;k<5;k++)plant(17,xa+4+(xb-xa-8)*k/4,cz,span(.8,1.1),y)}
  else if(kind==='flats'){const s=min(24,(zb-za)/4);flats(q,xa+3,xb-7,za+4,za+18,9+i%4,[0,2]);flats(q,xa+3,xb-7,zb-18,zb-4,11,[0,2]);if(zb-za>84)flats(q,xa+3,xb-7,cz-7,cz+7,7,[0,2])}
  else for(let k=0;k<46;k++)plant(pick([2,4,1,16,17]),span(xa+2,xb-2),span(za+2,zb-2),span(.8,1.3),y,.35)
  // Lamps and trees along Circuit Road and behind, on the side of the old ring road.
  for(let z=z0+9;z<z1-6;z+=11){if(round((z-z0)/11)%3===1){put(q.near,model('lamp'),west+.75,y,z,-PI/2);solid(west+.75,y,z,.26,8,.26)}else plant(17,west+1,z,span(.75,.95),y,.3);if(kind!=='park')plant(4,xb-2.6,z,span(.75,1),y,.3)}
 })
}
export function buildRaceway(plant,reserve){
 // The kerbs wear the photographed surfaces, which the tests do not load.
 if(roads.tarMap)kerbs()
 // Stands: along the whole pit straight, and at the bends worth watching.
 const index=(x,z)=>lap.reduce((b,q,i)=>hypot(q.x-x,q.z-z)<hypot(lap[b].x-x,lap[b].z-z)?i:b,0)
 stand(index(-384,1550),0,192);stand(index(-384,1764),0,168)
 const corners=runs(i=>abs(at(i).bend)>1/60,8).map(([a,b])=>({i:(a+b)>>1,k:at((a+b)>>1).bend>0?0:1,turn:b-a}))
 for(const c of corners){const i=c.i+(c.turn>>1)+26,q=at(i);if(stands.length>7||nearStand(i,c.k)||abs(q.bend)>1/200||abs(q.x+384)<30)continue
  const s=c.k?1:-1,[x,z]=beside(q,s*(barrierAt(q,c.k)+12));if(ringShore(x,z)<14||nearLap(x,z).d<22)continue;stand(i,c.k,48,stands.length%2===0)}
 pits();furniture();barriers();blocks(plant,reserve)
 return racewayStats
}
