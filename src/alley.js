// Akari Lane: a narrow shopping street between the scramble crossing and the monorail. Low houses stand close on
// both sides, stacked with light boxes, and everything that makes such a lane collects along the walls. The way in
// the middle stays clear. While it is built the lane also notes every lamp and sign: from that list lightLane()
// works out the light on the ground and the pictures in the wet paving.
import * as T from 'three'
import {letGo} from './vault.js'
import {solid} from './land.js'
import {lane,laneMiddle,metro} from './metromap.js'
import {tall,tallUV,tallInk,wideUV,shopUV,shopOf,bannerUV,badgeUV,posterUV,vendingUV,laneLight,PUNCHED,SHOP,CONCRETE,LOUVRE,ROOF,SIGN,LIGHT,PAINT,STONE,PANE,TILE,BLOCKS,LANTERN,TILES,CLOTH} from './metroface.js'
import {Y,KERB,metroStats,rnd,span,pick,rect,prism,part,put,side,onWall,jut,batch,drum,board,blade,signPanel,screenWall,block,shophouse,rooftop,kit,model,tube,finish} from './metrokit.js'
import {cables} from './districts.js'

const {abs,min,max,floor,round,hypot,PI,sin,cos,atan2,exp}=Math,y0=Y+KERB
export const inAlley=lot=>lane.blocks.some(([i,j])=>lot.i===i&&lot.j===j)
// Which wall finish the shader takes follows from the seed; this gives a seed for the finish wanted, 0 to 1.
const seedFor=k=>((k-.07+floor(rnd()*17))/17.31+1)%1
const tone=new T.Color(),linear=hex=>{tone.set(hex);return [tone.r,tone.g,tone.b]}

// ---- light ------------------------------------------------------------------
const lamps=[]
// Where kitchens let off steam: [x, y, z, size, colour].
export const vents=[]
// A glowing thing at a point: half its length along the lane and half its height, colour, brightness.
function glow(x,y,z,dz,dy,hex,bright,reach=1){lamps.push({x,y:y-Y,z,dz,dy,c:linear(hex),bright,reach})}
const place=(s,u,out)=>[s.x+cos(s.r)*u+sin(s.r)*out,s.z-sin(s.r)*u+cos(s.r)*out]
export function lightLane(){
 const W=128,H=2048,data=new Uint8Array(W*H*4*3),wall=[new Float32Array(W*H*3),new Float32Array(W*H*3)],ground=new Float32Array(W*H*3),px=W/lane.width,pz=H/lane.length
 for(const l of lamps){
  const mid=laneMiddle(l.z),w=wall[l.x>mid?1:0],zc=(l.z-lane.z0)*pz,yc=l.y*px,dz=max(.35,l.dz)*pz,dy=max(.12,l.dy)*px
  for(let j=max(0,floor(zc-dz-5));j<min(H,zc+dz+5);j++)for(let i=max(0,floor(yc-dy-3));i<min(W,yc+dy+3);i++){
   const a=max(0,abs(j+.5-zc)-dz)/3,b=max(0,abs(i+.5-yc)-dy)/1.6,k=exp(-a*a-b*b)*l.bright,o=(j*W+i)*3;for(let n=0;n<3;n++)w[o+n]=max(w[o+n],l.c[n]*k)
  }
  // Light on the ground from a lamp of this size, falling off with the distance.
  const h=max(.7,l.y),power=l.bright*l.reach*min(4,4*max(.2,l.dz)*max(.15,l.dy))*.55,R=9*pz
  if(l.reach)for(let j=max(0,floor(zc-R));j<min(H,zc+R);j++)for(let i=0;i<W;i++){
   const dx=(i+.5)/px-lane.width/2+lane.x-l.x,d=(j+.5-zc)/pz,q=dx*dx+d*d+h*h,k=power*h/(q*Math.sqrt(q))*max(0,1-(dx*dx+d*d)/81),o=(j*W+i)*3;for(let n=0;n<3;n++)ground[o+n]+=l.c[n]*k
  }
 }
 const code=v=>min(255,round(Math.sqrt(v/4)*255))
 for(let j=0;j<H;j++){const mid=round(((laneMiddle(lane.z0+(j+.5)/pz)-lane.x)/8+.5)*255)
  for(let i=0;i<W;i++){const o=(j*W+i)*3;for(let k=0;k<3;k++){const src=k<2?wall[k]:ground,t=(k*W*H+j*W+i)*4;for(let n=0;n<3;n++)data[t+n]=code(src[o+n]);data[t+3]=mid}}}
 const t=new T.DataArrayTexture(data,W,H,3);t.format=T.RGBAFormat;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.needsUpdate=true
 laneLight.value=letGo(t);lamps.length=0
}

// ---- signs ------------------------------------------------------------------
const mixInk=([a,b])=>{const p=linear(a),q=linear(b);return '#'+new T.Color(p[0]*.72+q[0]*.28,p[1]*.72+q[1]*.28,p[2]*.72+q[2]*.28).getHexString()}
// An upright light box on two brackets, read from both directions.
function upright(g,s,u,y,h,out=.3,i=floor(rnd()*tall.length),w=h/4){
 const uv=tallUV(i),frame=pick([0x1f2224,0x2a2d30,0xc9ccca,0x8f9496])
 onWall(g,s,u,y,0,part(k=>{
  k.box(frame,0,0,out+w/2,.27,h,w,PAINT);k.seed=rnd()*.9
  for(const a of [-1,1]){const x=a*.142,z0=out+.035,z1=out+w-.035,[l,r]=a>0?[z1,z0]:[z0,z1];k.quad(0xffffff,SIGN,[x,-h/2+.04,l],[x,-h/2+.04,r],[x,h/2-.04,r],[x,h/2-.04,l],uv[2],uv[3],uv[0],uv[1])}
  // The edge towards the lane glows as well.
  k.seed=.3;k.box(mixInk(tallInk(i)),0,0,out+w+.004,.19,h-.10,.012,LIGHT);for(const b of [-.36,.36])k.box(0x33373a,0,h*b,out/2,.07,.07,out+.1,PAINT)
 }))
 jut(s,u,y,.27,h,0,out+w);const [x,z]=place(s,u,out+w/2);glow(x,y,z,.45+w*.7,h/2,mixInk(tallInk(i)),1.15);metroStats.signs++
}
// A square or lying light box standing out from the wall.
function boxSign(g,s,u,y,w,h,uv,hex,out=.22){
 onWall(g,s,u,y,0,part(k=>{
  k.box(0x25282a,0,0,out+w/2,.24,h,w,PAINT);k.seed=rnd()*.9
  for(const a of [-1,1]){const x=a*.127,z0=out+.03,z1=out+w-.03,[l,r]=a>0?[z1,z0]:[z0,z1];k.quad(0xffffff,SIGN,[x,-h/2+.03,l],[x,-h/2+.03,r],[x,h/2-.03,r],[x,h/2-.03,l],uv[2],uv[3],uv[0],uv[1])}
  k.seed=.3;k.box(0x33373a,0,0,out/2,.06,.06,out+.1,PAINT)
 }))
 jut(s,u,y,.24,h,0,out+w);const [x,z]=place(s,u,out+w/2);glow(x,y,z,.35+w*.6,h/2,hex,1.05)
}
const badgeTone=['#ffe23a','#2f6fc4','#e0402c','#6a5a9a','#ffd9c4','#2f9a6a','#8a7a55','#f3e0b8']
function lantern(k,x,y,z,red,s=1){
 const c=red?0xe0301a:0xffc988,n=10,ring=[[.10,0],[.19,.07],[.225,.2],[.225,.34],[.19,.47],[.10,.54]]
 for(let i=1;i<ring.length;i++)for(let j=0;j<n;j++){
  const a=j/n*2*PI,b=(j+1)/n*2*PI,[r,h]=ring[i-1],[e,t]=ring[i],p=(q,v,o)=>[x+v*s*sin(q),y+(o-.54)*s,z+v*s*cos(q)],first=k.norm.length
  k.quad(c,LANTERN,p(a,r,h),p(b,r,h),p(b,e,t),p(a,e,t),2*PI*.22/n*s,(t-h)*s,0,h*s)
  // Rounded: every corner takes the direction from the middle.
  ;[[a,h],[b,h],[b,t],[a,t]].forEach(([q,v],m)=>{const up=(v-.27)/.27*.7,l=hypot(1,up);k.norm[first+m*3]=sin(q)/l;k.norm[first+m*3+1]=up/l;k.norm[first+m*3+2]=cos(q)/l})
 }
 k.box(0x15171a,x,y+.03*s,z,.20*s,.06*s,.20*s,PAINT);k.box(0x15171a,x,y-.56*s,z,.18*s,.05*s,.18*s,PAINT)
}

// ---- things along the walls ---------------------------------------------------
const crate=(k,c,x,y,z,r=0)=>{
 // An open plastic bottle crate: a frame, four ribbed sides and a dark inside.
 const w=.46,d=.36,h=.30;const p=part(b=>{b.seed=.6;b.box(0x0d0f11,0,h*.35,0,w-.05,h*.6,d-.05,PAINT);for(const e of [0,h*.36,h-.035])for(const [bx,bz,sx,sz] of [[0,d/2,w,.025],[0,-d/2,w,.025],[w/2,0,.025,d],[-w/2,0,.025,d]])b.box(c,bx,e+.03,bz,sx,.06,sz,PAINT)
  for(let i=0;i<5;i++)for(const e of [-1,1])b.box(c,-w/2+.02+i*(w-.04)/4,h/2,e*d/2,.022,h,.024,PAINT);for(let i=1;i<3;i++)for(const e of [-1,1])b.box(c,e*w/2,h/2,-d/2+i*d/3,.024,h,.022,PAINT)})
 put(k,p,x,y,z,r)
}
const props={
 // [half depth, half length along the wall, height, builder]
 crates:()=>{const c=pick([0x1467b8,0x1467b8,0x12854a,0xb5231f,0xd8a915]),n=pick([2,3,4]),two=rnd()<.6;return [.26,two?.52:.26,.31*n,k=>{for(let i=0;i<n;i++){crate(k,c,two?-.25:0,i*.305,0,span(-.05,.05));if(two&&i<n-1)crate(k,rnd()<.75?c:0x12854a,.25,i*.305,0,span(-.06,.06))}}]},
 boxes:()=>{const n=pick([3,4,5]);return [.27,.36,.24*n,k=>{k.seed=.8;for(let i=0;i<n;i++){const y=.12+i*.24;k.box(0x15110c,0,y,0,.60,.2,.40,PAINT);for(const e of [-.055,.055])for(const s of [-1,1]){k.box(0x8a5a30,0,y+e,s*.21,.66,.095,.022,PAINT);k.box(0x8a5a30,s*.32,y+e,0,.022,.095,.42,PAINT)}}}]},
 plant:()=>{const r=span(.17,.24),h=span(.28,.42);return [.26,.26,.9,k=>{drum(k,pick([0x8a4a2c,0x5e5a55,0xd6d2c6,0x33363a]),0,0,0,r*.78,h,12,PAINT,r);bush(k,0,h,0,span(.32,.5),span(.6,1.15))}]},
 tree:()=>[.32,.32,1.4,k=>{k.box(0x4a4038,0,.2,0,.56,.4,.56,PAINT);bush(k,0,.4,0,.58,span(1.2,1.6))}],
 cone:()=>[.19,.19,.7,k=>{k.seed=.5;k.box(0x1b1c1e,0,.02,0,.36,.04,.36,PAINT);drum(k,0xe2441c,0,.04,0,.135,.3,12,PAINT,.085);drum(k,0xf2f2ee,0,.34,0,.085,.14,12,PAINT,.062);drum(k,0xe2441c,0,.48,0,.062,.22,12,PAINT,.03)}],
 bin:()=>[.27,.27,.95,k=>{k.seed=.45;const c=pick([0x3f6fae,0x5b6266,0x2f6a48]);drum(k,c,0,0,0,.21,.78,14,PAINT,.25);drum(k,c,0,.78,0,.27,.09,14,PAINT,.2)}],
 kegs:()=>[.24,.44,.6,k=>{k.seed=.2;for(const x of [-.22,.22]){drum(k,0xb9bdbf,x,0,0,.19,.52,14);for(const y of [.03,.26,.48])drum(k,0x8e9396,x,y,0,.2,.03,14)}}],
 stool:()=>[.2,.45,.45,k=>{k.seed=.6;for(const x of [-.25,.25]){drum(k,0xb5231f,x,.40,0,.16,.06,12);for(let i=0;i<4;i++){const a=i*PI/2+.4;k.wire(0xaab0b2,[x+.15*sin(a),0,.15*cos(a)],[x+.11*sin(a),.41,.11*cos(a)],.012)}}}]
}
// Leaves as many small bent blades round a few stems: reads as a shrub from the wheel.
function bush(k,x,y,z,r,h){
 k.seed=.75;for(let i=0;i<3;i++)k.wire(0x3b2c1f,[x,y,z],[x+span(-.3,.3)*r,y+h*.7,z+span(-.3,.3)*r],.014)
 const n=round(330*r*h/.4);for(let i=0;i<n;i++){
  const a=span(0,2*PI),v=rnd()**.6,e=span(-1,1),q=r*Math.sqrt(max(0,1-e*e))*v,c=[x+q*sin(a),y+h*(.55+.45*e*v),z+q*cos(a)],b=a+span(-1,1),l=span(.06,.12),t=span(-.5,.6),d=[sin(b)*l,t*l,cos(b)*l],w=[cos(b)*l*.38,0,-sin(b)*l*.38]
  k.quad(pick([0x2a4a1f,0x35602a,0x1f3a1a,0x476f33]),PAINT,[c[0]-d[0],c[1]-d[1],c[2]-d[2]],[c[0]+w[0],c[1]+.01,c[2]+w[2]],[c[0]+d[0],c[1]+d[1],c[2]+d[2]],[c[0]-w[0],c[1]+.01,c[2]-w[2]],1,1)
 }
}
kit.bicycle=c=>part(k=>{
 k.seed=.4;const hoop=(x)=>{const p=[];for(let i=0;i<=20;i++){const a=i/20*2*PI;p.push([x+.33*cos(a),.34+.33*sin(a),0])}tube(k,0x17191a,p,.018,5);for(let i=0;i<9;i++){const a=i/9*2*PI;k.wire(0xa9afb2,[x,.34,0],[x+.32*cos(a),.34+.32*sin(a),0],.0035)}}
 hoop(-.52);hoop(.54);const f=(a,b,r=.016,t=c)=>k.wire(t,a,b,r)
 f([-.06,.29,0],[-.2,.80,0]);f([-.06,.29,0],[.36,.72,0]);f([-.17,.70,0],[.35,.80,0]);f([-.52,.34,.05],[-.06,.29,.03],.01);f([-.52,.34,.05],[-.17,.7,.02],.009);f([.54,.34,0],[.34,.92,0],.015);k.box(0x1a1c1e,-.21,.84,0,.26,.06,.14,PAINT);k.wire(0xb9bec0,[.31,.96,-.26],[.31,.96,.26],.012);k.box(0x2b2e30,.55,.86,0,.3,.24,.32,LOUVRE);k.box(0x8e9396,-.55,.72,0,.32,.02,.14,PAINT);k.box(0xd21a12,-.73,.66,0,.03,.05,.05,PAINT)
})
kit.scooter=c=>part(k=>{
 k.seed=.12;for(const x of [-.55,.60]){const n=16;for(let i=0;i<n;i++){const a=i/n*2*PI,b=(i+1)/n*2*PI,p=(q,r,z)=>[x+r*cos(q),.22+r*sin(q),z];k.quad(0x141517,PAINT,p(a,.22,.05),p(b,.22,.05),p(b,.22,-.05),p(a,.22,-.05));for(const s of [-1,1])k.quad(0x1c1e20,PAINT,p(a,.22,s*.05),p(b,.22,s*.05),p(b,.12,s*.055),p(a,.12,s*.055)),k.quad(0xa9afb2,PAINT,[x,.22,s*.05],p(a,.12,s*.055),p(b,.12,s*.055),null)}}
 // Leg shield, footboard, body under the seat, tail and front fork cover.
 k.box(c,.36,.62,0,.10,.62,.40,PAINT,0,.24);k.box(0x24272a,.06,.29,0,.62,.07,.34,PAINT);k.box(c,-.42,.50,0,.62,.36,.30,PAINT,0,-.05);k.box(0x17191a,-.36,.75,0,.62,.10,.27,PAINT);k.box(c,-.72,.66,0,.16,.12,.24,PAINT);k.box(0xc81a12,-.80,.62,0,.03,.07,.16,PAINT)
 k.box(c,.56,.44,0,.30,.10,.16,PAINT,0,-.3);k.box(c,.30,.98,0,.16,.16,.26,PAINT);k.box(0xf4f1e2,.385,.98,0,.02,.10,.15,PAINT);k.wire(0x1c1e20,[.26,1.03,-.33],[.26,1.03,.33],.016);for(const s of [-1,1]){k.wire(0x5f6568,[.28,1.05,s*.24],[.26,1.26,s*.30],.006);k.box(0x1c1e20,.25,1.29,s*.32,.02,.09,.13,PAINT)}k.box(0xe9e9e2,-.83,.45,0,.01,.13,.18,PAINT)
})
// A banner on a pole with a water-filled foot.
function banner(k,i,phase){const uv=bannerUV(i);k.seed=.5;k.box(0xd9dcda,0,.05,0,.34,.10,.34,PAINT);drum(k,0xdfe2e2,-.27,.05,0,.013,2.5,6);k.box(0xdfe2e2,0,2.52,0,.58,.02,.02,PAINT);k.seed=phase;for(let j=0;j<4;j++){const a=j/4,b=(j+1)/4;k.quad(0xffffff,CLOTH,[-.255,.58+1.93*a,0],[.27,.58+1.93*a,0],[.27,.58+1.93*b,0],[-.255,.58+1.93*b,0],uv[2],uv[3]*.25,uv[0],uv[1]+uv[3]*a)}}
// A folding board with a menu on both sides.
function menu(k,i){const uv=badgeUV(i);k.seed=.6;for(const s of [-1,1]){const z=e=>s*(.24-.22*e),q=[[-s*.29,.10,z(.1)],[s*.29,.10,z(.1)],[s*.29,1.05,z(1)],[-s*.29,1.05,z(1)]];k.box(0x5a3c24,0,.56,s*.135,.68,1.10,.03,PAINT,-s*.225);k.seed=.12;q.forEach(p=>{p[2]+=s*.028});k.quad(0xffffff,CLOTH,...q,uv[2],uv[3],uv[0],uv[1]);k.seed=.6}}
// A light box on the ground.
function floorSign(k,i){const uv=tallUV(i);k.seed=.5;k.box(0x2a2d30,0,.06,0,.46,.12,.34,PAINT);k.box(0xd9dcda,0,.72,0,.42,1.2,.2,PAINT);k.seed=.2;for(const s of [-1,1])k.quad(0xffffff,SIGN,[-s*.185,.16,s*.105],[s*.185,.16,s*.105],[s*.185,1.28,s*.105],[-s*.185,1.28,s*.105],uv[2],uv[3],uv[0],uv[1])}

// ---- houses -----------------------------------------------------------------
const brick=[0x7a3b28,0x5e2f22,0x4a2a20,0x6b4a35,0x8f8a80,0xc9c2b2,0xd8d4c8,0x3a3532]
// One narrow house. s: -1 on the west side, 1 on the east; ends: faces towards a cross street.
function house(q,p,s,front,back,z0,z1,ends){
 const b=q.base,t=q.trim,g=q.near,[x0,x1]=s<0?[back,front]:[front,back],pts=rect(x0,x1,z0,z1),K=s<0?1:3,f=side(x0,x1,z0,z1,K),w=f.w,shop=rnd()<.42||ends.length>0,h0=shop?4.6:3.5,floors=pick([1,1,2,2,3]),top=h0+floors*3.5
 const tiled=rnd()<.62,sd=tiled?pick([.31,.62,.73])+rnd()*.05:seedFor(pick([.8,.8,.66,.2,.4])),c=tiled?pick(brick):pick([0xb9b2a6,0xa79c8c,0xd6d2c8,0x8f8b86,0x9a7f6b]),wood=pick([0x4a3222,0x35251a,0x6a4a30]),open=k=>k===K||ends.includes(k)
 for(let k=0;k<4;k++){
  const skip=i=>i!==k;b.seed=sd
  prism(b,c,shop&&open(k)?SHOP:tiled&&open(k)?TILES:CONCRETE,pts,y0,y0+h0,{cap:0,skip});prism(b,tiled&&rnd()<.3?0xd8d2c4:c,PUNCHED,pts,y0+h0,y0+top,{cap:0,skip})
 }
 // Glazed tiles run on above the ground floor as a flat band between the windows.
 t.seed=.7;onWall(t,f,0,y0+h0,.10,part(k=>k.box(pick([0x3b3d3f,0x8d8a84,0x5a4332]),0,0,0,w+.04,.22,.26,PAINT)))
 for(const e of [-1,1])onWall(t,f,e*(w/2-.07),y0+top/2,.05,part(k=>k.box(0x6d6a66,0,0,0,.07,top,.07,PAINT))) // rainwater pipes
 // Roof: tiles sloping to the lane, or flat with everything that stands on such roofs.
 if(rnd()<.45){
  const e=-s*.55,R=1.5+abs(x1-x0)*.16,y=y0+top,xm=(x0+x1)/2,xe=front+e,xb=back-e*.4;t.seed=.5
  for(const [a,m] of [[xe,1],[xb,-1]]){const l=hypot(a-xm,R+.12),q4=[[a,y-.12,z1+.1],[a,y-.12,z0-.1],[xm,y+R,z0-.1],[xm,y+R,z1+.1]];if((a-xm)*1<0)q4.reverse(),q4.unshift(q4.pop());t.quad(0x767b7d,TILE,...((a-xm)>0?q4:[[a,y-.12,z0-.1],[a,y-.12,z1+.1],[xm,y+R,z1+.1],[xm,y+R,z0-.1]]),w+.2,l)}
  b.seed=sd;for(const [z,o] of [[z1,1],[z0,-1]]){const tri=[[x0,y,z],[x1,y,z],[xm,y+R*.93,z]];if(o<0)[tri[0],tri[1]]=[tri[1],tri[0]];b.quad(c,CONCRETE,...tri,null,x1-x0,R)}
  t.box(0x5a5e60,xm,y+R+.05,(z0+z1)/2,.26,.2,w+.3,PAINT);t.box(0x9aa0a2,xe,y-.10,(z0+z1)/2,.12,.12,w+.2,PAINT);b.quad(0x5b5046,CONCRETE,[min(xe,front),y-.13,z0-.1],[max(xe,front),y-.13,z0-.1],[max(xe,front),y-.13,z1+.1],[min(xe,front),y-.13,z1+.1],.6,w)
 }else{b.seed=sd;b.quad(0x84817b,ROOF,[x0,y0+top,z1],[x1,y0+top,z1],[x1,y0+top,z0],[x0,y0+top,z0]);rooftop(q,x0,x1,z0,z1,y0+top,false)}
 block(x0,x1,z0,z1,top)
 const U=e=>s<0?-e:e // along the lane: the same direction on both sides
 if(shop){for(let i=0,n=max(1,round(w/4.2));i<n;i++){const u=((i+.5)/n-.5)*w,[x,z]=place(f,u,.1);glow(x,Y+1.9,z,1.4,1.3,'#ffd9a4',.95);board(p.near,f,u,y0+4,min(3.7,w/n-.3),.16,shopOf(sd,floor(i/2)))}}
 else tavern(p,f,w,h0,wood)
 // Awning over the front, now and then in stripes.
 if(rnd()<.55){const a=pick([0x7e241f,0x23483f,0x2c3f63,0xd8d2c4,0x3b3634,0xb8862a]),d=span(.75,1.05),l=span(.5,.92)*w,u=span(-.5,.5)*(w-l),n=max(4,round(l/.42)),y=y0+(shop?3.4:3.0);jut(f,u,y-.2,l,.66,0,d);onWall(p.trim,f,u,y,0,part(k=>{k.seed=.9;for(let i=0;i<n;i++){const x=-l/2+i*l/n,e=x+l/n,v=i%2?0xe6e0d2:a;k.quad(rnd()<.0?a:v,PAINT,[x,-.32,d],[e,-.32,d],[e,.12,.02],[x,.12,.02],1,1);k.quad(v,PAINT,[x,-.52,d],[e,-.52,d],[e,-.32,d],[x,-.32,d],1,1)}for(const x of [-l/2,l/2])k.wire(0x55595b,[x,-.32,d],[x,-.32,.02],.014)}))}
 // The stack of signs at one edge of the house, others lower down.
 const edge=(rnd()<.5?-1:1)*(w/2-.35);let y=y0+span(3.7,4.3)
 while(y<y0+top+1.2&&rnd()<.93){const h=span(1.5,3.9);if(y+h>y0+top+2.6)break;if(rnd()<.76)upright(p.near,f,edge+span(-.15,.15),y+h/2,h,span(.18,.5),undefined,h*span(.23,.30));else{const i=floor(rnd()*6),k=span(.9,1.3);boxSign(p.near,f,edge,y+k/2,k,k,badgeUV(i),badgeTone[i]);y+=k+.12;continue}y+=h+span(.1,.4)}
 if(rnd()<.8){const i=floor(rnd()*6),k=span(.62,.95);boxSign(p.near,f,-edge*span(.55,1),y0+span(2.9,3.5),k,k*span(.7,1),badgeUV(i),badgeTone[i])}
 if(rnd()<.55){const h=span(1.4,2.6);upright(p.near,f,-edge*.9,y0+span(4.6,6)+h/2,h,.22)}
 if(rnd()<.35&&floors>1){const i=floor(rnd()*28);onWall(p.near,f,0,y0+h0+1.8,.16,signPanel(wideUV(i),min(w*.7,4.4),1));const [x,z]=place(f,0,.2);glow(x,y0+h0+1.8,z,2,.5,'#ffe2c0',.8)}
 // Air conditioners on brackets, meters, pipes and a bundle of cable.
 for(let i=0;i<floors*2;i++)if(rnd()<.55)onWall(p.near,f,span(-.42,.42)*w,y0+h0+floor(rnd()*floors)*3.5+.42,.3,part(k=>{k.box(0xc9c8c0,0,0,0,.80,.58,.32,LOUVRE);k.box(0x4c4f52,0,-.33,0,.7,.05,.42,PAINT)}))
 if(rnd()<.7)onWall(p.near,f,-edge+span(-.2,.2),y0+1.5,.09,part(k=>{k.seed=.5;k.box(0xb9bab4,0,0,0,.34,.44,.16,PAINT);k.box(0x2a2d30,0,.07,.085,.2,.13,.01,PAINT);k.box(0x9a9c98,.08,1.4,-.04,.05,2.4,.05,PAINT);k.box(0x9a9c98,-.08,-.8,-.04,.05,1.2,.05,PAINT)}))
 if(rnd()<.8)onWall(p.near,f,span(-.4,.4)*w,y0+h0+.35,.12,part(k=>{k.seed=.8;for(const o of [0,.05,.11])k.box(0x1a1c1d,0,-o,o*.4,w*.55,.022,.022,PAINT)}))
 // Street ends of the lane read from the avenue as well.
 for(const k of ends){const e=side(x0,x1,z0,z1,k);upright(p.near,e,(rnd()<.5?-1:1)*(e.w/2-.5),y0+6.6,3.8,.3);if(rnd()<.8)upright(p.near,e,(rnd()<.5?-1:1)*(e.w/2-1.6),y0+10,3.2,.3)}
 return {f,w,U}
}
// Ground floor of a small bar or eating house: a lit paper window with a lattice, a sliding door behind short
// curtains, timber below, lanterns by the door.
function tavern(p,f,w,h0,wood){
 const g=p.near,t=p.trim,way=rnd()<.5?-1:1,du=way*(w/2-1.35),ww=max(1.2,w-3.6),wu=-way*(w/2-ww/2-.45),shut=rnd()<.16
 onWall(t,f,0,y0,0,part(k=>{
  k.seed=.7;k.box(wood,0,.34,.05,w-.3,.68,.10,PAINT);k.box(wood,0,2.62,.06,w-.2,.16,.14,PAINT)
  if(shut){k.box(0xa9aca8,du,1.2,.06,1.9,2.4,.06,LOUVRE);return}
  // Door
  k.box(wood,du,1.14,.03,1.9,2.28,.08,PAINT);k.seed=.3;for(const e of [-1,1]){k.box(0x6a4522,du+e*.44,1.22,.075,.74,1.9,.01,LIGHT);for(let i=-1;i<2;i++)k.box(wood,du+e*.44+i*.2,1.22,.09,.028,1.9,.025,PAINT);for(const y of [.5,1.0,1.6])k.box(wood,du+e*.44,y,.09,.74,.028,.025,PAINT)}
  // Window
  if(w>4){k.box(wood,wu,1.62,.05,ww+.16,1.62,.09,PAINT);k.box(0x7c5228,wu,1.62,.10,ww,1.46,.01,LIGHT);const n=max(3,round(ww/.27));for(let i=0;i<=n;i++)k.box(wood,wu-ww/2+i*ww/n,1.62,.12,.032,1.46,.03,PAINT);for(const y of [1.35,1.9])k.box(wood,wu,y,.12,ww,.03,.03,PAINT)}
 }))
 if(shut)return
 if(rnd()<.34){const [vx,vz]=place(f,wu,.55);vents.push([vx,y0+span(.4,2.6),vz,span(.7,1.1),1,.62,.36]);onWall(g,f,wu,vents.at(-1)[1]-.1,.12,part(k=>{k.seed=.4;k.box(0x7d8284,0,0,0,.46,.46,.24,LOUVRE)}))}
 const c=pick([0x1d2f55,0x7d1d1b,0x23262a,0xc9a35a,0x2d4a3a]),[x,z]=place(f,du,.4);glow(x,Y+1.4,z,.8,1,'#ff9a45',.8);if(w>4){const [a,b]=place(f,wu,.2);glow(a,Y+1.75,b,ww/2,.75,'#ff9f4a',.75)}
 // Curtains in four pieces, hanging from a rod.
 onWall(g,f,du,y0+2.28,.24,part(k=>{k.seed=.9;k.wire(wood,[-1.0,0,0],[1.0,0,0],.018);for(let i=0;i<4;i++){const a=-.92+i*.465,h=.78+.02*(i%2);k.quad(c,PAINT,[a,-h,.03*(i%2?1:-1)],[a+.44,-h,.02],[a+.44,0,0],[a,0,0],1,1)}k.seed=.12;const uv=badgeUV(floor(rnd()*6));k.quad(0xffffff,CLOTH,[-.24,-.66,.045],[.24,-.66,.045],[.24,-.18,.03],[-.24,-.18,.03],uv[2],uv[3],uv[0],uv[1])}))
 const red=rnd()<.6;for(const e of rnd()<.6?[-1,1]:[way]){const s=span(1,1.35);onWall(g,f,du+e*1.18,y0+2.55,.36,part(k=>{lantern(k,0,0,0,red,s);k.wire(0x1a1c1d,[0,.03,0],[0,.2,-.36],.01)}));const [a,b]=place(f,du+e*1.18,.36);glow(a,y0+2.25,b,.3,.3*s,red?'#ff4a24':'#ffbf78',1.1)}
}
// Everything along the foot of a wall. Nothing reaches into the clear way.
function clutter(p,s,front,z0,z1){
 const g=p.trim;let z=z0+span(.3,1)
 while(z<z1-.5){
  const k=rnd(),kind=k<.17?'crates':k<.27?'boxes':k<.49?'plant':k<.56?'tree':k<.61?'cone':k<.68?'bin':k<.73?'kegs':k<.77?'stool':k<.86?'banner':k<.92?'menu':k<.96?'floor':'bike'
  const wall=front,lim=(a,e)=>{let m=9;for(let v=a;v<=e+.01;v+=.25)m=min(m,abs(wall-laneMiddle(v))-lane.half);return m}
  if(kind==='bike'){if(z+1.9>z1)break;const deep=lim(z,z+1.9);if(deep>.72){const sc=rnd()<.5;put(g,model(sc?'scooter':'bicycle',pick([0xc9322b,0x2b5a8c,0xe6e2d6,0x2a2d30,0x4f7d62])),wall-s*(sc?.38:.32),y0+.012,z+.95,(rnd()<.5?1:-1)*PI/2+span(-.05,.05));solid(wall-s*.36,y0,z+.95,.5,.95,1.6)}z+=2.2;continue}
  if(['banner','menu','floor'].includes(kind)){const deep=lim(z,z+.6);if(deep>.62){const m=part(kind==='banner'?q=>banner(q,floor(rnd()*5),rnd()):kind==='menu'?q=>menu(q,6+floor(rnd()*2)):q=>floorSign(q,floor(rnd()*tall.length)));
    put(kind==='banner'?p.near:g,m,wall-s*(kind==='banner'?.36:.42),y0+.012,z+.3,kind==='banner'?(s<0?0:PI):span(-.35,.35));solid(wall-s*.4,y0,z+.3,.4,1,.4);if(kind==='floor')glow(wall-s*.4,Y+.9,z+.3,.4,.6,'#ffe9c8',.8)}
   if(kind==='banner'&&rnd()<.55){put(p.near,part(q=>banner(q,floor(rnd()*5),rnd())),wall-s*.36,y0+.012,z+.95,s<0?0:PI);z+=.6}z+=.9;continue}
  const [d,l,h,make]=props[kind]();if(z+2*l>z1)break
  if(lim(z,z+2*l)>2*d+.02){const x=wall-s*(d+.04);put(g,part(make),x,y0+.012,z+l,s<0?PI/2:-PI/2);solid(x,y0,z+l,2*d,min(h,1.3),2*l)}
  z+=2*l+(rnd()<.35?span(.6,2.2):span(.04,.25))
 }
}
// Power pole of the lane: cross-arms over the way, a transformer, a lamp with orange light.
kit.lanepole=()=>part(k=>{
 k.seed=.5;drum(k,0x8f8d86,0,0,0,.165,10.8,10,CONCRETE,.115);for(const h of [10.3,9.5])k.box(0x55595b,.25,h,0,1.9,.09,.09,PAINT);for(const x of [-.6,-.15,.65,1.1])k.box(0xd8dad6,x,10.45,0,.08,.2,.08,PAINT);drum(k,0xa3a7a5,0,7.7,.42,.27,.95,12);drum(k,0xa3a7a5,0,7.7,-.42,.27,.95,12);k.box(0x55595b,0,7.6,0,.5,.08,1.3,PAINT)
 k.wire(0x6a6f71,[0,5.7,0],[1.35,6.05,0],.035);k.box(0x3a3e40,1.55,6.06,0,.62,.10,.22,PAINT);k.box(0xffa24a,1.55,6.0,0,.5,.03,.16,LIGHT);for(let i=0;i<9;i++)k.box(0xf0b400,0,.35+i*.22,0,.345,.10,.345,i%2?PAINT:CONCRETE)
 k.box(0xb9bab4,.02,3.2,.2,.3,.44,.16,PAINT)
})

export function alley(q,lot,{x0,x1,z0,z1,w},plant){
 const cx=lane.x,A=lane.wall,D=17,b=q.base,mid=(z0+z1)/2,neon=lot.j<3
 lot.gates=[[0,cx,z1,A+.2],[2,cx,z0,A+.2]]
 // Paving from kerb to kerb, a strip of stone with a grating along both walls.
 const n=26,a0=z0-4.36,a1=z1+4.36;for(let i=0;i<n;i++){const a=a0+(a1-a0)*i/n,e=a0+(a1-a0)*(i+1)/n,H=A+2.3;b.quad(0xffffff,BLOCKS,[cx-H,y0+.012,e],[cx+H,y0+.012,e],[cx+H,y0+.012,a],[cx-H,y0+.012,a])}
 // Small things are drawn from nearer than the houses.
 const p=batch(cx,mid,-60);p.nearReach=230
 for(let i=0;i<n;i++){const a=a0+4.4+(a1-a0-8.8)*i/n,e=a+(a1-a0-8.8)/n,m=(a+e)/2;for(const s of [-1,1])p.trim.box(0x6d6963,laneMiddle(m)+s*(lane.half+.02),y0+.014,m,.22,.012,e-a,STONE)}
 for(const s of [-1,1]){
  // The outer houses look onto the streets round the block.
  const [ox0,ox1]=s<0?[x0,x0+D]:[x1-D,x1],K=s<0?3:1;let z=z0
  while(z<z1-.1){let a=span(9,14);if(z1-z-a<8)a=z1-z;const ends=[...(z===z0?[2]:[]),...(z+a>z1-.1?[0]:[])];shophouse(q,ox0,ox1,z+.06,z+a-.06,floor(neon?span(5,11):span(4,8)),[K,...ends],neon);z+=a}
  // The houses of the lane, each a little further in or out than the next.
  z=z0;while(z<z1-.1){
   let a=span(4.6,7.6);if(z1-z-a<4.6)a=z1-z;let m=-9;for(let v=z;v<=z+a;v+=.5)m=max(m,s*(laneMiddle(v)-cx))
   const front=cx+s*(m+A),back=s<0?x0+D+.05:x1-D-.05;house(q,p,s,front,back,z+.04,z+a-.04,[...(z===z0?[2]:[]),...(z+a>z1-.1?[0]:[])]);clutter(p,s,front,z+.15,z+a-.15);z+=a
  }
 }
 // Poles on alternating sides, cables between them and across to the houses.
 let last=null;for(let i=0;i<4;i++){
  const z=z0+4+i*(z1-z0-8)/3,s=i%2?1:-1,x=laneMiddle(z)+s*(lane.half+.24);put(p.trim,model('lanepole'),x,y0,z,s<0?0:PI);solid(x,y0,z,.34,9,.34);glow(x-s*1.55,Y+6,z,.4,.1,'#ff9a3c',6,34)
  if(last)for(const [h,o,r] of [[10.5,-.4,.012],[10.5,.1,.012],[10.5,.6,.012],[9.6,0,.02],[7.4,.15,.03],[7.1,-.1,.026],[6.8,.05,.02]]){const c=t=>[last[0]+(x-last[0])*t+o,y0+h-1.3*t*(1-t),last[1]+(z-last[1])*t];for(let j=0;j<5;j++)p.near.wire(0x141617,c(j/5),c((j+1)/5),r)}
  for(let j=0;j<4;j++){const e=span(-6,6),t=[x-s*(lane.half+A+.2),y0+span(5.2,8.6),z+e];p.near.wire(0x141617,[x,y0+span(7,8.6),z],t,.011)}
  last=[x,z]
 }
 // Lanterns on lines across the way.
 for(let z=z0+7;z<z1-4;z+=span(7.5,10.5)){
  const m=laneMiddle(z),y=y0+span(5.3,5.8),red=rnd()<.45,k=5;p.near.seed=.3;let was=null
  for(let i=0;i<=12;i++){const t=i/12,c=[m+(t-.5)*2*A,y+.55-1.9*t*(1-t)*.9,z];if(was)p.near.wire(0x141617,was,c,.009);was=c}
  for(let i=0;i<k;i++){const t=(i+1)/(k+1),x=m+(t-.5)*2*A,h=y+.55-1.71*t*(1-t);lantern(p.near,x,h-.06,z,red,.9);glow(x,h-.35,z,.22,.2,red?'#ff4a24':'#ffbf78',i===0||i===k-1?1:0.6,1.4)}
 }
 // Gates at the two outer ends.
 for(const [z,r,on] of [[z0-2.2,PI,lot.j===1],[z1+2.2,0,lot.j===3]])if(on){
  const H=lane.half+.5;put(b,part(k=>{k.seed=.4;for(const e of [-1,1]){k.box(0x9c1a1c,e*H,2.9,0,.26,5.8,.26,PAINT);k.box(0x55524c,e*H,.2,0,.5,.4,.5,STONE)}k.box(0x9c1a1c,0,5.05,0,2*H+.9,.16,.2,PAINT);k.box(0x9c1a1c,0,6.72,0,2*H+1.5,.2,.5,PAINT);k.box(0x22262a,0,6.86,0,2*H+1.9,.1,.74,PAINT);k.box(0xffc46a,0,6.6,.0,2*H+1,.05,.36,LIGHT)}),cx,y0,z,0)
  for(const f of [0,PI]){put(p.near,signPanel(shopUV(f===r?10:11),6.1,1.39,.1),cx,y0+5.85,z+(f?-.12:.12),f)}
  for(const e of [-1,1]){solid(cx+e*H,y0,z,.4,5.8,.4);for(const o of [.5,1.15])lantern(p.near,cx+e*(H-o),y0+4.9,z,true,1.05)}glow(cx-2,Y+5.9,z,.5,.7,'#ffb060',1,3);glow(cx+2,Y+5.9,z,.5,.7,'#ffb060',1,3)
 }
 // The great screens over the scramble crossing stay where they were.
 if(lot.j===2){q.near.seed=.5;screenWall(b,side(x1-19,x1,z0,z0+19,2),0,Y+17,15,11);screenWall(b,side(x1-19,x1,z0,z0+19,1),0,Y+19,13,15)}
}
