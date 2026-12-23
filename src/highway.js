// What stands along the Coast Highway: the barrier between the carriageways, guard rails
// where the ground falls away, lamps at the junctions, direction signs and bend markers.
import * as T from 'three'
import {solid,height,roadGap,WATER} from './land.js'
import {highway,HIGHWAY,outposts} from './mainland.js'
import {CONCRETE,PAINT,LIGHT,STEEL} from './metroface.js'
import {batch,put,part,drum} from './metrokit.js'
import {scene} from './art.js'

const {hypot,atan2,abs,min,max,floor,round,PI,sin,cos}=Math
export const highwayStats={length:0,rails:0,signs:0,lamps:0,openings:0}
export const JERSEY=.3
// Every four metres: position, heading and what stands there.
export const stations=[]
function plan(){
 if(stations.length)return stations
 let run=0,left=0
 for(let i=1;i<highway.length;i++){
  const a=highway[i-1],b=highway[i],len=hypot(b.x-a.x,b.z-a.z);if(len<1e-6)continue
  for(let d=left;d<len;d+=4){const f=d/len;stations.push({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,y:a.y+(b.y-a.y)*f,half:a.half+(b.half-a.half)*f,s:run+d})}
  left=(left-len)%4;if(left<0)left+=4;run+=len
 }
 highwayStats.length=run
 const n=stations.length,at=i=>stations[max(0,min(n-1,i))]
 stations.forEach((p,i)=>{
  const a=at(i-1),b=at(i+1),l=hypot(b.x-a.x,b.z-a.z)||1;p.tx=(b.x-a.x)/l;p.tz=(b.z-a.z)/l;p.nx=-p.tz;p.nz=p.tx;p.yaw=atan2(-p.tz,p.tx)
  const c=at(i-6),d=at(i+6),turn=atan2(d.z-p.z,d.x-p.x)-atan2(p.z-c.z,p.x-c.x);p.bend=atan2(sin(turn),cos(turn))/24
  // Other roads cross on the level. The barrier and the rails leave room to turn.
  p.open=roadGap(p.x,p.z,highway)<6||p.half<HIGHWAY-.1
  p.side=[-1,1].map(s=>{
   const e=p.half+.75,x=p.x+p.nx*s*e,z=p.z+p.nz*s*e,far=[5,9,14].map(k=>height(p.x+p.nx*s*(p.half+k),p.z+p.nz*s*(p.half+k)))
   return {x,z,free:roadGap(x,z,highway)>3.2,drop:p.y-min(...far),water:min(...far)<WATER+.6}
  })
 })
 // Rails cover a whole stretch, never a single post, and reach past both ends of a drop.
 for(const k of [0,1]){
  const want=stations.map(p=>p.side[k].drop>1.7||p.side[k].water||(k?p.bend<-.0052:p.bend>.0052)||p.half<HIGHWAY-.1)
  stations.forEach((p,i)=>{let on=false;for(let j=-5;j<=5;j++)on||=!!want[i+j];p.side[k].rail=on&&p.side[k].free})
 }
 return stations
}
// Runs of neighbouring stations where test holds, as [first,last] pairs.
function runs(test,least=3){
 const out=[];let from=-1
 for(let i=0;i<=stations.length;i++){const ok=i<stations.length&&test(stations[i]);if(ok&&from<0)from=i;if(!ok&&from>=0){if(i-from>=least)out.push([from,i-1]);from=-1}}
 return out
}
// Sweep a profile of [out, up] points along stations a and b, offset from the middle.
function sweep(g,c,type,profile,a,b,off,side){
 const at=(p,[o,u])=>[p.x+p.nx*(off+side*o),p.y+u+(p.sink||0),p.z+p.nz*(off+side*o)],len=hypot(b.x-a.x,b.z-a.z);let v=0
 for(let i=1;i<profile.length;i++){const p=profile[i-1],q=profile[i],h=hypot(q[0]-p[0],q[1]-p[1]);const f=[at(a,p),at(b,p),at(b,q),at(a,q)];if(side<0)f.reverse();g.quad(c,type,...f,len,h,a.s,v);v+=h}
}
const jersey=[[JERSEY,-.35],[JERSEY,.08],[.17,.34],[.10,.86],[-.10,.86],[-.17,.34],[-JERSEY,.08],[-JERSEY,-.35]]
const wave=[[.02,.44],[.075,.50],[.075,.545],[.015,.585],[.015,.62],[.075,.66],[.075,.705],[.02,.765]]
export function buildHighway(){
 plan();const n=stations.length,cells=[]
 const cell=i=>cells[floor(i/40)]??=(()=>{const p=stations[min(n-1,floor(i/40)*40+20)],q=batch(p.x,p.z,950);q.far=950;q.nearReach=420;return q})()
 // Median barrier.
 for(const [from,to] of runs(p=>!p.open)){
  highwayStats.openings++
  for(let i=from;i<to;i++){
   const g=cell(i).base,a=stations[i],b=stations[i+1];g.seed=.35+.3*((i*7%11)/11);sweep(g,0xb7b4ab,CONCRETE,jersey,a,b,0,1)
   if(i%3===0)put(cell(i).near,amber(),a.x,a.y+.9,a.z,a.yaw)
  }
  for(let i=from;i<to;i+=2){const a=stations[i],b=stations[min(to,i+2)],l=hypot(b.x-a.x,b.z-a.z);solid((a.x+b.x)/2,(a.y+b.y)/2-.3,(a.z+b.z)/2,l+.1,1.16,.42,atan2(-(b.z-a.z),b.x-a.x),atan2(b.y-a.y,l))}
  // Striped cushions guard both ends.
  for(const [i,way] of [[from,-1],[to,1]]){
   const p=stations[i],yaw=atan2(-p.tz*way,p.tx*way),cx=p.x+p.tx*way*1.1,cz=p.z+p.tz*way*1.1
   put(cell(i).base,cushion(),p.x,p.y,p.z,yaw);solid(cx,p.y-.2,cz,2.3,1.15,.9,yaw)
  }
 }
 // Guard rails: a folded steel beam on posts, turned down into the ground at both ends.
 for(const k of [0,1]){
  const s=k?1:-1
  for(const [from,to] of runs(p=>p.side[k].rail,5)){
   for(let i=from;i<to;i++){
    const g=cell(i).base,a=stations[i],b=stations[i+1],fall=j=>max(0,1-min(j-from,to-j)/2),A={...a,sink:-.62*fall(i)-.02},B={...b,sink:-.62*fall(i+1)-.02}
    // The beam faces the traffic.
    g.seed=.5;const off=s*(a.half+.75);sweep(g,0xb9bfc2,STEEL,wave,A,B,off,-s)
    if(fall(i)<1){const e=a.half+.83,x=a.x+a.nx*s*e,z=a.z+a.nz*s*e,y=height(x,z);put(g,post(),x,min(y-.55,a.y-.2)+A.sink,z,a.yaw)}
    if(i%3===0)put(cell(i).near,s>0?amber():white(),a.x+a.nx*s*(a.half+.68),a.y+.60,a.z+a.nz*s*(a.half+.68),a.yaw)
    highwayStats.rails+=4
   }
   for(let i=from;i<to;i+=2){const a=stations[i],b=stations[min(to,i+2)],e=s*(a.half+.8),x0=a.x+a.nx*e,z0=a.z+a.nz*e,f=s*(b.half+.8),x1=b.x+b.nx*f,z1=b.z+b.nz*f,l=hypot(x1-x0,z1-z0);solid((x0+x1)/2,(a.y+b.y)/2-.2,(z0+z1)/2,l+.1,.96,.22,atan2(-(z1-z0),x1-x0),atan2(b.y-a.y,l))}
  }
 }
 // Reflector posts where there is no rail, and arrow boards round the outside of tight bends.
 for(let i=0;i<n;i+=6)for(const k of [0,1]){
  const p=stations[i],q=p.side[k],s=k?1:-1;if(q.rail||!q.free||p.half<HIGHWAY-.1)continue
  const y=height(q.x,q.z);put(cell(i).near,marker(),q.x,y,q.z,p.yaw)
 }
 for(let i=2;i<n;i+=4){
  const p=stations[i];if(abs(p.bend)<.0062)continue
  const s=p.bend>0?-1:1,e=s*(p.half+1.7),x=p.x+p.nx*e,z=p.z+p.nz*e;if(!p.side[s>0?1:0].free||roadGap(x,z,highway)<2)continue
  const y=height(x,z),lift=max(0,p.y-y)
  for(const way of [1,-1])put(cell(i).base,arrow(p.bend*way>0?1:-1,lift),x,y,z,p.yaw+(way>0?0:PI))
  solid(x,y,z,.12,2+lift,.12)
 }
 // Lamps stand in the barrier for the last stretch before every junction and bridge.
 for(let i=4;i<n-4;i+=9){
  const p=stations[i];if(p.open||!(roadsNear(i)||p.s<330||p.s>highwayStats.length-330))continue
  put(cell(i).base,lampPost(),p.x,p.y+.82,p.z,p.yaw);highwayStats.lamps++
 }
 signs(cell)
}
// A paved road joins within 75 m of station i.
const joins=()=>joins.list??=(()=>{const out=[];stations.forEach((p,i)=>{const g=roadGap(p.x,p.z,highway,true);if(g<-2.5&&(!out.length||i-out.at(-1).i>14))out.push({i,g});else if(out.length&&i-out.at(-1).i<=14&&g<out.at(-1).g)out[out.length-1]={i,g}});return out})()
const roadsNear=i=>joins().some(j=>abs(j.i-i)<19)
const once=f=>{let v;return ()=>v??=part(f)}
// Local axes of every part: x runs along the road, z to the right.
const amber=once(k=>k.box(0xffb347,0,0,0,.10,.08,.05,LIGHT)),white=once(k=>k.box(0xf4f6f6,0,0,0,.10,.08,.05,LIGHT)),post=once(k=>{k.seed=.5;k.box(0x9aa1a4,0,.62,0,.13,1.24,.07,STEEL)})
const cushion=once(k=>{k.seed=.4;for(let i=0;i<5;i++)k.box(i%2?0x16181a:0xf0b400,.2+i*.42,.46-.03*i,0,.42,.98-.06*i,.92-.08*i,PAINT)})
const marker=once(k=>{k.seed=.5;k.box(0xe4e5e0,0,.47,0,.11,1.06,.12,PAINT);k.box(0x1b1e20,0,.84,0,.114,.20,.124,PAINT);k.box(0xff9a3c,.058,.84,0,.006,.13,.06,LIGHT);k.box(0xf2f5f5,-.058,.84,0,.006,.13,.06,LIGHT)})
const lampPost=once(k=>{
 k.seed=.5;drum(k,0x8d9497,0,0,0,.13,10.2,10,PAINT,.075)
 for(const s of [-1,1]){k.wire(0x8d9497,[0,9.9,0],[0,10.55,s*2.4],.05);k.box(0x5b6265,0,10.55,s*2.75,.30,.10,.86,PAINT);k.box(0xfff0d2,0,10.49,s*2.75,.22,.03,.70,LIGHT)}
})
// A yellow board with a black chevron, on a post as tall as the bank requires. It faces
// the traffic that comes along x and points to the right for turn = 1.
const boards=new Map()
function arrow(turn,lift){
 const id=turn+':'+round(lift*4);if(boards.has(id))return boards.get(id)
 const p=part(k=>{
  const y=1.65+round(lift*4)/4;k.seed=.4;k.box(0x8d9497,.06,y/2-.2,0,.07,y+.4,.07,STEEL);k.box(0xf2b705,0,y,0,.03,.92,.92,PAINT)
  for(const v of [-1,1])k.quad(0x141618,PAINT,...[[-.26,.40],[.02,.40],[.30,0],[.02,0]].map(([z,h])=>[-.022,y+h*v,z*turn]),.3,.4)
 })
 boards.set(id,p);return p
}
// Direction signs: one canvas holds every board, and one mesh draws them all.
function signs(cell){
 const list=[],n=stations.length,name=(x,z)=>{let best=null,d=1e9;for(const o of outposts){if(o.metro)continue;const e=hypot(o.x-x,o.z-z)*(o.village||o.city?.62:1);if(e<d){d=e;best=o}}return best?.name}
 const total=highwayStats.length
 joins().forEach((j,at)=>{
  const p=stations[j.i];if(p.s<150||p.s>total-150)return
  for(const way of [1,-1]){
   const i=j.i-way*32,q=stations[i];if(!q||q.half<HIGHWAY-.1||roadGap(q.x,q.z,highway)<6)continue
   // Seen from the driver: d straight ahead, r to the right. Traffic keeps left.
   const d=[q.tx*way,q.tz*way],r=[q.nx*way,q.nz*way],off=q.half+1.35
   if(roadGap(q.x-r[0]*off,q.z-r[1]*off,highway)<1.5)continue
   const ahead=way>0?total-p.s:p.s
   list.push({q,i,d,r,off,yaw:q.yaw+(way>0?0:PI),left:name(p.x-p.nx*way*150,p.z-p.nz*way*150),right:name(p.x+p.nx*way*150,p.z+p.nz*way*150),km:max(1,round(ahead/1000)+1)})
  }
 })
 const cols=4,rows=Math.ceil(list.length/cols)||1,canvas=document.createElement('canvas');canvas.width=2048;canvas.height=rows*320
 const c=canvas.getContext('2d'),pos=[],uv=[],nor=[],ix=[],W=6.4,H=4,LOW=5.3
 list.forEach((e,k)=>{
  if(c?.roundRect)board(c,k%cols*512,floor(k/cols)*320,e)
  const {q,i,d,r,off,yaw}=e,at=(x,y,z)=>[q.x+d[0]*x+r[0]*z,q.y+y,q.z+d[1]*x+r[1]*z],foot=at(.3,0,-off),drop=q.y-height(foot[0],foot[2])
  // A post on the verge carries the board over the slow lane.
  put(cell(i).base,part(k=>{
   k.seed=.5;drum(k,0x8d9497,.3,-drop-.4,-off,.21,LOW+H+.2+drop,12,PAINT,.17)
   for(const y of [1.1,2.9])k.box(0x8d9497,.3,LOW+y,-off+3.6,.13,.13,7.2,PAINT)
   k.box(0x565d60,.1,LOW+H/2,-off+4,.10,H,W,PAINT)
  }),q.x,q.y,q.z,yaw)
  solid(foot[0],q.y-drop-.3,foot[2],.42,8,.42)
  const first=pos.length/3
  for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){pos.push(...at(.03,LOW+b*H,-off+4+(a-.5)*W));nor.push(-d[0],0,-d[1]);uv.push((k%cols+a)/cols,1-(floor(k/cols)+1-b)/rows)}
  ix.push(first,first+1,first+2,first,first+2,first+3)
  highwayStats.signs++
 })
 if(!list.length)return
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeBoundingSphere()
 // Reflective sheeting catches the headlights, so it reads at night as well.
 const m=new T.Mesh(geo,new T.MeshStandardMaterial({map,roughness:.45,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.16,side:T.DoubleSide}));m.name='highway-signs';m.matrixAutoUpdate=false;m.userData.unfaded=true;scene.add(m)
}
function board(c,x,y,{left,right,km}){
 const face='"Avenir Next","Segoe UI",Roboto,Arial,sans-serif'
 c.fillStyle='#0c5b3f';c.fillRect(x,y,512,320);c.strokeStyle='#f4fbf6';c.lineWidth=6;c.beginPath();c.roundRect(x+10,y+10,492,300,18);c.stroke()
 c.fillStyle='#f4fbf6';c.textBaseline='middle'
 const row=(text,cy,arrow,size=52)=>{
  c.save();c.translate(arrow==='right'?x+456:x+56,cy);c.rotate(arrow==='up'?0:arrow==='left'?-PI/2:PI/2);c.beginPath();c.moveTo(0,-26);c.lineTo(22,0);c.lineTo(8,0);c.lineTo(8,28);c.lineTo(-8,28);c.lineTo(-8,0);c.lineTo(-22,0);c.fill();c.restore()
  c.textAlign=arrow==='right'?'right':'left';c.font=`700 ${size}px ${face}`;c.fillText(text,arrow==='right'?x+412:x+100,cy+2,arrow==='up'?290:330)
 }
 row('Hoshimi City',y+66,'up');c.textAlign='right';c.font=`600 40px ${face}`;c.fillText(km+' km',x+484,y+68,96)
 c.fillRect(x+28,y+112,456,4)
 row(left||'Valdoro',y+164,'left');row(right||'Valdoro',y+248,'right')
}
