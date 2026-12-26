import * as T from 'three'
import {sampleLand,solid,room,roomFor} from './land.js'
import {scene} from './art.js'
import {Masonry,villageMaterial,windowBay,awning,door,signOf} from './village-models.js'
import {city,blocks,plaza,precinct,ring,streets,cityPoint,cityLocal,townGround} from './citymap.js'
import {recordPlot} from './plots.js'
import {skyline} from './proxies.js'
import {detailLayer,sight} from './detail.js'
import {FANPALM,PALM,CYPRESS,AGAVE} from './flora.js'

// Valdoro: painted terraces around courtyards, a paved plaza below a twin-towered
// cathedral, and houses stacked up the slopes behind the ring road.
const {PI,sin,cos,min,max,abs,hypot,round,floor,atan2}=Math
const PLASTER=11,PAVING=12,ASHLAR=13,RAIL=14,TILE=15,GLAZED=16,DRESSED=19
const iron=0x2c2f31,stoneTrim=0xe2d3b8,cantera=0xc79a78,clay=0xa9593a,rendered=-1
const paints=[0xd9a441,0xc8633f,0xe3c79a,0x7fa3a8,0xb8493f,0xe6dccb,0xd98e6a,0x5f8f8b,0xcf7f8c,0xe0b46a,0x9bb08a,0xf0e6d6,0x6f8fb3,0xc9822f]
const dados=[0x7a3328,0x2f5560,0x8a5a2e,0x5b2f3a,0x3f5a4a,0x6e5c4c]
let seed=90417
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const pickOf=a=>a[floor(rnd()*a.length)]
const tone=new T.Color(),v3=new T.Vector3()

// Copies one finished model into a larger batch, turned and repainted.
function stamp(into,model,x,y,z,r,paint){
 const c=cos(r),s=sin(r),k=into.pos.length/3,{pos,norm,rgb,finish,ix}=model
 tone.set(paint)
 for(let i=0,n=pos.length/3;i<n;i++){
  const a=i*3,px=pos[a],pz=pos[a+2],nx=norm[a],nz=norm[a+2],own=finish[i*4+3]
  into.pos.push(x+c*px+s*pz,y+pos[a+1],z-s*px+c*pz);into.norm.push(c*nx+s*nz,norm[a+1],c*nz-s*nx)
  into.rgb.push(own?tone.r:rgb[a],own?tone.g:rgb[a+1],own?tone.b:rgb[a+2])
  into.finish.push(finish[i*4],finish[i*4+1],finish[i*4+2],0)
 }
 for(const i of ix)into.ix.push(i+k)
}
function compactGeometry(g){
 const geo=new T.BufferGeometry(),n=g.norm.length
 const normals=new Int8Array(n),colors=new Uint8Array(n)
 for(let i=0;i<n;i++){normals[i]=round(g.norm[i]*127);colors[i]=round(min(1,g.rgb[i])*255)}
 geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));geo.setAttribute('normal',new T.BufferAttribute(normals,3,true))
 geo.setAttribute('color',new T.BufferAttribute(colors,3,true));geo.setAttribute('finishData',new T.Float32BufferAttribute(g.finish,4))
 geo.setIndex(g.ix);geo.computeBoundingSphere()
 return geo
}
// Surface of revolution with smooth shading: domes, basins, columns.
function lathe(g,c,x,y,z,profile,n,type=0){
 tone.set(c===rendered?0xffffff:c)
 const first=g.pos.length/3
 for(const [i,[r,h]] of profile.entries()){
  const p=profile[max(0,i-1)],q=profile[min(profile.length-1,i+1)],dr=q[0]-p[0],dh=q[1]-p[1],l=hypot(dr,dh)||1
  for(let j=0;j<=n;j++){
   const a=j/n*PI*2
   g.pos.push(x+cos(a)*r,y+h,z+sin(a)*r);g.norm.push(cos(a)*dh/l,-dr/l,sin(a)*dh/l)
   g.rgb.push(tone.r,tone.g,tone.b);g.finish.push(a*max(.4,profile[0][0]),h,type,c===rendered?1:0)
   if(i&&j){const b=first+i*(n+1)+j,d=b-n-1;g.ix.push(d-1,b-1,d,b-1,b,d)}
  }
 }
}
// An arched opening in a front wall with a stone surround.
function archway(g,x,y,z,w,h,fill,type,trim=stoneTrim,frame=.17,n=8){
 const r=w/2,base=h-r
 g.quad(fill,type,[x-r,y,z],[x+r,y,z],[x+r,y+base,z],[x-r,y+base,z])
 for(let i=0;i<n;i++){
  const a=PI*i/n,b=PI*(i+1)/n,p=(q,s)=>[x+cos(q)*s,y+base+sin(q)*s,z]
  g.quad(fill,type,p(a,r),p(b,r),[x,y+base,z],null,.5,.5,.25,.6)
  const o=(q,s)=>[x+cos(q)*s,y+base+sin(q)*s,z+.09]
  g.quad(trim,0,o(a,r),o(a,r+frame),o(b,r+frame),o(b,r))
 }
 for(const s of [-1,1]){g.box(trim,x+s*(r+frame/2),y+base/2,z+.045,frame,base,.09);g.box(trim,x+s*(r+frame/2),y+base,z+.06,frame+.08,.10,.14)}
 g.box(trim,x,y+h+.04,z+.07,.24,.36,.16)
}
function railing(g,x,y,z,w,h,depth){
 g.quad(iron,RAIL,[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],w,h)
 g.quad(iron,RAIL,[x+w/2,y,z-.01],[x-w/2,y,z-.01],[x-w/2,y+h,z-.01],[x+w/2,y+h,z-.01],w,h)
 for(const s of [-1,1]){const u=x+s*w/2;g.quad(iron,RAIL,[u,y,s>0?z:z-depth],[u,y,s>0?z-depth:z],[u,y+h,s>0?z-depth:z],[u,y+h,s>0?z:z-depth],depth,h)}
 g.box(iron,x,y+h,z,w+.05,.045,.06)
}
const D=7.4
export function casa({w,floors,ground,balcony=1,roof=0,corner=0,shop=0,dado=0,rich=0},far=false){
 const g=new Masonry(),box=g.box.bind(g),z=D/2,H=3.75+(floors-1)*3.3,shade=dados[dado%dados.length]
 box(rendered,0,H/2-1.4,0,w,H+2.8,D,PLASTER)
 box(shade,0,.05,z+.022,w+.02,2.1,.05,PLASTER)
 box(stoneTrim,0,H-.11,z+.13,w+.14,.22,.34,DRESSED)
 if(!far){
  box(stoneTrim,0,H-.33,z+.07,w+.06,.13,.2,DRESSED);box(stoneTrim,0,3.62,z+.07,w+.04,.17,.18,DRESSED);box(stoneTrim,0,1.12,z+.06,w+.02,.08,.08,DRESSED)
  if(rich)for(const s of [-1,1])for(let k=0;k<H/.62-1;k++)box(stoneTrim,s*(w/2-.2),.35+k*.62,z+.05,k%2?.40:.30,.5,.12,DRESSED)
  else for(const s of [-1,1])box(stoneTrim,s*(w/2-.1),H/2,z+.03,.2,H-.4,.08,DRESSED)
 }
 // Flat roof behind a parapet, or a shallow pitch of clay tiles.
 if(roof===1){
  const lift=1.35,a=atan2(lift,z),l=hypot(lift,z)+.5
  for(const s of [-1,1])box(clay,0,H+lift/2-.02,s*(z/2+.16),w+.12,.14,l,TILE,s*a)
  for(const s of [-1,1])g.quad(rendered,PLASTER,[s*w/2,H-.05,s*z],[s*w/2,H-.05,-s*z],[s*w/2,H+lift,0],null,D,lift)
  box(clay,0,H+lift+.05,0,w+.1,.16,.3,TILE)
 }else{
  box(0x9d8069,0,H+.02,0,w-.2,.06,D-.2,PAVING)
  box(rendered,0,H+.42,z-.11,w,.86,.22,PLASTER);box(stoneTrim,0,H+.88,z-.11,w+.05,.09,.32,DRESSED)
  box(rendered,0,H+.3,-z+.11,w,.62,.22,PLASTER)
  for(const s of [-1,1])box(rendered,s*(w/2-.11),H+.3,0,.22,.62,D,PLASTER)
  if(!far){
   box(rendered,w*.2,H+1.15,-1.7,2.2,2.3,2.4,PLASTER);box(0x5c4433,w*.2,H+1,-.48,.85,1.85,.06,6)
   if(floors%2)lathe(g,0x2b2d2e,-w*.25,H+.1,-1.9,[[.02,1.52],[.45,1.42],[.56,1.2],[.56,0]].reverse(),12)
   else for(const s of [-1,1])box(iron,s*w*.32,H+.95,.8,.05,1.9,.05)
  }
 }
 const n=max(2,round(w/2.55)),pitch=w/n
 for(let f=1;f<floors;f++)for(let i=0;i<n;i++){
  const x=(i+.5-n/2)*pitch,y=3.75+(f-1)*3.3,ph=2.12
  if(far){g.quad(0x1b272b,4,[x-.48,y+.3,z+.03],[x+.48,y+.3,z+.03],[x+.48,y+.3+ph,z+.03],[x-.48,y+.3+ph,z+.03]);box(stoneTrim,x,y+.18,z+.12,1.3,.12,.26,DRESSED);continue}
  if(rich&&f===1)archway(g,x,y+.12,z+.05,.98,ph+.28,0x1b272b,4)
  else{
   for(const s of [-1,1])box(stoneTrim,x+s*.60,y+.2+ph/2,z+.06,.20,ph+.2,.13,DRESSED)
   box(stoneTrim,x,y+.36+ph,z+.08,1.52,.20,.2,DRESSED);box(stoneTrim,x,y+.52+ph,z+.13,1.66,.09,.32,DRESSED)
   g.quad(0x1b272b,4,[x-.5,y+.12,z+.035],[x+.5,y+.12,z+.035],[x+.5,y+.26+ph,z+.035],[x-.5,y+.26+ph,z+.035])
  }
  const wood=[0x4a3323,0x35594f,0x6b2f28,0x2e4c66][dado%4]
  box(wood,x,y+.2+ph/2,z+.07,.055,ph,.05);box(wood,x,y+1.65,z+.07,1,.055,.05);box(wood,x,y+.42,z+.06,1,.6,.05,6)
  for(const s of [-1,1])box(wood,x+s*.47,y+.2+ph/2,z+.065,.075,ph+.1,.05)
  if(balcony===1||balcony===2&&(i+f)%2){
   box(stoneTrim,x,y+.02,z+.38,1.72,.13,.78,DRESSED);for(const s of [-1,1])box(stoneTrim,x+s*.6,y-.16,z+.22,.13,.26,.42,DRESSED)
   railing(g,x,y+.08,z+.74,1.66,.95,.7)
   if((i*3+f+dado)%4===0)for(let k=0;k<4;k++){box(0xa85535,x-.55+k*.36,y+.23,z+.6,.2,.24,.2);box(k%2?0x4f7032:0xb0344a,x-.55+k*.36,y+.46,z+.6,.3,.26,.28,10)}
  }else box(stoneTrim,x,y+.02,z+.12,1.4,.13,.3,DRESSED)
 }
 if(ground==='arcade'||ground==='shop'){
  const m=max(2,round(w/2.9)),p=w/m
  for(let i=0;i<m;i++){
   const x=(i+.5-m/2)*p
   if(far)g.quad(0x222c2e,9,[x-p*.34,.05,z+.05],[x+p*.34,.05,z+.05],[x+p*.34,2.75,z+.05],[x-p*.34,2.75,z+.05])
   else if(ground==='arcade'){archway(g,x,.02,z+.055,p*.66,2.95,i===floor(m/2)?0x4a3323:0x20292b,i===floor(m/2)?6:9)}
   else if(i===floor(m/2))door(g,x,.03,z,[0x35594f,0x6b2f28,0x4a3323][dado%3])
   else windowBay(g,x,1.42,z,p*.7,1.75,0x3a3029,false,true)
  }
  if(!far){
   if(ground==='shop'){awning(g,0,2.72,z+.05,w-.7,[0x9c3a30,0x2f6a66,0xc98a2c,0x3c5a86][shop%4]);g.quad(0x3b2a22,signOf(shop),[-2.2,3.02,z+.10],[2.2,3.02,z+.10],[2.2,3.50,z+.10],[-2.2,3.50,z+.10])}
   else g.quad(0x3b2a22,signOf(shop),[-1.9,3.10,z+.12],[1.9,3.10,z+.12],[1.9,3.50,z+.12],[-1.9,3.50,z+.12])
  }
 }else if(far)g.quad(0x4a3323,6,[-.6,0,z+.05],[.6,0,z+.05],[.6,2.5,z+.05],[-.6,2.5,z+.05])
 else{
  archway(g,-w*.18,.02,z+.055,1.35,2.75,[0x4a3323,0x35594f,0x6b2f28][dado%3],6)
  windowBay(g,w*.24,1.72,z,1.05,1.45,0x4a3323)
  for(let k=-2;k<=2;k++)box(iron,w*.24+k*.2,1.72,z+.2,.03,1.5,.03)
 }
 if(!far){const x=w*.03;box(iron,x,2.62,z+.2,.05,.05,.4);box(0xffd9a0,x,2.42,z+.36,.17,.28,.17,5);box(iron,x,2.60,z+.36,.25,.06,.25)}
 // Streets on two sides: windows around the corner as well.
 for(const side of corner?[1,-1]:[]){
  g.turn=side
  for(let f=0;f<floors;f++)for(const x of [-2.1,0,2.1]){
   const y=f?4.05+(f-1)*3.3:1.0,h=f?1.75:1.5
   if(far||f)g.quad(0x1b272b,4,[x-.46,y,w/2+.035],[x+.46,y,w/2+.035],[x+.46,y+h,w/2+.035],[x-.46,y+h,w/2+.035])
   else windowBay(g,x,y+h/2,w/2,.92,h,0x4a3323)
   if(!far&&f){box(stoneTrim,x,y+h+.1,w/2+.07,1.3,.18,.18,DRESSED);box(stoneTrim,x,y-.09,w/2+.1,1.3,.13,.26,DRESSED);for(const s of [-1,1])box(stoneTrim,x+s*.55,y+h/2,w/2+.05,.16,h,.1,DRESSED);box(0x4a3323,x,y+h/2,w/2+.06,.05,h,.05)}
  }
  box(stoneTrim,0,H-.11,w/2+.07,D+.1,.22,.2,DRESSED);box(shade,0,.05,w/2+.02,D,2.1,.05,PLASTER)
 }
 g.turn=0
 if(!far)for(let f=0;f<floors;f++)for(const x of [-w*.25,w*.25]){const y=f?4.1+(f-1)*3.3:1.1;g.quad(0x1b272b,4,[x+.45,y,-z-.03],[x-.45,y,-z-.03],[x-.45,y+1.4,-z-.03],[x+.45,y+1.4,-z-.03]);box(stoneTrim,x,y-.07,-z-.08,1.2,.12,.2,DRESSED)}
 g.w=w;g.H=H+(roof===1?.6:.9)
 return g
}
function cathedral(far){
 const g=new Masonry(),box=g.box.bind(g),pale=0xe8d8bd,front=12.6
 box(cantera,0,7.4,-1.2,15.4,16.8,25.2,ASHLAR);box(cantera,0,5.2,-5.2,23.6,12.4,8.2,ASHLAR)
 for(const s of [-1,1]){
  g.box(clay,s*3.95,17.0,-1.2,8.2,.22,25.6,TILE,0,-s*.24)
  for(let k=0;k<5;k++){const z=-11+k*4.6;box(cantera,s*8.25,5.4,z,1.2,12.6,1.15,ASHLAR);box(pale,s*8.25,11.9,z,1.35,.3,1.3,DRESSED);if(!far||k%2)for(const q of [1])g.quad(0x1c2830,4,[s*7.74,7,z+(s>0?3.0:1.6)],[s*7.74,7,z+(s>0?1.6:3.0)],[s*7.74,11,z+(s>0?1.6:3.0)],[s*7.74,11,z+(s>0?3.0:1.6)])}
 }
 // Facade between the towers, in three carved tiers.
 box(cantera,0,8.4,front,9.2,18.4,1.5,ASHLAR)
 for(const [y,h] of [[6.9,.42],[12.2,.42],[17.3,.5]]){box(pale,0,y,front+.5,9.7,h,1.3,DRESSED);if(!far)box(pale,0,y+.32,front+.62,10,.14,1.5,DRESSED)}
 for(const [y,h] of [[-.8,7.5],[7.2,4.8],[12.5,4.6]])for(const x of [-4,-2.6,2.6,4]){lathe(g,pale,x,y,front+1.0,[[.34,0],[.34,.35],[.25,.5],[.22,h-.6],[.30,h-.35],[.36,h]],far?6:12);if(!far)box(pale,x,y+h+.05,front+1,.8,.14,.8,DRESSED)}
 archway(g,0,-.7,front+.78,2.9,5.8,0x432c1c,6,pale,.42,12)
 archway(g,0,7.5,front+.78,1.6,3.6,0x1c2830,4,pale,.3,10)
 lathe(g,pale,0,0,0,[[0,0],[0,0]],3)
 for(let i=0;i<16;i++){const a=i/16*PI*2,b=(i+1)/16*PI*2,p=(q,r)=>[cos(q)*r,14.7+sin(q)*r,front+.8];g.quad(0x2a3f66,4,p(a,1.25),p(b,1.25),[0,14.7,front+.8],null);g.quad(pale,0,p(a,1.25),p(a,1.7),p(b,1.7),p(b,1.25))}
 for(let i=0;i<9;i++){const u=i/8*2-1,h=1.6*(1-abs(u)**1.7)+.5;box(cantera,u*4.2,17.4+h/2,front,1.1,h+.4,1.2,ASHLAR);box(pale,u*4.2,17.7+h,front+.05,1.22,.2,1.5,DRESSED)}
 for(const s of [-1,1]){
  const x=s*7.35,z=front-1.6
  box(cantera,x,8.2,z,5.5,19,5.5,ASHLAR)
  for(const y of [6.9,12.2,17.5])box(pale,x,y,z,6.0,.42,6.0,DRESSED)
  if(!far)for(const y of [3.2,9.5,14.6]){g.quad(0x1c2830,4,[x-.42,y-.9,z+2.78],[x+.42,y-.9,z+2.78],[x+.42,y+.9,z+2.78],[x-.42,y+.9,z+2.78]);box(pale,x,y+1.05,z+2.82,1.3,.25,.25,DRESSED);box(pale,x,y-1,z+2.82,1.3,.2,.3,DRESSED)}
  // Two open belfry stages, each on corner piers with round columns.
  for(const [y,r,h] of [[17.7,2.45,5.2],[23.5,1.9,4.2]]){
   for(const a of [-1,1])for(const b of [-1,1]){box(cantera,x+a*(r-.45),y+h/2,z+b*(r-.45),.95,h,.95,ASHLAR);if(!far)lathe(g,pale,x+a*(r+.12),y,z+b*(r+.12),[[.24,0],[.19,.3],[.17,h-.4],[.26,h]],9)}
   box(cantera,x,y+h-.35,z,2*r,.7,2*r,ASHLAR);box(pale,x,y+h+.1,z,2*r+.9,.32,2*r+.9,DRESSED);box(0x3a2c24,x,y+h*.45,z,.18,h*.8,.18)
   lathe(g,0x6d5a35,x,y+h*.35,z,[[.62*r/2.4,0],[.5*r/2.4,.35],[.36*r/2.4,.9],[.12,1.15]],far?7:14)
  }
  lathe(g,0xd9a93a,x,28.0,z,[[1.75,0],[1.72,.5],[1.5,1.25],[1.05,1.9],[.45,2.35],[.32,2.5],[.36,3.1],[.1,3.5],[.02,3.7]],far?9:20,GLAZED)
  box(iron,x,32.2,z,.09,1.6,.09);box(iron,x,32.4,z,.75,.09,.09)
 }
 // The crossing dome on its drum of windows.
 lathe(g,cantera,0,16.2,-5.2,[[4.7,0],[4.7,3.3]],far?12:28,ASHLAR);lathe(g,pale,0,19.4,-5.2,[[4.7,0],[5.15,.15],[5.15,.5],[4.8,.6]],far?12:28)
 for(let i=0;i<8;i++){const a=i/8*PI*2,c=cos(a),s=sin(a),p=(t,y)=>[c*4.76-s*t,16.2+y,-5.2+s*4.76+c*t];g.quad(0x1c2830,4,p(.62,.6),p(-.62,.6),p(-.62,2.7),p(.62,2.7))}
 lathe(g,0xcf9a33,0,20,-5.2,[[4.75,0],[4.7,1],[4.3,2.4],[3.4,3.7],[2.1,4.6],[.9,5],[.8,5.05],[.75,6.5],[.9,6.6],[.5,7.2],[.06,7.7]],far?14:32,GLAZED)
 box(iron,0,28.4,-5.2,.1,1.7,.1);box(iron,0,28.6,-5.2,.8,.1,.1)
 for(let k=0;k<6;k++)box(0xcbb594,0,-.95+.17*k-.6,front+3.9-k*.42,13.4-k*.5,.2+.0*k,5.4-k*.84,ASHLAR)
 return g
}
function fountain(){
 const g=new Masonry(),stone=0xc9b395
 lathe(g,stone,0,0,0,[[4.1,-.4],[4.1,.42],[4.25,.5],[4.25,.62],[3.85,.62],[3.8,.3],[0,.28]],32,ASHLAR)
 lathe(g,0x24464c,0,.5,0,[[3.84,0],[0,.001]],32,4)
 lathe(g,stone,0,.3,0,[[.8,0],[.7,.4],[.42,.8],[.38,1.4],[.6,1.65],[1.95,1.95],[2.05,2.1],[1.9,2.12],[.3,1.95],[.3,2.0],[.26,2.9],[.45,3.05],[1.05,3.25],[1.1,3.36],[1,3.37],[.16,3.25],[.14,3.8],[.24,3.95],[.18,4.15],[.02,4.25]],24,ASHLAR)
 for(let i=0;i<12;i++){const a=i/12*PI*2;for(const [r,y,l] of [[2.02,2.36,1.9],[1.06,3.6,1.25]])g.box(0xcfe4ea,cos(a)*(r+.06),y-l/2,sin(a)*(r+.06),.045,l,.045,4)}
 return g
}
function stall(c){
 const g=new Masonry(),box=g.box.bind(g)
 for(const x of [-1.3,1.3])for(const z of [-.9,.9])box(0x6b4e38,x,1.15,z,.07,2.4,.07,6)
 for(let i=0;i<7;i++)box(i%2?0xece2cf:c,(i-3)*.42,2.42,0,.42,.05,2.4,0,.09)
 for(let i=0;i<7;i++)box(i%2?0xece2cf:c,(i-3)*.42,2.18,1.19,.42,.26,.03)
 box(0x80603f,0,.78,.2,2.7,.08,1.3,6);box(0x9c7a55,0,.36,.2,2.6,.8,1.2,6)
 for(let i=0;i<18;i++)box([0xc4452d,0xe0a02c,0x6e9134,0xd96f2a,0x8d3b57,0xe8d36a][i%6],-1.15+(i%6)*.46,.92+.04*(i%3),-.15+floor(i/6)*.36,.36,.2,.28,10,0,i*.7)
 return g
}
function streetlamp(){
 const g=new Masonry(),box=g.box.bind(g)
 lathe(g,iron,0,0,0,[[.24,0],[.22,.3],[.12,.45],[.07,.7],[.055,3.1],[.1,3.2],[.05,3.35]],10)
 for(const s of [-1,1]){box(iron,s*.32,3.12,0,.64,.045,.045);box(0xffdca6,s*.6,2.86,0,.24,.36,.24,5);box(iron,s*.6,3.08,0,.32,.08,.32);box(iron,s*.6,2.66,0,.2,.05,.2)}
 box(0xffdca6,0,3.6,0,.28,.42,.28,5);box(iron,0,3.86,0,.36,.1,.36);box(iron,0,3.96,0,.16,.14,.16)
 return g
}
function bench(){
 const g=new Masonry(),box=g.box.bind(g)
 for(const x of [-.75,.75]){box(iron,x,.22,0,.07,.46,.5);box(iron,x,.68,-.24,.07,.6,.07)}
 for(let i=0;i<4;i++)box(0x7a5a3e,0,.46,-.16+i*.13,1.8,.05,.1,6);for(let i=0;i<3;i++)box(0x7a5a3e,0,.62+i*.15,-.26,1.8,.1,.045,6)
 return g
}

const groups=[]
let material
export const cityStats={buildings:0,sites:[]}
const facing=(u,v,du,dv)=>{
 // Turn a model so its front (+z) looks along (du,dv) on the bent street grid.
 const [a,b]=cityPoint(u-dv*2,v+du*2),[c,d]=cityPoint(u+dv*2,v-du*2);return atan2(-(d-b),c-a)
}
export function buildCity(reserve,plant){
 material=villageMaterial()
 const batch=(u,v)=>{const [x,z]=cityPoint(u,v),q={near:new Masonry(),far:new Masonry(),x,z};groups.push(q);return q}
 const cache=new Map()
 const model=spec=>{const k=JSON.stringify(spec);if(!cache.has(k))cache.set(k,[casa(spec),casa(spec,true)]);return cache.get(k)}
 let lastPaint=-1,shopNo=0
 function erect(q,spec,x,z,r,lift=0){
  // The ring road rounds the corners of the outer blocks. Leave those open.
  if(roomFor(x,z,spec.w,D,r)<.9)return
  const m=model(spec),c=cos(r),s=sin(r)
  let low=1e9,high=-1e9
  for(const a of [-.5,0,.5])for(const b of [-.5,0,.5]){const y=sampleLand(x+c*a*spec.w+s*b*D,z-s*a*spec.w+c*b*D);low=min(low,y);high=max(high,y)}
  const door=sampleLand(x+s*D*.5,z+c*D*.5),y=max(door+.16,high-(lift?1.6:.35))
  let k;do k=floor(rnd()*paints.length);while(k===lastPaint);lastPaint=k
  stamp(q.near,m[0],x,y,z,r,paints[k]);stamp(q.far,m[1],x,y,z,r,paints[k])
  if(y-low>1.2){const base=y-low+.6;for(const t of [q.near,q.far]){const f=new Masonry();f.box(0x9b8770,0,-base/2-.02,0,spec.w+.16,base,D+.16,ASHLAR);stamp(t,f,x,y,z,r,0xffffff)}}
  solid(x,low-1,z,spec.w,y-low+1+m[0].H,D,r);recordPlot(x,z,r,spec.w/2+.5,D/2+.6)
  skyline(x,y-1,z,r,spec.w,m[0].H+.6,D,paints[k],!spec.roof,420)
  cityStats.buildings++;cityStats.sites.push({x,z,r,w:spec.w,d:D})
 }
 const spec=(w,corner,main)=>{
  const f=main?2+floor(rnd()*2.4):2+floor(rnd()*1.8),t=rnd()
  return {w,floors:min(4,f),ground:main&&t<.72?(rnd()<.5?'arcade':'shop'):t<.32?'shop':'door',balcony:floor(rnd()*3),roof:rnd()<.3?1:0,corner:corner?1:0,shop:main||t<.32?shopNo++%8:0,dado:floor(rnd()*6),rich:rnd()<.38?1:0}
 }
 // Terraces around every block, four sides with a planted courtyard inside.
 for(const b of blocks){
  const q=batch(b.u,b.v),hw=b.w/2,hd=b.d/2
  slab(q,b.u-hw-3.05,b.u+hw+3.05,b.v-hd-3.05,b.v+hd+3.05)
  for(const side of [-1,1]){
   const main=abs(b.v+side*(hd+7))<2||abs(abs(b.u)-19)<1&&side*b.v<0
   for(const [i,w] of [6,6,6,6].entries()){
    const u=b.u-hw+3+i*6,v=b.v+side*(hd-D/2),[x,z]=cityPoint(u,v)
    erect(q,spec(w-.04,i===0||i===3,main),x,z,facing(u,v,0,side))
   }
   const run=b.d-2*D,parts=rnd()<.5?[run/2,run/2]:[run*.4,run*.6]
   let at=b.v-hd+D
   for(const w of parts){
    const v=at+w/2,u=b.u+side*(hw-D/2),[x,z]=cityPoint(u,v);at+=w
    erect(q,spec(w-.04,false,abs(b.u+side*(hw+7))<40),x,z,facing(u,v,side,0))
   }
  }
  for(let k=0;k<2;k++){const [x,z]=cityPoint(b.u+(k-.5)*4,b.v+(k-.5)*7);plant(k?FANPALM:4,x,z,k?1.05:.95)}
 }
 // The plaza: paving, fountain, trees in stone beds, benches and a market.
 {
  const q=batch(plaza.u,plaza.v),put=(m,u,v,du=0,dv=1)=>{const [x,z]=cityPoint(u,v),y=sampleLand(x,z)+.13,r=facing(u,v,du,dv);stamp(q.near,m,x,y,z,r,0xffffff);return [x,y,z,r]}
  slab(q,plaza.u-plaza.w/2-3,plaza.u+plaza.w/2+3,plaza.v-plaza.d/2-3,plaza.v+plaza.d/2+3)
  {const f=fountain(),[x,z]=cityPoint(0,-22),y=sampleLand(x,z)+.13;stamp(q.near,f,x,y,z,0,0xffffff);stamp(q.far,f,x,y,z,0,0xffffff);solid(x,y-.4,z,7.6,1.1,7.6,0);solid(x,y,z,1.2,4,1.2,0)}
  const seat=bench(),post=streetlamp()
  for(const u of [-27,-18,-9,9,18,27])for(const v of [-34,-10]){
   const [x,y,z]=put(bedOf(),u,v);solid(x,y-.3,z,2.2,.85,2.2,0);plant(abs(u)===18?FANPALM:4,x,z,abs(u)===18?1.15:.82)
   put(seat,u,v+(v<-22?2.1:-2.1),0,v<-22?1:-1)
  }
  for(const u of [-22.5,-13,13,22.5])for(const v of [-31,-13]){const [x,y,z]=put(post,u,v);solid(x,y,z,.3,3.4,.3)}
  for(let i=0;i<8;i++){const u=(i<4?-28:28)+(i%2?2.1:-2.1)*(i<4?1:-1),v=-28+4*(i%4),s=stall([0xb23a2e,0x2f6f73,0xd08a28,0x74406a][i%4]),[x,y,z,r]=put(s,u,v,i<4?1:-1,0);solid(x,y,z,2.7,2.4,2,r)}
 }
 {
  const q=batch(precinct.u,precinct.v),[x,z]=cityPoint(0,-67),r=facing(0,-67,0,1),y=sampleLand(...cityPoint(0,-52))+.95
  slab(q,precinct.u-precinct.w/2-3,precinct.u+precinct.w/2+3,precinct.v-precinct.d/2-3,precinct.v+precinct.d/2+3)
  stamp(q.near,cathedral(),x,y,z,r,0xffffff);stamp(q.far,cathedral(true),x,y,z,r,0xffffff);groups[groups.length-1].always=true
  const at=(u,v,w,h,d)=>{const c=cos(r),s=sin(r);solid(x+c*u+s*v,y-2,z-s*u+c*v,w,h+2,d,r);skyline(x+c*u+s*v,y-1,z-s*u+c*v,r,w,h,d,cantera,true,420)}
  at(0,-1.2,15.4,17,25.2);at(0,-5.2,23.6,11.4,8.2);at(0,12.6,9.2,17.6,1.6);for(const s of [-1,1])at(s*7.35,11,5.5,27.5,5.5)
  at(0,-5.2,8,26,8)
  recordPlot(x,z,r,13,16)
  for(const u of [-27,-21,-15,15,21,27])for(const v of [-76,-66,-57]){const [px,pz]=cityPoint(u,v);plant(abs(u)===21?FANPALM:v===-66?4:CYPRESS,px,pz,1)}
  cityStats.buildings++
 }
 // Street furniture, flower beds and strings of cut-paper flags.
 const kit=batch(0,0),flags=batch(0,30),post=streetlamp()
 const kits=[kit]
 for(const line of [ring,...streets]){
  let acc=0
  for(let i=1;i<line.length;i++){
   const [x0,z0]=line[i-1],[x1,z1]=line[i],l=hypot(x1-x0,z1-z0)
   for(let t=0;t<l;t+=2){
    acc+=2;if(acc<17)continue
    const x=x0+(x1-x0)*t/l,z=z0+(z1-z0)*t/l,nx=-(z1-z0)/l,nz=(x1-x0)/l
    if(townGround(x,z)<.93)continue
    let placed=false
    for(const s of [1,-1])for(const off of [4.9,5.5]){
     const u=x+nx*off*s,v=z+nz*off*s;if(placed||room(u,v)<.55||cityStats.sites.some(b=>hypot(b.x-u,b.z-v)<5.4&&inside(b,u,v,.4)))continue
     const y=sampleLand(u,v)+.1,r=atan2(nx*s,nz*s)+PI/2;stamp(kit.near,post,u,y,v,r,0xffffff);solid(u,y,v,.3,3.4,.3);placed=true
    }
    if(placed)acc=0
   }
  }
 }
 const papers=[0xd6336c,0xf08c00,0x2f9e44,0x1c7ed6,0xf5c518,0x9c36b5]
 const string=(u0,v0,u1,v1,k)=>{
  const [ax,az]=cityPoint(u0,v0),[bx,bz]=cityPoint(u1,v1),ay=sampleLand(ax,az)+6.7,by=sampleLand(bx,bz)+6.7,l=hypot(bx-ax,bz-az),n=floor(l/.52)
  const at=t=>[ax+(bx-ax)*t,ay+(by-ay)*t-.07*l*4*t*(1-t)*.6,az+(bz-az)*t]
  for(let i=0;i<n;i++){
   const a=at(i/n),b=at((i+.84)/n),h=.40,c=papers[(i+k)%papers.length],w=.44
   flags.near.quad(c,0,[a[0],a[1]-h,a[2]],[b[0],b[1]-h,b[2]],b,a,w,h);flags.near.quad(c,0,[b[0],b[1]-h,b[2]],[a[0],a[1]-h,a[2]],a,b,w,h)
   if(i%4===0)flags.near.wire(iron,a,at(min(1,(i+4)/n)),.012)
  }
 }
 for(let i=0;i<12;i++){string(-7.2,9+i*6.6,7.2,9+i*6.6+(i%2?1.6:-1.6),i)}
 for(let i=0;i<20;i++){const u=-70+i*7.3;if(abs(u)>33)string(u,-7.2,u+(i%2?1.4:-1.4),7.2,i)}
 // Houses climb the slopes around the town in loose rows.
 const outline=[...ring,ring[0]]
 for(const [row,off] of [13.5,22.5,31.5,40.5].entries()){
  let sector=null,acc=row*3
  for(let i=1;i<outline.length;i++){
   const [x0,z0]=outline[i-1],[x1,z1]=outline[i],l=hypot(x1-x0,z1-z0)
   sector=batch(0,0);sector.x=(x0+x1)/2;sector.z=(z0+z1)/2
   for(let t=0;t<l;t+=1.5){
    acc-=1.5;if(acc>0)continue
    const x=x0+(x1-x0)*t/l,z=z0+(z1-z0)*t/l,[u,v]=cityLocal(x,z),len=hypot(u,v)
    let nx=(z1-z0)/l,nz=-(x1-x0)/l;if((x-city.x)*nx+(z-city.z)*nz<0){nx=-nx;nz=-nz}
    const px=x+nx*off+(rnd()-.5)*2,pz=z+nz*off+(rnd()-.5)*2,r=atan2(-nx,-nz)+(rnd()-.5)*.22,w=pickOf([5.4,6,6.6])
    if(roomy(px,pz,r,w)){
     erect(sector,{w,floors:row<1?2+(rnd()<.35):1+(rnd()<.6)+(rnd()<.2),ground:'door',balcony:floor(rnd()*3),roof:rnd()<.42?1:0,corner:1,shop:0,dado:floor(rnd()*6),rich:0},px,pz,r,1)
     acc=w+1.2+rnd()*4.5
     if(rnd()<.5){const a=r+PI/2,ux=px+cos(a)*(w/2+1.4),uz=pz-sin(a)*(w/2+1.4);if(room(ux,uz)>1.2&&!cityStats.sites.some(b=>inside(b,ux,uz,.6)))plant(pickOf([4,CYPRESS,PALM,AGAVE]),ux,uz,.8+rnd()*.35)}
    }else acc=2.5
   }
  }
 }
 function roomy(x,z,r,w){
  const c=cos(r),s=sin(r)
  if(cityStats.sites.some(b=>hypot(b.x-x,b.z-z)<hypot(w,D)/2+hypot(b.w,D)/2-1.9))return false
  let low=1e9,high=-1e9
  for(const a of [-.5,0,.5])for(const b of [-.5,0,.5]){
   const px=x+c*a*(w+1)+s*b*(D+2),pz=z-s*a*(w+1)+c*b*(D+2)
   if(room(px,pz)<1.7)return false
   const y=sampleLand(px,pz);low=min(low,y);high=max(high,y)
  }
  return high-low<6.5&&low>1
 }
 // Keep everything else out of the streets.
 for(let u=-90;u<=90;u+=12)for(let v=-102;v<=102;v+=12)reserve(...cityPoint(u,v),9)
 for(const b of cityStats.sites)reserve(b.x,b.z,hypot(b.w,D)/2+.8)
 for(const q of groups){
  const group=q.group=new T.Group();group.matrixAutoUpdate=false
  for(const part of ['near','far']){
   if(!q[part].ix.length){q[part]=null;continue}
   const m=new T.Mesh(compactGeometry(q[part]),material);m.matrixAutoUpdate=false;m.receiveShadow=true;m.castShadow=part==='near';m.userData.unfaded=true;group.add(m);q[part]=m
   if(part==='far')m.layers.set(detailLayer)
  }
 }
}
let bed
function bedOf(){
 if(bed)return bed
 bed=new Masonry();bed.box(0xc9b395,0,.2,0,2.3,.55,2.3,ASHLAR);bed.box(0xd9c8ac,0,.5,0,2.45,.09,2.45);bed.box(0x46602c,0,.6,0,2.0,.3,2.0,10)
 for(let i=0;i<18;i++)bed.box([0xc43b52,0xe8a13a,0xf0e6d6][i%3],-.85+(i%6)*.34,.76,-.75+floor(i/6)*.75,.2,.14,.2,10,0,i)
 return bed
}
const inside=(b,x,z,pad)=>{const c=cos(b.r),s=sin(b.r),u=x-b.x,v=z-b.z;return abs(u*c-v*s)<b.w/2+pad&&abs(u*s+v*c)<b.d/2+pad}
// Raised pavement of one block, draped over the gentle slope of the town.
function slab(q,u0,u1,v0,v1){
 const nu=max(1,round((u1-u0)/3)),nv=max(1,round((v1-v0)/3)),at=(i,j,h)=>{const [x,z]=cityPoint(u0+(u1-u0)*i/nu,v0+(v1-v0)*j/nv);return [x,sampleLand(x,z)+h,z]}
 const su=(u1-u0)/nu,sv=(v1-v0)/nv
 const dry=(i,j)=>{const p=at(i,j,0);return room(p[0],p[2])>.15}
 for(const g of [q.near,q.far]){
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++)if(dry(i,j)&&dry(i+1,j)&&dry(i,j+1)&&dry(i+1,j+1))g.quad(0xb9a88f,PAVING,at(i,j+1,.12),at(i+1,j+1,.12),at(i+1,j,.12),at(i,j,.12),su,-sv,i*su,-j*sv)
  const kerb=(a,b,c,d)=>g.quad(0x9c8f7d,ASHLAR,a,b,c,d,3,.4)
  for(let i=0;i<nu;i++)if(dry(i,0)&&dry(i+1,0)&&dry(i,nv)&&dry(i+1,nv)){kerb(at(i,nv,-.3),at(i+1,nv,-.3),at(i+1,nv,.12),at(i,nv,.12));kerb(at(i+1,0,-.3),at(i,0,-.3),at(i,0,.12),at(i+1,0,.12))}
  for(let j=0;j<nv;j++)if(dry(0,j)&&dry(0,j+1)&&dry(nu,j)&&dry(nu,j+1)){kerb(at(nu,j+1,-.3),at(nu,j,-.3),at(nu,j,.12),at(nu,j+1,.12));kerb(at(0,j,-.3),at(0,j+1,-.3),at(0,j+1,.12),at(0,j,.12))}
 }
}
export const cityGroups=()=>groups.map(q=>q.group)
export function cityView(pos){
 for(const q of groups){
  const d=hypot(q.x-pos.x,q.z-pos.z),show=d<430*sight.k
  if(!show){if(q.group.parent)q.group.removeFromParent();continue}
  if(!q.group.parent)scene.add(q.group)
  const close=d<(q.always?170:92)*sight.k
  if(q.near){q.near.visible=close||!q.far&&d<150*sight.k;q.near.castShadow=d<75*sight.k}
  if(q.far)q.far.visible=!close
 }
}
