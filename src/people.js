// People on the pavements of Hoshimi City and in Akari Lane. Everybody belongs to a stretch of pavement and walks it
// up and down, waits a moment at the end and turns; where they are follows from the clock alone, so nobody has to be
// kept in mind while the player is elsewhere. Close to a car they step aside. The walk itself is done on the
// graphics card: every corner of the figure knows which limb it belongs to.
import * as T from 'three'
import {scene} from './art.js'
import {solids} from './land.js'
import {metro,lots,lane,laneMiddle,WALK} from './metromap.js'
import {Y,KERB} from './metrokit.js'
import {moving} from './districts.js'
import {peopleMaterial} from './metroface.js'

const {abs,min,max,floor,round,hypot,PI,sin,cos,atan2}=Math,y0=Y+KERB
const TOP=0,LOW=.25,SKIN=.5,HAIR=.75,DARK=1
// ---- the figure ---------------------------------------------------------------
// Rings of points round a limb, each [height, width, depth, forward, sideways]. joint: 0 body, 1 and 2 legs, 3 and 4 arms.
function figure(coat,n){
 const pos=[],norm=[],tone=[],shade=[],limb=[],ix=[]
 const skin=(rings,joint,colour,closed=true,face=null)=>{
  const first=pos.length/3
  rings.forEach(([y,w,d,f=0,s=0],i)=>{
   const a=rings[max(0,i-1)],b=rings[min(rings.length-1,i+1)],dy=b[0]-a[0]||1e-3,slope=-((b[1]+b[2])-(a[1]+a[2]))/2/dy
   for(let j=0;j<n;j++){const q=j/n*2*PI,c=cos(q),z=sin(q),l=hypot(c/d,z/w)*min(w,d),nx=c/d*min(w,d)/l,nz=z/w*min(w,d)/l,m=hypot(1,slope);pos.push(f+d*c,y,s+w*z);norm.push(nx/m,slope/m*(dy>0?1:1),nz/m);tone.push(typeof colour==='function'?colour(y,c,z):colour);shade.push(face?face(y,c,z):1);limb.push(joint)}
  })
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){const a=first+(i-1)*n+j,b=first+(i-1)*n+(j+1)%n,c=a+n,d=b+n,up=rings[i][0]>rings[i-1][0];up?ix.push(a,c,b,b,c,d):ix.push(a,b,c,b,d,c)}
  if(closed)for(const [i,s] of [[0,-1],[rings.length-1,1]]){const [y,w,d,f=0,o=0]=rings[i],e=pos.length/3,up=(rings.at(-1)[0]>rings[0][0]?1:-1)*s;pos.push(f,y,o);norm.push(0,up,0);tone.push(typeof colour==='function'?colour(y,0,0):colour);shade.push(1);limb.push(joint);const r=first+i*n;for(let j=0;j<n;j++)up>0?ix.push(e,r+(j+1)%n,r+j):ix.push(e,r+j,r+(j+1)%n)}
 }
 for(const s of [-1,1]){
  // Leg with knee and calf, then the shoe.
  skin([[.90,.085,.095,0,s*.075],[.70,.078,.088,.005,s*.08],[.50,.058,.066,.012,s*.083],[.34,.056,.064,-.012,s*.085],[.10,.042,.048,-.01,s*.086]],s<0?1:2,coat?(y=>y<.56?SKIN:LOW):LOW)
  skin([[.12,.040,.058,-.005,s*.088],[.055,.046,.125,.045,s*.09],[0,.048,.135,.05,s*.09]],s<0?1:2,DARK)
  // Arm: sleeve and hand.
  skin([[1.39,.055,.060,0,s*.175],[1.30,.055,.062,0,s*.215],[1.10,.046,.052,-.012,s*.235],[.92,.040,.044,.012,s*.24],[.86,.036,.038,.022,s*.24]],s<0?3:4,TOP)
  skin([[.87,.026,.032,.024,s*.24],[.80,.030,.038,.032,s*.238],[.725,.016,.028,.038,s*.234]],s<0?3:4,SKIN)
 }
 // Trunk: a short jacket over trousers, or a long coat.
 if(coat)skin([[.52,.215,.175],[.62,.205,.165],[.86,.175,.130],[1.02,.150,.112],[1.20,.178,.122],[1.34,.195,.112],[1.42,.150,.090],[1.465,.066,.062]],0,TOP)
 else{skin([[.80,.150,.115],[.88,.158,.120],[.98,.150,.112]],0,LOW);skin([[.86,.168,.128],[1.0,.160,.122],[1.18,.186,.130],[1.34,.205,.116],[1.42,.158,.094],[1.475,.070,.068]],0,TOP)}
 // Neck, head, and hair: a cap, or falling to the shoulders.
 skin([[1.44,.050,.052,.004],[1.53,.048,.050,.012]],0,SKIN)
 skin([[1.505,.030,.036,.040],[1.535,.056,.064,.030],[1.585,.070,.086,.022],[1.64,.074,.092,.014],[1.69,.070,.086,.008],[1.735,.048,.060,.002],[1.75,.012,.016,0]],0,SKIN,true,(y,c,z)=>c<.5?1:y===1.64&&abs(z)>.3?.52:y===1.585&&abs(z)<.2?1.12:y===1.535&&abs(z)<.2?.62:1)
 if(coat)skin([[1.36,.080,.036,-.075],[1.46,.088,.052,-.062],[1.56,.084,.082,-.028],[1.64,.086,.098,-.010],[1.70,.080,.096,-.002],[1.750,.056,.070,-.004],[1.772,.014,.018,-.004]],0,HAIR)
 else skin([[1.545,.060,.050,-.046],[1.60,.080,.078,-.026],[1.66,.082,.096,-.008],[1.71,.076,.092,-.001],[1.752,.054,.068,-.002],[1.772,.014,.018,-.002]],0,HAIR)
 // A shoulder bag or a rucksack.
 if(coat)skin([[1.02,.030,.105,0,.262],[.90,.045,.130,0,.268],[.76,.045,.125,0,.268]],0,DARK);else if(n>6)skin([[.98,.120,.050,-.165],[1.06,.135,.072,-.175],[1.28,.130,.070,-.172],[1.38,.095,.040,-.15]],0,DARK)
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 g.setAttribute('color',new T.Float32BufferAttribute(tone.flatMap((t,i)=>[t,shade[i],0]),3));g.setAttribute('limb',new T.Float32BufferAttribute(limb,1));g.setIndex(ix);return g
}
const cloth=[0x17191d,0x22262d,0x2c3442,0x8d8a82,0xb9ad98,0x6a2b2b,0x33473d,0x51422f,0xd2cfc6,0x7a828a,0x9a5a34,0x1d3a5c],trousers=[0x14161a,0x20262f,0x2b3a52,0x4b463e,0x7d7566,0x1a1c20]
const CAP=[70,150] // near and far, for each of the two figures
const crowd=[]
// ---- where they walk ------------------------------------------------------------
const cells=new Map(),key=(x,z)=>floor(x/6)*4096+floor(z/6)
function survey(){
 for(const s of solids){if(abs(s.x-metro.x)>620||abs(s.z-metro.z-metro.cv)>metro.halfV+21||s.y>Y+1.6||s.y+s.h<Y+.45)continue
  const R=hypot(s.w,s.d)/2+.4;for(let i=floor((s.x-R)/6);i<=floor((s.x+R)/6);i++)for(let j=floor((s.z-R)/6);j<=floor((s.z+R)/6);j++){const k=i*4096+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s)}}
}
const blocked=(x,z,pad=.34)=>(cells.get(key(x,z))||[]).some(s=>{const c=cos(s.r||0),n=sin(s.r||0),dx=x-s.x,dz=z-s.z;return abs(dx*c-dz*n)<s.w/2+pad&&abs(dx*n+dz*c)<s.d/2+pad})
let seed=7717;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296,span=(a,b)=>a+(b-a)*rnd(),pick=a=>a[floor(rnd()*a.length)]
function person(a,b,still){
 const len=hypot(b[0]-a[0],b[1]-a[1]),v=span(1.05,1.55),wait=span(1.5,9),coat=rnd()<.48,c=new T.Color().setHex(pick(cloth)),d=new T.Color().setHex(coat&&rnd()<.6?0x15161a:pick(trousers))
 return {a,b,len,v,wait,coat,off:span(-.42,.42),t0:span(0,400),tall:coat?span(.90,.99):span(.96,1.07),wide:span(.94,1.10),top:[c.r,c.g,c.b],low:[d.r,d.g,d.b],skin:rnd(),hair:rnd(),still,yaw:still?still:0,side:0,px:0,pz:0}
}
// The free runs along a line, tested every metre.
function runs(p,q,least,make){
 const l=hypot(q[0]-p[0],q[1]-p[1]),at=s=>[p[0]+(q[0]-p[0])*s/l,p[1]+(q[1]-p[1])*s/l];let from=null
 for(let s=0;s<=l+1;s++){const free=s<=l&&!blocked(...at(s));if(free)from??=s;else if(from!==null){if(s-1-from>=least)make(at(from),at(s-1),s-1-from);from=null}}
}
// The car you drive, set every picture: heading, speed, half its length and half its width.
export const driven={x:0,z:0,yaw:0,v:0,l:2.4,w:1}
// How far the nose or tail of the car reaches over the kerb of this person's pavement, now or in a third of a second.
// Negative while the car stays on the road.
const KERBSIDE=WALK-.45
function mounted(p,x,z){
 const [nx,nz]=p.out,c=cos(driven.yaw),s=sin(driven.yaw),along=c*nx-s*nz,across=s*nx+c*nz
 const out=(driven.x-x)*nx+(driven.z-z)*nz+p.edge,reach=abs(along)*driven.l+abs(across)*driven.w
 return WALK-(out-reach+min(0,along*driven.v)*.35)
}
// People keep clear of the whole car, not of its middle: whoever it really comes towards steps to the side
// in time, faster the closer it is, and nobody ever stands inside its outline. A car that keeps to the road
// leaves them walking on, and nobody steps off the kerb into the traffic.
export function clear(p,x,z,dt){
 const pos=driven
 const c=cos(driven.yaw),s=sin(driven.yaw),rx=x-pos.x,rz=z-pos.z,ahead=driven.v<-.5?-1:1,speed=abs(driven.v)
 let u=((rx+p.px)*c-(rz+p.pz)*s)*ahead,w=(rx+p.px)*s+(rz+p.pz)*c
 const front=driven.l+1.2+min(20,speed*.85),wide=driven.w+.8
 if(u<front&&u>-driven.l-1&&abs(w)<wide+(p.side?.6:.3)&&(!p.out||mounted(p,x,z)>-.2)){
  // The nearer side, unless a wall stands there.
  if(!p.side){p.side=w<0?-1:1;const at=k=>{const X=pos.x+c*u*ahead+s*k*wide,Z=pos.z-s*u*ahead+c*k*wide;return blocked(X,Z,.2)||!!p.out&&(X-x)*p.out[0]+(Z-z)*p.out[1]+p.edge>KERBSIDE};if(at(p.side)&&!at(-p.side))p.side*=-1}
  const near=min(1,(front-u)/2.2),short=wide*near-w*p.side
  if(short>0){const go=min(short,(1.6+4.4*min(1,speed/8))*dt)*p.side;p.px+=s*go;p.pz+=c*go;w+=go}
  if(p.out){const over=p.px*p.out[0]+p.pz*p.out[1]+p.edge-KERBSIDE;if(over>0){p.px-=p.out[0]*over;p.pz-=p.out[1]*over;w=(x+p.px-pos.x)*s+(z+p.pz-pos.z)*c}}
  if(u<driven.l+.3&&u>-driven.l-.3&&abs(w)<driven.w+.3){const go=p.side*(driven.w+.3)-w;p.px+=s*go;p.pz+=c*go}
  return true
 }
 p.side=0;const r=Math.exp(-1.1*dt);p.px*=r;p.pz*=r
 return hypot(p.px,p.pz)>.15
}
export const streets={none:false}
export function populate(busy){
 survey();const blocks=[]
 for(const [n,lot] of lots.entries()){
  const list=[],x0=metro.x+lot.u0,x1=metro.x+lot.u1,z0=metro.z+lot.v0,z1=metro.z+lot.v1,most=busy(lot)
  if(most)for(const row of [1.15,2.35])for(const [p,q,out] of [[[x0-1,z1+row],[x1+1,z1+row],[0,1]],[[x0-1,z0-row],[x1+1,z0-row],[0,-1]],[[x1+row,z0-1],[x1+row,z1+1],[1,0]],[[x0-row,z0-1],[x0-row,z1+1],[-1,0]]])runs(p,q,9,(a,b,l)=>{for(let i=round(l/62*most*span(.7,1.3));i>0;i--){const one=person(a,b);one.out=out;const h=atan2(a[1]-b[1],b[0]-a[0]);one.edge=row+one.off*(sin(h)*out[0]+cos(h)*out[1]);list.push(one)}})
  if(list.length)blocks.push({x:(x0+x1)/2,z:(z0+z1)/2,R:hypot(x1-x0,z1-z0)/2+WALK,list})
 }
 // Along both sides of the lane, and a few who stand in front of a door.
 for(let j=0;j<3;j++){
  const list=[],z0=metro.z+[-78.9,14,99.1][j],z1=metro.z+[-14,78.9,167.9][j]
  for(const s of [-1,1])for(let k=0;k<6;k++){const a=span(z0+2,z1-16),b=min(z1-1,a+span(12,30));if(a<b-6){const p=person([lane.x,a],[lane.x,b]);p.lane=s*span(2.35,2.72);list.push(p)}}
  for(let k=0;k<11;k++){const z=span(z0+3,z1-3),s=rnd()<.5?-1:1,x=laneMiddle(z)+s*span(2.7,2.95);if(!blocked(x,z,.2)){list.push(person([x,z],[x,z],span(-PI,PI)));if(rnd()<.7&&!blocked(x,z+.75,.2)){const o=list.at(-1);o.still=-PI/2+.2;list.push(person([x,z+.75],[x,z+.75],PI/2+span(-.3,.3)))}}}
  blocks.push({x:lane.x,z:(z0+z1)/2,R:36,list})
 }
 const mat=peopleMaterial();if(!mat)return
 for(const coat of [false,true])for(const [far,n] of [[0,12],[1,6]]){
  const g=figure(coat,n),cap=CAP[far],data=[['top',3],['low',3],['gait',4]].map(([k,w])=>{const a=new T.InstancedBufferAttribute(new Float32Array(cap*w),w);a.setUsage(T.DynamicDrawUsage);g.setAttribute(k,a);return a}),m=new T.InstancedMesh(g,mat,cap)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.frustumCulled=false;m.receiveShadow=true;m.castShadow=!far;m.userData.unfaded=true;scene.add(m);crowd.push({m,data,cap,n:0})
 }
 const M=new T.Matrix4(),Q=new T.Quaternion(),up=new T.Vector3(0,1,0),P=new T.Vector3(),S=new T.Vector3();let before=0
 // People can be switched off in the settings.
 moving.push({x:metro.x,z:metro.z+metro.cv,reach:900,step(time,pos){
  if(!pos)return;const dt=min(.1,max(0,time-before));before=time;for(const c of crowd)c.n=0
  if(!streets.none)for(const b of blocks){
   if(hypot(b.x-pos.x,b.z-pos.z)>b.R+130)continue
   for(const p of b.list){
    let x,z,yaw,walk=1
    if(p.still){x=p.a[0];z=p.a[1];yaw=p.still+.25*sin(time*.23+p.t0);walk=0}
    else{
     const leg=p.len/p.v,cycle=2*(leg+p.wait),t=((time+p.t0)%cycle+cycle)%cycle,back=t>leg+p.wait,u=back?t-leg-p.wait:t,k=min(1,u/leg),f=back?1-k:k
     x=p.a[0]+(p.b[0]-p.a[0])*f;z=p.a[1]+(p.b[1]-p.a[1])*f;const ahead=atan2(-(p.b[1]-p.a[1]),p.b[0]-p.a[0]);walk=u>=leg?0:min(1,min(u,leg-u)*2.2+.02)
     // Turning round on the spot while waiting.
     yaw=ahead+(back?PI:0);if(u>leg){const w=min(1,max(0,(u-leg-p.wait+1.1)/1.0));yaw+=PI*w*w*(3-2*w)}
     const sx=sin(ahead),sz=cos(ahead);if(p.lane)x=laneMiddle(z)+p.lane;else{x+=sx*p.off;z+=sz*p.off}
    }
    const dx=x+p.px-pos.x,dz=z+p.pz-pos.z,d=hypot(dx,dz);if(d>130)continue
    if((hypot(x-driven.x,z-driven.z)<30||p.px||p.pz)&&clear(p,x,z,dt))walk=1
    const c=crowd[(p.coat?2:0)+(d>34?1:0)],i=c.n;if(i>=c.cap)continue;c.n++
    P.set(x+p.px,y0+.012,z+p.pz);Q.setFromAxisAngle(up,yaw);S.set(p.wide*p.tall,p.tall,p.wide*p.tall);c.m.setMatrixAt(i,M.compose(P,Q,S))
    c.data[0].setXYZ(i,...p.top);c.data[1].setXYZ(i,...p.low);c.data[2].setXYZW(i,(time+p.t0)*p.v*4.35/p.tall,walk,p.skin,p.hair)
   }
  }
  for(const c of crowd){c.m.count=c.n;c.m.visible=c.n>0;if(c.n){c.m.instanceMatrix.needsUpdate=true;for(const a of c.data)a.needsUpdate=true}}
 }})
 return blocks.reduce((n,b)=>n+b.list.length,0)
}
