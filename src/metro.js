// Hoshimi City, the one modern city on the map: towers, a neon district around a
// scramble crossing, apartments, a shrine park, and an expressway on stilts that
// reaches it over two suspension bridges. All dimensions are life size, in metres.
import * as T from 'three'
import {scene} from './art.js'
import {solid,room,roadLines} from './land.js'
import {Masonry} from './village-models.js'
import {metro,metroPoint,lines,lots,decks,deckAt,landmark,AVENUE,STREET,WALK} from './metromap.js'
import {metroMaterial,moduleOf,tall,wide,tallUV,wideUV,GLASS,PUNCHED,RIBBON,BALCONY,SHOP,CONCRETE,LOUVRE,ROOF,PAVING,ASPHALT,SIGN,SCREEN,LIGHT,PAINT,BARS,STONE,DECKROAD,LATTICE,PANE} from './metroface.js'

const {abs,min,max,floor,round,hypot,PI,sin,cos,atan2,sqrt}=Math
let seed=90210
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
const span=(a,b)=>a+(b-a)*rnd(),pick=a=>a[floor(rnd()*a.length)]
const Y=metro.level,KERB=.15
export const metroStats={buildings:0,signs:0,sites:[]}

// Masonry with a per-face seed and an optional rigid placement.
class Kit extends Masonry{
 constructor(){super();this.seed=0;this.count=0}
 vertex(x,y,z,nx,ny,nz,u,v,t){super.vertex(x,y,z,nx,ny,nz,u,v,t,0);this.finish[this.finish.length-1]=this.seed}
 mesh(material){
  const g=new T.BufferGeometry(),n=this.pos.length/3,norm=new Int8Array(n*3),rgb=new Uint8Array(n*3)
  for(let i=0;i<n*3;i++){norm[i]=round(this.norm[i]*127);rgb[i]=min(255,max(0,round(sqrt(this.rgb[i])*255)))}
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('normal',new T.BufferAttribute(norm,3,true))
  for(let i=0;i<n*3;i++)rgb[i]=round(min(1,this.rgb[i])*255)
  g.setAttribute('color',new T.BufferAttribute(rgb,3,true));g.setAttribute('face',new T.Float32BufferAttribute(this.finish,4))
  g.setIndex(this.ix);g.computeBoundingSphere()
  const m=new T.Mesh(g,material);m.matrixAutoUpdate=false;m.receiveShadow=true
  return m
 }
}
function put(dest,part,x,y,z,r=0,s=1){
 const c=cos(r)*s,k=sin(r)*s,first=dest.pos.length/3
 for(let i=0;i<part.pos.length;i+=3){
  const a=part.pos[i],b=part.pos[i+1],d=part.pos[i+2],e=part.norm[i],f=part.norm[i+1],g=part.norm[i+2]
  dest.pos.push(x+a*c+d*k,y+b*s,z-a*k+d*c);dest.norm.push((e*c+g*k)/s,f,(g*c-e*k)/s)
 }
 for(const v of part.rgb)dest.rgb.push(v);for(const v of part.finish)dest.finish.push(v);for(const i of part.ix)dest.ix.push(first+i)
}
const rect=(x0,x1,z0,z1)=>[[x0,z1],[x1,z1],[x1,z0],[x0,z0]]
// Corner treatment: k>0 cuts the corners, n>1 rounds them. One radius for all, or
// four in the order south-east, north-east, north-west, south-west.
function soft(x0,x1,z0,z1,r,n=1){
 const out=[],[a_,b_,c_,d_]=r.length?r:[r,r,r,r]
 for(const [cx,cz,a,k] of [[x1-a_,z1-a_,PI/2,a_],[x1-b_,z0+b_,0,b_],[x0+c_,z0+c_,-PI/2,c_],[x0+d_,z1-d_,PI,d_]])for(let i=0;i<=n;i++){const q=a-i/n*PI/2;out.push([cx+k*cos(q),cz+k*sin(q)])}
 return out
}
// Extrude a convex plan. Window modules always divide a wall into whole numbers.
function prism(g,c,type,pts,y0,y1,{cap=ROOF,capColor=0x8b8a86,floors=true,skip}={}){
 const m=moduleOf[type],around=pts.length>8;let run=0
 for(let i=0;i<pts.length;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],len=hypot(b[0]-a[0],b[1]-a[1]);if(len<.01||skip?.(i))continue
  const h=m&&floors?max(1,round((y1-y0)/m[1]))*m[1]:y1-y0
  let u0=around?run/ (m?m[0]:1)*(m?m[0]:1):0,u1=u0+len
  if(m&&!around){u0=0;u1=max(1,round(len/m[0]))*m[0]}
  g.quad(c,type,[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],u1-u0,h,u0,0);run+=len
 }
 if(cap)for(let i=1;i<pts.length-1;i++)g.quad(capColor,cap,[pts[0][0],y1,pts[0][1]],[pts[i][0],y1,pts[i][1]],[pts[i+1][0],y1,pts[i+1][1]],null,1,1)
}
const grow=(pts,k)=>{let x=0,z=0;for(const p of pts){x+=p[0]/pts.length;z+=p[1]/pts.length}return pts.map(p=>{const d=hypot(p[0]-x,p[1]-z);return [x+(p[0]-x)*(d+k*1.35)/d,z+(p[1]-z)*(d+k*1.35)/d]})}

const wallTones=[0xb9b2a6,0xa79c8c,0x8f8b86,0xc9c4ba,0x7d6a5c,0x9a7f6b,0xd6d2c8,0x6f7478,0xb4a892,0x5d5a57],glassTones=[0x59626a,0x3d444b,0x8a8f94,0x2f353b]
const groups=[]
let material
function batch(x,z,reach){const q={near:new Kit(),base:new Kit(),x,z,reach};groups.push(q);return q}

// Things that collect on every flat roof.
function rooftop(q,x0,x1,z0,z1,y,big){
 const g=q.near,b=q.base,w=x1-x0,d=z1-z0,cx=(x0+x1)/2,cz=(z0+z1)/2
 for(const [x,z,sx,sz] of [[cx,z0+.12,w,.24],[cx,z1-.12,w,.24],[x0+.12,cz,.24,d-.48],[x1-.12,cz,.24,d-.48]])b.box(0xa29d95,x,y+.55,z,sx,1.1,sz,CONCRETE)
 const pw=w*span(.28,.45),pd=d*span(.3,.45),ph=big?6.5:3.4,px=cx+span(-.12,.12)*w,pz=cz+span(-.12,.12)*d
 b.box(0x8d8d8b,px,y+ph/2,pz,pw,ph,pd,big?LOUVRE:CONCRETE);b.box(0x77736e,px,y+ph+.1,pz,pw+.3,.2,pd+.3,ROOF)
 const n=min(9,floor(w*d/70))
 for(let i=0;i<n;i++){
  const x=span(x0+1.6,x1-1.6),z=span(z0+1.6,z1-1.6);if(abs(x-px)<pw/2+1.4&&abs(z-pz)<pd/2+1.4)continue
  const k=rnd()
  if(k<.62){const s=span(1.2,2.1);g.box(0xa9aaa6,x,y+.95,z,s,1.5,s*.8,LOUVRE);g.box(0x2f3234,x,y+1.72,z,s*.7,.06,s*.55,PAINT);g.box(0x55575a,x,y+.12,z,s+.2,.18,s,PAINT)}
  else if(k<.8){drum(g,0xc8c9c4,x,y+.9,z,1.05,2.3,12);for(const a of [-1,1])g.box(0x565a5c,x+a*.7,y+.45,z,.1,.9,1.3,PAINT)}
  else{g.box(0x6d7072,x,y+2.2,z,.09,4.4,.09,PAINT);g.box(0x6d7072,x,y+3.7,z,1.2,.05,.05,PAINT)}
 }
 for(let i=0;i<3;i++)g.box(0x8f9293,span(x0+2,x1-2),y+.25,cz,.35,.35,d*.8,PAINT)
}
function drum(g,c,x,y,z,r,h,n,type=PAINT,top=r){
 const pts=[];for(let i=0;i<n;i++){const a=i/n*2*PI;pts.push([x+r*sin(a),z+r*cos(a),x+top*sin(a),z+top*cos(a)])}
 for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];g.quad(c,type,[a[0],y,a[1]],[b[0],y,b[1]],[b[2],y+h,b[3]],[a[2],y+h,a[3]],2*PI*r/n,h,i*2*PI*r/n)
  if(i&&i<n-1)g.quad(c,type,[pts[0][2],y+h,pts[0][3]],[a[2],y+h,a[3]],[b[2],y+h,b[3]],null)}
}
// A face of a building looking along (nx,nz), with helpers to hang things on it.
const side=(x0,x1,z0,z1,k)=>k===0?{x:(x0+x1)/2,z:z1,r:0,w:x1-x0}:k===1?{x:x1,z:(z0+z1)/2,r:PI/2,w:z1-z0}:k===2?{x:(x0+x1)/2,z:z0,r:PI,w:x1-x0}:{x:x0,z:(z0+z1)/2,r:-PI/2,w:z1-z0}
function onWall(g,s,u,y,out,part){put(g,part,s.x+cos(s.r)*u+sin(s.r)*out,y,s.z-sin(s.r)*u+cos(s.r)*out,s.r)}
const part=f=>{const k=new Kit();f(k);return k}
function signPanel(uv,w,h,t=.22){return part(k=>{const s=rnd();k.box(0x24272a,0,0,0,w,h,t,PAINT);k.seed=s;k.quad(0xffffff,SIGN,[-w/2+.05,-h/2+.05,t/2+.012],[w/2-.05,-h/2+.05,t/2+.012],[w/2-.05,h/2-.05,t/2+.012],[-w/2+.05,h/2-.05,t/2+.012],uv[2],uv[3],uv[0],uv[1])})}
// Vertical signs stand out from the wall and read from both directions.
function blade(g,s,u,y,h){
 const w=h/4,uv=tallUV(floor(rnd()*tall.length))
 const p=part(k=>{
  k.box(0x1f2224,0,0,w/2+.35,.26,h,w,PAINT);k.seed=rnd()
  for(const a of [-1,1]){const x=a*.142,z0=.35+.04,z1=.35+w-.04,[l,r]=a>0?[z1,z0]:[z0,z1];k.quad(0xffffff,SIGN,[x,-h/2+.05,l],[x,-h/2+.05,r],[x,h/2-.05,r],[x,h/2-.05,l],uv[2],uv[3],uv[0],uv[1])}
  k.seed=.3;for(const b of [-.35,.35])k.box(0x3a3e41,0,h*b,.2,.08,.08,.5,PAINT)
 })
 onWall(g,s,u,y,0,p);metroStats.signs++
}
function board(g,s,u,y,w,out=.14){onWall(g,s,u,y,out,signPanel(wideUV(floor(rnd()*28)),w,w/4.4));metroStats.signs++}
function aircon(g,s,u,y){onWall(g,s,u,y,.3,part(k=>{k.box(0xbdbeb9,0,0,0,.82,.62,.34,LOUVRE);k.box(0x55585a,0,-.36,0,.7,.05,.5,PAINT)}))}
function screenWall(g,s,u,y,w,h){
 onWall(g,s,u,y,.35,part(k=>{k.box(0x17191b,0,0,-.05,w+.5,h+.5,.5,PAINT);k.seed=rnd();k.quad(0xffffff,SCREEN,[-w/2,-h/2,.21],[w/2,-h/2,.21],[w/2,h/2,.21],[-w/2,h/2,.21],w,h)}))
}

// A mid-rise of the shopping streets: glazed shop, an individual façade, signs and plant.
function shophouse(q,x0,x1,z0,z1,floors,faces,neon){
 const g=q.near,b=q.base,h0=4.6,style=rnd(),type=style<.42?PUNCHED:style<.74?RIBBON:GLASS,fh=moduleOf[type][1],h=h0+floors*fh,c=type===GLASS?pick(glassTones):pick(wallTones)
 const sd=rnd(),pts=rect(x0,x1,z0,z1),open=k=>faces.includes(k)
 for(let k=0;k<4;k++){
  const s=side(x0,x1,z0,z1,k),skip=i=>i!==k
  b.seed=sd;prism(b,c,open(k)?SHOP:CONCRETE,pts,Y+KERB,Y+KERB+h0,{cap:0,skip})
  prism(b,c,open(k)?type:style<.5?PUNCHED:CONCRETE,pts,Y+KERB+h0,Y+KERB+h,{cap:0,skip})
  if(!open(k))continue
  const n=round(s.w/moduleOf[type][0])
  b.seed=.8
  // Relief: a string course over the shop, piers, fins or floor edges.
  onWall(b,s,0,Y+KERB+h0,.16,part(p=>p.box(0x6a6864,0,0,0,s.w+.1,.34,.42,PAINT)))
  if(type===PUNCHED&&sd>.42)for(let i=0;i<=n;i++)onWall(b,s,(i/n-.5)*(s.w-.36),Y+KERB+h0+(h-h0)/2,.14,part(p=>p.box(c,0,0,0,.36,h-h0,.36,CONCRETE)))
  if(type===RIBBON)for(let f=1;f<=floors;f++)onWall(b,s,0,Y+KERB+h0+f*fh,.10,part(p=>p.box(0x8d8b86,0,-.1,0,s.w+.06,.22,.34,PAINT)))
  if(type===GLASS)for(let i=0;i<=n;i+=2)onWall(b,s,(i/n-.5)*(s.w-.1),Y+KERB+h0+(h-h0)/2,.16,part(p=>p.box(0x9a9fa3,0,0,0,.07,h-h0,.34,PAINT)))
  // Awnings and shop boards, blade signs stacked at one edge.
  const bays=max(1,round(s.w/4.2))
  for(let i=0;i<bays;i++){const u=((i+.5)/bays-.5)*s.w;if(rnd()<.72)board(g,s,u,Y+KERB+4,min(3.7,s.w/bays-.3))
   if(rnd()<.35)onWall(g,s,u,Y+KERB+3.38,.75,part(p=>{p.seed=.9;p.box(pick([0x9b2f2c,0x23483f,0x2c3f63,0xd8d2c4,0x3b3634]),0,0,0,s.w/bays-.4,.07,1.5,PAINT,.24)}))}
  if(rnd()<(neon?.96:.45)){const n=neon?1+floor(rnd()*3):1,u=(rnd()<.5?-1:1)*(s.w/2-.45);let y=Y+KERB+h0+1;for(let i=0;i<n;i++){const l=span(3.4,6.6);if(y+l>Y+h-.5)break;blade(g,s,u,y+l/2,l);y+=l+.35}}
  if(neon&&rnd()<.55)board(g,s,0,Y+KERB+h-1.6,min(s.w*.8,11),.28)
  if(neon&&rnd()<.5&&s.w>8)board(g,s,span(-.1,.1)*s.w,Y+KERB+h0+fh*span(1,floors-1),min(s.w*.6,7),.26)
  if(type!==GLASS)for(let i=0;i<floors*1.4;i++)if(rnd()<.35)aircon(g,s,(floor(rnd()*n)+.5-n/2)/n*s.w,Y+KERB+h0+floor(rnd()*floors)*fh+.45)
 }
 b.quad(0x84817b,ROOF,[x0,Y+KERB+h,z1],[x1,Y+KERB+h,z1],[x1,Y+KERB+h,z0],[x0,Y+KERB+h,z0]);rooftop(q,x0,x1,z0,z1,Y+KERB+h,false)
 if(neon&&rnd()<.4){const s=side(x0,x1,z0,z1,faces[0]);g.seed=.5;onWall(g,s,0,Y+KERB+h+4.1,-1.2,part(p=>{for(const a of [-.4,0,.4])p.box(0x4b4f52,a*s.w*.8,-1.8,-.5,.16,4,.16,PAINT)}));board(g,s,0,Y+KERB+h+4.1,min(s.w*.92,13),-.9)}
 block(x0,x1,z0,z1,h)
}
function block(x0,x1,z0,z1,h,y=Y){
 // Colliders stream in 35 m tiles, so a long building becomes several.
 const nx=max(1,Math.ceil((x1-x0)/30)),nz=max(1,Math.ceil((z1-z0)/30)),w=(x1-x0)/nx,d=(z1-z0)/nz
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)solid(x0+(i+.5)*w,y,z0+(j+.5)*d,w,h,d)
 metroStats.buildings++;metroStats.sites.push({x0,x1,z0,z1})
}
// A tower over a stone and glass podium, in one of six silhouettes.
function tower(q,x0,x1,z0,z1,h,style){
 const b=q.base,g=q.near,w=x1-x0,d=z1-z0,base=Y+KERB,ph=13.8,c=pick(glassTones),sd=rnd()
 b.seed=sd
 prism(b,pick([0x8d8579,0x6f6b66,0xa39a8b]),SHOP,rect(x0,x1,z0,z1),base,base+4.6,{cap:0})
 prism(b,pick([0xb3aa9c,0x8f8a82,0x5f6062]),rnd()<.5?RIBBON:STONE,rect(x0,x1,z0,z1),base+4.6,base+ph,{capColor:0x7f7d78})
 for(const [x,z,sx,sz] of [[(x0+x1)/2,z0,w,.3],[(x0+x1)/2,z1,w,.3],[x0,(z0+z1)/2,.3,d],[x1,(z0+z1)/2,.3,d]])b.box(0x9b968d,x,base+ph+.5,z,sx+.3,1.2,sz+.3,STONE)
 const k=3.4,X0=x0+k,X1=x1-k,Z0=z0+k,Z1=z1-k,W=X1-X0,D=Z1-Z0,top=base+h,cx=(X0+X1)/2,cz=(Z0+Z1)/2
 const type=style===3?PUNCHED:style===5?RIBBON:GLASS,wall=type===GLASS?c:pick(wallTones)
 let last=rect(X0,X1,Z0,Z1),crown=top
 b.seed=sd
 if(style===0){last=soft(X0,X1,Z0,Z1,4.2);prism(b,wall,type,last,base+ph,top)}
 else if(style===1){last=soft(X0,X1,Z0,Z1,min(W,D)*.36,7);prism(b,wall,type,last,base+ph,top)}
 else if(style===2){
  // Three setbacks, each lifted by a recessed plant floor.
  let y=base+ph,s=0;for(const f of [.5,.3,.2]){const y1=y+(top-base-ph)*f,p=rect(X0+s,X1-s,Z0+s*.7,Z1-s*.7);prism(b,wall,type,p,y,y1-2.2,{cap:0});prism(b,0x4c5054,LOUVRE,grow(p,-.7),y1-2.2,y1);b.seed=sd;y=y1;s+=3.1;last=p}
 }else if(style===4){
  // Two slender slabs with a glazed slot between them.
  const m=cx+W*.06;prism(b,wall,type,rect(X0,m-1.3,Z0,Z1),base+ph,top);b.seed=(sd+.4)%1;prism(b,wall,type,rect(m+1.3,X1,Z0+2,Z1-2),base+ph,top-span(9,20));b.seed=.2;prism(b,0x2c3338,GLASS,rect(m-1.3,m+1.3,Z0+4,Z1-4),base+ph,top-24);last=rect(X0,m-1.3,Z0,Z1)
 }else prism(b,wall,type,last,base+ph,top)
 // Vertical fins or piers give the shaft its shadow lines.
 if(style===0||style===3||style===4||style===5){
  const step=style===3?3.2:style===5?0:3,depth=style===3?.55:.42
  if(step)for(const [a,b_] of [[Z1,1],[Z0,-1]])for(let x=X0+(style===0?4.4:.2);x<=(style===4?cx+W*.06-1.4:X1-(style===0?4.4:.2))+.01;x+=step)b.box(style===3?wall:0xaab0b4,x,(base+ph+top)/2,a+b_*depth/2,style===3?.7:.09,top-base-ph,depth,style===3?CONCRETE:PAINT)
  if(step)for(const [a,b_] of [[X1,1],[X0,-1]]){if(style===4&&b_>0)continue;for(let z=Z0+(style===0?4.4:.2);z<=Z1-(style===0?4.4:.2)+.01;z+=step)b.box(style===3?wall:0xaab0b4,a+b_*depth/2,(base+ph+top)/2,z,depth,top-base-ph,style===3?.7:.09,style===3?CONCRETE:PAINT)}
 }
 if(style===1)for(let f=1;f<(h-ph)/11.7;f++)prism(b,0x8b9094,PAINT,grow(last,.10),base+ph+f*11.7-.12,base+ph+f*11.7+.12,{cap:0})
 // Crown: a screen around the cooling plant, lit from inside at night.
 const cp=grow(last,-.4);prism(b,0x555b60,LOUVRE,cp,top,top+5.4,{capColor:0x3e4144});prism(b,0xf4e6c8,LIGHT,grow(last,-.36),top+.35,top+.6,{cap:0});crown+=5.4
 let mx=0,mz=0;for(const p of last){mx+=p[0]/last.length;mz+=p[1]/last.length}
 b.box(0x6a6f73,mx,crown+3,mz,min(W,D)*.3,6,min(W,D)*.3,LOUVRE)
 if(h>120){drum(b,0xc9cccd,mx,crown+6,mz,.5,h*.16,8,PAINT,.09);b.box(0xff3018,mx,crown+6+h*.16,mz,.5,.5,.5,LIGHT)}
 for(const p of last.filter((_,i)=>i%max(1,floor(last.length/4))===0))b.box(0xff3018,p[0]+(mx-p[0])*.03,top+5.8,p[1]+(mz-p[1])*.03,.45,.5,.45,LIGHT)
 for(const kf of [0,1,2,3]){
  const s=side(x0,x1,z0,z1,kf)
  // Entrance canopy, revolving doors and the building's name.
  onWall(b,s,0,base+4.9,1.7,part(p=>{p.seed=.4;p.box(0x4a4d50,0,0,0,8.4,.32,3.6,PAINT);p.box(0xfff0d2,0,-.18,0,7.6,.04,3,LIGHT);for(const a of [-3.7,3.7])p.box(0x777b7e,a,-2.5,1.4,.22,4.8,.22,PAINT)}))
  if(kf%2===0)board(g,s,-s.w*.3,base+7.4,6.6)
 }
 block(x0,x1,z0,z1,ph+1);const cw=X1-X0,cd=Z1-Z0;block(X0,X0+cw,Z0,Z0+cd,h);metroStats.buildings--
}
// Ten to fifteen storeys of flats with balconies to the street and a garden court.
function flats(q,x0,x1,z0,z1,floors,faces){
 const b=q.base,g=q.near,base=Y+KERB,h=3.6+floors*3,c=pick([0xc9bfae,0xb7aa97,0xd9d4c9,0xa58f7c,0x9da0a0,0x8c7463]),sd=rnd(),pts=rect(x0,x1,z0,z1)
 b.seed=sd;prism(b,0x7d766c,STONE,pts,base,base+3.6,{cap:0})
 for(let k=0;k<4;k++){b.seed=sd;prism(b,c,faces.includes(k)?BALCONY:PUNCHED,pts,base+3.6,base+h,{cap:0,skip:i=>i!==k})
  if(faces.includes(k)){const s=side(x0,x1,z0,z1,k),n=max(1,round(s.w/6.4));for(let f=0;f<=floors;f++)onWall(b,s,0,base+3.6+f*3,.2,part(p=>{p.seed=.8;p.box(0xb9b3a8,0,-.02,0,s.w,.2,.42,PAINT)}));for(let i=0;i<=n;i++)onWall(b,s,(i/n-.5)*(s.w-.3),base+3.6+floors*1.5,.24,part(p=>p.box(c,0,0,0,.3,floors*3,.5,CONCRETE)))
   onWall(b,s,0,base+3.1,1.1,part(p=>{p.box(0x3f4346,0,0,0,4,.22,2.2,PAINT);p.box(0xffe2b0,0,-.13,0,3.2,.04,1.6,LIGHT)}));onWall(b,s,0,base+1.35,.02,part(p=>{p.seed=.1;p.quad(0,PANE,[-1.5,-1.3,.02],[1.5,-1.3,.02],[1.5,1.3,.02],[-1.5,1.3,.02],3,2.6)}))}}
 b.quad(0x8b8780,ROOF,[x0,base+h,z1],[x1,base+h,z1],[x1,base+h,z0],[x0,base+h,z0]);rooftop(q,x0,x1,z0,z1,base+h,false)
 block(x0,x1,z0,z1,h)
}

// Skin a row of matching rings with shared, smooth normals. kind(i,j) gives the
// colour and surface of the patch between stations i and i+1, ring points j and j+1.
function loft(g,rings,kind){
 const n=rings[0].length,turned=[],normals=rings.map(r=>r.map(()=>[0,0,0])),mid=rings.map(r=>{const c=[0,0,0];for(const p of r)for(let a=0;a<3;a++)c[a]+=p[a]/n;return c})
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<n-1;j++){
  const a=rings[i][j],b=rings[i+1][j],c=rings[i+1][j+1],d=rings[i][j+1],u=c.map((v,m)=>v-a[m]),v=d.map((w,m)=>w-b[m]),q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  const out=q[1]*((a[1]+c[1])/2-mid[i][1])+q[2]*(a[2]+c[2])/2<0?-1:1
  if(out<0)turned[i*n+j]=true
  for(const [e,f] of [[i,j],[i+1,j],[i+1,j+1],[i,j+1]])for(let m=0;m<3;m++)normals[e][f][m]+=q[m]*out
 }
 for(const r of normals)for(const v of r){const l=hypot(...v)||1;v.forEach((w,m)=>{v[m]=w/l})}
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<n-1;j++){
  // Faces wind the same way as their normals, or the light would come from below.
  const at=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],[c,type]=kind(i,j),first=g.norm.length;if(turned[i*n+j])at.reverse()
  g.quad(c,type,...at.map(([e,f])=>rings[e][f]),1,1)
  at.forEach(([e,f],k)=>normals[e][f].forEach((w,m)=>{g.norm[first+k*3+m]=w}))
 }
 // Close both ends.
 for(const r of [rings[0],rings.at(-1)]){
  const [c]=kind(0,0)
  for(let j=0;j<floor(n/2);j++){
   // Points of a cap can coincide, so take the normal from the whole outline.
   const q=[r[j],r[j+1],r[n-2-j],r[n-1-j]],v=[0,0,0]
   q.forEach((a,k)=>{const b=q[(k+1)%4];for(let m=0;m<3;m++)v[m]+=a[(m+1)%3]*b[(m+2)%3]-a[(m+2)%3]*b[(m+1)%3]})
   const l=hypot(...v);if(l<1e-5)continue
   const first=g.norm.length;g.quad(c,PAINT,...q,1,1)
   for(let i=first;i<g.norm.length;i++)g.norm[i]=v[(i-first)%3]/l
  }
 }
}
// Tyre, alloy rim and dark arch. s is the side, z the outer face, w the tyre width.
function wheel(k,x,r,s,z,w){
 const n=18,p=(q,e,d)=>[x+e*cos(q),r+e*sin(q),s*d],keep=k.seed
 k.seed=.95
 for(let i=0;i<n;i++){
  const a=i/n*2*PI,b=(i+1)/n*2*PI
  if(sin((a+b)/2)>-.45)k.quad(0x08090a,PAINT,p(a,r,z+.004),p(b,r,z+.004),p(b,r*1.17,z+.004),p(a,r*1.17,z+.004))
  k.quad(0x131416,PAINT,p(a,r,z-w),p(b,r,z-w),p(b,r,z),p(a,r,z));k.quad(0x131416,PAINT,p(a,r,z),p(b,r,z),p(b,r*.70,z+.012),p(a,r*.70,z+.012))
  k.quad(i%4<2?0xaeb3b6:0x1b1d1f,PAINT,p(a,r*.70,z+.012),p(b,r*.70,z+.012),p(b,r*.16,z+.004),p(a,r*.16,z+.004));k.quad(0x9a9fa2,PAINT,[x,r,s*(z+.008)],p(a,r*.17,z+.008),p(b,r*.17,z+.008),null)
 }
 k.seed=keep
}
// ---- street furniture -------------------------------------------------------
const kit={
 lamp:()=>part(k=>{k.seed=.5;drum(k,0x3b4043,0,0,0,.13,.5,8);drum(k,0x4a5053,0,.5,0,.085,7.9,8,PAINT,.055);k.box(0x4a5053,0,8.35,.95,.08,.07,2,PAINT,.06);k.box(0x33383b,0,8.42,1.95,.26,.10,.72,PAINT,.06);k.box(0xfff1d4,0,8.36,1.95,.2,.03,.6,LIGHT,.06)
  k.box(0x23272a,0,3.4,.0,.7,1,.05,PAINT);k.seed=.1;const uv=tallUV(31);k.quad(0xffffff,SIGN,[-.33,2.93,.03],[.33,2.93,.03],[.33,3.87,.03],[-.33,3.87,.03],uv[2],uv[3]*.36,uv[0],uv[1]+.08)}),
 signal:()=>part(k=>{k.seed=.5;drum(k,0x8e9496,0,0,0,.12,6.4,10,PAINT,.09);k.box(0x8e9496,0,5.9,2.6,.10,.10,5.2,PAINT);k.box(0x20262a,.02,5.9,4.5,.22,.46,1.36,PAINT);k.box(0x20262a,.02,5.9,1.9,.22,.46,1.36,PAINT)
  for(const z of [4.5,1.9])for(const [i,c] of [0x1fe08a,0x4d3d10,0x4a1512].entries()){k.box(c,.14,5.9,z+(1-i)*.42,.03,.30,.30,i?PAINT:LIGHT);k.box(0x14181a,.24,6.08,z+(1-i)*.42,.2,.03,.34,PAINT)}
  k.box(0x20262a,-.2,2.7,0,.2,.78,.36,PAINT);k.box(0xff3a26,-.31,2.88,0,.02,.24,.24,LIGHT);k.box(0x123a30,-.31,2.55,0,.02,.24,.24,PAINT)}),
 rail:()=>part(k=>{k.seed=.35;for(const x of [-1.45,1.45])drum(k,0xdfe1dd,x,0,0,.055,.86,8);for(const y of [.82,.45])k.box(0xe6e8e4,0,y,0,2.9,.07,.05,PAINT);for(let i=-5;i<6;i++)k.box(0xe6e8e4,i*.24,.63,0,.03,.34,.03,PAINT)}),
 vending:()=>part(k=>{const c=pick([0xd0202c,0xf2f2ee,0x1554b4]);k.seed=.2;k.box(c,0,.95,0,1.05,1.84,.74,PAINT);k.box(0xf7fbff,0,1.32,.375,.9,.78,.02,LIGHT);for(let r=0;r<3;r++)for(let i=0;i<7;i++)k.box([0xc22a2a,0x2468b8,0x2c8f4b,0xe0a626,0xf0f0ec,0x5a3420][(i*3+r*5)%6],-.36+i*.12,1.08+r*.25,.40,.075,.17,.04,PAINT);k.box(0x1b1e20,0,.42,.375,.7,.24,.03,PAINT)}),
 bench:()=>part(k=>{k.seed=.6;for(let i=0;i<4;i++)k.box(0x7a5b3f,0,.45,-.18+i*.12,1.7,.05,.1,PAINT);for(const x of [-.7,.7])k.box(0x33383b,x,.22,0,.07,.44,.44,PAINT)}),
 planter:()=>part(k=>{k.box(0x827c73,0,.26,0,2.2,.52,1.5,STONE);k.box(0x33451f,0,.62,0,2,.34,1.3,ROOF)}),
 car:(c,taxi)=>part(k=>{
  // A lofted body: stations along the car, each with shoulder height and half
  // width, then roof height and half width. Glass fills the cabin between them.
  const st=[[-2.2,.60,.74,.64,.60],[-2.17,.80,.82,.84,.68],[-2.03,.93,.865,.965,.70],[-1.62,.955,.88,.995,.67],[-1.16,.955,.885,1.27,.615],[-.78,.95,.885,1.43,.585],[-.36,.945,.885,1.475,.585],[.10,.935,.885,1.465,.585],[.44,.925,.885,1.42,.58],[.80,.915,.885,1.20,.615],[1.18,.90,.88,.955,.67],[1.62,.845,.87,.895,.68],[1.98,.755,.835,.80,.63],[2.15,.62,.76,.67,.55],[2.2,.48,.68,.50,.48]]
  const ring=([x,hs,w,hr,wr])=>{const lo=.24+.05*(abs(x)>2.1),half=[[w*.93,lo],[w*.99,lo+.10],[w,min(.62,hs-.1)],[w*.985,hs-.035],[w*.955,hs],[wr,hr-.045],[wr*.90,hr-.012],[wr*.5,hr],[0,hr+.006]];return [...half.map(([z,y])=>[x,y,-z]),...half.slice(0,-1).reverse().map(([z,y])=>[x,y,z])]}
  k.seed=.04
  loft(k,st.map(ring),(i,m)=>{const b=m<8?m:15-m,cab=i>=3&&i<10;if(b===4&&i>=4&&i<10)return [0,PANE];if(b>=5&&(i===3||i===4||i===8||i===9))return [0,PANE];return [c,PAINT]})
  k.box(0x101214,0,.27,0,4.0,.10,1.5,PAINT)
  for(const s of [1,-1]){
   k.box(0x17191b,-.36,1.19,s*.752,.075,.50,.02,PAINT,-s*.56);k.box(0x17191b,-.36,.70,s*.889,.012,.50,.006,PAINT);k.box(0x17191b,.92,.66,s*.889,.012,.44,.006,PAINT)
   for(const x of [-.72,.28])k.box(0xb9bcbe,x,.83,s*.892,.17,.025,.025,PAINT)
   k.box(c,.83,1.0,s*.98,.13,.13,.2,PAINT)
   for(const x of [-1.34,1.36])wheel(k,x,.325,s,.885,.205)
   k.box(0xfff6e4,2.055,.655,s*.60,.17,.09,.30,LIGHT);k.box(0x1a1c1e,2.17,.40,s*.56,.06,.10,.20,PAINT);k.box(0xd21a12,-2.15,.79,s*.60,.07,.10,.36,LIGHT)
  }
  k.box(0x111315,2.19,.52,0,.05,.13,.86,PAINT);k.box(0x111315,2.185,.35,0,.05,.09,1.1,PAINT);k.box(0xe8e8e2,2.225,.42,0,.012,.11,.34,PAINT);k.box(0xe8e8e2,-2.205,.66,0,.02,.12,.34,PAINT);k.box(0x1a1c1e,-2.18,.36,0,.06,.12,1.2,PAINT)
  if(taxi){k.box(0x15171a,-.2,1.49,0,.24,.03,.5,PAINT);k.box(0xffe6a0,-.2,1.57,0,.16,.13,.42,LIGHT)}
 })
}
const carTones=[0xe9eaea,0xe9eaea,0x15171a,0x9fa4a8,0x6b7075,0x8e1f22,0x1f3558,0xc9c2b0]
// Taller vehicles: a flat-sided body on wheels with a band of windows.
function boxy(c,{L,W,H,sill,belt,nose=.25,axles,band=0,posts=1.5,roof=c}){
 return part(k=>{
  k.seed=.08
  const side=[[-L,.34],[-L,H-.08],[-L+.12,H],[L-nose,H],[L-.05,belt],[L,sill+.35],[L,.34]]
  for(let i=0;i<side.length;i++){const a=side[i],b=side[(i+1)%side.length];k.quad(i===2?roof:c,PAINT,[b[0],b[1],-W],[a[0],a[1],-W],[a[0],a[1],W],[b[0],b[1],W])}
  for(const s of [1,-1]){
   for(let i=1;i<side.length-1;i++){const t=[side[0],side[i],side[i+1]].map(p=>[p[0],p[1],s*W]);if(s>0)t.reverse();k.quad(c,PAINT,t[0],t[1],t[2],null)}
   const z=s*(W+.012),n=max(1,round((2*L-nose-.6)/posts)),w=(2*L-nose-.6)/n
   for(let i=0;i<n;i++){const x0=-L+.25+i*w+.05,x1=x0+w-.1,q=[[x0,belt,z],[x1,belt,z],[x1,H-.24,z],[x0,H-.24,z]];if(s<0)q.reverse();k.quad(0,PANE,...q,1,1)}
   if(band)k.box(band,-nose/2,belt-.22,s*(W+.008),2*L-nose-.1,.16,.02,PAINT)
   k.box(0x1c1e20,0,.42,s*(W-.02),2*L-.1,.16,.06,PAINT)
   const r=L>3?.48:.29
   for(const x of axles)wheel(k,x,r,s,W+.004,.26)
   k.box(0xfff6e4,L-.02,sill+.12,s*(W-.24),.08,.18,.32,LIGHT);k.box(0xd21a12,-L+.02,sill+.24,s*(W-.14),.08,.36,.16,LIGHT)
   k.box(0x1c1e20,L-.12,belt+.3,s*(W+.16),.08,.3,.16,PAINT)
  }
  // Windscreen, rear window and number plates.
  const w=W-.10,x0=L-.05,x1=L-nose,f=(H-.22-belt)/(H-belt);k.quad(0,PANE,[x0+.02,belt+.04,w],[x0+.02,belt+.04,-w],[x0+(x1-x0)*f+.02,H-.22,-w],[x0+(x1-x0)*f+.02,H-.22,w],1,1)
  k.quad(0,PANE,[-L-.012,belt,-w],[-L-.012,belt,w],[-L-.012,H-.26,w],[-L-.012,H-.26,-w],1,1)
  k.box(0xe8e8e2,L+.012,.52,0,.02,.13,.34,PAINT);k.box(0xe8e8e2,-L-.012,.62,0,.02,.13,.34,PAINT)
 })
}
kit.van=c=>boxy(c,{L:1.70,W:.74,H:1.88,sill:.62,belt:1.12,nose:.34,axles:[-1.12,1.18],posts:1.1})
kit.minibus=c=>boxy(c,{L:2.4,W:.94,H:2.08,sill:.66,belt:1.18,nose:.62,axles:[-1.5,1.55],posts:1.35})
kit.bus=(c,b)=>boxy(c,{L:5.4,W:1.25,H:3.05,sill:.72,belt:1.38,nose:.16,axles:[-2.7,3.1],band:b,posts:1.7})
// Vehicle meshes for the moving traffic: length, width and height with a factory.
export const vehicles=[
 ...carTones.map(c=>({make:()=>model('car',c,false),L:4.4,W:1.76,H:1.48,share:1})),
 ...[0x1c4b33,0x15171a,0xe2b21c].map(c=>({make:()=>model('car',c,true),L:4.4,W:1.76,H:1.55,share:1.2})),
 ...[0xeceeec,0x8fb3a4,0xc9b68c].map(c=>({make:()=>model('van',c),L:3.4,W:1.48,H:1.88,share:1})),
 ...[0xe9eaea,0x24272b].map(c=>({make:()=>model('minibus',c),L:4.8,W:1.88,H:2.08,share:.8})),
 ...[[0xe8ece8,0x2b8f93],[0xe9e4d6,0xb8322a]].map(c=>({make:()=>model('bus',...c),L:10.8,W:2.5,H:3.05,share:.5}))]
export const vehicleMesh=v=>{if(!material)return null;v.geometry??=v.make().mesh(material).geometry;const m=new T.Mesh(v.geometry,material);m.castShadow=m.receiveShadow=true;m.userData.unfaded=true;return m}
const cache=new Map()
const model=(name,...a)=>{const k=name+a;if(!cache.has(k))cache.set(k,kit[name](...a));return cache.get(k)}

// Raised pavement with rounded corners, the kerb first and pavers behind it.
function pavement(g,inner,outer,flip=false){
 let run=0
 for(let i=0;i<outer.length;i++){
  const j=(i+1)%outer.length,a=outer[i],b=outer[j],c=inner[i],d=inner[j],len=hypot(b[0]-a[0],b[1]-a[1]),deep=hypot(a[0]-c[0],a[1]-c[1]),y=Y+KERB
  const q=[[a[0],y,a[1]],[b[0],y,b[1]],[d[0],y,d[1]],[c[0],y,c[1]]];if(flip){q.reverse()}
  const k=g.pos.length/3;g.quad(0xffffff,PAVING,...q,1,1)
  // Distance from the kerb runs across the pavement, so set the coordinates by hand.
  const uv=flip?[[run,deep],[run+len,deep],[run+len,0],[run,0]]:[[run,0],[run+len,0],[run+len,deep],[run,deep]]
  for(let n=0;n<4;n++){g.finish[(k+n)*4]=uv[n][0];g.finish[(k+n)*4+1]=uv[n][1];g.norm[(k+n)*3]=0;g.norm[(k+n)*3+1]=1;g.norm[(k+n)*3+2]=0}
  const lo=Y-.02;if(flip)g.quad(0xb9b6b0,STONE,[b[0],lo,b[1]],[a[0],lo,a[1]],[a[0],y,a[1]],[b[0],y,b[1]],len,.2);else g.quad(0xb9b6b0,STONE,[a[0],lo,a[1]],[b[0],lo,b[1]],[b[0],y,b[1]],[a[0],y,a[1]],len,.2)
  run+=len
 }
}

const plan=[
 ['office','tower','tower','tower','tower','hotel'],
 ['mid','tower','neon','neon','landmark','office'],
 ['home','park','neon','neon','tower','mid'],
 ['home','home','mid','mid','home','home']]

export function buildMetro(plant,reserve){
 material=metroMaterial()
 const ox=metro.x,oz=metro.z
 // One sheet of asphalt under everything; the shader lays out lanes and crossings.
 const floorKit=batch(ox,oz,4000),outline=soft(ox-metro.halfU,ox+metro.halfU,oz-metro.halfV,oz+metro.halfV,metro.corner,10)
 floorKit.base.quad(0xffffff,ASPHALT,[ox-252,Y,oz+184],[ox+252,Y,oz+184],[ox+252,Y,oz-184],[ox-252,Y,oz-184])
 prism(floorKit.base,0x9b978f,CONCRETE,outline,-6,Y+.1,{cap:0});prism(floorKit.base,0xaaa69d,STONE,grow(outline,.12),Y+.1,Y+.62,{cap:0})
 // Waterfront promenade outside the ring road.
 pavement(floorKit.base,outline,soft(ox-246-STREET,ox+246+STREET,oz-178-STREET,oz+178+STREET,26+STREET,10),true)
 for(const [x0,x1,z0,z1] of [[-272,-253,-150,150],[253,272,-150,150],[-222,222,-202,-185],[-222,222,185,202]]){
  const nx=max(1,Math.ceil((x1-x0)/30)),nz=max(1,Math.ceil((z1-z0)/30));for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)solid(ox+x0+(i+.5)*(x1-x0)/nx,Y-.5,oz+z0+(j+.5)*(z1-z0)/nz,(x1-x0)/nx,.5+KERB,(z1-z0)/nz)}
 // The quay parapet keeps cars out of the bay.
 for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length],len=hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/28);if(len>.1)for(let j=0;j<n;j++){const f=(j+.5)/n;solid(a[0]+(b[0]-a[0])*f,Y-.2,a[1]+(b[1]-a[1])*f,len/n+.2,1,.4,atan2(-(b[1]-a[1]),b[0]-a[0]))}}

 for(const lot of lots){
  const [cx,cz]=metroPoint(lot.u,lot.v),q=batch(cx,cz,250),kind=plan[lot.j][lot.i],w=lot.w,d=lot.d
  let x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2
  // The four outermost blocks follow the wide bend of Bayside Drive.
  const cu=lot.i===0?-1:lot.i===5?1:0,cv=lot.j===0?-1:lot.j===3?1:0,bend=26-STREET
  const radii=k=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,b])=>a===cu&&b===cv?bend-(6-k?WALK:0):k)
  const edge=soft(x0-WALK,x1+WALK,z0-WALK,z1+WALK,radii(6),8),inner=soft(x0,x1,z0,z1,radii(1.6),8);pavement(q.base,inner,edge)
  // Inner court.
  const y=Y+KERB;for(let i=1;i<inner.length-1;i++)q.base.quad(0x9d9a94,STONE,[inner[0][0],y,inner[0][1]],[inner[i][0],y,inner[i][1]],[inner[i+1][0],y,inner[i+1][1]],null,1,1)
  const cw=(w+2*WALK-.06)/3,cd=(d+2*WALK-.06)/3
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   if(i-1===cu&&j-1===cv){
    // Strips that stay inside the curve.
    const n=7,sw=cw/n
    for(let k=0;k<n;k++){const far=1.5*cw-bend,o=max(0,.5*cw+(k+1)*sw-far),cut=bend-sqrt(max(0,bend*bend-o*o))+.03;if(cd-cut>.4)solid(cx+cu*(.5*cw+(k+.5)*sw),Y-.5,cz+cv*(.5*cd+(cd-cut)/2),sw,.5+KERB,cd-cut)}
   }else solid(cx+(i-1)*cw,Y-.5,cz+(j-1)*cd,cw,.5+KERB,cd)
  }
  if(cu&&cv){if(cu>0)x1-=4.8;else x0+=4.8;if(cv>0)z1-=4.8;else z0+=4.8}
  // The expressway sweeps over the corner of this block, so its tower stands inside the bend.
  if(lot.i===4&&lot.j===2){x1=min(x1,476);z1=min(z1,1499)}
  reserve(cx,cz,hypot(w,d)/2+WALK)
  if(kind==='tower'||kind==='office'||kind==='hotel'){
   const heights={tower:[96,186],office:[52,92],hotel:[74,88]}[kind],styles={tower:[0,1,2,4,3],office:[5,3,0],hotel:[1]}[kind]
   if(kind==='tower'&&(lot.i+lot.j)%2===1){tower(q,x0+7,x1-7,z0+9,z1-9,span(140,198),pick([0,1,2]))}
   else{const m=d*span(.46,.54);tower(q,x0+2,x1-span(4,12),z0+2,z0+m-4,span(...heights),pick(styles));tower(q,x0+span(4,12),x1-2,z0+m+4,z1-2,span(...heights)*.8,pick(styles))}
   for(let k=0;k<5;k++){const x=x0+w*(k+.5)/5;plant(17,x,cz,span(.8,1.1),y)}
  }else if(kind==='neon'||kind==='mid'){
   const neon=kind==='neon',D=span(17,20),fl=()=>floor(neon?span(5,12):span(4,9))
   for(const k of [0,2]){let x=x0;while(x<x1-.1){let a=span(9,17);if(x1-x-a<8)a=x1-x;const zs=k===0?[z1-D,z1]:[z0,z0+D],f=[k];if(x===x0)f.push(3);if(x+a>x1-.1)f.push(1);shophouse(q,x+.06,x+a-.06,...zs,fl(),f,neon);x+=a}}
   for(const k of [1,3]){let z=z0+D;const e=z1-D;while(z<e-.1){let a=span(8,14);if(e-z-a<7)a=e-z;const xs=k===1?[x1-D,x1]:[x0,x0+D];shophouse(q,...xs,z+.06,z+a-.06,fl(),[k],neon);z+=a}}
   // Video walls look onto the scramble crossing.
   if(neon){const sx=lot.u<0?1:-1,sz=lot.v<0?1:-1,X=sx>0?x1:x0,Z=sz>0?z1:z0
    const c=rect(min(X,X-sx*19),max(X,X-sx*19),min(Z,Z-sz*19),max(Z,Z-sz*19)),xs=[min(X,X-sx*19),max(X,X-sx*19)],zs=[min(Z,Z-sz*19),max(Z,Z-sz*19)]
    q.near.seed=.5;const kx=sx>0?1:3,kz=sz>0?0:2;screenWall(q.base,side(...xs,...zs,kz),0,Y+17,15,11);screenWall(q.base,side(...xs,...zs,kx),0,Y+19,13,15)}
  }else if(kind==='home'){
   const n=2,fl=()=>floor(span(8,15))
   flats(q,x0+1,x1-1,z0+2,z0+15,fl(),[0,2]);flats(q,x0+1,x1-1,z1-15,z1-2,fl(),[0,2])
   for(let k=0;k<6;k++)plant(k%2?17:4,x0+5+(w-10)*k/5,cz+span(-4,4),span(.8,1.15),y)
   for(let k=0;k<4;k++)put(q.near,model('car',pick(carTones),false),x0+10+k*5.4,y,cz-9.5,PI/2)
  }else if(kind==='park')shrine(q,cx,cz,w,d,plant)
  else beacon(q,x0,x1,z0,z1,plant)
  street(q,lot,cx-w/2,cx+w/2,cz-d/2,cz+d/2,plant)
 }
 expressway()
 promenade(floorKit,plant)
 for(const q of groups){
  const group=q.group=new T.Group();group.matrixAutoUpdate=false
  for(const k of ['base','near']){if(!q[k].ix.length){q[k]=null;continue}
   const m=q[k].mesh(material);m.castShadow=k==='base'&&q!==floorKit;m.userData.unfaded=true;q[k]=m;group.add(m)}
  scene.add(group)
 }
}
// Lamps, trees, guard rails, machines and parked cars along one block.
function street(q,lot,x0,x1,z0,z1,plant){
 const g=q.near,y=Y+KERB,e=WALK-.62
 for(let k=0;k<4;k++){
  const s=side(x0,x1,z0,z1,k),avenue=(k===0&&lot.v1<0&&lot.v1>-20)||(k===2&&lot.v0>0&&lot.v0<20)||(k===1&&lot.u1<0&&lot.u1>-20)||(k===3&&lot.u0>0&&lot.u0<20)
  const at=(u,out)=>[s.x+cos(s.r)*u+sin(s.r)*out,s.z-sin(s.r)*u+cos(s.r)*out],L=s.w/2
  for(const u of [-L*.72,0,L*.72]){const [x,z]=at(u,e);if(room(x,z)<.3)continue;put(g,model('lamp'),x,y,z,s.r);solid(x,y,z,.26,8,.26)}
  for(let u=-L+9;u<L-6;u+=avenue?9.5:14){if(abs(u)<2||abs(abs(u)-L*.72)<2)continue;const [x,z]=at(u,e-.05);if(room(x,z)<.45)continue;plant(avenue?17:1,x,z,avenue?.92:.72,y,.3);g.seed=.3;g.box(0x3a2f25,x,y+.012,z,1.3,.02,1.3,ROOF)}
  for(let u=-L+3;u<L-2;u+=3.2)if(rnd()<.62&&abs(abs(u)-L*.72)>1.2){const [x,z]=at(u,WALK-.28);if(room(x,z)<.1)continue;put(g,model('rail'),x,y,z,s.r)}
  if(rnd()<.75){const u=span(-.6,.6)*L,n=1+floor(rnd()*3);for(let i=0;i<n;i++){const [x,z]=at(u+i*1.12,.45);put(g,kit.vending(),x,y,z,s.r)}}
  if(rnd()<.8){const [x,z]=at(span(-.8,.8)*L,.9);put(g,model('bench'),x,y,z,s.r)}
  // Signals stand on the kerb inside the rounded corner, their arm over the lanes.
  const [px,pz]=at(L+WALK-2.35,WALK-2.35);if(room(px,pz)>.2&&room(px,pz)<3.5){put(g,model('signal'),px,y,pz,s.r+PI/2+PI);solid(px,y,pz,.25,6,.25)}
 }
}
function shrine(q,cx,cz,w,d,plant){
 const g=q.near,b=q.base,y=Y+KERB,red=0xb4301c,dark=0x34302c
 b.seed=.5
 const lawn=soft(cx-w/2+3,cx+w/2-3,cz-d/2+3,cz+d/2-3,5,4);for(let i=1;i<lawn.length-1;i++)b.quad(0x3f5a24,ROOF,[lawn[0][0],y+.03,lawn[0][1]],[lawn[i][0],y+.03,lawn[i][1]],[lawn[i+1][0],y+.03,lawn[i+1][1]],null)
 b.box(0xb7b0a2,cx,y+.06,cz+4,5.4,.06,d-10,PAVING)
 // Torii: tapering pillars, the tie beam and a curved double lintel.
 for(const [z,s] of [[cz+d/2-4,1],[cz+d/2-15,.8]]){
  const t=part(k=>{k.seed=.4;for(const a of [-1,1]){drum(k,red,a*2.7,0,0,.30,6,14,PAINT,.25);drum(k,0x2c2a28,a*2.7,0,0,.38,.5,14)}k.box(red,0,4.6,0,6.6,.42,.28,PAINT);for(let i=-4;i<5;i++){const h=6+.028*i*i;k.box(red,i*.86,h,0,.88,.42,.44,PAINT,0,i*.052);k.box(dark,i*.88,h+.33,0,.9,.26,.62,PAINT,0,i*.052)}k.box(dark,0,5.25,0,.5,.9,.2,PAINT)})
  put(b,t,cx,y,z,0,s);for(const a of [-1,1])solid(cx+a*2.7*s,y,z,.6*s,6*s,.6*s)
 }
 // Main hall: a raised deck, vermilion posts and a wide hipped roof with lifted eaves.
 const hz=cz-9;b.box(0x9a948a,cx,y+.5,hz,17,1,13,STONE);b.box(0x5f4632,cx,y+1.12,hz,16,.24,12,PAINT)
 b.box(0xe4dccb,cx,y+3.1,hz-.6,11,3.8,7,CONCRETE);b.box(0x4a3524,cx,y+2.7,hz+3,8.4,3,.2,PAINT);b.box(0xffd79a,cx,y+2.7,hz+3.12,7.6,2.4,.04,LIGHT)
 for(let i=0;i<6;i++)for(const z of [-5,5])b.box(red,cx-7+i*2.8,y+3.2,hz+z,.36,4,.36,PAINT)
 const roof=(r,h0,h1,W,D,w1,d1)=>{const n=5;for(let i=0;i<n;i++){const f=i/n,e=(i+1)/n,lift=t=>h0+(h1-h0)*(t*t*.62+t*.38),a=[W+(w1-W)*f,D+(d1-D)*f,lift(f)],c=[W+(w1-W)*e,D+(d1-D)*e,lift(e)];for(let k=0;k<4;k++){const p=(q_,s)=>k===0?[cx+s*q_[0],y+q_[2],hz+q_[1]]:k===1?[cx+q_[0],y+q_[2],hz-s*q_[1]]:k===2?[cx-s*q_[0],y+q_[2],hz-q_[1]]:[cx-q_[0],y+q_[2],hz+s*q_[1]];b.quad(r,LOUVRE,p(a,-1),p(a,1),p(c,1),p(c,-1),10,1)}}}
 roof(0x3d4a45,5.2,9.4,10.6,8.2,5,.3);b.box(0x2c3531,cx,y+9.6,hz,10.6,.7,.7,PAINT);b.box(0x5f4632,cx,y+5.1,hz,20.6,.22,15.8,PAINT)
 solid(cx,y,hz,17,8,13)
 for(let i=0;i<5;i++)for(const a of [-1,1]){const x=cx+a*3.6,z=cz+d/2-8-i*7;put(g,part(k=>{k.box(0x8f8b83,0,.2,0,.8,.4,.8,STONE);drum(k,0x8f8b83,0,.4,0,.18,1.1,8,CONCRETE);k.box(0xffdf9f,0,1.75,0,.46,.44,.46,LIGHT);drum(k,0x7f7b74,0,1.98,0,.62,.34,8,CONCRETE,.1)}),x,y,z);solid(x,y,z,.7,2,.7)}
 for(let i=0;i<34;i++){const x=cx+span(-.46,.46)*w,z=cz+span(-.46,.46)*d;if(abs(x-cx)<4.6&&z>cz-16||abs(x-cx)<12&&abs(z-hz)<10)continue;plant(pick([2,2,16,4,1,24]),x,z,span(.75,1.25),y,.35)}
 metroStats.buildings++
}
// The landmark: a tapering lattice mast with two glazed decks, 214 m to the tip.
function beacon(q,x0,x1,z0,z1,plant){
 const b=q.base,[cx,cz]=metroPoint(landmark.u,landmark.v),y=Y+KERB,white=0xdfe5e6,teal=0x2b8f93
 b.seed=.4;prism(b,0x8d8b86,SHOP,soft(cx-19,cx+19,cz-17,cz+17,5,4),y,y+4.6);prism(b,0x5e6468,RIBBON,soft(cx-16,cx+16,cz-14,cz+14,5,4),y+4.6,y+12)
 const half=h=>1.6+13.2*Math.exp(-h/44),steps=[0,10,20,31,43,56,70,85,101,118,136,154];b.seed=.3
 for(let i=1;i<steps.length;i++){
  const a=half(steps[i-1]),c=half(steps[i]),h0=y+steps[i-1],h1=y+steps[i],tone=i%3===0?teal:white
  for(let k=0;k<4;k++){const s=side(-a,a,-a,a,k),t=side(-c,c,-c,c,k),p=(e,u,h)=>[cx+e.x+cos(e.r)*u,h,cz+e.z-sin(e.r)*u],n=max(1,round(a*2/2.4))*2.4;b.quad(tone,LATTICE,p(s,-a,h0),p(s,a,h0),p(t,c,h1),p(t,-c,h1),n,round((h1-h0)/2.4)*2.4)}
  for(const [e,f] of [[-1,-1],[1,-1],[1,1],[-1,1]])b.wire(tone,[cx+e*a,h0,cz+f*a],[cx+e*c,h1,cz+f*c],i<4?.55:.3)
 }
 for(const [h,r] of [[92,8.5],[148,4.6]]){drum(b,0xd8dcdd,cx,y+h-2.2,cz,r*.55,2.2,20,PAINT,r);b.seed=.1;drum(b,0x49535a,cx,y+h,cz,r,3.4,20,GLASS,r);b.seed=.4;drum(b,0xe9eced,cx,y+h+3.4,cz,r+.3,1,20,PAINT,r*.8);drum(b,0xbff4ff,cx,y+h-.25,cz,r+.06,.25,20,LIGHT)}
 drum(b,white,cx,y+154,cz,1.5,26,10,PAINT,.8);drum(b,teal,cx,y+180,cz,.7,34,8,PAINT,.1);for(const h of [154,180,214])b.box(0xff3018,cx,y+h,cz,.7,.6,.7,LIGHT)
 block(cx-19,cx+19,cz-17,cz+17,12);for(let i=0;i<16;i++){const a=i/16*2*PI;plant(i%2?17:2,cx+25*cos(a),cz+27*sin(a),.9,y,.35)}
}
function promenade(q,plant){
 const g=q.near,y=Y+KERB,ox=metro.x,oz=metro.z;q.reach=520
 for(const [k,L,half,out] of [[0,210,184,202],[2,210,184,202],[1,142,252,272],[3,142,252,272]]){
  const s=side(ox-half,ox+half,oz-half,oz+half,k),at=(u,o)=>[s.x+cos(s.r)*u+sin(s.r)*o,s.z-sin(s.r)*u+cos(s.r)*o],depth=out-half
  for(let u=-L;u<=L;u+=12){
   let [x,z]=at(u,depth*.32);if(deckAt(x,z).gap<4)continue
   plant(round((u+L)/12)%3?17:2,x,z,span(.8,1.05),y,.3)
   ;[x,z]=at(u+6,depth*.62);put(g,model('bench'),x,y,z,s.r)
  }
  for(let u=-L;u<=L;u+=27.3){const [x,z]=at(u,1.1);if(deckAt(x,z).gap<2)continue;put(g,model('lamp'),x,y,z,s.r+PI);solid(x,y,z,.26,8,.26)}
 }
}

// ---- expressway -------------------------------------------------------------
function expressway(){
 // Coast trails cross the bridge approaches at grade.
 const coast=roadLines.filter(r=>!r.metro).flatMap(r=>r.a.filter(p=>p.z>1010&&p.z<1075&&(abs(p.x-172)<40||abs(p.x-464)<40)))
 const crossed=(x,z)=>coast.some(p=>hypot(p.x-x,p.z-z)<7.4)
 for(const {line,half} of decks){
  // Resample to 4 m stations with a level cross-section.
  const pts=[];let acc=0,station=0
  for(let i=0;i<line.length;i++){const p=line[i];if(i){const d=hypot(p.x-line[i-1].x,p.z-line[i-1].z);acc+=d;station+=d}if(!i||acc>=4||i===line.length-1){acc=0;pts.push({x:p.x,y:p.y,z:p.z,s:station})}}
  pts.forEach((p,i)=>{const a=pts[max(0,i-1)],b=pts[min(pts.length-1,i+1)],l=hypot(b.x-a.x,b.z-a.z)||1;p.nx=-(b.z-a.z)/l;p.nz=(b.x-a.x)/l})
  let q=null,due=false
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i];if(!q||hypot(q.x-b.x,q.z-b.z)>60)q=batch(b.x,b.z,320)
   const g=q.base,at=(p,l,y)=>[p.x+p.nx*l,p.y+y,p.z+p.nz*l],len=b.s-a.s
   g.seed=half;g.quad(0xffffff,DECKROAD,at(a,half,0),at(b,half,0),at(b,-half,0),at(a,-half,0));{const k=g.finish.length/4-4;[[half,a.s],[half,b.s],[-half,b.s],[-half,a.s]].forEach((v,n)=>{g.finish[(k+n)*4]=v[0];g.finish[(k+n)*4+1]=v[1]})}
   g.seed=.6
   const lift=min(a.y,b.y)>Y+1.9||a.z<1230
   if(lift){
    // Box girder: sloping webs and a broad soffit.
    for(const s of [-1,1]){const w=[at(a,s*(half+.45),-.35),at(b,s*(half+.45),-.35),at(b,s*half*.62,-2),at(a,s*half*.62,-2)];if(s<0)w.reverse();g.quad(0xa5a49e,CONCRETE,w[3],w[2],w[1],w[0],len,2.2,a.s)}
    g.quad(0x8f8e89,CONCRETE,at(a,-half*.62,-2),at(b,-half*.62,-2),at(b,half*.62,-2),at(a,half*.62,-2),len,half,a.s)
   }else for(const s of [-1,1]){const w=[[...at(a,s*(half+.45),0)],[...at(b,s*(half+.45),0)]],lo=w.map(p=>[p[0],Y,p[2]]);const f=s>0?[lo[1],lo[0],w[0],w[1]]:[lo[0],lo[1],w[1],w[0]];f.reverse();g.quad(0xa5a49e,CONCRETE,f[3],f[2],f[1],f[0],len,3,a.s)}
   for(const s of [-1,1]){
    // Parapets stop where a slip road joins.
    const m=at(b,s*(half+.2),0);if(deckAt(m[0],m[2],half).gap<.5&&deckAt(m[0],m[2],half).s)continue
    if(b.z<1075&&crossed(m[0],m[2])||b.z>1599.5&&half<5)continue
    const [p0,p1,p2,p3]=[at(a,s*(half+.06),0),at(b,s*(half+.06),0),at(b,s*(half+.45),0),at(a,s*(half+.45),0)],up=(p,h)=>[p[0],p[1]+h,p[2]]
    const inn=s>0?[p0,p1]:[p1,p0],out=s>0?[p2,p3]:[p3,p2]
    g.quad(0xb4b2ab,CONCRETE,inn[1],inn[0],up(inn[0],.92),up(inn[1],.92),len,.92,a.s);g.quad(0xb4b2ab,CONCRETE,up(out[1],-.4),up(out[0],-.4),up(out[0],.92),up(out[1],.92),len,1.3,a.s);g.quad(0xc3c1ba,CONCRETE,up(p0,.92),up(p1,.92),up(p2,.92),up(p3,.92),len,.4)
    const cx=(p0[0]+p2[0])/2,cz=(p0[2]+p2[2])/2,yaw=atan2(-(b.z-a.z),b.x-a.x);solid(cx,(a.y+b.y)/2-.1,cz,hypot(p1[0]-p0[0],p1[2]-p0[2])+.15,1.15,.45,yaw,atan2(b.y-a.y,len))
    if(i%2===0)q.near.box(s>0?0xffb347:0xf4f6f6,...at(b,s*(half-.03),.62),.09,.12,.09,LIGHT)
   }
   solid((a.x+b.x)/2,(a.y+b.y)/2-.62,(a.z+b.z)/2,len+.5,.6,2*half+.9,atan2(-(b.z-a.z),b.x-a.x),atan2(b.y-a.y,len))
   // Lamps on the deck, alternating sides.
   if(i%8===4){const s=i%16===4?1:-1,p=at(b,s*(half+.25),.9);if(deckAt(p[0],p[2],half).gap>1||!deckAt(p[0],p[2],half).s)put(q.near,model('lamp'),p[0],p[1],p[2],atan2(-b.nx*s,-b.nz*s))}
   // Portal piers over the streets, twin legs in the bay.
   if(i%8===0)due=true
   if(due&&b.y>Y+4.6){
    const wet=b.z<1228&&b.z>1046,ground=wet?-9:Y,top=b.y-2,u=b.x-metro.x,v=b.z-metro.z
    const crossing=[...lines.v.map(l=>abs(v-l)<(l?STREET:AVENUE)+1.8&&abs(b.nz)<.5),...lines.u.map(l=>abs(u-l)<(l?STREET:AVENUE)+1.8&&abs(b.nx)<.5)].some(Boolean)
    if(!wet&&(b.z<1228||crossing))continue
    const legs=half<5&&!wet?[0]:wet?[-3.6,3.6]:[-STREET-1.15,STREET+1.15],r=atan2(-(b.nz),b.nx)
    // Move along until every leg stands clear of the streets below.
    if(!wet&&legs.some(l=>{const p=at(b,l,0);return room(p[0],p[2])<1.1}))continue
    due=false
    for(const l of legs){const p=at(b,l,0);g.box(0x9f9d97,p[0],(ground+top)/2,p[2],1.5,top-ground,1.5,CONCRETE);if(!wet)solid(p[0],ground,p[2],1.5,top-ground,1.5);if(wet)drum(g,0x8c8a84,p[0],-9,p[2],2.6,9.8,14,CONCRETE)}
    if(legs.length>1){const w=part(k=>k.box(0x9f9d97,0,0,0,abs(legs[1]-legs[0])+1.7,1.5,1.7,CONCRETE));put(g,w,b.x,top-.74,b.z,r)}
   }
  }
 }
 bridges()
 gantries()
}
// Suspension bridges: 58 m portal towers, catenary cables and hangers every 6 m.
function bridges(){
 const main=decks[0].line,at=z=>{const w=z<0;let best=null,d=1e9;for(const p of main){if((p.x<330)!==w)continue;const e=abs(p.z-abs(z));if(e<d){d=e;best=p}}return best}
 for(const w of [-1,1]){
  const q=batch(at(w*1140).x,1140,4000),g=q.base,A=1046,B=1092,C=1184,D=1236,top=62,c=0xe4e7e6,off=7.3;g.seed=.4
  const deck=z=>at(w*z)
  for(const z of [B,C]){
   const p=deck(z)
   for(const s of [-1,1]){const x=p.x+s*off;for(let k=0;k<4;k++){const h0=-8+k*(top+8)/4,h1=-8+(k+1)*(top+8)/4,b=2.7-.35*k;g.box(c,x-s*k*.18,(h0+h1)/2,z,b*.8,h1-h0,b,PAINT)}drum(g,0x918f89,x,-9,z,4,10.6,16,CONCRETE);g.box(0xff3018,x-s*.6,top+.5,z,.6,.6,.6,LIGHT);solid(x,-8,z,2.2,top+8,2.7)}
   for(const h of [30,46,59.5])g.box(c,p.x,h,z,2*off-1,2.3,1.8,PAINT)
   g.box(c,p.x,p.y-3,z,2*off,2,2.2,PAINT)
  }
  const cable=z=>{const y0=deck(A).y+1.2,y1=deck(D).y+1.2,low=deck((B+C)/2).y+3.2;if(z<B){const f=(z-A)/(B-A);return y0+(top-y0)*(f*.72+f*f*.28)}if(z<C){const f=2*(z-B)/(C-B)-1;return low+(top-low)*f*f}const f=(D-z)/(D-C);return y1+(top-y1)*(f*.72+f*f*.28)}
  for(const s of [-1,1])for(let z=A;z<D;z+=3){const a=deck(z),b=deck(min(D,z+3)),p=[a.x+s*6.95,cable(z),z],e=[b.x+s*6.95,cable(min(D,z+3)),min(D,z+3)];if(z===A){const run=[];for(let q_=A;q_<=D+.1;q_+=2)run.push([deck(min(D,q_)).x+s*6.95,cable(min(D,q_)),min(D,q_)]);tube(g,0xd5d9d8,run,.21,10)}if((z-A)%6===0&&p[1]>a.y+1.6)g.wire(0xc4c8c8,[p[0],a.y-.2,z],p,.045)}
  for(let z=A+3;z<D;z+=12)for(const s of [-1,1])q.near.box(0xeafcff,deck(z).x+s*6.95,cable(z)+.35,z,.24,.24,.24,LIGHT)
  q.nearReach=900
 }
}
// A round cable along a line of points, with shared rings so it shades as one.
function tube(g,c,pts,r,n){
 const at=[]
 for(let i=0;i<pts.length;i++){
  const a=pts[max(0,i-1)],b=pts[min(pts.length-1,i+1)],f=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...f),t=f.map(v=>v/l),m=hypot(t[0],t[2])||1
  const u=[t[2]/m,0,-t[0]/m],v=[u[1]*t[2]-u[2]*t[1],u[2]*t[0]-u[0]*t[2],u[0]*t[1]-u[1]*t[0]]
  at.push(Array.from({length:n},(_,k)=>{const q=k/n*2*PI,e=u.map((w,j)=>w*cos(q)-v[j]*sin(q));return {p:e.map((w,j)=>pts[i][j]+w*r),e}}))
 }
 for(let i=1;i<at.length;i++)for(let k=0;k<n;k++){
  const q=[at[i-1][k],at[i][k],at[i][(k+1)%n],at[i-1][(k+1)%n]],first=g.norm.length
  g.quad(c,PAINT,q[0].p,q[1].p,q[2].p,q[3].p,1,1)
  q.forEach((w,j)=>w.e.forEach((x,m)=>{g.norm[first+j*3+m]=x}))
 }
}
// Overhead direction signs across the deck.
function gantries(){
 const main=decks[0]
 for(const [z,x,label] of [[1262,166,28],[1262,494,30],[1420,166,31],[1420,494,31],[1521,330,29]]){
  let p=null,d=1e9,i=0;main.line.forEach((o,k)=>{const e=hypot(o.x-x,o.z-z);if(e<d){d=e;p=o;i=k}})
  const n=main.line[min(main.line.length-1,i+4)],r=atan2(-(n.z-p.z),n.x-p.x)+PI/2,q=batch(p.x,p.z,420)
  put(q.base,part(k=>{k.seed=.5;for(const s of [-1,1]){k.box(0x8e9496,s*6.4,3.1,0,.24,6.4,.24,PAINT)}k.box(0x8e9496,0,6.2,0,13,.22,.22,PAINT);k.box(0x8e9496,0,7.3,0,13,.18,.18,PAINT)
   for(const f of [0,PI]){const s=signPanel(wideUV(label),7,1.75,.12);put(k,s,0,6.75,f?-.2:.2,f)}}),p.x,p.y,p.z,r)
 }
}

export function metroView(pos){
 for(const q of groups){
  const d=hypot(q.x-pos.x,q.z-pos.z);q.group.visible=d<max(q.reach,2700)
  if(q.near?.isMesh)q.near.visible=d<(q.nearReach||q.reach)
 }
}
