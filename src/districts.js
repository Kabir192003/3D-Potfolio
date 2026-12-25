// The quarters of Hoshimi City around downtown, one builder per kind of block:
// supertall towers, waterfront homes, the canal, the old town and its temple, shopping
// arcades, the stadium, the park, the port and the wheel. Life size, in metres.
import * as T from 'three'
import {scene} from './art.js'
import {solid} from './land.js'
import {metro,deckAt,lawns,STREET,WALK} from './metromap.js'
import {moduleOf,tallUV,wideUV,GLASS,PUNCHED,RIBBON,BALCONY,SHOP,CONCRETE,LOUVRE,ROOF,ASPHALT,SIGN,LIGHT,PAINT,BARS,STONE,PANE,TILE,CANAL,LAWN,STEEL,SEAT} from './metroface.js'
import {Y,KERB,Kit,metroStats,rnd,span,pick,rect,soft,grow,prism,part,put,side,onWall,batch,drum,board,blade,signPanel,screenWall,block,shophouse,flats,rooftop,kit,model,carTones,wallTones,tube,wheel,meshOf} from './metrokit.js'

const {abs,min,max,floor,ceil,round,hypot,PI,sin,cos,atan2,sqrt}=Math
const y0=Y+KERB
export const moving=[]

// ---- shapes -----------------------------------------------------------------
// A quad with its own coordinate at every corner, for tapering or curved surfaces.
function face(g,c,type,pts,uv){
 const k=g.finish.length;g.quad(c,type,...pts,1,1)
 uv.forEach((v,i)=>{g.finish[k+i*4]=v[0];g.finish[k+i*4+1]=v[1]})
}
const level=(pts,y)=>pts.map(p=>[p[0],y,p[1]])
// Stretch a façade over a stack of matching rings. Window lines run unbroken to the top.
function skin(g,c,type,rings,{cap=ROOF,capColor=0x55585a,fit=1.5,skip}={}){
 const n=rings[0].length,run=[0],bottom=rings[0][0][1]
 for(let i=0;i<n;i++){const a=rings[0][i],b=rings[0][(i+1)%n];run.push(run[i]+hypot(b[0]-a[0],b[2]-a[2]))}
 const k=max(1,round(run[n]/fit))*fit/run[n]
 for(let r=1;r<rings.length;r++)for(let i=0;i<n;i++){
  if(skip?.(i,r))continue
  const j=(i+1)%n,a=rings[r-1][i],b=rings[r-1][j],d=rings[r][j],e=rings[r][i]
  if(hypot(b[0]-a[0],b[2]-a[2])+hypot(d[0]-e[0],d[2]-e[2])<.02)continue
  face(g,c,type,[a,b,d,e],[[run[i]*k,a[1]-bottom],[run[i+1]*k,b[1]-bottom],[run[i+1]*k,d[1]-bottom],[run[i]*k,e[1]-bottom]])
 }
 if(cap){const t=rings.at(-1);for(let i=1;i<n-1;i++)g.quad(capColor,cap,t[0],t[i],t[i+1],null,1,1)}
}
const spin=(pts,cx,cz,a,s=1)=>pts.map(([x,z])=>[cx+((x-cx)*cos(a)-(z-cz)*sin(a))*s,cz+((x-cx)*sin(a)+(z-cz)*cos(a))*s])
const flat=(g,c,type,x0,x1,z0,z1,y)=>g.quad(c,type,[x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],x1-x0,z1-z0,x0,-z1)
// Tiled roof, hipped or gabled, with the ridge along x or along z.
function tiled(q,c,x0,x1,z0,z1,y,rise,over,hip,along=true,wall=0xcfc6b4){
 const g=q.base,t=q.trim,p=(a,h,b)=>along?[a,h,b]:[b,h,a],[a0,a1,b0,b1]=along?[x0,x1,z0,z1]:[z0,z1,x0,x1]
 const D=b1-b0,m=(b0+b1)/2,ye=y-rise*over/(D/2),yr=y+rise,run=D/2+over,len=hypot(run,yr-ye),i=hip?min(D,a1-a0)/2-.2:-over
 const A0=a0-over,A1=a1+over,B0=b0-over,B1=b1+over
 for(const [b,s] of [[B1,1],[B0,-1]])face(g,c,TILE,[p(A0,ye,b),p(A1,ye,b),p(a1-i,yr,m),p(a0+i,yr,m)],[[A0,0],[A1,0],[a1-i,len],[a0+i,len]])
 for(const [a,e] of [[A0,a0+i],[A1,a1-i]]){
  if(hip)face(g,c,TILE,[p(a,ye,B0),p(a,ye,B1),p(e,yr,m),p(e,yr,m-.01)],[[B0,0],[B1,0],[m,len],[m-.01,len]])
  else{const w=a<m||a===A0?a0:a1;g.quad(wall,CONCRETE,p(w,y,b0),p(w,y,b1),p(w,yr-.04,m),null,D,rise)}
 }
 const L=a1-a0-2*i,box=(x,h,z,w,k,d)=>along?t.box(0x2b2f33,x,h,z,w,k,d,PAINT):t.box(0x2b2f33,z,h,x,d,k,w,PAINT)
 t.seed=.6;box((a0+a1)/2,yr+.07,m,L+.1,.22,.3)
 for(const b of [B0,B1])box((a0+a1)/2,ye-.05,b,A1-A0,.13,.12)
 if(hip)for(const a of [A0,A1])box(a,ye-.05,m,.12,.13,B1-B0)
}
// Temple roof: broad eaves that lift towards the corners.
function curved(b,c,cx,cz,y,W,D,w1,d1,h){
 const n=5,lift=t=>h*(t*t*.62+t*.38)
 for(let i=0;i<n;i++){
  const f=i/n,e=(i+1)/n,a=[W+(w1-W)*f,D+(d1-D)*f,lift(f)],o=[W+(w1-W)*e,D+(d1-D)*e,lift(e)]
  for(let k=0;k<4;k++){const p=(q,s)=>k===0?[cx+s*q[0],y+q[2],cz+q[1]]:k===1?[cx+q[0],y+q[2],cz-s*q[1]]:k===2?[cx-s*q[0],y+q[2],cz-q[1]]:[cx-q[0],y+q[2],cz+s*q[1]]
   const l=k%2?1:0,s0=i*hypot(W-w1,h)/n,s1=s0+hypot(W-w1,h)/n;face(b,c,TILE,[p(a,-1),p(a,1),p(o,1),p(o,-1)],[[-a[l],s0],[a[l],s0],[o[l],s1],[-o[l],s1]])}
 }
}
export function parked(q,x,z,r,name='car',...a){
 const m=name==='car'?model('car',pick(carTones),false):name==='van'?model('van',pick([0xeceeec,0x8fb3a4,0xc9b68c])):model(name,...a),[L,W,H]={car:[4.4,1.76,1.45],van:[3.4,1.48,1.85],minibus:[4.8,1.88,2.05],truck:[9.2,2.5,3.7]}[name]
 put(q.near,m,x,y0+.01,z,r);solid(x,y0,z,L,H,W,r)
}
kit.truck=(c,b)=>part(k=>{
 k.seed=.1;k.box(0x24272a,-.4,.78,0,8.4,.22,.9,PAINT);k.box(c,3.55,1.75,0,1.9,2.3,2.4,PAINT);k.box(0xe6e8e8,3.5,3.05,0,1.7,.4,2.2,PAINT,0,-.1)
 k.seed=.5;k.box(b,-1.2,2.35,0,6.4,2.75,2.44,STEEL);k.seed=.1
 k.quad(0,PANE,[4.52,1.75,1.1],[4.52,1.75,-1.1],[4.52,2.75,-1.1],[4.52,2.75,1.1],1,1);for(const s of [1,-1])k.quad(0,PANE,[2.9,1.8,s*1.215],[4.2,1.8,s*1.215],[4.2,2.65,s*1.215],[2.9,2.65,s*1.215],1,1)
 for(const s of [1,-1]){for(const x of [-3.6,-2.5,3.3])wheel(k,x,.5,s,1.24,.3);k.box(0xfff6e4,4.52,1.0,s*.85,.05,.2,.35,LIGHT);k.box(0xd21a12,-4.6,.9,s*1,.05,.2,.3,LIGHT)}
})
kit.parklamp=()=>part(k=>{k.seed=.5;drum(k,0x2c3133,0,0,0,.09,3.3,8,PAINT,.05);k.box(0xfff0d0,0,3.5,0,.32,.4,.32,LIGHT);k.box(0x2c3133,0,3.75,0,.44,.07,.44,PAINT)})
// Power pole of the old streets: cross-arms, a transformer and a lamp.
kit.pole=()=>part(k=>{k.seed=.5;drum(k,0x9b9a94,0,0,0,.17,10.4,8,CONCRETE,.11);for(const h of [9.9,9.1,7.2])k.box(0x55595b,0,h,0,.09,.09,h>8?2:1.2,PAINT);for(const z of [-.85,-.4,.4,.85])k.box(0xd8dad6,0,10.05,z,.08,.2,.08,PAINT);drum(k,0xa9adab,.38,7.5,0,.29,1,10);k.box(0x55595b,-.5,5.3,0,1,.05,.05,PAINT);k.box(0xf4f7ff,-1,5.22,0,.4,.07,.16,LIGHT)
 k.seed=.1;const uv=tallUV(9);k.quad(0xffffff,SIGN,[-.2,2.2,.18],[.2,2.2,.18],[.2,3.6,.18],[-.2,3.6,.18],uv[2],uv[3],uv[0],uv[1])})
export function cables(g,a,b,list){for(const [h,z,r] of list)for(let i=0;i<4;i++){const p=t=>[a[0]+(b[0]-a[0])*t+z*(b[1]-a[1]?1:0),y0+h-1.9*t*(1-t),a[1]+(b[1]-a[1])*t+z*(b[1]-a[1]?0:1)];g.wire(0x17191a,p(i/4),p((i+1)/4),r)}}
// Red arched footbridge from z0 to z1.
function redbridge(q,x,z0,z1,y,rise){
 const n=12,p=t=>[z0+(z1-z0)*t,y+rise*sin(PI*t)],g=q.trim;g.seed=.4
 for(let i=0;i<n;i++){
  const [a,h]=p(i/n),[b,k]=p((i+1)/n),m=(a+b)/2,v=(h+k)/2,pitch=-atan2(k-h,b-a),l=hypot(b-a,k-h)+.03
  g.box(0x7a5638,x,v+.05,m,2.6,.12,l,PAINT,pitch);for(const s of [-1,1]){g.box(0xb4301c,x+s*1.35,v-.05,m,.2,.42,l,PAINT,pitch);g.box(0xb4301c,x+s*1.35,v+1.02,m,.11,.1,l,PAINT,pitch);g.box(0xb4301c,x+s*1.35,v+.62,m,.06,.06,l,PAINT,pitch);g.box(0xb4301c,x+s*1.35,h+.55,a,.14,1.15,.14,PAINT)}
 }
}

// ---- towers -----------------------------------------------------------------
function podium(q,x0,x1,z0,z1,ph,tone){
 const b=q.base;b.seed=rnd()
 prism(b,0x6f6b66,SHOP,rect(x0,x1,z0,z1),y0,y0+4.6,{cap:0});prism(b,tone,rnd()<.5?RIBBON:STONE,rect(x0,x1,z0,z1),y0+4.6,y0+ph,{capColor:0x7f7d78})
 for(let k=0;k<4;k++){const s=side(x0,x1,z0,z1,k)
  onWall(b,s,0,y0+ph+.5,0,part(p=>p.box(0x9b968d,0,0,0,s.w+.3,1.2,.3,STONE)))
  onWall(q.trim,s,0,y0+4.9,1.7,part(p=>{p.seed=.4;p.box(0x4a4d50,0,0,0,9,.32,3.6,PAINT);p.box(0xfff0d2,0,-.18,0,8.2,.04,3,LIGHT);for(const a of [-4,4])p.box(0x777b7e,a,-2.5,1.4,.22,4.8,.22,PAINT)}))}
 board(q.near,side(x0,x1,z0,z1,0),-(x1-x0)*.3,y0+7.4,6.6);block(x0,x1,z0,z1,ph+1)
}
function mast(b,x,z,y,h){b.seed=.4;drum(b,0xc9cccd,x,y,z,.7,h,8,PAINT,.1);b.box(0xff3018,x,y+h,z,.6,.6,.6,LIGHT)}
function supertall(q,{x0,x1,z0,z1,cx,cz},n){
 const b=q.base,t=q.trim,ph=18.4,X0=x0+3,X1=x1-3,Z0=z0+4,Z1=z1-4,sd=rnd(),c=pick([0x59626a,0x3d444b,0x8a8f94,0x46525c])
 podium(q,X0,X1,Z0,Z1,ph,pick([0xb3aa9c,0x8f8a82,0x5f6062]));b.seed=sd
 const glow=(ring,y)=>{b.seed=.2;prism(b,0xe8f4ff,LIGHT,grow(ring,.12),y,y+.4,{cap:0})}
 if(n===0){
  // Tapering needle with cut corners, 268 m.
  const H=span(236,262),base=soft(X0+4,X1-4,Z0+5,Z1-5,9,1),at=f=>spin(base,cx,cz,0,1-.50*f**1.7),rings=[];for(let i=0;i<=14;i++)rings.push(level(at(i/14),y0+ph+(H-ph)*i/14))
  skin(b,c,GLASS,rings,{capColor:0x3e4144});const top=at(1);b.seed=.4;prism(b,0x555b60,LOUVRE,grow(top,-.8),y0+H,y0+H+8);for(const f of [.33,.66,1])glow(at(f),y0+ph+(H-ph)*f);mast(b,cx,cz,y0+H+8,34)
  // Stainless ribs follow each edge.
  t.seed=.15;for(let i=0;i<base.length;i++)for(let r=1;r<rings.length;r++)t.wire(0xc3c9cc,rings[r-1][i],rings[r][i],.22)
  block(cx-20,cx+20,cz-22,cz+22,H)
 }else if(n===1){
  // A square plan that turns a quarter on its way up.
  const H=span(214,238),R=19.5,base=soft(cx-R,cx+R,cz-R,cz+R,5,3),m=44,at=f=>spin(base,cx,cz,f*1.45,1-.16*f),rings=[];for(let i=0;i<=m;i++)rings.push(level(at(i/m),y0+ph+(H-ph)*i/m))
  skin(b,c,GLASS,rings,{capColor:0x3e4144});b.seed=.4;prism(b,0x555b60,LOUVRE,grow(at(1),-1.2),y0+H,y0+H+6);t.seed=.15
  for(let r=1;r<=m;r+=2)prism(t,0xb7bdc0,PAINT,grow(at(r/m),.10),rings[r][0][1]-.14,rings[r][0][1]+.14,{cap:0})
  for(const f of [.25,.5,.75,1])glow(at(f),y0+ph+(H-ph)*f);mast(b,cx,cz,y0+H+6,22);block(cx-20,cx+20,cz-20,cz+20,H)
 }else if(n===2){
  // Twin towers joined by a sky bridge and a shared roof garden.
  const H=span(186,206);for(const [s,h] of [[-1,H],[1,H-14]]){const p=soft(cx+s*16-10.5,cx+s*16+10.5,cz-19,cz+19,s<0?[2,2,9,9]:[9,9,2,2],5);b.seed=sd;prism(b,c,GLASS,p,y0+ph,y0+h,{capColor:0x3e4144});b.seed=.4;prism(b,0x555b60,LOUVRE,grow(p,-.8),y0+h,y0+h+5);glow(p,y0+h);
   t.seed=.2;for(let f=1;f<(h-ph)/11.7;f++)prism(t,0x8b9094,PAINT,grow(p,.1),y0+ph+f*11.7-.12,y0+ph+f*11.7+.12,{cap:0});b.box(0xff3018,cx+s*16,y0+h+5.4,cz,.6,.6,.6,LIGHT);block(cx+s*16-10.5,cx+s*16+10.5,cz-19,cz+19,h)}
  for(const h of [88,132]){b.seed=.2;prism(b,0x8a8f94,GLASS,rect(cx-6,cx+6,cz-5,cz+5),y0+h,y0+h+7.8,{capColor:0x6a6d70});b.box(0xdfe6ea,cx,y0+h-.4,cz,12,.8,11,PAINT);b.box(0xe8f4ff,cx,y0+h-.85,cz,11,.1,9,LIGHT);for(const z of [-5.2,5.2])for(const s of [-1,1])t.wire(0xc3c9cc,[cx,y0+h,cz+z],[cx+s*5.6,y0+h-13,cz+z],.3)}
 }else{
  // Lens-shaped plan under a slanted crown.
  const H=span(196,232),pts=[];for(let i=0;i<24;i++){const a=PI/2-i/24*2*PI;pts.push([cx+23*Math.sign(cos(a))*abs(cos(a))**.8,cz+19*Math.sign(sin(a))*abs(sin(a))**1.15])}
  const top=pts.map(([x,z])=>[x,y0+H+(x-cx)*.62,z]);b.seed=sd;skin(b,c,GLASS,[level(pts,y0+ph),level(pts,y0+H-26),top],{capColor:0x59626a,cap:LOUVRE})
  t.seed=.2;for(let f=1;f<(H-30-ph)/11.7;f++)prism(t,0xc9ced0,PAINT,grow(pts,.16),y0+ph+f*11.7-.16,y0+ph+f*11.7+.16,{cap:0})
  b.seed=.2;for(let i=0;i<24;i++)b.wire(0xe8f4ff,top[i],top[(i+1)%24],.16);b.finish.forEach((v,i)=>v);block(cx-21,cx+21,cz-16,cz+16,H-14)
 }
}
// Waterfront apartment tower: balconies all round, glass corners.
function condo(q,x0,x1,z0,z1,floors){
 const b=q.base,t=q.trim,p=soft(x0,x1,z0,z1,3.4,1),h0=7.6,h=h0+floors*3,c=pick([0xd9d4c9,0xc9c4ba,0xb9b2a6,0xe2e0da,0xa9a299]),sd=rnd()
 b.seed=sd;prism(b,0x6f6b66,SHOP,rect(x0,x1,z0,z1),y0,y0+4.6,{cap:0});prism(b,0x8d8579,STONE,rect(x0,x1,z0,z1),y0+4.6,y0+h0)
 prism(b,c,BALCONY,p,y0+h0,y0+h,{cap:0,skip:i=>i%2===0});prism(b,0x59626a,GLASS,p,y0+h0,y0+h,{skip:i=>i%2===1})
 t.seed=.8;for(let f=0;f<=floors;f++)prism(t,0xcfccc4,PAINT,grow(p,.24),y0+h0+f*3-.12,y0+h0+f*3+.1,{cap:0})
 for(let k=0;k<4;k++){const s=side(x0,x1,z0,z1,k),n=max(1,round((s.w-6.8)/6.4));for(let i=0;i<=n;i++)onWall(b,s,(i/n-.5)*(s.w-6.8),y0+h0+(h-h0)/2,.1,part(k=>k.box(c,0,0,0,.45,h-h0,.7,CONCRETE)))}
 const r=grow(p,-2.4);b.seed=.4;prism(b,0x6a6f73,LOUVRE,r,y0+h,y0+h+5.2);b.seed=.2;prism(b,0xffe6bd,LIGHT,grow(r,.06),y0+h+5.2,y0+h+5.6);rooftop(q,x0+4,x1-4,z0+4,z1-4,y0+h+5.3,false)
 for(const [x,z] of [p[0],p[4]])b.box(0xff3018,x,y0+h+.6,z,.45,.6,.45,LIGHT)
 board(q.near,side(x0,x1,z0,z1,0),0,y0+6.2,6);block(x0,x1,z0,z1,h)
}

// ---- low streets ------------------------------------------------------------
const homes=[0xe4dfd4,0xcfc6b4,0xb8a890,0x8d7f70,0xd9d6cf,0x6f665c,0xc4bfb4,0xa9a49a,0x5b5a58,0xd8cbb0],roofs=[0x3b4046,0x2f3338,0x4a4f55,0x5a4238,0x39424d,0x6a3f33,0x33393a]
function house(q,x0,x1,z0,z1,s){
 const b=q.base,t=q.trim,g=q.near,floors=rnd()<.8?2:3,h=.35+floors*2.9,c=pick(homes),w=x1-x0,style=rnd(),pts=rect(x0,x1,z0,z1),cx=(x0+x1)/2,front=s>0?0:2,f=side(x0,x1,z0,z1,front),sd=rnd()
 for(let k=0;k<4;k++){b.seed=sd;prism(b,c,k===front||k===2-front||sd<.4?PUNCHED:CONCRETE,pts,y0,y0+h,{cap:0,skip:i=>i!==k})}
 b.box(0x6d6a65,cx,y0+.16,(z0+z1)/2,w+.12,.32,z1-z0+.12,CONCRETE)
 if(style<.46)tiled(q,pick(roofs),x0,x1,z0,z1,y0+h,span(1.7,2.3),.62,true,w>=z1-z0)
 else if(style<.74)tiled(q,pick(roofs),x0,x1,z0,z1,y0+h,span(2,2.8),.6,false,rnd()<.5,c)
 else{
  // Newer homes: a flat roof, a dark upper volume and a roof terrace.
  b.quad(0x84817b,ROOF,[x0,y0+h,z1],[x1,y0+h,z1],[x1,y0+h,z0],[x0,y0+h,z0]);for(let k=0;k<4;k++)onWall(b,side(x0,x1,z0,z1,k),0,y0+h+.25,-.08,part(p=>p.box(0x77736c,0,0,0,k%2?z1-z0:w,.6,.18,CONCRETE)))
  onWall(b,f,w*.18,y0+h*.62,.45,part(p=>{p.seed=.8;p.box(pick([0x3b3634,0x54483d,0x2f3a42]),0,0,0,w*.55,h*.55,.95,CONCRETE)}))
 }
 // Door, porch, balcony with washing, meter boxes and air conditioners.
 const u=(rnd()<.5?-1:1)*w*.28
 onWall(g,f,u,y0+1.1,.05,part(p=>{p.seed=.4;p.box(pick([0x4a3322,0x2c2f33,0x6b4a2f]),0,0,0,1.05,2.15,.1,PAINT);p.box(0xb7bcbe,.36,-.05,.08,.05,.5,.05,PAINT);p.box(0xffe0a8,.85,.55,.06,.14,.24,.12,LIGHT)}))
 onWall(t,f,u,y0+2.5,.65,part(p=>{p.seed=.6;p.box(0x54585a,0,0,0,2,.13,1.35,PAINT)}))
 if(style<.74||rnd()<.4)onWall(t,f,-u*.7,y0+3.3,.55,part(p=>{const l=w*.52;p.seed=.8;p.box(0x9d9a94,0,-.05,0,l,.14,1.15,CONCRETE);p.box(c,0,.5,.52,l,1,.09,CONCRETE);for(const e of [-1,1])p.box(c,e*l/2,.5,0,.09,1,1.1,CONCRETE);p.box(0xc9cccc,0,1.04,.52,l+.1,.05,.13,PAINT)}))
 if(rnd()<.55)onWall(g,f,-u*.7,y0+4.9,.75,part(p=>{p.seed=.9;p.box(0xcfd2d2,0,0,0,w*.45,.03,.03,PAINT);for(let i=0;i<5;i++)p.box(pick([0xf1f1ec,0xb9cfe0,0xe3b9b4,0x5b7391,0xe9dfb8]),(i-2)*w*.085,-.36,0,w*.07,.68,.02,PAINT)}))
 const e=side(x0,x1,z0,z1,rnd()<.5?1:3);for(const k of [-.3,.25])if(rnd()<.6)onWall(g,e,e.w*k,y0+.45,.35,part(p=>{p.box(0xbdbeb9,0,0,0,.82,.62,.34,LOUVRE)}))
 // Garden wall, gate and hedge along the street.
 const zf=(s>0?z1:z0)+s*3.5,wall=(a,l,tall)=>{t.seed=.5;t.box(pick([0xa7a39a,0xc9c3b5,0x8c8983]),a,y0+tall/2,zf,l,tall,.14,CONCRETE)}
 if(rnd()<.8){const l=w*.5;wall(cx-u*.95,l,span(.7,1.25));if(rnd()<.6){t.seed=.2;t.box(0x4c6330,cx-u*.95,y0+1.1,zf-s*.4,l,span(.7,1.1),.55,LAWN)}}
 if(rnd()<.42)parked(q,cx+u,zf-s*1.75,PI/2*s,'van')
 solid(cx,y0,(z0+z1)/2,w,h+1,z1-z0);metroStats.buildings++
}
// Two rows of houses back to back on either side of a narrow lane.
function oldtown(q,{x0,x1,z0,z1,cx,cz},plant){
 flat(q.base,0xffffff,ASPHALT,x0,x1,cz-2.5,cz+2.5,y0+.015)
 for(const [a,b,s] of [[z0,cz-18.4,-1],[cz-18.4,cz-2.5,1],[cz+2.5,cz+18.4,-1],[cz+18.4,z1,1]]){
  let x=x0+.3;const f=s>0?b:a,inner=s>0?1:-1
  while(x<x1-6.4){
   let w=span(7.6,10.4);if(x1-.3-x-w<7.6)w=x1-.3-x
   const h0=f-inner*3.8,h1=f-inner*(3.8+span(8.6,9.8)),k=rnd(),l=min(w,10.6)-1.1
   if(k<.06&&w>8){for(let i=0;i<3;i++)plant(pick([2,4,16]),x+w*(.25+.25*i),(h0+h1)/2+span(-2,2),span(.6,.8),y0,.3);flat(q.base,0x4c5f2e,LAWN,x+.4,x+w-.4,min(f,f-inner*14),max(f,f-inner*14),y0+.02)}
   else if(k<.13&&w>8.4){const s0=min(f-inner*.6,h1),s1=max(f-inner*.6,h1);shophouse(q,x+.4,x+w-.4,s0,s1,1+floor(rnd()*2),[s>0?0:2],false)}
   else{house(q,x+.55,x+.55+l,min(h0,h1),max(h0,h1),s);if(rnd()<.33)plant(pick([2,1,16,24,7]),x+w*.5,f-inner*14.6,span(.45,.62),y0,.2)}
   x+=w
  }
 }
 // Poles and sagging wires down the lane.
 let last=null;for(let x=x0+5;x<x1;x+=18){put(q.trim,model('pole'),x,y0,cz-2.75,0);solid(x,y0,cz-2.75,.34,9,.34);if(last)cables(q.near,last,[x,cz-2.75],[[10.1,-.85,.014],[10.1,-.4,.014],[10.1,.4,.014],[10.1,.85,.014],[9.2,0,.02],[7.3,.3,.03],[7.1,-.3,.03]]);last=[x,cz-2.75]}
}
function temple(q,{x0,x1,z0,z1,cx,cz,w,d},plant){
 const b=q.base,t=q.trim,red=0xb4301c,wood=0x5f4632
 b.seed=.5;flat(b,0xb7b0a2,STONE,x0+2,x1-2,z0+2,z1-2,y0+.03)
 // Five-storey pagoda, 36 m to the tip of the finial.
 const px=cx-15,pz=cz-14;b.box(0x9a948a,px,y0+.6,pz,13,1.2,13,STONE);let y=y0+1.2
 for(let i=0;i<5;i++){
  const r=4.6-.42*i,h=i?3:3.9;b.box(0xe4dccb,px,y+h/2,pz,r*1.7,h,r*1.7,CONCRETE);for(const a of [-1,-.33,.33,1])for(const e of [-1,1]){b.box(red,px+a*r*.88,y+h/2,pz+e*r*.88,.3,h,.3,PAINT);b.box(red,px+e*r*.88,y+h/2,pz+a*r*.88,.3,h,.3,PAINT)}
  b.box(red,px,y+h-.25,pz,r*1.95,.3,r*1.95,PAINT);b.box(wood,px,y+h+.1,pz,r*2.6,.34,r*2.6,PAINT);t.box(0xffd79a,px,y+h*.45,pz,r*.7,h*.5,r*1.74,LIGHT);t.box(0xffd79a,px,y+h*.45,pz,r*1.74,h*.5,r*.7,LIGHT)
  curved(b,0x3d4a45,px,pz,y+h+.2,r*1.95,r*1.95,r*.62,r*.62,i===4?3.4:1.9);if(i<4)for(const e of [-1,1]){t.box(red,px+e*r*.98,y+h+2.35,pz,.09,.09,r*1.96,PAINT);t.box(red,px,y+h+2.35,pz+e*r*.98,r*1.96,.09,.09,PAINT)}
  y+=h+(i===4?3.4:1.55)
 }
 b.seed=.2;drum(b,0xb08a3a,px,y,pz,.28,8.5,10,PAINT,.05);for(let i=0;i<7;i++)drum(b,0xb08a3a,px,y+1.2+i*.75,pz,.75-.06*i,.12,12,PAINT);solid(px,y0,pz,10,22,10)
 // Main hall and gate.
 const hx=cx+12,hz=cz-12;b.box(0x9a948a,hx,y0+.5,hz,22,1,17,STONE);b.box(0xe4dccb,hx,y0+3.2,hz,15,4.4,10,CONCRETE);b.box(0xffd79a,hx,y0+2.8,hz+5.05,9,2.6,.05,LIGHT);b.box(wood,hx,y0+5.4,hz,25,.3,19.4,PAINT)
 for(let i=0;i<7;i++)for(const e of [-6.6,6.6])b.box(red,hx-9.3+i*3.1,y0+3.2,hz+e,.4,4.4,.4,PAINT);curved(b,0x3d4a45,hx,hz,y0+5.5,13.4,10.6,6.6,.3,6.2);b.box(0x2c3531,hx,y0+11.9,hz,13.6,.8,.8,PAINT);solid(hx,y0,hz,22,9,17)
 const gz=z1-5;for(const a of [-1,-.36,.36,1])for(const e of [-1.6,1.6]){b.box(red,cx+a*5.4,y0+2.7,gz+e,.5,5.4,.5,PAINT);solid(cx+a*5.4,y0,gz+e,.6,5.4,.6)}b.box(wood,cx,y0+5.5,gz,12.4,.4,4.6,PAINT);curved(b,0x3d4a45,cx,gz,y0+5.7,7.6,4.2,4.2,.2,3)
 {const k=q.near;k.box(0xc02818,cx,y0+3.7,gz,1.5,2,1.5,PAINT);k.box(0x1b1b1b,cx,y0+4.75,gz,1.2,.14,1.2,PAINT);k.box(0x1b1b1b,cx,y0+2.65,gz,1.2,.14,1.2,PAINT)}
 for(let i=0;i<5;i++)for(const a of [-1,1]){const x=cx+a*4.2,z=gz-7-i*6;put(q.near,part(k=>{k.box(0x8f8b83,0,.2,0,.8,.4,.8,STONE);drum(k,0x8f8b83,0,.4,0,.18,1.1,8,CONCRETE);k.box(0xffdf9f,0,1.75,0,.46,.44,.46,LIGHT);drum(k,0x7f7b74,0,1.98,0,.62,.34,8,CONCRETE,.1)}),x,y0,z);solid(x,y0,z,.7,2,.7)}
 for(let i=0;i<40;i++){const x=cx+span(-.46,.46)*w,z=cz+span(-.46,.46)*d;if(abs(x-cx)<6.4&&z>cz-6||hypot(x-px,z-pz)<11||abs(x-hx)<14&&abs(z-hz)<12)continue;plant(pick([2,2,16,16,4,24]),x,z,span(.7,1.15),y0,.35)}
 metroStats.buildings+=2
}

// ---- canal ------------------------------------------------------------------
function canal(q,lot,{x0,x1,z0,z1,cx,cz},plant){
 const b=q.base,t=q.trim,g=q.near,H=10,low=Y-1.95
 lot.canal=true
 for(const [a,e] of [[z0,cz-H],[cz+H,z1]]){
  b.seed=.5;flat(b,0xb3ada2,STONE,x0,x1,a,e,y0)
  const n=ceil((x1-x0+2*WALK)/30),l=(x1-x0+2*WALK-.06)/n,o0=a===z0?z0-WALK+.03:a,o1=a===z0?e:z1+WALK-.03;for(let i=0;i<n;i++)solid(x0-WALK+.03+(i+.5)*l,Y-.5,(o0+o1)/2,l,.5+KERB,o1-o0)
 }
 for(const x of [x0-WALK/2,x1+WALK/2])solid(x,Y-.5,cz,WALK-.06,.5+KERB,2*H)
 // Stone banks, still water and the dark arches under the streets.
 for(const s of [-1,1]){const z=cz+s*H,p=[[x0,-.8,z],[x1,-.8,z],[x1,y0,z],[x0,y0,z]];b.quad(0x8b867b,STONE,...(s>0?p:p.reverse()),x1-x0,Y+1);b.box(0xb9b3a6,cx,y0+.1,z+s*.25,x1-x0,.32,.6,STONE)}
 b.seed=rnd();flat(b,0x20382f,CANAL,x0-WALK,x1+WALK,cz-H,cz+H,low)
 for(const [x,s] of [[x0,1],[x1,-1]]){
  b.seed=.5;b.box(0x9f9a8f,x-s*.3,y0+.42,cz,.5,1.05,2*H,STONE);b.box(0x9f9a8f,x-s*.1,Y-.35,cz,.3,1.2,2*H,STONE);b.quad(0x050607,PAINT,[x-s*.4,low-.5,cz-H],[x-s*.4,low-.5,cz+H],[x-s*.4,Y-.6,cz+H],[x-s*.4,Y-.6,cz-H]);solid(x-s*.3,Y,cz,.6,2.4,2*H)
  for(const z of [-H,0,H]){t.box(0xa8a297,x-s*.3,y0+.75,cz+z,.8,1.7,.8,STONE);g.box(0xffe2b0,x-s*.3,y0+1.85,cz+z,.36,.5,.36,LIGHT)}
 }
 for(const s of [-1,1]){
  const z=cz+s*(H+.35),n=ceil((x1-x0)/30);for(let i=0;i<n;i++)solid(x0+(i+.5)*(x1-x0)/n,Y,z,(x1-x0)/n,2.4,.4)
  for(let x=x0+2;x<x1-1;x+=3.05)put(g,model('rail'),x,y0+.24,z,0)
  // Cherry trees lean over the water, with lamps between them.
  for(let x=x0+4.5,i=0;x<x1-2;x+=7.4,i++){plant(2,x,cz+s*(H+2.1),span(.92,1.2),y0,.3);if(i%2)put(g,model('parklamp'),x+3.7,y0,cz+s*(H+1.2),0)}
  // Shops and cafés with one front on the street and one on the water.
  const neon=lot.i>3&&lot.i<10,zs=s<0?[z0,z0+14.2]:[z1-14.2,z1];let x=x0
  while(x<x1-.1){let a=span(9,15);if(x1-x-a<8)a=x1-x;const f=[s<0?2:0,s<0?0:2];if(x===x0)f.push(3);if(x+a>x1-.1)f.push(1);shophouse(q,x+.06,x+a-.06,...zs,floor(neon?span(3,8):span(1,5)),f,neon);x+=a}
  for(let i=0;i<5;i++){const x=span(x0+3,x1-3),z=cz+s*(H+6.1);put(g,part(k=>{k.seed=.5;drum(k,0xd8d4ca,0,.7,0,.42,.05,12);drum(k,0x33383b,0,0,0,.05,.7,6);drum(k,pick([0xb8322a,0x23483f,0xe9e4d6]),0,2.15,0,1.35,.45,10,PAINT,.08);drum(k,0x9a7b52,0,.7,0,.03,1.8,5);for(const a of [-.8,.8])k.box(0x6b4a2f,a,.45,0,.42,.05,.42,PAINT)}),x,y0,z,rnd())}
 }
 if(lot.i%4===1||lot.i===6||lot.i===8)redbridge(q,cx+8,cz-H-.7,cz+H+.7,y0+.1,2.1)
 // A roofed pleasure boat, or small craft along the bank.
 if(lot.i%3===0){put(t,model('barge'),cx-6,low,cz+3.4,0)}else for(let i=0;i<3;i++)put(t,model('skiff',pick([0xe8e6df,0x2f5d73,0x8c3a2b])),x0+10+i*15+span(-2,2),low,cz+(i%2?-1:1)*7.6,rnd()<.5?0:PI)
}
const hullOf=(k,c,L,W,h)=>{const n=9,ring=(y,s)=>Array.from({length:2*n},(_,i)=>{const f=i<n?i/(n-1):(2*n-1-i)/(n-1),w=W*min(1,sin(PI*min(1,.18+f*.82))*1.5+.1)*s;return [-L+2*L*(1-f)*(1),y,(i<n?1:-1)*w]});skin(k,c,PAINT,[ring(-.4,.6),ring(.15,.88),ring(h,1)],{cap:STONE,capColor:0x8a6a48})}
kit.skiff=c=>part(k=>{k.seed=.2;hullOf(k,c,3.4,1.05,.7);k.box(0xe9e9e4,.4,1.1,0,1.5,.9,1.3,PAINT);k.quad(0,PANE,[1.17,.95,.55],[1.17,.95,-.55],[1.17,1.45,-.55],[1.17,1.45,.55]);k.box(0x2b2f31,-3.2,.8,0,.4,.9,.35,PAINT)})
kit.barge=()=>part(k=>{k.seed=.3;hullOf(k,0x5a3a26,8.6,1.9,1);k.box(0xead9b8,-.6,1.75,0,11.6,1.5,3,PAINT);k.box(0xffd08a,-.6,1.85,0,11,.8,3.04,LIGHT);for(let i=0;i<9;i++)k.box(0x4a3020,-6.2+i*1.4,1.75,0,.12,1.55,3.1,PAINT);k.seed=.5;k.box(0x7a2a20,-.6,2.68,0,12.4,.16,3.7,PAINT);k.box(0x3d4a45,-.6,2.86,0,12,.24,2.4,PAINT);for(let i=0;i<10;i++)for(const s of [-1,1])k.box(i%2?0xffe9c4:0xff5638,-6+i*1.2,2.42,s*1.75,.26,.34,.26,LIGHT)})

// ---- shopping arcade --------------------------------------------------------
function arcade(q,{x0,x1,z0,z1,cx,cz},plant){
 const b=q.base,t=q.trim,g=q.near,A=4.3
 for(const s of [-1,1]){
  const out=s<0?[x0,x0+15.4]:[x1-15.4,x1],into=s<0?[x0+15.5,cx-A]:[cx+A,x1-15.5];let z=z0
  while(z<z1-.1){let a=span(8,13);if(z1-z-a<7.5)a=z1-z;const ends=[...(z===z0?[2]:[]),...(z+a>z1-.1?[0]:[])];shophouse(q,...out,z+.06,z+a-.06,floor(span(4,10)),[s<0?3:1,...ends],true);shophouse(q,...into,z+.06,z+a-.06,floor(span(1,3)),[s<0?1:3,...ends],true);z+=a}
 }
 // Glazed barrel roof on steel ribs, strings of lanterns and a sign at both ends.
 const n=8,R=A+.5,top=y0+11.5,arc=i=>[cx-R*cos(PI*i/n),top+2.4*sin(PI*i/n)]
 for(let i=0;i<n;i++){const [a,h]=arc(i),[c,k]=arc(i+1);b.seed=.5;b.quad(0xdfe8ea,BARS,[a,h,z1-1],[c,k,z1-1],[c,k,z0+1],[a,h,z0+1],hypot(c-a,k-h),z1-z0)}
 for(let z=z0+1;z<=z1-.9;z+=(z1-z0-2)/12){t.seed=.3;for(let i=0;i<n;i++)t.wire(0xe6e8e4,[...arc(i),z],[...arc(i+1),z],.11);t.box(0xe6e8e4,cx,top,z,2*R,.14,.14,PAINT)
  for(let i=0;i<6;i++){g.box(i%2?0xffe9c4:0xff4a2e,cx-3.4+i*1.36,top-.65,z+1.5,.42,.56,.42,LIGHT);g.box(0x17191a,cx-3.4+i*1.36,top-.33,z+1.5,.2,.06,.2,PAINT)}}
 for(const s of [-1,1])t.box(0xe8f0ff,cx+s*(A+.1),top-.1,cz,.1,.1,z1-z0-2,LIGHT)
 for(const [z,r] of [[z1+.35,0],[z0-.35,PI]]){b.seed=.4;put(b,part(k=>{k.box(0x2b2f33,0,0,0,2*A+1,2.6,.3,PAINT);k.box(0xff4a2e,0,1.42,.1,2*A+1.1,.14,.2,LIGHT);k.box(0xffd36a,0,-1.42,.1,2*A+1.1,.14,.2,LIGHT)}),cx,y0+9.4,z,r);put(q.near,signPanel(wideUV(4),2*A,1.95,.1),cx,y0+9.4,z+(r?-.22:.22),r)}
}

// ---- stadium ----------------------------------------------------------------
// Rounded rectangle with the same points for every size, so rings can be joined.
function bowl(cx,cz,hx,hz,r){
 const p=[],arc=(x,z,a)=>{for(let i=0;i<=6;i++){const q=a-i/6*PI/2;p.push([cx+x+r*cos(q),cz+z+r*sin(q)])}},X=hx-r,Z=hz-r
 arc(X,Z,PI/2);for(const f of [.5,0,-.5])p.push([cx+hx,cz+Z*f]);arc(X,-Z,0);for(const x of [5+(X-5)/2,5,-5,-5-(X-5)/2])p.push([cx+x,cz-hz])
 arc(-X,-Z,-PI/2);for(const f of [-.5,0,.5])p.push([cx-hx,cz+Z*f]);arc(-X,Z,PI);for(const x of [-5-(X-5)/2,-5,5,5+(X-5)/2])p.push([cx+x,cz+hz])
 return p
}
const gates=new Set([18,39])
function stadium(q,{cx,cz},plant){
 const b=q.base,t=q.trim,g=q.near,steps=13,gate=(i,r)=>gates.has(i)
 const ring=f=>bowl(cx,cz,39+26*f,57+14*f,14+18*f),h=f=>1.5+18.5*f**1.15
 for(let k=0;k<steps;k++){
  const a=ring(k/steps),c=ring((k+1)/steps),ya=y0+h(k/steps),yb=y0+h((k+1)/steps),over=k/steps>.32
  b.seed=.5;const skip=i=>gates.has(i)&&!over;skin(b,0x9c9a94,CONCRETE,[level(a,k?ya:y0),level(a,yb)],{cap:0,skip})
  for(let i=0;i<a.length;i++){if(skip(i))continue;const j=(i+1)%a.length;b.seed=.5;const w=hypot(a[j][0]-a[i][0],a[j][1]-a[i][1]);face(b,(i*7+floor(k/4)*3)%5<2?0xe6e8ea:pick([0x1f5fa8,0x2468b8]),SEAT,[[a[i][0],yb,a[i][1]],[a[j][0],yb,a[j][1]],[c[j][0],yb,c[j][1]],[c[i][0],yb,c[i][1]]],[[0,0],[w,0],[w,1.6],[0,1.6]])}
 }
 // Outer wall with a glazed concourse, white blades and a ring of light.
 const wall=bowl(cx,cz,68,74.4,33),back=ring(1);b.seed=.3
 skin(b,0x8d8579,SHOP,[level(wall,y0),level(wall,y0+4.6)],{cap:0,fit:4.2,skip:gate});skin(b,0x8a8f94,GLASS,[level(wall,y0+4.6),level(wall,y0+16.3)],{cap:0,skip:()=>false});b.seed=.5;skin(b,0xd9dbd8,CONCRETE,[level(wall,y0+16.3),level(wall,y0+23)],{cap:0})
 skin(b,0x8b8f91,CONCRETE,[level(back,y0+h(1)),level(wall,y0+h(1))],{cap:0});b.seed=.2;prism(b,0xdff0ff,LIGHT,grow(wall,.25),y0+16.1,y0+16.5,{cap:0})
 for(let i=0;i<wall.length;i++){const a=wall[i],c=wall[(i+1)%wall.length],l=hypot(c[0]-a[0],c[1]-a[1]),n=max(1,round(l/4.2)),r=atan2(-(c[1]-a[1]),c[0]-a[0]);for(let k=0;k<n;k++){const f=(k+.5)/n,x=a[0]+(c[0]-a[0])*f,z=a[1]+(c[1]-a[1])*f;if(gates.has(i)&&abs(x-cx)<5.4)continue;put(b,part(p=>{p.seed=.12;p.box(0xeef0ee,0,14.5,.9,.28,19,1.7,PAINT,-.10)}),x,y0,z,r)}
  if(!gates.has(i)){const m=ceil(l/30);for(let k=0;k<m;k++)solid(a[0]+(c[0]-a[0])*(k+.5)/m,y0,a[1]+(c[1]-a[1])*(k+.5)/m,l/m+.3,20,1.2,r)}}
 // Membrane roof with floodlights along its inner edge.
 const o=bowl(cx,cz,71,76.4,35),i1=bowl(cx,cz,47,61,19);b.seed=.3;skin(b,0xf1f2ef,PAINT,[level(wall,y0+23),level(o,y0+27)],{cap:0});skin(b,0xf1f2ef,PAINT,[level(o,y0+27),level(i1,y0+24.2)],{cap:0});b.seed=.2;prism(b,0xf4faff,LIGHT,i1,y0+23.7,y0+24.4,{cap:0})
 t.seed=.3;for(let i=0;i<o.length;i++){t.wire(0xd5d8d8,[o[i][0],y0+27.2,o[i][1]],[i1[i][0],y0+24.9,i1[i][1]],.2);t.wire(0xc3c7c8,[wall[i][0],y0+34,wall[i][1]],[i1[i][0],y0+24.9,i1[i][1]],.09);t.box(0xe6e8e6,wall[i][0],y0+29,wall[i][1],.4,11,.4,PAINT)}
 // Two tunnels let a car onto the pitch.
 for(const s of [-1,1]){for(const e of [-1,1]){const x=cx+e*5;b.seed=.5;b.quad(0x8b8780,CONCRETE,[x,y0,cz+s*57],[x,y0,cz+s*74.4],[x,y0+5.9,cz+s*74.4],[x,y0+5.9,cz+s*57],17,6);solid(x+e*.4,y0,cz+s*65.7,.8,6,17.4)}b.quad(0x77736c,CONCRETE,[cx-5,y0+5.9,cz+s*57],[cx+5,y0+5.9,cz+s*57],[cx+5,y0+5.9,cz+s*74.4],[cx-5,y0+5.9,cz+s*74.4],10,17);for(const z of [61,66,71])g.box(0xf4faff,cx,y0+5.8,cz+s*z,7,.08,.3,LIGHT)
  put(b,part(k=>{k.box(0x22262a,0,0,0,18,8.4,.6,PAINT)}),cx,y0+19.6,cz+s*62.4,s>0?PI:0);screenWall(b,{x:cx,z:cz+s*62.1,r:s>0?PI:0,w:18},0,y0+19.6,16.5,7.2)}
 const inner=ring(0);for(let i=0;i<inner.length;i++)if(!gates.has(i)){const a=inner[i],c=inner[(i+1)%inner.length],l=hypot(c[0]-a[0],c[1]-a[1]),m=ceil(l/30);for(let k=0;k<m;k++)solid(a[0]+(c[0]-a[0])*(k+.5)/m,y0,a[1]+(c[1]-a[1])*(k+.5)/m,l/m+.2,5,.6,atan2(-(c[1]-a[1]),c[0]-a[0]))}
 // The pitch, its lines and two goals.
 b.seed=.8;const apron=grow(inner,-.2);for(let i=1;i<apron.length-1;i++)b.quad(0x8a4436,ROOF,[apron[0][0],y0+.02,apron[0][1]],[apron[i][0],y0+.02,apron[i][1]],[apron[i+1][0],y0+.02,apron[i+1][1]],null)
 flat(b,0x3f6a24,LAWN,cx-34,cx+34,cz-52,cz+52,y0+.05);lawns.push({x0:cx-33.6,x1:cx+33.6,z0:cz-51.6,z1:cz+51.6,tall:.10})
 const mark=(x,z,w,d)=>{t.seed=.9;flat(t,0xf4f5f0,PAINT,cx+x-w/2,cx+x+w/2,cz+z-d/2,cz+z+d/2,y0+.09)};for(const s of [-1,1]){mark(s*32,0,.14,98);mark(0,s*49,64,.14);mark(0,s*32.5,40.3,.14);for(const e of [-1,1])mark(e*20.1,s*40.7,.14,16.5);for(const e of [-3.66,3.66])g.box(0xf6f6f2,cx+e,y0+1.25,cz+s*49,.12,2.5,.12,PAINT);g.box(0xf6f6f2,cx,y0+2.5,cz+s*49,7.4,.12,.12,PAINT)}mark(0,0,64,.14);for(let i=0;i<40;i++){const a=i/40*2*PI,c=(i+1)/40*2*PI;t.quad(0xf4f5f0,PAINT,...[[a,9.08],[c,9.08],[c,9.22],[a,9.22]].map(([k,r])=>[cx+r*cos(k),y0+.09,cz+r*sin(k)]))}
 metroStats.buildings++
}

// ---- park -------------------------------------------------------------------
function park(q,{x0,x1,z0,z1,cx,cz,w,d},plant){
 const b=q.base,t=q.trim,g=q.near,px=cx+34,pz=cz+4,pond=a=>27+6*sin(2*a+.7)+3.5*sin(3*a+2),inPond=(x,z,k=0)=>{const a=atan2(z-pz,(x-px)/1.55);return hypot((x-px)/1.55,z-pz)<pond(a)+k}
 const lawn=soft(x0+1,x1-1,z0+1,z1-1,7,5);b.seed=.2;for(let i=1;i<lawn.length-1;i++)b.quad(0x466b28,LAWN,[lawn[0][0],y0+.02,lawn[0][1]],[lawn[i][0],y0+.02,lawn[i][1]],[lawn[i+1][0],y0+.02,lawn[i+1][1]],null)
 // Sand-coloured paths: a loop, and two ways across that meet at the lawn.
 const loop=Array.from({length:49},(_,i)=>{const a=i/48*2*PI;return [cx+(w*.43)*cos(a)*(1-.10*cos(4*a)),cz+(d*.40)*sin(a)*(1-.10*cos(4*a))]}),ways=[loop,[[x0+1,cz],[cx-62,cz+4],[cx-40,cz-2],[cx-24,cz-18],[cx-6,cz-46],[cx+4,z0+1]],[[cx-52,z1-1],[cx-48,cz+44],[cx-42,cz+20],[cx-40,cz-2]],[[x1-1,cz-28],[cx+88,cz-40],[cx+60,cz-44],[cx+26,cz-42],[cx-6,cz-46]]]
 const curve=pts=>{const s=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],0,p[1])));return s.getSpacedPoints(round(s.getLength()/3)).map(p=>[p.x,p.z])},paths=ways.map((p,i)=>i?curve(p):p),segs=[]
 for(const p of paths){let run=0;for(let i=1;i<p.length;i++){const a=p[i-1],c=p[i],n=q=>{const u=p[max(0,q-1)],v=p[min(p.length-1,q+1)],l=hypot(v[0]-u[0],v[1]-u[1]);return [-(v[1]-u[1])/l*2.2,(v[0]-u[0])/l*2.2]},m=n(i-1),o=n(i),l=hypot(c[0]-a[0],c[1]-a[1]);b.seed=.5;face(b,0xc4b08a,ROOF,[[a[0]+m[0],y0+.055,a[1]+m[1]],[c[0]+o[0],y0+.055,c[1]+o[1]],[c[0]-o[0],y0+.055,c[1]-o[1]],[a[0]-m[0],y0+.055,a[1]-m[1]]],[[run,0],[run+l,0],[run+l,4.4],[run,4.4]]);run+=l;segs.push([a,c])}}
 const way=(x,z)=>{let m=99;for(const [a,c] of segs){const dx=c[0]-a[0],dz=c[1]-a[1],f=min(1,max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));m=min(m,hypot(x-a[0]-f*dx,z-a[1]-f*dz))}return m}
 const rim=Array.from({length:44},(_,i)=>{const a=-i/44*2*PI,r=pond(a);return [px+1.55*r*cos(a),pz+r*sin(a)]})
 b.seed=.4;for(let i=1;i<rim.length-1;i++)b.quad(0x1f3a30,CANAL,[rim[0][0],y0+.12,rim[0][1]],[rim[i][0],y0+.12,rim[i][1]],[rim[i+1][0],y0+.12,rim[i+1][1]],null)
 for(let i=0;i<rim.length;i++){const a=rim[i],c=rim[(i+1)%44],l=hypot(c[0]-a[0],c[1]-a[1]),r=atan2(-(c[1]-a[1]),c[0]-a[0]);for(let k=0;k<4;k++){const f=(k+.5)/4;put(t,part(p=>{p.seed=.6;p.box(pick([0x8f8a80,0x7c7970,0xa19b8f]),0,.1,0,l/4*span(.86,1.05),span(.3,.52),span(.5,.8),STONE,span(-.1,.1),span(-.08,.08))}),a[0]+(c[0]-a[0])*f,y0+.05,a[1]+(c[1]-a[1])*f,r)}solid((a[0]+c[0])/2,y0-.2,(a[1]+c[1])/2,l,1.1,.7,r)}
 lawns.push({x0:x0+1.4,x1:x1-1.4,z0:z0+1.4,z1:z1-1.4,tall:.42,free:(x,z)=>way(x,z)>2.35&&!inPond(x,z,.8)})
 // Tea house on the shore and an island with a red bridge.
 const ix=px-12,iz=pz+4,shore=Array.from({length:14},(_,i)=>{const a=-i/14*2*PI;return [ix+7*cos(a),iz+5.4*sin(a)]});prism(b,0x7c7970,STONE,shore,y0,y0+.5,{cap:LAWN,capColor:0x466b28});plant(2,ix-1,iz,1.15,y0+.4,.4);redbridge(q,ix+2,iz+5,pz+pond(2.0)+1.5,y0+.4,1.4)
 {const x=px+6,z=pz-pond(-1.5)-8;b.seed=.5;b.box(0x9a948a,x,y0+.3,z,13,.6,9,STONE);b.box(0xe4dccb,x,y0+2.1,z-1.4,9.4,3,4.6,CONCRETE);b.box(0xffd79a,x,y0+2,z+.95,8.2,2.2,.05,LIGHT);for(const a of [-5.4,-1.8,1.8,5.4])b.box(0x5f4632,x+a,y0+2.1,z+3.2,.26,3.2,.26,PAINT);tiled(q,0x3d4a45,x-6,x+6,z-4,z+4,y0+3.7,2.6,1.1,true);solid(x,y0,z,12,4,8)}
 for(const p of paths)for(let i=4;i<p.length;i+=p===loop?3:8){const a=p[i-1],c=p[i],l=hypot(c[0]-a[0],c[1]-a[1]),x=c[0]-(c[1]-a[1])/l*2.9,z=c[1]+(c[0]-a[0])/l*2.9;if(way(x,z)<2.5||inPond(x,z,1))continue;put(g,model('parklamp'),x,y0,z,0);solid(x,y0,z,.2,3.6,.2);if(i%2)put(g,model('bench'),x+.2*(i%3),y0,z+2.2,atan2(c[0]-a[0],c[1]-a[1])-PI/2)}
 for(let i=0;i<340;i++){
  const x=span(x0+3,x1-3),z=span(z0+3,z1-3),f=way(x,z);if(f<3.6||inPond(x,z,1.6)||hypot(x-px-6,z-pz+pond(-1.5)+8)<11)continue
  // Open meadow in the west, woods along the edges, cherries at the water.
  const edge=min(x-x0,x1-x,z-z0,z1-z),shore=inPond(x,z,9);if(edge>15&&!shore&&rnd()<.74)continue
  plant(shore?pick([2,2,2,16]):pick([4,4,1,3,16,17,2]),x,z,span(.8,1.35),y0,.35)
 }
}

// ---- port -------------------------------------------------------------------
const boxTones=[0x9c2f24,0x1f4e79,0x2d6a4f,0xc9791f,0x8a8d8f,0x5b2b2b,0xd9d6cc,0x2b3a55,0x7c2d5a]
function containers(g,x,z,nx,nz,high){
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const h=max(1,high-floor(rnd()*rnd()*4));for(let k=0;k<h;k++){g.seed=rnd();g.box(pick(boxTones),x+(i+.5)*12.45,y0+1.3+k*2.6,z+(j+.5)*2.56,12.19,2.58,2.44,STEEL)}}
}
function gantry(g,x,z,span_,h,c){for(const a of [-6,6])for(const s of [-1,1]){g.box(c,x+a,y0+h/2,z+s*span_/2,.7,h,.7,PAINT);g.box(0x23272a,x+a,y0+.5,z+s*span_/2,1.7,1,.5,PAINT)}for(const a of [-6,6])g.box(c,x+a,y0+h,z,1,1.5,span_+3,PAINT);for(const s of [-1,1])g.box(c,x,y0+h*.35,z+s*span_/2,12,.6,.5,PAINT);g.box(0xe6e8e4,x,y0+h-.6,z+span(-.3,.3)*span_,5,1.8,3.4,PAINT);g.box(0xfff6df,x,y0+h-1.6,z,8,.1,.4,LIGHT)}
function port(q,{x0,x1,z0,z1,cx,cz},plant){
 const b=q.base,t=q.trim;flat(b,0xffffff,ASPHALT,x0+.4,x1-.4,z0+.4,z1-14,y0+.012);flat(b,0xffffff,ASPHALT,x0+.4,x1-15,z1-14,z1-.4,y0+.012)
 const X=[x0+13,x0+13+4*12.45+15]
 for(let r=0;r<8;r++){const z=z0+11+r*28.6;if(z+16>z1-13)break
  for(const [i,x] of X.entries()){if(r===3&&i===0||r===7&&i===1)continue;const high=2+floor(rnd()*4);containers(b,x,z,4,6,high);for(const k of [0,1])solid(x+12.45*(2*k+1),y0,z+7.68,24.8,high*2.6,15.3);if((r+i)%3===0){const gx=x+span(12,38);gantry(b,gx,z+7.7,21,18,0xd8a11f);for(const a of [-6,6])for(const s of [-1,1])solid(gx+a,y0,z+7.7+s*10.5,1.2,9,1)}}
  // Painted lanes between the stacks.
  t.seed=.9;for(let k=0;k<9;k++)flat(t,0xd8a11f,PAINT,x0+8+k*14,x0+14+k*14,z-6.6,z-6.4,y0+.03)
 }
 // Yard office, trucks and floodlight masts.
 {const z=z0+11+3*28.6;b.seed=.6;prism(b,0xd9d4c9,RIBBON,rect(X[0]+4,X[0]+34,z,z+13),y0,y0+11.1);rooftop(q,X[0]+4,X[0]+34,z,z+13,y0+11.1,false);board(q.near,side(X[0]+4,X[0]+34,z,z+13,0),0,y0+9.6,8);block(X[0]+4,X[0]+34,z,z+13,11);for(let i=0;i<3;i++)parked(q,X[0]+44,z+1.5+i*5,0,'truck',pick([0xb8322a,0x1f4e79,0xe6e8e8]),pick(boxTones))}
 for(const [x,z] of [[x0+5,z0+5],[x1-5,z0+5],[x0+5,cz],[x1-5,cz],[x0+5,z1-6]]){t.seed=.5;drum(t,0x9aa0a2,x,y0,z,.35,30,8,PAINT,.16);t.box(0x3a3e41,x,y0+30,z,3.2,1,.5,PAINT);for(const a of [-1.1,0,1.1])b.box(0xf6faff,x+a,y0+30,z,.8,.8,.7,LIGHT);solid(x,y0,z,.8,20,.8)}
 // Ship-to-shore cranes straddle the shore road; a container ship lies alongside.
 const qx=metro.x+metro.halfU,crane=batch(qx,cz,1400),k=crane.base,blue=0x2b6f9e
 for(const z of [cz-62,cz,cz+58]){
  k.seed=.3
  for(const s of [-1,1])for(const x of [qx-16,qx-3.2]){k.box(blue,x,y0+18,z+s*9,1.5,36,1.5,PAINT);k.box(0x23272a,x,y0+.6,z+s*9,1.9,1.2,4,PAINT);solid(x,y0,z+s*9,1.9,30,3)}
  for(const s of [-1,1]){k.box(blue,qx-9.6,y0+14,z+s*9,13,1.3,1.2,PAINT);k.box(blue,qx-9.6,y0+35.4,z+s*9,14.6,1.6,1.4,PAINT);k.wire(blue,[qx-16,y0+14,z+s*9],[qx-3.2,y0+35,z+s*9],.4);k.box(blue,qx+14,y0+37.2,z+s*2.6,84,1.7,.9,PAINT);k.wire(blue,[qx-3.2,y0+36,z+s*8],[qx-6,y0+63,z+s*1.6],.55);k.wire(blue,[qx-16,y0+36,z+s*8],[qx-6,y0+63,z+s*1.6],.45);for(const e of [24,52])k.wire(0xb9c2c6,[qx-6,y0+63,z+s*1.6],[qx+e,y0+38,z+s*2.6],.16);k.wire(0xb9c2c6,[qx-6,y0+63,z+s*1.6],[qx-26,y0+38,z+s*2.6],.16)}
  for(const x of [qx-16,qx-3.2]){k.box(blue,x,y0+35.4,z,1.5,1.7,19,PAINT);k.box(blue,x,y0+14,z,1.2,1.3,18,PAINT)}k.box(blue,qx-6,y0+63,z,1.2,1.2,4.6,PAINT);k.box(0xe6e8e4,qx-20,y0+40,z,11,4.6,6,STEEL)
  const e=span(12,26);k.box(0xe6e8e4,qx+e,y0+35.2,z,5,1.6,4.4,PAINT);k.box(0x39434a,qx+e-3.4,y0+33.6,z,2,2.2,2.2,PANE);for(const a of [-1.6,1.6])k.wire(0x2b2f31,[qx+e,y0+34.6,z+a],[qx+e,y0+24,z+a],.05);k.seed=.4;k.box(pick(boxTones),qx+e,y0+22.6,z,2.44,2.59,12.19,STEEL);for(const x of [qx-26,qx-2,qx+24,qx+55])k.box(0xff3018,x,y0+38.6,z,.5,.5,.5,LIGHT);for(const x of [qx-10,qx+6,qx+20,qx+34])k.box(0xf6faff,x,y0+36.1,z+3.2,1.4,.2,.5,LIGHT)
 }
 const sx=qx+20,L=98,hull=(y,s,f)=>Array.from({length:30},(_,i)=>{const u=i<15?i/14:(29-i)/14,p=u<.72?1:cos((u-.72)/.28*PI/2)**.75;return [sx+(i<15?1:-1)*15.5*s*max(.02,p),y,cz-4+L-2*L*u*f-(f-1)*0]})
 const hb=batch(sx,cz,2600),s=hb.base;s.seed=.6;skin(s,0x7e2a20,PAINT,[hull(-4,.86,.955),hull(.6,.97,.975)],{cap:0});skin(s,0x1d3d5c,STEEL,[hull(.6,.97,.975),hull(8.6,1,1),hull(11.6,1.01,1.012)],{cap:0});skin(s,0x6f3a30,ROOF,[hull(8.7,.99,1),hull(8.8,.99,1)],{capColor:0x70453a})
 for(let r=0;r<11;r++){const z=cz-4+L-46-r*13;const wide=r>8?4:5;for(let i=-wide;i<=wide;i++){const h=2+floor(rnd()*3)+(r<8?1:0);for(let c=0;c<h;c++){s.seed=rnd();s.box(pick(boxTones),sx+i*2.56,10.2+c*2.6,z,2.44,2.58,12.19,STEEL)}}}
 {const z=cz-4+L-22;s.seed=.8;prism(s,0xe9ebe8,RIBBON,rect(sx-13,sx+13,z-6,z+6),8.6,34.5);s.box(0xe9ebe8,sx,36.4,z-1,31,3.4,7,PAINT);s.box(0x20272c,sx,36.8,z-4.55,29,1.5,.1,PANE);s.box(0xc9791f,sx,38,z+13,7,16,6,PAINT);s.box(0x23272a,sx,45.6,z+13,5,1.4,4,PAINT);s.wire(0xe9ebe8,[sx,38,z],[sx,50,z],.3);s.box(0xff3018,sx,50,z,.5,.5,.5,LIGHT);for(const a of [-14,14])s.box(0xf6faff,sx+a,35.2,z-1,.5,.5,.5,LIGHT)}
 for(let i=0;i<7;i++)solid(sx,-4,cz-4-L+14+i*28,31,24,28)
}
function warehouses(q,{x0,x1,z0,z1,cx,cz}){
 const b=q.base,t=q.trim
 flat(b,0xffffff,ASPHALT,x0+.5,x1-.5,cz-9,cz+9,y0+.012)
 for(const [a,e,f] of [[z0+1,cz-9.5,0],[cz+9.5,z1-1,2]]){
  const c=pick([0xb9bfc1,0x7d8d97,0xa5a093,0x5f7a83,0xb8ab93]),h=span(8.5,10.5),pts=rect(x0+1,x1-1,a,e),n=4,l=(x1-x0-2)/n;b.seed=rnd()
  prism(b,c,STEEL,pts,y0,y0+h,{cap:0,floors:false})
  // Saw-tooth roof with north lights.
  for(let i=0;i<n;i++){const p=x0+1+i*l,o=p+l;b.quad(0x8b9094,STEEL,[p,y0+h,e],[o,y0+h+3,e],[o,y0+h+3,a],[p,y0+h,a],l,e-a);b.quad(0x59626a,GLASS,[o,y0+h,e],[o,y0+h,a],[o,y0+h+3,a],[o,y0+h+3,e],e-a,3.9);for(const z of [a,e])b.quad(c,STEEL,[p,y0+h,z],[o,y0+h,z],[o,y0+h+3,z],null,l,3)}
  const s=side(x0+1,x1-1,a,e,f);for(let i=0;i<5;i++){const u=(i-2)*11;onWall(t,s,u,y0+2.6,.06,part(p=>{p.seed=.5;p.box(0x4c5357,0,0,0,5,5.2,.12,PAINT);p.box(pick([0xd5d8d6,0xc9791f,0x2f6f8f]),0,-.1,.05,4.5,4.9,.1,LOUVRE);p.box(0xd8a11f,-2.7,-1.8,.4,.25,1.6,.25,PAINT);p.box(0xd8a11f,2.7,-1.8,.4,.25,1.6,.25,PAINT)}));onWall(t,s,u,y0+5.7,.9,part(p=>{p.seed=.5;p.box(0x54585a,0,0,0,6,.12,1.9,PAINT)}));onWall(q.near,s,u,y0+6.3,.35,part(p=>p.box(0xfff1d4,0,0,0,.7,.18,.3,LIGHT)))}
  board(q.near,s,0,y0+h-1.1,9);block(x0+1,x1-1,a,e,h)
 }
 for(const [x,r] of [[x0+15,0],[cx+6,PI],[x1-12,0]])if(rnd()<.85)parked(q,x,cz+(r?-4.2:4.2),r,'truck',pick([0xb8322a,0x1f4e79,0xe6e8e8]),pick(boxTones))
}
function school(q,{x0,x1,z0,z1,cx,cz,w,d},plant){
 const b=q.base,t=q.trim,c=pick([0xd9d2c2,0xcfcabf]);b.seed=.8
 for(const [a,e,f,g] of [[x0+2,x1-2,z0+2,z0+14],[x0+2,x0+15,z0+14.1,cz+4]]){b.seed=.8;prism(b,c,RIBBON,rect(a,e,f,g),y0,y0+14.8);rooftop(q,a,e,f,g,y0+14.8,false);block(a,e,f,g,15)}
 onWall(b,side(x0+2,x1-2,z0+2,z0+14,0),6,y0+17,-1,part(k=>{k.seed=.5;k.box(c,0,0,0,5,5.4,3,CONCRETE);drum(k,0xf6f6f0,0,.4,1.55,1.3,.02,20);k.box(0x1b1d1f,0,1,1.6,.12,1,.06,PAINT);k.box(0x1b1d1f,.35,.45,1.6,.7,.1,.06,PAINT)}))
 // Gymnasium with a barrel roof.
 const gx0=x1-22,gz1=z0+42;prism(b,0xb9b2a6,CONCRETE,rect(gx0,x1-2,z0+17,gz1),y0,y0+8,{cap:0});for(let i=0;i<8;i++){const p=k=>[(gx0+x1-2)/2-10*cos(PI*k/8),y0+8+3.4*sin(PI*k/8)],[a,h]=p(i),[e,k]=p(i+1);b.quad(0x5f7f86,STEEL,[a,h,gz1],[e,k,gz1],[e,k,z0+17],[a,h,z0+17],hypot(e-a,k-h),25);for(const z of [z0+17,gz1])b.quad(0xb9b2a6,CONCRETE,[a,y0+8,z],[e,y0+8,z],[e,k,z],[a,h,z],4,3)}block(gx0,x1-2,z0+17,gz1,11)
 // Sports ground with a running track.
 const mx=cx-4,mz=cz+18,oval=(a,r)=>Array.from({length:36},(_,i)=>{const q=-i/36*2*PI;return [mx+(a+r)*cos(q),mz+r*sin(q)]});b.seed=.4;for(const [r,o,k,y] of [[12.8,0x9a5238,ROOF,.03],[8.6,0xb99d6c,ROOF,.05]]){const p=oval(12,r);for(let i=1;i<35;i++)b.quad(o,k,[p[0][0],y0+y,p[0][1]],[p[i][0],y0+y,p[i][1]],[p[i+1][0],y0+y,p[i+1][1]],null)}
 for(let l=0;l<4;l++){const p=oval(12,9.4+l*1.05);t.seed=.9;for(let i=0;i<36;i++)t.wire(0xeeeee6,[p[i][0],y0+.05,p[i][1]],[p[(i+1)%36][0],y0+.05,p[(i+1)%36][1]],.045)}
 for(let x=x0+4;x<x1-3;x+=7.5)plant(2,x,z1-2.6,span(.8,1),y0,.3);for(let z=cz+8;z<z1-6;z+=7.5)plant(2,x0+3,z,span(.8,1),y0,.3)
 for(let x=x0+2;x<x1-2;x+=3)put(q.near,part(k=>{k.seed=.4;k.box(0x3f6b5a,0,1.8,0,3,.06,.06,PAINT);k.box(0x3f6b5a,-1.5,.9,0,.07,1.85,.07,PAINT);k.quad(0x3f6b5a,BARS,[-1.5,.1,0],[1.5,.1,0],[1.5,1.8,0],[-1.5,1.8,0],3,.9,0,.1)}),x+1.5,y0,z1-.7,0)
}
// Pay-and-display parking and a corner shop in the bend of the expressway.
function underpass(q,{x0,x1,z0,z1,cx,cz},plant){
 let far=null;for(const [a,b] of [[1,1],[1,-1],[-1,-1],[-1,1]]){let gap=99;for(let k=0;k<30;k+=4)gap=min(gap,deckAt(a>0?x1-k:x0+k,b>0?z1-k:z0+k).gap);if(!far||gap<far.gap)far={a,b,gap}}
 const {a,b:v}=far,b=q.base,t=q.trim;flat(b,0xffffff,ASPHALT,x0+.4,x1-.4,z0+.4,z1-.4,y0+.012)
 // The shop and a block of offices stand in the corner away from the road above.
 const X0=a>0?x0+1:x1-25,Z0=v>0?z0+1:z1-17;shophouse(q,X0,X0+24,Z0,Z0+16,1,[0,1,2,3],true);const U0=a>0?x0+30:x1-54;if(true)shophouse(q,U0,U0+22,Z0,Z0+15,floor(span(5,8)),[0,1,2,3],false)
 t.seed=.9;for(const row of [0,1]){const z=cz+(v>0?-9:9)*(row?-1.4:1)+(v>0?8:-8);for(let i=0;i<=19;i++){const x=x0+6+i*2.6;if(x>x1-5)break;flat(t,0xe4e4de,PAINT,x-.06,x+.06,z-2.5,z+2.5,y0+.03);if(i<19&&rnd()<.62&&deckAt(x+1.3,z).gap>3&&x<x1-8)parked(q,x+1.3,z,rnd()<.5?PI/2:-PI/2,rnd()<.7?'car':'van')}}
 put(q.near,signPanel(wideUV(19),4.4,1.1),X0+12,y0+4.2+1.4,v>0?Z0+16.4:Z0-.4,v>0?0:PI)
 for(let i=0;i<9;i++){const x=span(x0+3,x1-3),z=v>0?z1-span(2,5):z0+span(2,5);if(deckAt(x,z).gap<2.5)continue;plant(pick([2,4,16]),x,z,span(.7,1),y0,.3)}
}

// ---- the wheel --------------------------------------------------------------
function funfair(q,{x0,x1,z0,z1,cx,cz},plant){
 const b=q.base,t=q.trim,R=45,hub=y0+53,wheelAt=new Kit(),n=36,white=0xe9edee
 b.seed=.3;for(const s of [-1,1]){for(const e of [-1,1]){tube(b,white,[[cx+e*21,y0,cz+s*11],[cx,hub,cz+s*4.6]],.95,10);solid(cx+e*20,y0,cz+s*10.6,3,12,3)}tube(b,white,[[cx-13,y0+20.4,cz+s*8.5],[cx+13,y0+20.4,cz+s*8.5]],.45,8)}
 tube(b,0xb9c2c6,[[cx,hub,cz-5.6],[cx,hub,cz+5.6]],1.5,14)
 // Boarding hall below, kiosks and a small carousel beside it.
 prism(b,0x59626a,GLASS,soft(cx-15,cx+15,cz-6.5,cz+6.5,4,4),y0,y0+3.9,{capColor:0xdfe3e4});b.seed=.2;prism(b,0xff5aa0,LIGHT,soft(cx-15.2,cx+15.2,cz-6.7,cz+6.7,4,4),y0+3.9,y0+4.3,{cap:0});solid(cx,y0,cz,28,4,12)
 for(const [x,z,c] of [[x0+9,z1-9,0xd8433a],[x1-10,z1-9,0xe2b21c],[x1-10,z0+10,0x2b8f93]]){for(let i=0;i<14;i++){const a=i/14*2*PI,e=(i+1)/14*2*PI;t.seed=.3;t.quad(i%2?0xf6f3e9:c,PAINT,[x+4.4*sin(a),y0+3.2,z+4.4*cos(a)],[x+4.4*sin(e),y0+3.2,z+4.4*cos(e)],[x,y0+6,z],null);t.box(0xffd36a,x+4.4*sin(a),y0+3.15,z+4.4*cos(a),.22,.22,.22,LIGHT)}for(let i=0;i<7;i++){const a=i/7*2*PI;t.box(0xe6d9b8,x+3.7*sin(a),y0+1.6,z+3.7*cos(a),.16,3.2,.16,PAINT)}drum(t,c,x,y0,z,1.2,3.3,12);solid(x,y0,z,2.4,3,2.4)}
 for(let i=0;i<16;i++){const a=i/16*2*PI,x=cx+27*cos(a),z=cz+30*sin(a);if(hypot(x-x0-9,z-z1+9)<7||hypot(x-x1+10,z-z1+9)<7||hypot(x-x1+10,z-z0-10)<7)continue;plant(i%2?2:17,x,z,.9,y0,.3)}
 // The turning part is a mesh of its own: two rims, spokes, struts and lights.
 const g=wheelAt;g.seed=.3;const at=(i,r,z)=>[r*cos(i/n*2*PI),r*sin(i/n*2*PI),z]
 for(let i=0;i<n;i++)for(const z of [-2.6,2.6]){g.wire(white,at(i,R,z),at(i+1,R,z),.32);g.wire(white,at(i,R-3.4,z),at(i+1,R-3.4,z),.22);g.wire(0xc9d0d3,at(i,R,z),at(i+.5,R-3.4,z),.13);g.wire(0xc9d0d3,at(i+1,R,z),at(i+.5,R-3.4,z),.13);g.wire(0xd5dadc,at(i,R-3.4,z),at(i+(z>0?3:-3),1.7,z*1.4),.07)}
 for(let i=0;i<n;i++){g.wire(white,at(i,R,-2.6),at(i,R,2.6),.16);g.seed=.2;for(const z of [-2.75,2.75]){const p=at(i,R-1.7,z);g.box([0xff4f9a,0x58d8ff,0xffe25e,0x8a6bff][i%4],...p,.7,.7,.12,LIGHT);for(let r=1;r<9;r++){const o=at(i,r*4.8,z*(1.3-.3*r/9));if(i%3===0)g.box([0xff4f9a,0x58d8ff,0xffe25e,0x8a6bff][floor(i/3)%4],...o,.36,.36,.1,LIGHT)}}g.seed=.3}
 const m=meshOf(g);if(!m)return
 const hold=new T.Group();hold.position.set(cx,hub,cz);m.matrixAutoUpdate=true;m.castShadow=true;hold.add(m);scene.add(hold)
 const cabin=part(k=>{k.seed=.1;drum(k,0xf2f4f3,0,-2.9,0,1.15,.5,14,PAINT,1.45);drum(k,0x59626a,0,-2.4,0,1.45,1.5,14,PANE,1.45);drum(k,0xf2f4f3,0,-.9,0,1.5,.5,14,PAINT,.7);k.box(0xc9d0d3,0,-.2,0,.2,.6,1.6,PAINT);k.box(0xfff1d4,0,-1,0,1.2,.06,1.2,LIGHT)}),c=meshOf(cabin),cabins=new T.InstancedMesh(c.geometry,c.material,n);cabins.castShadow=true;cabins.userData.unfaded=m.userData.unfaded=true;cabins.frustumCulled=false;hold.add(cabins)
 const M=new T.Matrix4(),tone=new T.Color();for(let i=0;i<n;i++)cabins.setColorAt(i,tone.setHex([0xffffff,0xff9fb8,0xa9dcff,0xffe9a0][i%4]))
 moving.push({x:cx,z:cz,reach:2700,step(time){const a=time*.035;m.rotation.z=a;for(let i=0;i<n;i++){const k=i/n*2*PI+a;cabins.setMatrixAt(i,M.makeTranslation(R*cos(k),R*sin(k),0))}cabins.instanceMatrix.needsUpdate=true}})
}

export function quarter(kind,q,lot,a,plant){
 const {x0,x1,z0,z1,cx,cz}=a
 switch(kind){
  case 'S':supertall(q,a,(lot.i*3+lot.j*2)%4);return true
  case 'K':{
   const w=24;condo(q,x0+2,x0+2+w,z0+4,z0+4+25,floor(span(30,44)));condo(q,x1-2-w,x1-2,z1-4-25,z1-4,floor(span(24,38)))
   flats(q,x1-24,x1-2,z0+3,z0+16,floor(span(4,7)),[0,2]);for(let i=0;i<14;i++){const x=span(x0+4,x1-4),z=cz+span(-8,8)+(x>cx?-6:6)*.6;plant(pick([2,4,16,1]),x,z,span(.7,1.05),y0,.3)}
   for(let i=0;i<4;i++)parked(q,x0+7+i*3,z1-8,PI/2);return true}
  case 'R':lot.gates=[[1,x1,cz,2.6],[3,x0,cz,2.6]];oldtown(q,a,plant);return true
  case 'Q':lot.gates=[[0,cx,z1,4]];temple(q,a,plant);return true
  case 'C':canal(q,lot,a,plant);return true
  case 'A':lot.gates=[[0,cx,z1,4.4],[2,cx,z0,4.4]];arcade(q,a,plant);return true
  case 'B':lot.gates=[[0,cx,z1,5.6],[2,cx,z0,5.6]];stadium(q,a,plant);return true
  case 'G':lot.gates=[[3,x0,cz,2.6],[2,cx+4,z0,2.6],[0,cx-52,z1,2.6],[1,x1,cz-28,2.6]];park(q,a,plant);return true
  case 'D':lot.gates=[[3,x0,z0+32,8],[2,x0+70,z0,9]];port(q,a,plant);return true
  case 'W':lot.gates=[[1,x1,cz,8],[3,x0,cz,8]];warehouses(q,a);return true
  case 'E':school(q,a,plant);return true
  case 'U':underpass(q,a,plant);return true
  case 'Y':funfair(q,a,plant);return true
 }
 return false
}
