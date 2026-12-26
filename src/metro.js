// Hoshimi City, the one modern city on the map: downtown towers and a neon district
// around a scramble crossing, a financial quarter, waterfront homes, the old town, a
// canal, a park, a stadium and a container port, all inside a three-kilometre
// expressway loop. Four bridges join it to the coast.
import {solid,room,roadLines,height} from './land.js'
import {highway} from './mainland.js'
import {metro,metroPoint,metroShore,lines,lots,half as halfOf,wideU,wideV,decks,deckAt,landmark,COLUMNS,ROWS,ARCHU,AVENUE,STREET,WALK,DECKHALF} from './metromap.js'
import {metroMaterial,moduleOf,tallUV,wideUV,GLASS,PUNCHED,RIBBON,BALCONY,SHOP,CONCRETE,LOUVRE,ROOF,PAVING,ASPHALT,SIGN,SCREEN,LIGHT,PAINT,BARS,STONE,DECKROAD,LATTICE,PANE} from './metroface.js'
import {emporium,Y,KERB,metroStats,groups,rnd,reseed,span,pick,rect,soft,grow,prism,part,put,side,onWall,batch,finish,drum,signPanel,screenWall,block,shophouse,tower,flats,kit,model,carTones,pavement,tube,useMaterial,vehicles,vehicleMesh} from './metrokit.js'
import {buildHighway} from './highway.js'
import {harbourBridge,coastBridge} from './strip.js'
import {buildRaceway} from './raceway.js'
import {avenues,ACCESS} from './circuitmap.js'
import {quarter,moving,parked} from './districts.js'
import {steam} from './steam.js'
import {ZELKOVA,HEDGE} from './flora.js'
import {alley,inAlley,lightLane,vents} from './alley.js'
import {populate} from './people.js'
import {planMonorail,monorail,portals} from './monorail.js'
export {metroStats,vehicles,vehicleMesh}

const {abs,min,max,floor,round,hypot,PI,sin,cos,atan2,sqrt}=Math

// One letter per block, seen from above with north at the top.
const plan=`
 Y K K O O T T T T H S T O S
 K F K M M T N N L O T S T O
 F F M T U P N N T U O T S T
 F K U M F F M M F F M U O K
 C C C C C C C C C C C C C C
 R R R M N A N N A N M T O F
 R Q R M B . N G . . M F F W
 R R R R . . A . . . M F D .
 R R U R M M M N M M F U . .
 R R F F E F F F F E F W . .
 F F M M O M N N M O M F W W
 F M O T S T O O T S T O M F
 F M T O G . . N T T O M U H
 P F M M . . . M O M F F E F
 Y H F F H M F F M H F F H Y`.trim().split('\n').map(r=>r.trim().split(' '))

// South of here the west side looks onto the bay instead of the circuit.
const SEAWALL=2104
export function buildMetro(plant,reserve){
 const material=metroMaterial();useMaterial(material)
 const ox=metro.x,oz=metro.z,oc=oz+metro.cv,W=metro.halfU,D=metro.halfV,{west,east,north,south}=metro,edge=STREET+.3
 const floorKit=batch(ox,oc,4000),g=floorKit.base
 // Asphalt under every street; the shader lays out lanes and crossings. The canal
 // row is laid in strips, so the water shows between the bridges.
 const sheet=(u0,u1,v0,v1)=>g.quad(0xffffff,ASPHALT,[ox+u0,Y,oz+v1],[ox+u1,Y,oz+v1],[ox+u1,Y,oz+v0],[ox+u0,Y,oz+v0])
 const wet=lots.filter(l=>plan[l.j][l.i]==='C'),cv0=wet[0].v0,cv1=wet[0].v1
 sheet(west-edge,east+edge,north-edge,cv0);sheet(west-edge,east+edge,cv1,south+edge)
 for(let i=0;i<=COLUMNS;i++)sheet(i?lots.find(l=>l.j===4&&l.i===i-1).u1:west-edge,i<COLUMNS?lots.find(l=>l.j===4&&l.i===i).u0:east+edge,cv0,cv1)
 // Quay wall and promenade, open where the two arched bridges land.
 const way=ACCESS+.6,gate=STREET+.45,wide=harbourBridge.half+.45,line=(w,e,n,s,r)=>{const p=soft(w,e,n,s,r,10),i=p.findIndex((q,k)=>{const o=p[(k+1)%p.length];return abs(q[1]-n)<.01&&abs(o[1]-n)<.01&&q[0]>o[0]+50});p.splice(i+1,0,...[ARCHU+gate,ARCHU-gate,-ARCHU+gate,-ARCHU-gate].map(u=>[ox+u,n]))
  // The west side has no quay: the city goes on there, with two avenues through to the circuit.
  const j=p.findIndex((q,k)=>{const o=p[(k+1)%p.length];return abs(q[0]-w)<.01&&abs(o[0]-w)<.01&&o[1]>q[1]+50});p.splice(j+1,0,...avenues.flatMap(z=>[z-way,z+way]).map(z=>[w,z]));
  // Past the circuit the bay comes back to the wall.
  p.splice(j+1+avenues.length*2,0,[w,SEAWALL])
  // Harbour Avenue runs on over the bridge to the drag strip.
  const h=p.findIndex((q,k)=>{const o=p[(k+1)%p.length];return abs(q[0]-e)<.01&&abs(o[0]-e)<.01&&o[1]<q[1]-50});p.splice(h+1,0,[e,oz+wide],[e,oz-wide]);return p}
 const outline=line(ox-W,ox+W,oc-D,oc+D,metro.corner),inner=line(ox+west-STREET,ox+east+STREET,oz+north-STREET,oz+south+STREET,26+STREET)
 const open=i=>{const a=outline[i],b=outline[(i+1)%outline.length];return abs(a[1]-b[1])<.01&&a[1]<oc&&abs(abs((a[0]+b[0])/2-ox)-ARCHU)<1||abs(a[0]-b[0])<.01&&a[0]>ox&&abs((a[1]+b[1])/2-oz)<1}
 const west_=i=>{const a=outline[i],b=outline[(i+1)%outline.length];return abs(a[0]-b[0])<.01&&a[0]<ox&&(a[1]+b[1])/2<SEAWALL},through=i=>west_(i)&&avenues.some(z=>abs((outline[i][1]+outline[(i+1)%outline.length][1])/2-z)<1),free=i=>open(i)||west_(i)
 prism(g,0x9b978f,CONCRETE,outline,-6,Y+.1,{cap:0,skip:west_});prism(g,0xaaa69d,STONE,grow(outline,.12),Y+.1,Y+.62,{cap:0,skip:free})
 pavement(g,outline,inner,true,i=>open(i)||through(i))
 for(const z of avenues){
  g.quad(0xffffff,ASPHALT,[ox-W-2,Y,z+way],[ox+west-edge,Y,z+way],[ox+west-edge,Y,z-way],[ox-W-2,Y,z-way])
  for(const e of [-1,1]){const q=[[ox-W,Y,z+e*way],[ox+west-STREET,Y,z+e*way],[ox+west-STREET,Y+KERB,z+e*way],[ox-W,Y+KERB,z+e*way]];if(e<0)q.reverse();g.quad(0xb9b6b0,STONE,...q,19,.2)}
 }
 for(const s of [-1,1]){const u=s*ARCHU;sheet(u-gate,u+gate,north-24,north-edge);for(const e of [-1,1]){const x=ox+u+e*gate,q=[[x,Y,oz+north-24],[x,Y,oz+north-STREET],[x,Y+KERB,oz+north-STREET],[x,Y+KERB,oz+north-24]];if(e>0)q.reverse();g.quad(0xb9b6b0,STONE,...q,18,.2)}}
 g.quad(0xffffff,ASPHALT,[ox+east+edge,Y,oz+wide],[ox+W,Y,oz+wide],[ox+W,Y,oz-wide],[ox+east+edge,Y,oz-wide])
 for(const e of [-1,1]){const q=[[ox+east+STREET,Y,oz+e*wide],[ox+W,Y,oz+e*wide],[ox+W,Y+KERB,oz+e*wide],[ox+east+STREET,Y+KERB,oz+e*wide]];if(e<0)q.reverse();g.quad(0xb9b6b0,STONE,...q,19,.2)}
 const strip=(u0,u1,v0,v1)=>{const nx=max(1,Math.ceil((u1-u0)/30)),nz=max(1,Math.ceil((v1-v0)/30)),a=(u1-u0)/nx,b=(v1-v0)/nz;for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)solid(ox+u0+(i+.5)*a,Y-.5,oz+v0+(j+.5)*b,a,.5+KERB,b)}
 {const cuts=[north+28,...avenues.flatMap(z=>[z-oz-way,z-oz+way]),south-28];for(let i=0;i<cuts.length;i+=2)strip(-W,west-7,cuts[i],cuts[i+1])}
 // The ground slopes off just before the quay, so the avenue lies on a slab of its own there.
 solid(ox+W-9,Y-.5,oz,18,.5,2*wide)
 strip(east+7,W,north+28,-wide);strip(east+7,W,wide,south-28);strip(west+24,east-24,south+7,south+24)
 for(const [a,b] of [[west+24,-ARCHU-gate],[-ARCHU+gate,ARCHU-gate],[ARCHU+gate,east-24]])strip(a,b,north-24,north-7)
 // The pavement round the four wide bends of Bayside Drive: wedges from the kerb out to the quay.
 for(const a of [-1,1])for(const e of [-1,1]){
  const u0=(a>0?east:west)-a*26,v0=(e>0?south:north)-e*26,near=26.05+STREET,n=36,step=PI/2/n,R=metro.corner,cu=a>0?W-R:R-W,cv=e>0?metro.cv+D-R:metro.cv-D+R
  for(let i=0;i<n;i++){
   const t=(i+.5)*step,du=a*cos(t),dv=e*sin(t);let far=near
   for(;;far+=.1){const u=u0+du*far,v=v0+dv*far,p=max(0,a*(u-cu)),q=max(0,e*(v-cv));if(hypot(p,q)>R)break}
   const mid=(near+far)/2;solid(ox+u0+du*mid,Y-.5,oz+v0+dv*mid,far-near,.5+KERB,2*far*Math.tan(step/2)+.04,atan2(-dv,du))
  }
 }
 // The quay parapet keeps cars out of the bay.
 for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length],len=hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/28);if(len>.1&&!free(i))for(let j=0;j<n;j++){const f=(j+.5)/n;solid(a[0]+(b[0]-a[0])*f,Y-.2,a[1]+(b[1]-a[1])*f,len/n+.2,1,.4,atan2(-(b[1]-a[1]),b[0]-a[0]))}}

 planMonorail()
 for(const lot of lots){
  reseed(90210+lot.i*7919+lot.j*104729)
  const [cx,cz]=metroPoint(lot.u,lot.v),q=batch(cx,cz,250+(hypot(lot.w,lot.d)-90)/2),kind=plan[lot.j][lot.i],w=lot.w,d=lot.d
  const x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2
  // The four outermost blocks follow the wide bend of Bayside Drive.
  const cu=lot.i===0?-1:lot.I===COLUMNS?1:0,cv=lot.j===0?-1:lot.J===ROWS?1:0,bend=26-STREET
  const radii=k=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,b])=>a===cu&&b===cv?bend-(6-k?WALK:0):k)
  const edge=soft(x0-WALK,x1+WALK,z0-WALK,z1+WALK,radii(6),8),inner=soft(x0,x1,z0,z1,radii(1.6),8);pavement(q.base,inner,edge)
  // Inner court and the kerb the wheels feel.
  const y=Y+KERB,total=w+2*WALK-.06,deep=d+2*WALK-.06
  if(kind!=='C'){
   for(let i=1;i<inner.length-1;i++)q.base.quad(0x9d9a94,STONE,[inner[0][0],y,inner[0][1]],[inner[i][0],y,inner[i][1]],[inner[i+1][0],y,inner[i+1][1]],null,1,1)
   const nx=Math.ceil(total/30),nz=Math.ceil(deep/30),cw=total/nx,cd=deep/nz
   for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    if(cu&&cv&&i===(cu>0?nx-1:0)&&j===(cv>0?nz-1:0)){
     // Strips that stay inside the curve.
     const n=28,sw=cw/n
     for(let k=0;k<n;k++){const o=max(0,total/2-cw+(k+1)*sw-total/2+bend),cut=bend-sqrt(max(0,bend*bend-o*o))+.06;if(cd-cut>.4)solid(cx+cu*(total/2-cw+(k+.5)*sw),Y-.5,cz+cv*(deep/2-cd+(cd-cut)/2),sw,.5+KERB,cd-cut)}
    }else solid(cx-total/2+(i+.5)*cw,Y-.5,cz-deep/2+(j+.5)*cd,cw,.5+KERB,cd)
   }
  }
  reserve(cx,cz,hypot(w,d)/2+WALK)
  const a={x0,x1,z0,z1,cx,cz,w,d}
  if(cu&&cv){if(cu>0)a.x1-=4.8;else a.x0+=4.8;if(cv>0)a.z1-=4.8;else a.z0+=4.8}
  if(inAlley(lot))alley(q,lot,a,plant);else if(!quarter(kind,q,lot,a,plant))downtown(kind,q,lot,a,plant)
  street(q,lot,x0,x1,z0,z1,plant)
  finish(q)
 }
 lightLane()
 girder()
 expressway()
 monorail()
 promenade(floorKit,plant)
 buildRaceway(plant,reserve)
 for(const q of groups)if(!q.group)finish(q,q!==floorKit)
 const y=Y+KERB+.05,life={N:7,M:5,T:5,O:4,A:7,H:4,K:2,F:2,L:4,P:2,R:1,Q:2,S:4,G:2,B:3,U:2,Y:3};for(const [u,v] of [[-16.5,-11.6],[16.8,11.7],[-60,11.9],[70,-11.8]])vents.push([metro.x+u,y,metro.z+v,1.25,.85,.8,.9]);steam(vents);metroStats.people=populate(lot=>inAlley(lot)?8:life[plan[lot.j][lot.i]]||0)
}
function downtown(kind,q,lot,{x0,x1,z0,z1,cx,cz,w,d},plant){
 const y=Y+KERB
 if('TOH'.includes(kind)){
  const heights={T:[96,186],O:[52,92],H:[74,88]}[kind],styles={T:[0,1,2,4,3],O:[5,3,0],H:[1]}[kind]
  if(kind==='T'&&(lot.i+lot.j)%2===1){tower(q,x0+7,x1-7,z0+9,z1-9,span(140,198),pick([0,1,2]))}
  else{const m=d*span(.46,.54);tower(q,x0+2,x1-span(4,12),z0+2,z0+m-4,span(...heights),pick(styles));tower(q,x0+span(4,12),x1-2,z0+m+4,z1-2,span(...heights)*.8,pick(styles))}
  for(let k=0;k<5;k++){const x=x0+w*(k+.5)/5;plant(17,x,cz,span(.8,1.1),y)}
 }else if(kind==='N'||kind==='M'){
  // The corners that look onto the scramble, and now and then another one, carry a store of their own.
  const hub=kind==='N'&&abs(lot.u)<82&&abs(lot.v)<89,sx_=hub?(lot.u<0?1:-1):rnd()<.5?1:-1,sz_=hub?(lot.v<0?1:-1):rnd()<.5?1:-1,look=hub?(sx_>0?(sz_>0?'lattice':'blue'):sz_>0?'red':null):rnd()<.38?pick(['red','blue','lattice','cream']):null
  perimeter(q,x0,x1,z0,z1,kind==='N',undefined,look&&[sx_,sz_,look])
  // Video walls look onto the scramble crossing.
  if(hub&&!look){const sx=lot.u<0?1:-1,sz=lot.v<0?1:-1,X=sx>0?x1:x0,Z=sz>0?z1:z0
   const xs=[min(X,X-sx*19),max(X,X-sx*19)],zs=[min(Z,Z-sz*19),max(Z,Z-sz*19)]
   q.near.seed=.5;const kx=sx>0?1:3,kz=sz>0?0:2;screenWall(q.base,side(...xs,...zs,kz),0,Y+17,15,11);screenWall(q.base,side(...xs,...zs,kx),0,Y+19,13,15)}
 }else if(kind==='F'){
  const fl=()=>floor(span(8,15))
  flats(q,x0+1,x1-1,z0+2,z0+15,fl(),[0,2]);flats(q,x0+1,x1-1,z1-15,z1-2,fl(),[0,2])
  for(let k=0;k<6;k++)plant(k%2?17:4,x0+5+(w-10)*k/5,cz+span(-4,4),span(.8,1.15),y)
  for(let k=0;k<4;k++)parked(q,x0+10+k*5.4,cz-9.5,PI/2)
 }else if(kind==='P')shrine(q,cx,cz,w,d,plant)
 else if(kind==='L')beacon(q,x0,x1,z0,z1,plant)
}
// Shops and offices shoulder to shoulder around the block.
// corner: [east or west, south or north, look] gives that corner of the block to a landmark store.
export function perimeter(q,x0,x1,z0,z1,neon,skip=()=>false,corner=null){
 const D=span(17,20),fl=()=>floor(neon?span(5,12):span(4,9))
 if(corner){const [sx,sz,look]=corner,xs=sx>0?[x1-D,x1]:[x0,x0+D],zs=sz>0?[z1-D,z1]:[z0,z0+D];emporium(q,...xs,...zs,[sz>0?0:2,sx>0?1:3],look)}
 for(const k of [0,2]){const mine=corner&&(corner[1]>0?0:2)===k,X0=mine&&corner[0]<0?x0+D:x0,X1=mine&&corner[0]>0?x1-D:x1;let x=X0;while(x<X1-.1){let a=span(9,17);if(X1-x-a<8)a=X1-x;const zs=k===0?[z1-D,z1]:[z0,z0+D],f=[k];if(x===x0)f.push(3);if(x+a>x1-.1)f.push(1);if(!skip(k,x,x+a))shophouse(q,x+.06,x+a-.06,...zs,fl(),f,neon);x+=a}}
 for(const k of [1,3]){let z=z0+D;const e=z1-D;while(z<e-.1){let a=span(8,14);if(e-z-a<7)a=e-z;const xs=k===1?[x1-D,x1]:[x0,x0+D];if(!skip(k,z,z+a))shophouse(q,...xs,z+.06,z+a-.06,fl(),[k],neon);z+=a}}
}
// Lamps, trees, guard rails, machines and parked cars along one block.
// The green girder bridge joins the first floors of two stores across Central Avenue.
const crossing={x:metro.x,z:metro.z+133.5,reach:AVENUE+WALK},beneath=(x,z,r)=>abs(z-crossing.z)<r&&abs(x-crossing.x)<crossing.reach+2
function girder(){
 const {x,z,reach}=crossing,q=batch(x,z,520),t=q.trim,g=q.near,L=reach*2+.5,W=5,y=Y+6.4,H=2.05,green=0x2f6b41,dark=0x24523a
 t.seed=.42
 t.box(0x5d615d,x,y+.42,z,L,.24,W-.3,CONCRETE)
 for(const e of [-1,1]){
  const s=z+e*W/2;t.box(green,x,y+H/2,s,L,H,.10,PAINT)
  // Flanges, stiffeners on the web, a gutter pipe and the railing on top.
  for(const [h,w] of [[0,.62],[H,.56]])t.box(green,x,y+h,s,L,.09,w,PAINT)
  for(let i=0;i<=16;i++)t.box(dark,x+(i/16-.5)*(L-.3),y+H/2,s+e*.15,.09,H-.1,.22,PAINT)
  t.box(0x7d827e,x,y+.28,s+e*.34,L,.14,.14,PAINT)
  for(let i=0;i<=20;i++)g.box(0xa9aeaa,x+(i/20-.5)*(L-.2),y+H+.55,s,.05,1.1,.05,PAINT)
  for(const h of [.38,.74,1.1])g.box(0xa9aeaa,x,y+H+h,s,L,.05,.05,PAINT)
  // The clearance, marked on both faces.
  g.box(0xe8c21e,x,y+.62,s+e*.27,3.4,.62,.03,PAINT);for(let i=0;i<5;i++)g.box(0x1c1d1e,x-1.36+i*.68,y+.62,s+e*.29,.24,.60,.02,PAINT,0,.5)
 }
 for(let i=0;i<9;i++)t.box(dark,x+(i/8-.5)*(L-1.4),y+.2,z,.22,.40,W-.2,PAINT)
 for(const e of [-1,1]){t.box(0x8b8d89,x+e*(reach+.12),y+1.9,z,.5,4.6,W+1.2,CONCRETE);t.seed=.3;g.box(0xfff0d6,x+e*(reach-.16),y+2.3,z,.04,2.5,2.6,LIGHT);t.seed=.42}
 solid(x,y,z,L,H+1.1,W+.4);finish(q)
}
const hash2=(a,b)=>{const v=sin(a*127.1+b*311.7)*43758.5453;return v-floor(v)}
function street(q,lot,x0,x1,z0,z1,plant){
 const g=q.near,y=Y+KERB,e=WALK-.62
 for(let k=0;k<4;k++){
  const s=side(x0,x1,z0,z1,k),avenue=halfOf(k%2?'u':'v',[lot.J,lot.I,lot.j,lot.i][k])>STREET
  const n=k%2?lot.J-lot.j:lot.I-lot.i,posts=[];for(let m=0;m<n;m++)for(const f of [-.72,0,.72])posts.push(((m+.5)/n-.5)*s.w+f*s.w/n/2)
  const at=(u,out)=>[s.x+cos(s.r)*u+sin(s.r)*out,s.z-sin(s.r)*u+cos(s.r)*out],L=s.w/2
  // Lanes, gates and paths into a block stay open; portal legs keep their place.
  const shut=(u,pad=1)=>lot.gates?.some(([side,x,z,w])=>side===k&&abs((x-s.x)*cos(s.r)-(z-s.z)*sin(s.r)-u)<w+pad)||portals.some(p=>p.legs.some(l=>{const c=at(u,WALK-.8);return hypot(c[0]-l[0],c[1]-l[1])<pad+.5}))
  for(let u of posts){if(shut(u))u+=lot.gates?7.5:2.2;if(shut(u))continue;const [x,z]=at(u,e);if(room(x,z)<.3||beneath(x,z,4.4))continue;put(g,model('lamp'),x,y,z,s.r);solid(x,y,z,.26,8,.26);if(avenue)put(g,model('pennant',floor(rnd()*3)),x,y,z,s.r)}
  for(let u=-L+9;u<L-6;u+=avenue?9.5:14){if(lot.canal&&k%2&&abs(u)<14)continue;if(posts.some(p=>abs(p-u)<2)||shut(u,2.2))continue;const [x,z]=at(u,e-.05);if(room(x,z)<.45||beneath(x,z,9))continue;plant(ZELKOVA,x,z,(avenue?1.12:.80)*span(.9,1.08),y,.3);g.seed=.3;g.box(0x3a2f25,x,y+.012,z,1.3,.02,1.3,ROOF)}
  // Between pavement and road: clipped hedges behind a low hooped railing, open at the corners and doors.
  const green=rnd()<(avenue?.86:.42);let run=[]
  const close=()=>{if(run.length>2)solid(...(([x,z])=>[x,y,z])(at((run[0]+run.at(-1))/2,e+.02)),run.at(-1)-run[0]+1.5,.55,.6,s.r);run=[]}
  for(let u=-L+3.4;u<L-3;u+=1.72){
   const [x,z]=at(u,e+.02),gap=shut(u,1.5)||room(x,z)<.35||hash2(floor((u+L)/19),k+lot.i*7+lot.j*31)<.2
   if(gap){close();continue}
   if(green){plant(HEDGE,x,z,span(.92,1.12),y,0,s.r+PI/2);run.push(u);g.seed=.3}
   const [a,b]=at(u,WALK-.24);if(room(a,b)>=.1)put(g,model('hoop'),a,y,b,s.r)
  }
  close()
  // Round signs on the kerb: the speed limit over no parking.
  if(avenue){const u=-L+6.2,[x,z]=at(u,WALK-.5);if(!shut(u,1)&&room(x,z)>.2){put(g,model('limit'),x,y,z,s.r+PI/2);solid(x,y,z,.12,3,.12)}}
  if(rnd()<.75&&!(lot.canal&&k%2)){const u=span(-.6,.6)*L,n=1+floor(rnd()*3);for(let i=0;i<n;i++){if(shut(u+i*1.12,1.4))continue;const [x,z]=at(u+i*1.12,.45);put(g,kit.vending(),x,y,z,s.r)}}
  // Bicycles and scooters in a row against the wall.
  if('NMTAOHF'.includes(plan[lot.j][lot.i])&&rnd()<.62){const u=span(-.7,.5)*L,n=3+floor(rnd()*5),two=rnd()<.35;for(let i=0;i<n;i++){const w=u+i*(two?.82:.62);if(shut(w,1.1))continue;const [x,z]=at(w,1.0);if(room(x,z)<.5)continue;put(g,model(two?'scooter':'bicycle',pick([0xc9322b,0x2b5a8c,0xe6e2d6,0x2a2d30,0x4f7d62])),x,y+.012,z,s.r+PI/2+span(-.07,.07));solid(x,y,z,.45,.95,1.6,s.r)}}
  if(rnd()<.8&&!(lot.canal&&k%2)){const u=span(-.8,.8)*L,[x,z]=at(u,.9);if(!shut(u,1.6))put(g,model('bench'),x,y,z,s.r)}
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
 const g=q.near,y=Y+KERB,ox=metro.x,oz=metro.z,oc=oz+metro.cv;q.reach=900
 const A=metro.east+6,B=(metro.south-metro.north)/2+6
 for(const [k,L,x,z,depth] of [[0,metro.east-36,A,B,18],[2,metro.east-36,A,B,18],[1,B-42,A,B,20],[3,B-42,A,B,20]]){
  const s=side(ox-x,ox+x,oc-z,oc+z,k),at=(u,o)=>[s.x+cos(s.r)*u+sin(s.r)*o,s.z-sin(s.r)*u+cos(s.r)*o]
  for(let u=-L;u<=L;u+=12){
   let [x,z]=at(u,depth*.32);if(deckAt(x,z).gap<4||k===3&&avenues.some(a=>abs(z-a)<14))continue
   plant(round((u+L)/12)%3?17:2,x,z,span(.8,1.05),y,.3)
   ;[x,z]=at(u+6,depth*.62);if(deckAt(x,z).gap>2)put(g,model('bench'),x,y,z,s.r)
  }
  for(let u=-L;u<=L;u+=27.3){const [x,z]=at(u,1.1);if(deckAt(x,z).gap<2||k===3&&avenues.some(a=>abs(z-a)<9))continue;put(g,model('lamp'),x,y,z,s.r+PI);solid(x,y,z,.26,8,.26)}
 }
}

// ---- expressway -------------------------------------------------------------
function expressway(){
 // Coast trails cross the bridge approaches at grade.
 const coast=roadLines.filter(r=>!r.metro&&!r.highway).flatMap(r=>r.a.filter(p=>p.z>1010&&p.z<1075&&(abs(p.x-172)<40||abs(p.x-464)<40)))
 const crossed=(x,z)=>coast.some(p=>hypot(p.x-x,p.z-z)<10.4)
 for(const {line,half,quay,leads} of decks){
  // Resample to 4 m stations with a level cross-section.
  const pts=[];let acc=0,station=0
  for(let i=0;i<line.length;i++){const p=line[i];if(i){const d=hypot(p.x-line[i-1].x,p.z-line[i-1].z);acc+=d;station+=d}if(!i||acc>=4||i===line.length-1){acc=0;pts.push({x:p.x,y:p.y,z:p.z,s:station})}}
  pts.forEach((p,i)=>{const a=pts[max(0,i-1)],b=pts[min(pts.length-1,i+1)],l=hypot(b.x-a.x,b.z-a.z)||1;p.nx=-(b.z-a.z)/l;p.nz=(b.x-a.x)/l})
  // The arched bridges end at the quay, where the street takes over.
  const arch=quay||half===STREET&&!leads,open=[true,true];let q=null,due=false
  // Where the broken line stands when it reaches the bridge.
  let dashes=2;if(!arch&&!leads)for(let i=1;i<highway.length;i++)dashes+=hypot(highway[i].x-highway[i-1].x,highway[i].z-highway[i-1].z)
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1];let b=pts[i]
   if(arch&&metroShore(b.x,b.z)>.4){
    if(metroShore(a.x,a.z)>.4)break
    // The last piece stops exactly at the quay.
    let f=0,t=1;for(let k=0;k<12;k++){const h=(f+t)/2;if(metroShore(a.x+(b.x-a.x)*h,a.z+(b.z-a.z)*h)>.4)t=h;else f=h}
    b=pts[i]={...b,x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,s:a.s+(b.s-a.s)*t}
   }
   if(!q||hypot(q.x-b.x,q.z-b.z)>60)q=batch(b.x,b.z,320)
   const g=q.base,at=(p,l,y)=>[p.x+p.nx*l,p.y+y,p.z+p.nz*l],len=b.s-a.s
   // The road itself runs on under the first metres (pavement.js). The deck rises through it
   // at a shallow angle, already carrying the same tarmac and lines, so there is no edge.
   const T=pts[pts.length-1].s,r0=arch?a.s:min(a.s,T-a.s),r1=arch?b.s:min(b.s,T-b.s),start=min(r0,r1)<13,resting=max(r0,r1)<10,cuts=start?max(1,Math.ceil(len)):1
   const step=a.s<T/2||arch?dashes:2-T,rise=r=>-.14*(1-min(1,max(0,(r-8)/2.4)))
   g.seed=half
   for(let n=0;n<cuts;n++){
    const f=n/cuts,h=(n+1)/cuts,ra=r0+(r1-r0)*f,rb=r0+(r1-r0)*h;if(start&&max(ra,rb)<=8)continue
    const mix=(l,k,r)=>{const u=at(a,l,0),v=at(b,l,0);return [u[0]+(v[0]-u[0])*k,u[1]+(v[1]-u[1])*k+(start?rise(r):0),u[2]+(v[2]-u[2])*k]},sa=a.s+len*f+step,sb=a.s+len*h+step
    g.quad(0xffffff,DECKROAD,mix(half,f,ra),mix(half,h,rb),mix(-half,h,rb),mix(-half,f,ra));const k=g.finish.length/4-4;[[half,sa],[half,sb],[-half,sb],[-half,sa]].forEach((v,n)=>{g.finish[(k+n)*4]=v[0];g.finish[(k+n)*4+1]=v[1]})
    // Lit like the level deck, or the ramp would show as a darker band.
    if(start){const e=(b.y-a.y)/(len*len),up=[-(b.x-a.x)*e,1,-(b.z-a.z)*e],m=hypot(...up);for(let i=0;i<4;i++)up.forEach((w,j)=>{g.norm[(k+i)*3+j]=w/m})}
   }
   g.seed=.6
   // On land the approach stands on a solid abutment, closed towards the water.
   const under=p=>min(...[0,half,half+1.2,half+2.6].flatMap(l=>[height(p.x+p.nx*l,p.z+p.nz*l),height(p.x-p.nx*l,p.z-p.nz*l)])),shoreward=a.z<1100||a.x>931,bank=shoreward&&under(b)>b.y-6.4
   const lift=min(a.y,b.y)>Y+1.9||shoreward||a.z<1230
   if(bank){
    const low=min(under(a),under(b))-1.6
    for(const s of [-1,1]){const w=[at(a,s*(half+.45),resting?-.3:0),at(b,s*(half+.45),resting?-.12:0)],lo=w.map(p=>[p[0],low,p[2]]),f=s>0?[lo[1],lo[0],w[0],w[1]]:[lo[0],lo[1],w[1],w[0]];f.reverse();g.quad(0xa5a49e,CONCRETE,f[3],f[2],f[1],f[0],len,4,a.s)}
    for(const [p,way] of [[a,-1],[b,1]]){const e=[at(p,half+.45,-.05),at(p,-half-.45,-.05)],d=e.map(q=>[q[0],low,q[2]]),f=way>0?[d[0],d[1],e[1],e[0]]:[d[1],d[0],e[0],e[1]];g.quad(0x9b9a94,CONCRETE,...f,2*half,4)}
   }else if(lift){
    // Box girder: sloping webs and a broad soffit.
    for(const s of [-1,1]){const w=[at(a,s*(half+.45),-.35),at(b,s*(half+.45),-.35),at(b,s*half*.62,-2),at(a,s*half*.62,-2)];if(s<0)w.reverse();g.quad(0xa5a49e,CONCRETE,w[3],w[2],w[1],w[0],len,2.2,a.s)}
    g.quad(0x8f8e89,CONCRETE,at(a,-half*.62,-2),at(b,-half*.62,-2),at(b,half*.62,-2),at(a,half*.62,-2),len,half,a.s)
   }else for(const s of [-1,1]){const w=[[...at(a,s*(half+.45),0)],[...at(b,s*(half+.45),0)]],lo=w.map(p=>[p[0],Y,p[2]]);const f=s>0?[lo[1],lo[0],w[0],w[1]]:[lo[0],lo[1],w[1],w[0]];f.reverse();g.quad(0xa5a49e,CONCRETE,f[3],f[2],f[1],f[0],len,3,a.s)}
   for(const s of [-1,1]){
    // Parapets stop where a slip road joins.
    const off=(p,l)=>{const m=at(p,s*l,0),k=deckAt(m[0],m[2],half);return k.s?k.gap:99};if(min(off(a,half+.2),off(b,half+.2))<.5){open[(s+1)/2]=true;continue}
    if(b.z<1075&&[a,b].some(p=>crossed(p.x+p.nx*s*(half+.2),p.z+p.nz*s*(half+.2)))||b.y<Y+.12&&half<5)continue
    // A striped cushion guards the nose where two parapets part.
    if(open[(s+1)/2]&&i>1&&half<5&&b.y>Y+1&&off(a,half+1.4)<off(a,half+.2)){
     const o=at(a,s*(half+.62),0),yaw=atan2(-(b.z-a.z),b.x-a.x);put(g,part(n=>{n.seed=.4;for(let k=0;k<5;k++)n.box(k%2?0x16181a:0xf0b400,.2-k*.34,.5-.03*k,0,.34,1.05-.06*k,1.15-.12*k,PAINT)}),...o,yaw)
     solid(o[0]-cos(yaw)*.5,o[1],o[2]+sin(yaw)*.5,1.7,1,1.1,yaw)
    }
    open[(s+1)/2]=false
    const [p0,p1,p2,p3]=[at(a,s*(half+.06),0),at(b,s*(half+.06),0),at(b,s*(half+.45),0),at(a,s*(half+.45),0)],up=(p,h)=>[p[0],p[1]+h,p[2]]
    const inn=s>0?[p0,p1]:[p1,p0],out=s>0?[p2,p3]:[p3,p2]
    g.quad(0xb4b2ab,CONCRETE,inn[1],inn[0],up(inn[0],.92),up(inn[1],.92),len,.92,a.s);g.quad(0xb4b2ab,CONCRETE,up(out[1],-.4),up(out[0],-.4),up(out[0],.92),up(out[1],.92),len,1.3,a.s);g.quad(0xc3c1ba,CONCRETE,up(p0,.92),up(p1,.92),up(p2,.92),up(p3,.92),len,.4)
    const cx=(p0[0]+p2[0])/2,cz=(p0[2]+p2[2])/2,yaw=atan2(-(b.z-a.z),b.x-a.x);solid(cx,(a.y+b.y)/2-.1,cz,hypot(p1[0]-p0[0],p1[2]-p0[2])+.15,1.15,.45,yaw,atan2(b.y-a.y,len))
    if(i%2===0)q.near.box(s>0?0xffb347:0xf4f6f6,...at(b,s*(half-.03),.62),.09,.12,.09,LIGHT)
   }
   if(!resting)solid((a.x+b.x)/2,(a.y+b.y)/2-.62,(a.z+b.z)/2,len+.5,.6,2*half+.9,atan2(-(b.z-a.z),b.x-a.x),atan2(b.y-a.y,len))
   // Lamps on the deck, alternating sides.
   if(i%8===4){const s=i%16===4?1:-1,p=at(b,s*(half+.25),.9);if(deckAt(p[0],p[2],half).gap>1||!deckAt(p[0],p[2],half).s)put(q.near,model('lamp'),p[0],p[1],p[2],atan2(-b.nx*s,-b.nz*s))}
   // Portal piers over the streets, twin legs in the bay.
   if(i%8===0&&!arch)due=true
   if(due&&b.y>Y+4.6){
    const wet=b.z<1228&&b.z>1046,ground=wet?-9:Y,top=b.y-2,u=b.x-metro.x,v=b.z-metro.z
    const crossing=[...lines.v.map(l=>abs(v-l)<(wideV(l)?AVENUE:STREET)+1.8&&abs(b.nz)<.5),...lines.u.map(l=>abs(u-l)<(wideU(l)?AVENUE:STREET)+1.8&&abs(b.nx)<.5)].some(Boolean)
    if(!wet&&(b.z<1228||crossing))continue
    const legs=half<5&&!wet?[0]:wet?[-half*.6,half*.6]:[-STREET-1.15,STREET+1.15],r=atan2(-(b.nz),b.nx)
    // Move along until every leg stands clear of the streets below.
    if(!wet&&legs.some(l=>{const p=at(b,l,0);return room(p[0],p[2])<1.1}))continue
    due=false
    for(const l of legs){const p=at(b,l,0);g.box(0x9f9d97,p[0],(ground+top)/2,p[2],1.5,top-ground,1.5,CONCRETE);if(!wet)solid(p[0],ground,p[2],1.5,top-ground,1.5);if(wet)drum(g,0x8c8a84,p[0],-9,p[2],2.6,9.8,14,CONCRETE)}
    if(legs.length>1){const w=part(k=>k.box(0x9f9d97,0,0,0,abs(legs[1]-legs[0])+1.7,1.5,1.7,CONCRETE));put(g,w,b.x,top-.74,b.z,r)}
   }
  }
 }
 bridges()
 harbour()
 archways()
 gantries()
 buildHighway()
}
// Suspension bridges: 58 m portal towers, catenary cables and hangers every 6 m.
function bridges(){
 const main=decks[0].line,at=z=>{const w=z<0;let best=null,d=1e9;for(const p of main){if((p.x<330)!==w)continue;const e=abs(p.z-abs(z));if(e<d){d=e;best=p}}return best}
 for(const w of [-1,1]){
  const q=batch(at(w*1140).x,1140,4000),g=q.base,A=1051,B=1092,C=1184,D=1236,top=62,c=0xe4e7e6,off=DECKHALF+1.65,hang=DECKHALF+.85;g.seed=.4
  const deck=z=>at(w*z)
  for(const z of [B,C]){
   const p=deck(z)
   for(const s of [-1,1]){const x=p.x+s*off;for(let k=0;k<4;k++){const h0=-8+k*(top+8)/4,h1=-8+(k+1)*(top+8)/4,b=2.7-.35*k;g.box(c,x-s*k*.18,(h0+h1)/2,z,b*.8,h1-h0,b,PAINT)}drum(g,0x918f89,x,-9,z,4,10.6,16,CONCRETE);g.box(0xff3018,x-s*.6,top+.5,z,.6,.6,.6,LIGHT);solid(x,-8,z,2.2,top+8,2.7)}
   for(const h of [30,46,59.5])g.box(c,p.x,h,z,2*off-1,2.3,1.8,PAINT)
   g.box(c,p.x,p.y-3,z,2*off,2,2.2,PAINT)
  }
  const cable=z=>{const y0=deck(A).y+1.2,y1=deck(D).y+1.2,low=deck((B+C)/2).y+3.2;if(z<B){const f=(z-A)/(B-A);return y0+(top-y0)*(f*.72+f*f*.28)}if(z<C){const f=2*(z-B)/(C-B)-1;return low+(top-low)*f*f}const f=(D-z)/(D-C);return y1+(top-y1)*(f*.72+f*f*.28)}
  for(const s of [-1,1])for(let z=A;z<D;z+=3){const a=deck(z),b=deck(min(D,z+3)),p=[a.x+s*hang,cable(z),z],e=[b.x+s*hang,cable(min(D,z+3)),min(D,z+3)];if(z===A){const run=[];for(let q_=A;q_<=D+.1;q_+=2)run.push([deck(min(D,q_)).x+s*hang,cable(min(D,q_)),min(D,q_)]);tube(g,0xd5d9d8,run,.21,10)}if((z-A)%6===0&&p[1]>a.y+1.6)g.wire(0xc4c8c8,[p[0],a.y-.2,z],p,.045)}
  // Each cable ends in a concrete anchor block built onto the side of the deck.
  for(const z of [A,D]){
   const p=deck(z),e=deck(z===A?z+6:z-6),x=(z===A?-1:1),yaw=atan2(-(z===A?e.z-p.z:p.z-e.z),z===A?e.x-p.x:p.x-e.x)
   for(const s of [-1,1]){
    const cx=p.x+s*(DECKHALF+1.5),cz=p.z;put(g,part(k=>{k.seed=.5;k.box(0xa9a79f,0,-.45,0,4.4,4.2,1.6,CONCRETE);k.box(0xb9b7af,-x*.5,1.95,0,3,.6,1.6,CONCRETE)}),cx,p.y,cz,yaw);solid(cx,p.y-2.7,cz,4.4,5,1.7,yaw)
   }
  }
  for(let z=A+3;z<D;z+=12)for(const s of [-1,1])q.near.box(0xeafcff,deck(z).x+s*hang,cable(z)+.35,z,.24,.24,.24,LIGHT)
  q.nearReach=900
 }
}
// The Harbour Bridge to the drag strip: 382 m between two stepped steel portals, 72 m above the sea, with a stiffening
// truss under the deck, hangers every 6 m and a string of lamps along both cables.
function harbour(){
 const {line,half}=decks.find(d=>d.quay),{z,from,quay,towers:[B,C]}=harbourBridge,A=quay+7,D=from-7,top=72,c=0xa93a24,q=batch((A+D)/2,z,4000),g=q.base
 const deck=x=>{const i=(x-line[0].x)/(line[1].x-line[0].x),k=max(0,min(line.length-2,floor(i)));return line[k].y+(line[k+1].y-line[k].y)*(i-k)},hang=half+.85,off=half+2.5
 g.seed=.4
 for(const x of [B,C]){
  const y=deck(x),steps=[[-8,y-1,4.6,3.6],[y-1,y+18,4.1,3.1],[y+18,y+36,3.6,2.7],[y+36,top,3.1,2.3]]
  for(const s of [-1,1]){
   const w=z+s*off
   for(const [h0,h1,a,b] of steps){g.box(c,x,(h0+h1)/2,w,a,h1-h0,b,PAINT);for(const e of [-1,1])g.box(c,x+e*a*.27,(h0+h1)/2,w,a*.2,h1-h0-.8,b+.36,PAINT);g.box(c,x,h1-.3,w,a+.5,.6,b+.5,PAINT)}
   g.box(c,x,top+.7,w,3.9,1.4,3,PAINT);g.box(0xff3018,x,top+1.7,w,.6,.6,.6,LIGHT)
   drum(g,0x918f89,x,-9,w,5.6,11,20,CONCRETE);drum(g,0xa5a29a,x,1.9,w,6,.7,20,CONCRETE)
   solid(x,-8,w,4.6,top+8,3.4)
   // Floodlights at the foot of each leg and lit slots up the inside of the portal.
   for(let h=y+4;h<top-4;h+=6)q.near.box(0xffd9a0,x,h,w-s*1.75,.5,.9,.12,LIGHT)
  }
  // Portal beams, deeper towards the deck, each with a pair of raking braces.
  for(const [h,d] of [[y+18,3.4],[y+36,3],[top-2.2,3.6]]){g.box(c,x,h,z,2.5,d,2*off-1.5,PAINT);g.box(c,x,h,z,2.9,.5,2*off-1.5,PAINT);for(const s of [-1,1])g.wire(c,[x,h-d/2-3.4,z+s*(off-1.4)],[x,h-d/2+.2,z+s*(off-5.4)],.42)}
  g.box(c,x,y-3.4,z,3,2.4,2*off,PAINT)
  for(const s of [-1,1])for(const e of [-1,1])g.wire(c,[x+e*1.2,1.4,z+s*(off-1)],[x+e*1.2,y-4.4,z-s*(off-1)],.3)
 }
 const low=deck((B+C)/2)+3.6,cable=x=>{if(x<B||x>C){const [e,t]=x<B?[A,B]:[D,C],f=(x-e)/(t-e),y=deck(e)+1.2;return y+(top-y)*(f*.8+f*f*.2)}const f=2*(x-B)/(C-B)-1;return low+(top-low)*f*f}
 for(const s of [-1,1]){
  const w=z+s*hang,run=[];for(let x=A;x<=D+.1;x+=2)run.push([x,cable(x),w]);tube(g,c,run,.36,12)
  for(let x=B-6*floor((B-A)/6);x<D;x+=6){const y=deck(x),h=cable(x);if(h>y+1.6&&min(abs(x-B),abs(x-C))>3){for(const e of [-.16,.16])g.wire(0xc9c4bd,[x+e,y-.3,w],[x+e,h,w],.04);g.box(c,x,h,w,.7,.95,.95,PAINT)}}
  for(let x=A+6;x<D;x+=12)q.near.box(0xffe3b8,x,cable(x)+.62,w,.26,.3,.26,LIGHT)
  // The truss: two chords, a post every 6 m and a diagonal in each bay.
  const t=z+s*(half+.3);for(let x=quay+12,k=0;x+6<from-24;x+=6,k++){const a=deck(x)-.9,b=deck(x+6)-.9,h=3.1;g.wire(c,[x,a,t],[x+6,b,t],.34);g.wire(c,[x,a-h,t],[x+6,b-h,t],.34);g.wire(c,[x,a,t],[x,a-h,t],.2);g.wire(c,[x,k%2?a:a-h,t],[x+6,k%2?b-h:b,t],.22);if(s>0)g.wire(c,[x,a-h,z-half-.3],[x,a-h,z+half+.3],.26)}
  // Each cable goes into the ground in a massive concrete block.
  for(const [x,e] of [[A,1],[D,-1]]){const y=deck(x);put(g,part(k=>{k.seed=.5;k.box(0xa9a79f,-e*1.5,-4.6,0,8,12,2.6,CONCRETE);k.box(0xb9b7af,-e*2.2,1.7,0,5.2,.9,2.2,CONCRETE)}),x,y,z+s*(half+1.95),0);solid(x-e*1.5,y-4,z+s*(half+1.95),8,6.1,2.6)}
 }
 q.nearReach=1500
}
// The street bridges hang from a pair of steel arches with a span of 110 m.
function archways(){
 for(const [n,{line,leads}] of decks.filter(d=>d.half===STREET||d.half===coastBridge.half).entries()){
  const i0=line.findIndex(p=>leads?p.x>coastBridge.arch[0]:p.z>1086),i1=line.findIndex(p=>leads?p.x>coastBridge.arch[1]:p.z>1190),a=line[i0],b=line[i1],l=hypot(b.x-a.x,b.z-a.z),nx=-(b.z-a.z)/l,nz=(b.x-a.x)/l,yaw=atan2(-(b.z-a.z),b.x-a.x)
  const q=batch((a.x+b.x)/2,(a.z+b.z)/2,2200),g=q.base,c=[0xe4e9ea,0xc4452c,0x7fa89a][n],off=STREET+1.35,deck=f=>line[round(i0+(i1-i0)*f)],rib=(f,s)=>{const p=deck(f);return [a.x+(b.x-a.x)*f+nx*off*s,a.y+(b.y-a.y)*f-1.6+4*23*f*(1-f),a.z+(b.z-a.z)*f+nz*off*s]}
  g.seed=.3
  for(const s of [-1,1]){
   const run=[];for(let i=0;i<=30;i++)run.push(rib(i/30,s));tube(g,c,run,.72,10)
   for(let i=1;i<18;i++){const f=i/18,t=rib(f,s),p=deck(f);if(t[1]<p.y+1.5)continue;g.wire(0xc9d0d2,[t[0],p.y-.4,t[2]],t,.06);q.near.box(0xeafcff,t[0],t[1]-.85,t[2],.26,.16,.26,LIGHT)}
   for(const f of [0,1]){const p=rib(f,s);drum(g,0x918f89,p[0],-9,p[2],2.4,p[1]+10,14,CONCRETE)}
  }
  for(let i=5;i<=13;i++){const f=i/18,p=rib(f,-1),e=rib(f,1),o=rib((i+1)/18,1);g.wire(c,p,e,.34);if(i<13)g.wire(c,p,o,.2)}
  for(const f of [0,1]){const p=deck(f);put(g,part(k=>{k.seed=.5;k.box(0x9f9d97,0,0,0,2.2,2,2*off+3,CONCRETE)}),p.x,p.y-3,p.z,yaw)}
  q.nearReach=900
 }
}
// Overhead direction signs across the deck.
function gantries(){
 const main=decks[0]
 for(const [z,x,label] of [[1262,166,28],[1262,494,30],[1400,166,31],[1400,494,31],[1521,20,29],[1521,640,29],[1760,-80,28],[1760,740,30],[1950,-80,31],[1950,740,31],[2055,330,29]]){
  let p=null,d=1e9,i=0;main.line.forEach((o,k)=>{const e=hypot(o.x-x,o.z-z);if(e<d){d=e;p=o;i=k}})
  const n=main.line[min(main.line.length-1,i+4)],r=atan2(-(n.z-p.z),n.x-p.x)+PI/2,q=batch(p.x,p.z,420)
  put(q.base,part(k=>{k.seed=.5;for(const s of [-1,1]){k.box(0x8e9496,s*(DECKHALF+.3),3.1,0,.24,6.4,.24,PAINT)}for(const y of [6.2,7.3])k.box(0x8e9496,0,y,0,2*DECKHALF+.8,.2,.2,PAINT)
   for(const f of [0,PI]){const s=signPanel(wideUV(label),7,1.75,.12);put(k,s,(f?1:-1)*DECKHALF/2,6.75,f?-.2:.2,f)}}),p.x,p.y,p.z,r)
 }
}

export function metroView(pos){
 for(const q of groups){
  const d=hypot(q.x-pos.x,q.z-pos.z);q.group.visible=d<max(q.reach,q.far||2700)
  if(q.trim)q.trim.visible=d<q.reach+260
  if(q.near)q.near.visible=d<(q.nearReach||q.reach)
  if(q.whole){q.whole.visible=d>1100;q.base.visible=!q.whole.visible}
 }
}
// People, trains, steam and the big wheel move with every picture.
export function metroLife(pos){
 const time=performance.now()/1000;for(const m of moving)if(hypot(m.x-pos.x,m.z-pos.z)<m.reach)m.step(time,pos)
}
