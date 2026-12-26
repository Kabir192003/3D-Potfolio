// Building kit of Hoshimi City: a mesh builder with per-face finishes, façades and
// whole buildings, street furniture and vehicles. All dimensions are life size, in metres.
import * as T from 'three'
import {scene} from './art.js'
import {solid} from './land.js'
import {Masonry} from './village-models.js'
import {metro,hangings} from './metromap.js'
import {partOf,partNames,metroMaterial,moduleOf,tall,wide,tallUV,wideUV,shopUV,shopOf,vendingUV,pennantUV,bannerUV,badgeUV,posterUV,CLOTH,GLASS,PUNCHED,RIBBON,BALCONY,SHOP,CONCRETE,LOUVRE,ROOF,PAVING,ASPHALT,SIGN,SCREEN,LIGHT,PAINT,BARS,STONE,DECKROAD,LATTICE,PANE,BODYWORK} from './metroface.js'

const {abs,min,max,floor,round,hypot,PI,sin,cos,atan2,sqrt}=Math
let seed=90210
export const reseed=n=>{seed=n}
export const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
export const span=(a,b)=>a+(b-a)*rnd(),pick=a=>a[floor(rnd()*a.length)]
export const Y=metro.level,KERB=.15
export const metroStats={buildings:0,signs:0,sites:[]}

// Masonry with a per-face seed and an optional rigid placement.
export class Kit extends Masonry{
 constructor(){super();this.seed=0;this.count=0}
 vertex(x,y,z,nx,ny,nz,u,v,t){super.vertex(x,y,z,nx,ny,nz,u,v,t||PAINT,0);this.finish[this.finish.length-1]=this.seed}
 // One mesh, or with split one for each group of finishes, sharing the same corners: the first carries the others.
 mesh(material,split=false){
  const g=new T.BufferGeometry(),n=this.pos.length/3,norm=new Int8Array(n*3),rgb=new Uint8Array(n*3)
  for(let i=0;i<n*3;i++){norm[i]=round(this.norm[i]*127);rgb[i]=min(255,max(0,round(sqrt(this.rgb[i])*255)))}
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('normal',new T.BufferAttribute(norm,3,true))
  for(let i=0;i<n*3;i++)rgb[i]=round(min(1,this.rgb[i])*255)
  g.setAttribute('color',new T.BufferAttribute(rgb,3,true));g.setAttribute('face',new T.Float32BufferAttribute(this.finish,4))
  g.computeBoundingSphere()
  const piles=split?partNames.map(()=>[]):[this.ix]
  if(split)for(let i=0;i<this.ix.length;i+=3)piles[partOf(floor(this.finish[this.ix[i]*4+2]+.5))].push(this.ix[i],this.ix[i+1],this.ix[i+2])
  // The graphics card holds the city; the copy in memory goes once it is uploaded.
  const free=a=>a.onUpload(function(){this.array=null});Object.values(g.attributes).forEach(free)
  // One list of corners for the whole block. Each group of finishes draws its own stretch of it.
  g.setIndex(split?piles.flat():this.ix);free(g.index)
  let first,from=0
  for(const [i,ix] of piles.entries()){
   if(!ix.length)continue
   const h=first?new T.BufferGeometry():g;if(first){Object.assign(h.attributes,g.attributes);h.boundingSphere=g.boundingSphere}
   h.index=g.index;if(split)h.setDrawRange(from,ix.length);from+=ix.length
   const m=new T.Mesh(h,split?material.parts[i]:material);m.matrixAutoUpdate=false;m.receiveShadow=true
   if(first)first.add(m);else first=m
  }
  // From afar one draw for the whole block costs less than one for each group of finishes.
  if(split){const h=new T.BufferGeometry();Object.assign(h.attributes,g.attributes);h.boundingSphere=g.boundingSphere;h.index=g.index;first.userData.whole=new T.Mesh(h,material)}
  return first
 }
}
export function put(dest,part,x,y,z,r=0,s=1){
 const c=cos(r)*s,k=sin(r)*s,first=dest.pos.length/3
 for(let i=0;i<part.pos.length;i+=3){
  const a=part.pos[i],b=part.pos[i+1],d=part.pos[i+2],e=part.norm[i],f=part.norm[i+1],g=part.norm[i+2]
  dest.pos.push(x+a*c+d*k,y+b*s,z-a*k+d*c);dest.norm.push((e*c+g*k)/s,f,(g*c-e*k)/s)
 }
 for(const v of part.rgb)dest.rgb.push(v);for(const v of part.finish)dest.finish.push(v);for(const i of part.ix)dest.ix.push(first+i)
}
export const rect=(x0,x1,z0,z1)=>[[x0,z1],[x1,z1],[x1,z0],[x0,z0]]
// Corner treatment: k>0 cuts the corners, n>1 rounds them. One radius for all, or
// four in the order south-east, north-east, north-west, south-west.
export function soft(x0,x1,z0,z1,r,n=1){
 const out=[],[a_,b_,c_,d_]=r.length?r:[r,r,r,r]
 for(const [cx,cz,a,k] of [[x1-a_,z1-a_,PI/2,a_],[x1-b_,z0+b_,0,b_],[x0+c_,z0+c_,-PI/2,c_],[x0+d_,z1-d_,PI,d_]])for(let i=0;i<=n;i++){const q=a-i/n*PI/2;out.push([cx+k*cos(q),cz+k*sin(q)])}
 return out
}
// The height of a wall rides in the fraction of its finish, so rain can run down from the coping.
// Extrude a convex plan. Window modules always divide a wall into whole numbers.
export function prism(g,c,type,pts,y0,y1,{cap=ROOF,capColor=0x8b8a86,floors=true,skip}={}){
 const m=moduleOf[type],around=pts.length>8;let run=0
 for(let i=0;i<pts.length;i++){
  const a=pts[i],b=pts[(i+1)%pts.length],len=hypot(b[0]-a[0],b[1]-a[1]);if(len<.01||skip?.(i))continue
  const h=m&&floors?max(1,round((y1-y0)/m[1]))*m[1]:y1-y0
  let u0=around?run/ (m?m[0]:1)*(m?m[0]:1):0,u1=u0+len
  if(m&&!around){u0=0;u1=max(1,round(len/m[0]))*m[0]}
  g.quad(c,type+min(.4,h/1024),[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],u1-u0,h,u0,0);run+=len
 }
 if(cap)for(let i=1;i<pts.length-1;i++)g.quad(capColor,cap,[pts[0][0],y1,pts[0][1]],[pts[i][0],y1,pts[i][1]],[pts[i+1][0],y1,pts[i+1][1]],null,1,1)
}
export const grow=(pts,k)=>{let x=0,z=0;for(const p of pts){x+=p[0]/pts.length;z+=p[1]/pts.length}return pts.map(p=>{const d=hypot(p[0]-x,p[1]-z);return [x+(p[0]-x)*(d+k*1.35)/d,z+(p[1]-z)*(d+k*1.35)/d]})}

export const wallTones=[0xb9b2a6,0xa79c8c,0x8f8b86,0xc9c4ba,0x7d6a5c,0x9a7f6b,0xd6d2c8,0x6f7478,0xb4a892,0x5d5a57],glassTones=[0x59626a,0x3d444b,0x8a8f94,0x2f353b]
export const groups=[]
let material
export const useMaterial=m=>{material=m}
// These meshes are drawn from both sides, so without a slope offset in the shadow map every
// flat deck and roof would lay faint stripes on itself.
const caster=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
// The map holds its depth as a colour, so the offset belongs in the shader.
caster.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace(/(float fragCoordZ = [^;]+;)/,'$1fragCoordZ=min(1.,fragCoordZ+.00006+2.2*(abs(dFdx(fragCoordZ))+abs(dFdy(fragCoordZ))));')}
export function batch(x,z,reach){const q={near:new Kit(),trim:new Kit(),base:new Kit(),x,z,reach};groups.push(q);return q}

// Things that collect on every flat roof.
export function rooftop(q,x0,x1,z0,z1,y,big){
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
export function drum(g,c,x,y,z,r,h,n,type=PAINT,top=r){
 const pts=[];for(let i=0;i<n;i++){const a=i/n*2*PI;pts.push([x+r*sin(a),z+r*cos(a),x+top*sin(a),z+top*cos(a)])}
 for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];g.quad(c,type,[a[0],y,a[1]],[b[0],y,b[1]],[b[2],y+h,b[3]],[a[2],y+h,a[3]],2*PI*r/n,h,i*2*PI*r/n)
  if(i&&i<n-1)g.quad(c,type,[pts[0][2],y+h,pts[0][3]],[a[2],y+h,a[3]],[b[2],y+h,b[3]],null)}
}
// A face of a building looking along (nx,nz), with helpers to hang things on it.
export const side=(x0,x1,z0,z1,k)=>k===0?{x:(x0+x1)/2,z:z1,r:0,w:x1-x0}:k===1?{x:x1,z:(z0+z1)/2,r:PI/2,w:z1-z0}:k===2?{x:(x0+x1)/2,z:z0,r:PI,w:x1-x0}:{x:x0,z:(z0+z1)/2,r:-PI/2,w:z1-z0}
export function onWall(g,s,u,y,out,part){put(g,part,s.x+cos(s.r)*u+sin(s.r)*out,y,s.z-sin(s.r)*u+cos(s.r)*out,s.r)}
export const part=f=>{const k=new Kit();f(k);return k}
export function signPanel(uv,w,h,t=.22){return part(k=>{const s=rnd();k.box(0x24272a,0,0,0,w,h,t,PAINT);k.seed=s;k.quad(0xffffff,SIGN,[-w/2+.05,-h/2+.05,t/2+.012],[w/2-.05,-h/2+.05,t/2+.012],[w/2-.05,h/2-.05,t/2+.012],[-w/2+.05,h/2-.05,t/2+.012],uv[2],uv[3],uv[0],uv[1])})}
// Something of this size on a wall, from `out` to `out+deep` in front of it, that the camera goes round.
export function jut(s,u,y,w,h,out,deep){if(y-h/2<Y+13){const o=out+deep/2;hangings.push({x:s.x+cos(s.r)*u+sin(s.r)*o,y,z:s.z-sin(s.r)*u+cos(s.r)*o,w,h,d:deep,r:s.r})}}
// Vertical signs stand out from the wall and read from both directions.
export function blade(g,s,u,y,h){
 const w=h/4,uv=tallUV(floor(rnd()*tall.length))
 const p=part(k=>{
  k.box(0x1f2224,0,0,w/2+.35,.26,h,w,PAINT);k.seed=rnd()
  for(const a of [-1,1]){const x=a*.142,z0=.35+.04,z1=.35+w-.04,[l,r]=a>0?[z1,z0]:[z0,z1];k.quad(0xffffff,SIGN,[x,-h/2+.05,l],[x,-h/2+.05,r],[x,h/2-.05,r],[x,h/2-.05,l],uv[2],uv[3],uv[0],uv[1])}
  k.seed=.3;for(const b of [-.35,.35])k.box(0x3a3e41,0,h*b,.2,.08,.08,.5,PAINT)
 })
 onWall(g,s,u,y,0,p);jut(s,u,y,.26,h,0,w+.35);metroStats.signs++
}
export function board(g,s,u,y,w,out=.14,shop=-1){const i=floor(rnd()*28);onWall(g,s,u,y,out,signPanel(shop<0?wideUV(i):shopUV(shop),w,w/4.4));metroStats.signs++}
export function aircon(g,s,u,y){onWall(g,s,u,y,.3,part(k=>{k.box(0xbdbeb9,0,0,0,.82,.62,.34,LOUVRE);k.box(0x55585a,0,-.36,0,.7,.05,.5,PAINT)}))}
export function screenWall(g,s,u,y,w,h){
 onWall(g,s,u,y,.35,part(k=>{k.box(0x17191b,0,0,-.05,w+.5,h+.5,.5,PAINT);k.seed=rnd();k.quad(0xffffff,SCREEN,[-w/2,-h/2,.21],[w/2,-h/2,.21],[w/2,h/2,.21],[-w/2,h/2,.21],w,h)}))
}

// A mid-rise of the shopping streets: glazed shop, an individual façade, signs and plant.
export function shophouse(q,x0,x1,z0,z1,floors,faces,neon){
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
  const t=q.trim;t.seed=.8
  onWall(t,s,0,Y+KERB+h0,.16,part(p=>p.box(0x6a6864,0,0,0,s.w+.1,.34,.42,PAINT)))
  if(type===PUNCHED&&sd>.42)for(let i=0;i<=n;i++)onWall(t,s,(i/n-.5)*(s.w-.36),Y+KERB+h0+(h-h0)/2,.14,part(p=>p.box(c,0,0,0,.36,h-h0,.36,CONCRETE)))
  if(type===RIBBON)for(let f=1;f<=floors;f++)onWall(t,s,0,Y+KERB+h0+f*fh,.10,part(p=>p.box(0x8d8b86,0,-.1,0,s.w+.06,.22,.34,PAINT)))
  if(type===GLASS)for(let i=0;i<=n;i+=2)onWall(t,s,(i/n-.5)*(s.w-.1),Y+KERB+h0+(h-h0)/2,.16,part(p=>p.box(0x9a9fa3,0,0,0,.07,h-h0,.34,PAINT)))
  // Awnings and shop boards, blade signs stacked at one edge.
  const bays=max(1,round(s.w/4.2))
  for(let i=0;i<bays;i++){const u=((i+.5)/bays-.5)*s.w;if(rnd()<.72)board(g,s,u,Y+KERB+4,min(3.7,s.w/bays-.3),.14,shopOf(sd,floor(i/2)))
   if(rnd()<.35){jut(s,u,Y+KERB+3.38,s.w/bays-.4,.5,0,1.5);onWall(g,s,u,Y+KERB+3.38,.75,part(p=>{p.seed=.9;p.box(pick([0x9b2f2c,0x23483f,0x2c3f63,0xd8d2c4,0x3b3634]),0,0,0,s.w/bays-.4,.07,1.5,PAINT,.24)}))}}
  if(rnd()<(neon?.96:.45)){const n=neon?1+floor(rnd()*3):1,u=(rnd()<.5?-1:1)*(s.w/2-.45);let y=Y+KERB+h0+1;for(let i=0;i<n;i++){const l=span(3.4,6.6);if(y+l>Y+h-.5)break;blade(g,s,u,y+l/2,l);y+=l+.35}}
  if(neon&&rnd()<.55)board(g,s,0,Y+KERB+h-1.6,min(s.w*.8,11),.28)
  if(neon&&rnd()<.5&&s.w>8)board(g,s,span(-.1,.1)*s.w,Y+KERB+h0+fh*span(1,floors-1),min(s.w*.6,7),.26)
  if(type!==GLASS)for(let i=0;i<floors*1.4;i++)if(rnd()<.35)aircon(g,s,(floor(rnd()*n)+.5-n/2)/n*s.w,Y+KERB+h0+floor(rnd()*floors)*fh+.45)
 }
 b.seed=sd;b.quad(0x84817b,ROOF,[x0,Y+KERB+h,z1],[x1,Y+KERB+h,z1],[x1,Y+KERB+h,z0],[x0,Y+KERB+h,z0]);rooftop(q,x0,x1,z0,z1,Y+KERB+h,false)
 if(neon&&rnd()<.4){const s=side(x0,x1,z0,z1,faces[0]);g.seed=.5;onWall(g,s,0,Y+KERB+h+4.1,-1.2,part(p=>{for(const a of [-.4,0,.4])p.box(0x4b4f52,a*s.w*.8,-1.8,-.5,.16,4,.16,PAINT)}));board(g,s,0,Y+KERB+h+4.1,min(s.w*.92,13),-.9)}
 block(x0,x1,z0,z1,h)
}
// A landmark on a corner: eight or nine storeys with a strong colour or a white lattice, bands of light between
// the floors, bars of light up the edges, picture panels, a cloth as high as six floors and a billboard on the roof.
export function emporium(q,x0,x1,z0,z1,faces,look){
 const g=q.near,b=q.base,t=q.trim,h0=4.6,floors=look==='lattice'?6:look==='red'?9:8,fh=moduleOf[RIBBON][1],h=h0+floors*fh,y0=Y+KERB+h0,pts=rect(x0,x1,z0,z1)
 const wall={red:0x8c1713,blue:0x14357c,cream:0xcfc6b2,lattice:0x9c9d9b}[look],sd=.0031,glowing=[0xfff4e2,0xff5f9a,0x59e0a2,0xffc65a,0x7fd0ff]
 for(let k=0;k<4;k++){
  const open=faces.includes(k),s=side(x0,x1,z0,z1,k),skip=i=>i!==k,W=s.w
  b.seed=.31;prism(b,wall,open?SHOP:CONCRETE,pts,Y+KERB,y0,{cap:0,skip});b.seed=sd
  prism(b,wall,open&&look!=='lattice'?RIBBON:CONCRETE,pts,y0,Y+KERB+h,{cap:0,skip});if(!open)continue
  const bays=max(1,round(W/4.2)),sx=k===faces[0]===(faces[1]===1)?1:-1
  for(let i=0;i<bays;i++)board(g,s,((i+.5)/bays-.5)*W,Y+KERB+4,min(3.7,W/bays-.3),.14,shopOf(.31,floor(i/2)))
  // A deep canopy with a lit edge over the shop windows.
  onWall(t,s,0,y0+.05,.62,part(p=>{p.seed=.4;p.box(0x2a2d30,0,0,0,W+1.2,.42,1.3,PAINT);p.box(0xfff1da,0,-.02,.66,W+1.2,.10,.03,LIGHT)}))
  if(look==='lattice'){
   // White diamonds stand clear of a grey wall, washed by a line of light at the foot.
   onWall(t,s,0,y0+(h-h0)/2,.55,part(p=>{p.seed=.5;const H=h-h0;p.quad(0xf1f1ee,LATTICE,[-W/2,-H/2,0],[W/2,-H/2,0],[W/2,H/2,0],[-W/2,H/2,0],W,H);for(const y of [-H/2,H/2])p.box(0xf1f1ee,0,y,0,W+.2,.3,.3,PAINT);for(const x of [-W/2,W/2])p.box(0xf1f1ee,x,0,0,.3,H,.3,PAINT);p.box(0xfff6e6,0,-H/2+.25,-.3,W-.4,.08,.1,LIGHT)}))
   const uv=badgeUV(k%2?4:0),c=W*.24;onWall(g,s,sx*W*.1,y0+(h-h0)*.56,.72,part(p=>{p.box(0x2b2e30,0,0,0,2*c+.4,2*c+.4,.3,PAINT);p.seed=.4;p.quad(0xffffff,SIGN,[-c,-c,.16],[c,-c,.16],[c,c,.16],[-c,c,.16],uv[2],uv[3],uv[0],uv[1])}))
   for(let i=0;i<2;i++){const uv=bannerUV(i*3+k%2);onWall(g,s,-sx*(W/2-2.1-i*3.3),y0+(h-h0)*.5,.74,part(p=>{p.box(0x2b2e30,0,0,0,3,10.5,.2,PAINT);p.seed=.4;p.quad(0xffffff,SIGN,[-1.45,-5.2,.11],[1.45,-5.2,.11],[1.45,5.2,.11],[-1.45,5.2,.11],uv[2],uv[3],uv[0],uv[1])}))}
  }else{
   // Slim piers, and between the floors bands of light of different length and colour.
   for(let i=0;i<=5;i++)onWall(t,s,(i/5-.5)*(W-.5),y0+(h-h0)/2,.14,part(p=>{p.seed=sd;p.box(wall,0,0,0,.5,h-h0,.4,CONCRETE)}))
   for(let f=1;f<=floors;f++){onWall(t,s,0,y0+f*fh-.12,.16,part(p=>{p.seed=.6;p.box(0xd9d6cf,0,0,0,W+.1,.20,.44,PAINT)}));if(f<floors&&rnd()<.8){const l=W*span(.3,.62),u=span(-.5,.5)*(W-l),c=pick(glowing);onWall(t,s,u,y0+f*fh+.42,.24,part(p=>{p.seed=.3;p.box(0x24272a,0,0,-.05,l+.1,.62,.2,PAINT);p.box(c,0,0,.07,l,.46,.03,LIGHT)}))}}
   // Picture panels over single bays.
   for(let i=0;i<5;i++){const f=1+floor(rnd()*(floors-2)),u=(floor(rnd()*5)-2)*W/5,uv=rnd()<.5?badgeUV(floor(rnd()*6)):posterUV(floor(rnd()*16)),a=W/5-.7;if(sx*u>W*.18)continue;onWall(g,s,u,y0+f*fh+1.95,.36,part(p=>{p.box(0x24272a,0,0,0,a+.2,3.1,.16,PAINT);p.seed=.4;p.quad(0xffffff,SIGN,[-a/2,-1.48,.09],[a/2,-1.48,.09],[a/2,1.48,.09],[-a/2,1.48,.09],uv[2],uv[3],uv[0],uv[1])}))}
   const uv=bannerUV(look==='red'?4:look==='blue'?0:2),H=fh*(floors-2.4);onWall(g,s,sx*W*.30,y0+H/2+fh*.7,.62,part(p=>{for(const y of [-1,1])p.box(0x2a2d30,0,y*(H/2+.1),0,H*.2857+.4,.14,.14,PAINT);p.seed=.55;p.quad(0xffffff,CLOTH,[-H*.143,-H/2,0],[H*.143,-H/2,0],[H*.143,H/2,0],[-H*.143,H/2,0],uv[2],uv[3],uv[0],uv[1])}))
  }
  for(const e of [-1,1])onWall(t,s,e*(W/2-.06),y0+(h-h0)/2+.3,.30,part(p=>{p.seed=.3;p.box(0xfff6e8,0,0,0,.16,h-h0-1.4,.16,LIGHT)}))
  // The billboard on the roof, on a frame of steel.
  const bw=min(W*.96,18),bh=bw/4.4;onWall(t,s,0,Y+KERB+h+bh/2+1.5,-.7,part(p=>{for(const a of [-.42,-.14,.14,.42])p.box(0x4b4f52,a*bw,-bh/2-.6,-.6,.18,2.2,.18,PAINT);p.box(0xe9e7e1,0,0,-.25,bw+.5,bh+.5,.3,PAINT)}));board(g,s,0,Y+KERB+h+bh/2+1.5,bw,-.7)
 }
 b.seed=.4;b.quad(0x6f6e6a,ROOF,[x0,Y+KERB+h,z1],[x1,Y+KERB+h,z1],[x1,Y+KERB+h,z0],[x0,Y+KERB+h,z0]);rooftop(q,x0,x1,z0,z1,Y+KERB+h,false);block(x0,x1,z0,z1,h)
}
export function block(x0,x1,z0,z1,h,y=Y){
 // Colliders stream in 35 m tiles, so a long building becomes several.
 const nx=max(1,Math.ceil((x1-x0)/30)),nz=max(1,Math.ceil((z1-z0)/30)),w=(x1-x0)/nx,d=(z1-z0)/nz
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)solid(x0+(i+.5)*w,y,z0+(j+.5)*d,w,h,d)
 metroStats.buildings++;metroStats.sites.push({x0,x1,z0,z1})
}
// A tower over a stone and glass podium, in one of six silhouettes.
export function tower(q,x0,x1,z0,z1,h,style){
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
 const t=q.trim;t.seed=.3
 // Vertical fins or piers give the shaft its shadow lines.
 if(style===0||style===3||style===4||style===5){
  const step=style===3?3.2:style===5?0:3,depth=style===3?.55:.42
  if(step)for(const [a,b_] of [[Z1,1],[Z0,-1]])for(let x=X0+(style===0?4.4:.2);x<=(style===4?cx+W*.06-1.4:X1-(style===0?4.4:.2))+.01;x+=step)t.box(style===3?wall:0xaab0b4,x,(base+ph+top)/2,a+b_*depth/2,style===3?.7:.09,top-base-ph,depth,style===3?CONCRETE:PAINT)
  if(step)for(const [a,b_] of [[X1,1],[X0,-1]]){if(style===4&&b_>0)continue;for(let z=Z0+(style===0?4.4:.2);z<=Z1-(style===0?4.4:.2)+.01;z+=step)t.box(style===3?wall:0xaab0b4,a+b_*depth/2,(base+ph+top)/2,z,depth,top-base-ph,style===3?.7:.09,style===3?CONCRETE:PAINT)}
 }
 if(style===1)for(let f=1;f<(h-ph)/11.7;f++)prism(t,0x8b9094,PAINT,grow(last,.10),base+ph+f*11.7-.12,base+ph+f*11.7+.12,{cap:0})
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
export function flats(q,x0,x1,z0,z1,floors,faces){
 const b=q.base,g=q.near,base=Y+KERB,h=3.6+floors*3,c=pick([0xc9bfae,0xb7aa97,0xd9d4c9,0xa58f7c,0x9da0a0,0x8c7463]),sd=rnd(),pts=rect(x0,x1,z0,z1)
 b.seed=sd;prism(b,0x7d766c,STONE,pts,base,base+3.6,{cap:0})
 for(let k=0;k<4;k++){b.seed=sd;prism(b,c,faces.includes(k)?BALCONY:PUNCHED,pts,base+3.6,base+h,{cap:0,skip:i=>i!==k})
  if(faces.includes(k)){const s=side(x0,x1,z0,z1,k),n=max(1,round(s.w/6.4));for(let f=0;f<=floors;f++)onWall(q.trim,s,0,base+3.6+f*3,.2,part(p=>{p.seed=.8;p.box(0xb9b3a8,0,-.02,0,s.w,.2,.42,PAINT)}));for(let i=0;i<=n;i++)onWall(q.trim,s,(i/n-.5)*(s.w-.3),base+3.6+floors*1.5,.24,part(p=>p.box(c,0,0,0,.3,floors*3,.5,CONCRETE)))
   onWall(b,s,0,base+3.1,1.1,part(p=>{p.box(0x3f4346,0,0,0,4,.22,2.2,PAINT);p.box(0xffe2b0,0,-.13,0,3.2,.04,1.6,LIGHT)}));onWall(b,s,0,base+1.35,.02,part(p=>{p.seed=.1;p.quad(0,PANE,[-1.5,-1.3,.02],[1.5,-1.3,.02],[1.5,1.3,.02],[-1.5,1.3,.02],3,2.6)}))}}
 b.quad(0x8b8780,ROOF,[x0,base+h,z1],[x1,base+h,z1],[x1,base+h,z0],[x0,base+h,z0]);rooftop(q,x0,x1,z0,z1,base+h,false)
 block(x0,x1,z0,z1,h)
}

// Skin a row of matching rings with shared, smooth normals. kind(i,j) gives the
// colour and surface of the patch between stations i and i+1, ring points j and j+1.
export function loft(g,rings,kind){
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
export function wheel(k,x,r,s,z,w){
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
export const kit={
 // A tall steel post that bends over the road in one curve, with a small flat head. Only the lens itself is bright.
 lamp:()=>part(k=>{const c=0x8f8a80;k.seed=.5;drum(k,0x5c5b57,0,0,0,.15,.42,10);drum(k,c,0,.42,0,.095,6.0,10,PAINT,.062);k.box(0x5c5b57,0,1.1,.0,.13,.42,.20,PAINT)
  // The bend: a quarter ellipse from the top of the post out over the lane.
  const n=9,at=i=>{const a=i/n*PI/2;return [6.4+1.55*sin(a),1.75*(1-cos(a))]};for(let i=0;i<n;i++){const [y0,z0]=at(i),[y1,z1]=at(i+1),l=hypot(y1-y0,z1-z0);k.box(c,0,(y0+y1)/2,(z0+z1)/2,.085,l+.03,.085,PAINT,atan2(z1-z0,y1-y0))}
  k.box(0x77746c,0,7.96,2.06,.20,.09,.72,PAINT);k.box(0x77746c,0,8.02,1.98,.13,.06,.44,PAINT);k.seed=.3;k.box(0xfff3e2,0,7.905,2.12,.15,.02,.46,LIGHT)}),
 signal:()=>part(k=>{k.seed=.5;drum(k,0x8e9496,0,0,0,.12,6.4,10,PAINT,.09);k.box(0x8e9496,0,5.9,2.6,.10,.10,5.2,PAINT);k.box(0x20262a,.02,5.9,4.5,.22,.46,1.36,PAINT);k.box(0x20262a,.02,5.9,1.9,.22,.46,1.36,PAINT)
  for(const z of [4.5,1.9])for(const [i,c] of [0x1fe08a,0x4d3d10,0x4a1512].entries()){k.box(c,.14,5.9,z+(1-i)*.42,.03,.30,.30,i?PAINT:LIGHT);k.box(0x14181a,.24,6.08,z+(1-i)*.42,.2,.03,.34,PAINT)}
  k.box(0x20262a,-.2,2.7,0,.2,.78,.36,PAINT);k.box(0xff3a26,-.31,2.88,0,.02,.24,.24,LIGHT);k.box(0x123a30,-.31,2.55,0,.02,.24,.24,PAINT)}),
 rail:()=>part(k=>{k.seed=.35;for(const x of [-1.45,1.45])drum(k,0xdfe1dd,x,0,0,.055,.86,8);for(const y of [.82,.45])k.box(0xe6e8e4,0,y,0,2.9,.07,.05,PAINT);for(let i=-5;i<6;i++)k.box(0xe6e8e4,i*.24,.63,0,.03,.34,.03,PAINT)}),
 // A low railing of black iron hoops on short posts.
 hoop:()=>part(k=>{k.seed=.45;const c=0x1b1e1f;for(const x of [-.83,.83])drum(k,c,x,0,0,.034,.62,7);k.box(c,0,.60,0,1.7,.045,.045,PAINT);k.box(c,0,.12,0,1.7,.03,.03,PAINT);for(const o of [-.42,.42])for(let i=0;i<9;i++){const a=PI*(i+.5)/9;k.box(c,o+.33*cos(a),.13+.40*sin(a),0,.03,.155,.024,PAINT,0,a)}}),
 // Speed limit over no parking.
 limit:()=>part(k=>{k.seed=.45;drum(k,0x9ea4a6,0,0,0,.034,2.95,8);const disc=(y,r,c,z,x=0)=>{for(let i=0;i<20;i++){const a=i/20*2*PI,b=(i+1)/20*2*PI;k.quad(c,PAINT,[x,y,z],[x+r*cos(a),y+r*sin(a),z],[x+r*cos(b),y+r*sin(b),z],null)}}
  for(const [y,ring,face] of [[2.62,0xb81a1c,0xf2f2ee],[1.96,0xb81a1c,0x1c3f94]]){disc(y,.30,ring,.045);disc(y,.225,face,.049);k.box(0x8f9698,0,y,.02,.5,.5,.012,PAINT)}
  k.box(0xb81a1c,0,1.96,.052,.06,.46,.004,PAINT,0,PI/4)
  const bar=(x,y,w,h)=>k.box(0x1c3f94,x,2.62+y,.053,w,h,.004,PAINT);bar(-.075,.085,.10,.026);bar(-.112,.045,.026,.09);bar(-.075,.012,.10,.026);bar(-.038,-.036,.026,.09);bar(-.08,-.085,.10,.026);for(const x of [.035,.112])bar(x,0,.026,.196);for(const y of [-.085,.085])bar(.073,y,.10,.026)}),
 // Two cloth banners on the lamp post.
 pennant:i=>part(k=>{const uv=pennantUV(i);k.seed=.45;for(const s of [-1,1]){k.box(0x3b4043,s*.42,6.02,0,.72,.03,.03,PAINT);k.box(0x3b4043,s*.42,4.16,0,.72,.03,.03,PAINT);for(const f of [1,-1]){const a=s*.42-.33*f,b=s*.42+.33*f;k.seed=.2+.3*(s+1);k.quad(0xffffff,CLOTH,[a,4.18,f*.012],[b,4.18,f*.012],[b,6.0,f*.012],[a,6.0,f*.012],uv[2],uv[3],uv[0],uv[1])}}}),
 vending:()=>part(k=>{const i=floor(rnd()*3),uv=vendingUV(i);k.seed=.2;k.box([0xd0202c,0xf2f2ee,0x1554b4][i],0,.95,0,1.05,1.84,.74,PAINT);k.seed=.3;k.quad(0xffffff,SIGN,[-.5,.06,.376],[.5,.06,.376],[.5,1.83,.376],[-.5,1.83,.376],uv[2],uv[3],uv[0],uv[1])}),
 bench:()=>part(k=>{k.seed=.6;for(let i=0;i<4;i++)k.box(0x7a5b3f,0,.45,-.18+i*.12,1.7,.05,.1,PAINT);for(const x of [-.7,.7])k.box(0x33383b,x,.22,0,.07,.44,.44,PAINT)}),
 planter:()=>part(k=>{k.box(0x827c73,0,.26,0,2.2,.52,1.5,STONE);k.box(0x33451f,0,.62,0,2,.34,1.3,ROOF)}),
 car:(c,taxi)=>part(k=>{
  // A lofted body: stations along the car, each with shoulder height and half
  // width, then roof height and half width. Glass fills the cabin between them.
  const st=[[-2.2,.60,.74,.64,.60],[-2.17,.80,.82,.84,.68],[-2.03,.93,.865,.965,.70],[-1.62,.955,.88,.995,.67],[-1.16,.955,.885,1.27,.615],[-.78,.95,.885,1.43,.585],[-.36,.945,.885,1.475,.585],[.10,.935,.885,1.465,.585],[.44,.925,.885,1.42,.58],[.80,.915,.885,1.20,.615],[1.18,.90,.88,.955,.67],[1.62,.845,.87,.895,.68],[1.98,.755,.835,.80,.63],[2.15,.62,.76,.67,.55],[2.2,.48,.68,.50,.48]]
  const ring=([x,hs,w,hr,wr])=>{const lo=.24+.05*(abs(x)>2.1),half=[[w*.93,lo],[w*.99,lo+.10],[w,min(.62,hs-.1)],[w*.985,hs-.035],[w*.955,hs],[wr,hr-.045],[wr*.90,hr-.012],[wr*.5,hr],[0,hr+.006]];return [...half.map(([z,y])=>[x,y,-z]),...half.slice(0,-1).reverse().map(([z,y])=>[x,y,z])]}
  k.seed=.04
  loft(k,st.map(ring),(i,m)=>{const b=m<8?m:15-m,cab=i>=3&&i<10;if(b===4&&i>=4&&i<10)return [0,PANE];if(b>=5&&(i===3||i===4||i===8||i===9))return [0,PANE];return [c,BODYWORK]})
  k.box(0x101214,0,.27,0,4.0,.10,1.5,PAINT)
  for(const s of [1,-1]){
   k.box(0x17191b,-.36,1.19,s*.752,.075,.50,.02,PAINT,-s*.56);k.box(0x17191b,-.36,.70,s*.889,.012,.50,.006,PAINT);k.box(0x17191b,.92,.66,s*.889,.012,.44,.006,PAINT)
   for(const x of [-.72,.28])k.box(0xb9bcbe,x,.83,s*.892,.17,.025,.025,PAINT)
   k.box(c,.83,1.0,s*.98,.13,.13,.2,BODYWORK)
   for(const x of [-1.34,1.36])wheel(k,x,.325,s,.885,.205)
   k.box(0xfff6e4,2.055,.655,s*.60,.17,.09,.30,LIGHT);k.box(0x1a1c1e,2.17,.40,s*.56,.06,.10,.20,PAINT);k.box(0xd21a12,-2.15,.79,s*.60,.07,.10,.36,LIGHT)
  }
  k.box(0x111315,2.19,.52,0,.05,.13,.86,PAINT);k.box(0x111315,2.185,.35,0,.05,.09,1.1,PAINT);k.box(0xe8e8e2,2.225,.42,0,.012,.11,.34,PAINT);k.box(0xe8e8e2,-2.205,.66,0,.02,.12,.34,PAINT);k.box(0x1a1c1e,-2.18,.36,0,.06,.12,1.2,PAINT)
  if(taxi){k.box(0x15171a,-.2,1.49,0,.24,.03,.5,PAINT);k.box(0xffe6a0,-.2,1.57,0,.16,.13,.42,LIGHT)}
 })
}
export const carTones=[0xe9eaea,0xe9eaea,0x15171a,0x9fa4a8,0x6b7075,0x8e1f22,0x1f3558,0xc9c2b0]
// Taller vehicles: a flat-sided body on wheels with a band of windows.
export function boxy(c,{L,W,H,sill,belt,nose=.25,axles,band=0,posts=1.5,roof=c}){
 return part(k=>{
  k.seed=.08
  const side=[[-L,.34],[-L,H-.08],[-L+.12,H],[L-nose,H],[L-.05,belt],[L,sill+.35],[L,.34]]
  for(let i=0;i<side.length;i++){const a=side[i],b=side[(i+1)%side.length];k.quad(i===2?roof:c,BODYWORK,[b[0],b[1],-W],[a[0],a[1],-W],[a[0],a[1],W],[b[0],b[1],W])}
  for(const s of [1,-1]){
   for(let i=1;i<side.length-1;i++){const t=[side[0],side[i],side[i+1]].map(p=>[p[0],p[1],s*W]);if(s>0)t.reverse();k.quad(c,BODYWORK,t[0],t[1],t[2],null)}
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
export const model=(name,...a)=>{const k=name+a;if(!cache.has(k))cache.set(k,kit[name](...a));return cache.get(k)}

// Raised pavement with rounded corners, the kerb first and pavers behind it.
export function pavement(g,inner,outer,flip=false,open){
 let run=0
 for(let i=0;i<outer.length;i++){
  if(open?.(i))continue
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

// A round cable along a line of points, with shared rings so it shades as one.
export function tube(g,c,pts,r,n){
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

// A loose mesh for things that move by themselves.
export const meshOf=part=>material?part.mesh(material):null
export function finish(q,cast=true){
 if(!material)return
 const group=q.group=new T.Group();group.matrixAutoUpdate=false
 for(const k of ['base','trim','near']){if(!q[k].ix.length){q[k]=null;continue}
  const m=q[k].mesh(material,true);for(const p of [m,...m.children]){p.castShadow=k!=='near'&&cast;p.customDepthMaterial=caster;p.userData.unfaded=true}
  if(k==='base'){const w=q.whole=m.userData.whole;w.matrixAutoUpdate=w.visible=false;w.receiveShadow=w.userData.unfaded=true;group.add(w)}
  delete m.userData.whole;q[k]=m;group.add(m)}
 scene.add(group)
}
