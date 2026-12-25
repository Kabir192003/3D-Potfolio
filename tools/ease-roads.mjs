// Eases the country roads into wide, flowing bends and writes src/eased.json. The whole network
// moves together: junctions stay joined and neighbouring roads keep their distance.
import {writeFileSync} from 'node:fs'
import {CatmullRomCurve3,Vector3} from 'three'
import {lanes,coastHighway} from '../src/lanes.js'
import {tight} from '../src/widths.js'
const {hypot,min,max,abs,round}=Math
const STEP=11,ROUNDS=+process.argv[2]||2600
const defs=[]
const add=(points,loop=false)=>{const d={points:points.map(p=>[p[0],p[1],typeof p[2]==='number'?p[2]:null]),loop};defs.push(d);return d}
lanes((name,x,z,points)=>{const d=add(points);d.main=true;return d},add)
const high=add(coastHighway);high.paved=high.wide=true
defs.forEach((d,i)=>{d.pass=i===4;d.radius=d.wide?tight.highway:d.pass?tight.pass:d.paved?tight.road:tight.trail})
// Every control point is one node, however many roads run through it.
// The survey is drawn on a loose grid. A slow, uneven drift carries every road off it, less
// near the old valley, Valdoro, the mountain and the southern bay, which stay where they are.
const {sin,cos,sqrt}=Math,ease=(v,a,b)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
const drift=(x,z)=>{
 const u=.62*sin(x*.0031+z*.0047+1.3)+.5*sin(z*.0083-x*.0052+.4)+.33*sin(x*.0121+z*.0067+2.2)
 const v=.62*sin(z*.0036-x*.0044+2.7)+.5*sin(x*.0079+z*.0038+5.1)+.33*sin(z*.0113-x*.0091+.9)
 const valley=hypot(max(-120-x,x-300,0),max(-35-z,z-315,0)),keep=ease(valley,20,210)*ease(hypot(x-768,z+396),210,400)*ease(1040-z,20,240)*(x>330&&x<680&&z<300&&z>-60?0:ease(hypot(max(330-x,x-680,0),max(-60-z,z-300,0)),0,150))
 return [x+128*u*keep*min(ease(x,-1235,-1000),ease(-x,-1415,-1180)),z+118*v*keep*ease(z,-1905,-1480)]
}
// How open a road is: from as tight as allowed to five times that, changing slowly along the way.
const open=(x,z)=>{const n=.5+.5*sin(x*.0047+1.9*sin(z*.0029+.7))*cos(z*.0053-1.4*sin(x*.0037));return 1+4.2*ease(n,.38,.86)}
for(const d of defs)if(!d.pass)d.points=d.points.map(([x,z,y])=>[x,z,y,...drift(x,z)])
const nodes=[],byKey=new Map(),key=(x,z)=>round(x)+','+round(z)
const node=(x,z,y=null)=>{const n={x,z,y,x0:x,z0:z,used:0,pin:0,at:[]};nodes.push(n);return n}
for(const d of defs){
 const pts=d.points.map(([a,b,y,x=a,z=b])=>{const k=key(a,b);if(!byKey.has(k)){const n=node(x,z,y);n.raw=[a,b];byKey.set(k,n)}const n=byKey.get(k);n.y??=y;return n})
 const steep=d.points.some(p=>p[2]!=null),spline=new CatmullRomCurve3(pts.map((n,i)=>new Vector3(n.x,d.points[i][2]??0,n.z)),d.loop),m=pts.length,spans=d.loop?m:m-1
 d.high=steep;d.nodes=[]
 for(let i=0;i<spans;i++){
  d.nodes.push(pts[i]);let long=0,last=spline.getPoint(i/spans)
  const q=[];for(let k=1;k<=60;k++){const p=spline.getPoint((i+k/60)/spans);long+=p.distanceTo(last);q.push([p,long]);last=p}
  const n=max(1,round(long/STEP));for(let k=1;k<n;k++){const p=q.find(e=>e[1]>=long*k/n)[0];d.nodes.push(node(p.x,p.z,steep?p.y:null))}
 }
 if(!d.loop)d.nodes.push(pts[m-1])
 d.nodes.forEach((n,i)=>n.at.push([d,i]))
}
// Fixed places: the ways into the old valley, the streets of Valdoro and the feet of the bridges.
const PINS=[[172,1029,70],[464,1034,70],[-88,118,36],[44,4,32],[266,75,60],[104,296,30],[658,-399,14],[888,-335,14],[785,-239,14],[783,-554,14],[160,1040,10],[473,1040,10],[-272,1006,14],[724,990,14]]
for(const n of nodes)for(const [x,z,r] of PINS)if(hypot(n.x-x,n.z-z)<r)n.pin=1
// Roads that already cross without a junction may go on crossing there.
const crossings=[]
const seg=defs.flatMap((d,i)=>d.nodes.map((n,k)=>[n,d.nodes[k+1]||(d.loop?d.nodes[0]:null),i]).filter(s=>s[1]))
for(let i=0;i<seg.length;i++)for(let j=i+1;j<seg.length;j++){
 const [a,b]=seg[i],[c,d]=seg[j];if(a===c||a===d||b===c||b===d||abs(a.x-c.x)>30||abs(a.z-c.z)>30)continue
 const s=(p,q,r)=>(q.x-p.x)*(r.z-p.z)-(q.z-p.z)*(r.x-p.x);if(s(a,b,c)*s(a,b,d)<0&&s(c,d,a)*s(c,d,b)<0)crossings.push([a,c])
}
console.log('nodes',nodes.length,'crossings',crossings.length)
// Steps along the network from every node, so that roads near a junction do not push each other.
const links=new Map(nodes.map(n=>[n,new Set()]))
for(const [a,b] of seg){links.get(a).add(b);links.get(b).add(a)}
for(const [a,b] of crossings){links.get(a).add(b);links.get(b).add(a)}
const near=new Map(nodes.map(n=>{const seen=new Set([n]);let edge=[n];for(let k=0;k<7;k++){const next=[];for(const p of edge)for(const q of links.get(p))if(!seen.has(q)){seen.add(q);next.push(q)}edge=next}return [n,seen]}))
// Where two through roads touch, each of them may turn a little harder.
for(const d of defs)d.nodes.forEach((n,i)=>{if(n.at.filter(([e,k])=>e.loop||k>0&&k<e.nodes.length-1).length>1)for(let k=-2;k<=2;k++){const q=d.nodes[(i+k+d.nodes.length)%d.nodes.length];q.busy=true}})
// Roads that meet end to end bend as one.
const chains=[]
{
 const ends=defs.filter(d=>!d.pass).map(d=>({nodes:d.nodes,radius:d.radius,loop:false,main:d.main}))
 const angle=(a,b,c)=>((b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z))/(hypot(b.x-a.x,b.z-a.z)*hypot(c.x-b.x,c.z-b.z))
 for(;;){
  let best=null
  for(const p of ends)for(const q of ends){if(p===q||p.radius!==q.radius)continue
   for(const a of [p.nodes,[...p.nodes].reverse()])for(const b of [q.nodes,[...q.nodes].reverse()])if(a.at(-1)===b[0]&&a[0]!==b.at(-1)){const s=angle(a.at(-4)||a[0],b[0],b[3]||b.at(-1))+(p.main&&q.main?1:0);if(s>.35&&(!best||s>best.s))best={s,p,q,nodes:[...a,...b.slice(1)]}}}
  if(!best)break
  best.p.nodes=best.nodes;best.p.main&&=best.q.main;ends.splice(ends.indexOf(best.q),1)
 }
 chains.push(...ends,...defs.filter(d=>d.pass))
 console.log('through-roads',chains.map(c=>c.nodes.length*11).sort((a,b)=>b-a).slice(0,12).join(' '),'m')
}
for(const n of nodes)n.open=n.at[0][0].wide?1:open(n.x,n.z)
const move=(n,x,z)=>{if(!n.pin){n.x+=x;n.z+=z}}
const box={w:-1195,e:1375,n:-1905,s:1062}
for(let round_=0;round_<ROUNDS;round_++){
 const soft=round_<ROUNDS*.8
 for(const d of chains){
  const p=d.nodes,m=p.length
  // Two scales: neighbours keep a bend round, a longer reach opens hairpins.
  for(const reach of [1,2,3])for(let i=d.loop?0:reach;i<(d.loop?m:m-reach);i++){
   const a=p[(i-reach+m)%m],b=p[i],c=p[(i+reach)%m],mx=(a.x+c.x)/2-b.x,mz=(a.z+c.z)/2-b.z,s=hypot(mx,mz)
   const h=hypot(c.x-a.x,c.z-a.z)/2,arc=max(h,reach*STEP*(d.pass?.8:.45)),allowed=arc*arc/(2*d.radius*(d.pass?1:b.open*(b.busy?.6:1)))
   if(s>allowed){const k=.42*(s-allowed)/s;move(b,mx*k,mz*k);move(a,-mx*k*.5,-mz*k*.5);move(c,-mx*k*.5,-mz*k*.5)}
   // Points that crowd together would hide a kink.
   if(reach===1&&!d.pass){const dx=c.x-b.x,dz=c.z-b.z,l=hypot(dx,dz)||.1;if(l<STEP*.6){const k=.3*(STEP*.6-l)/l;move(c,dx*k,dz*k);move(b,-dx*k,-dz*k)}}
   if(reach===1&&b.at.length===1){const tx=c.x-a.x,tz=c.z-a.z,l=tx*tx+tz*tz||1,k=.25*(mx*tx+mz*tz)/l;move(b,tx*k,tz*k)}
  }
 }
 if(round_%2===0){
  const cells=new Map(),C=64,ck=(x,z)=>Math.floor(x/C)*1000+Math.floor(z/C)
  for(const n of nodes){const k=ck(n.x,n.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(n)}
  for(const n of nodes){const skip=near.get(n)
   for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(const q of cells.get(ck(n.x+u*C,n.z+v*C))||[]){
    if(q===n||skip.has(q))continue
    const dx=n.x-q.x,dz=n.z-q.z,l=hypot(dx,dz)||.1,wide=n.at[0][0].wide||q.at[0][0].wide,want=wide?62:n.at[0][0].pass&&q.at[0][0].pass?30:38
    if(l<want){const k=.2*(want-l)/l;// The highway hardly gives way.
     const m=n.at[0][0].wide?.15:q.at[0][0].wide?1.85:1;move(n,dx*k*m,dz*k*m);move(q,-dx*k*(2-m),-dz*k*(2-m))}
   }
  }
 }
 for(const n of nodes){
  if(n.pin)continue
  const hold=n.at[0][0].pass?.012:.0015;if(soft)move(n,(n.x0-n.x)*hold/n.open,(n.z0-n.z)*hold/n.open)
  n.x=min(box.e,max(box.w,n.x));n.z=min(box.s,max(box.n,n.z))
  // Stay out of the old valley.
  const w=n.x+136,e=316-n.x,a=n.z+51,s=331-n.z,m=min(w,e,a,s);if(m>0){if(m===w)n.x-=m*.2;else if(m===e)n.x+=m*.2;else if(m===a)n.z-=m*.2;else n.z+=m*.2}
 }
}
const cut=v=>round(v*10)/10,file=new URL('../src/eased.json',import.meta.url)
const country=defs.filter(d=>!d.wide),marks=[...byKey.values()].map(n=>[...n.raw,cut(n.x),cut(n.z)])
const save=point=>writeFileSync(file,JSON.stringify({marks,roads:country.map(d=>d.nodes.map(point)),highway:high.nodes.map(point)}))
save(n=>[cut(n.x),cut(n.z)])
// Heights. Survey the bare ground under every road, then let the road cut through crests and
// fill hollows until no slope is steeper than its kind allows.
const {relief,outside}=await import('../src/mainland.js')
const ground=(x,z)=>max(1.6,relief(x,z,0,30))
for(const n of nodes){n.bare=ground(n.x,n.z);n.want=n.at[0][0].pass&&n.y!=null?n.y:n.bare;n.fixed=!outside(n.x-26,n.z)||!outside(n.x+26,n.z)||!outside(n.x,n.z-26)||!outside(n.x,n.z+26)||hypot(n.x-768,n.z+396)<172||n.z>1004;n.h=n.fixed?n.bare:n.want}
high.nodes.forEach((n,i)=>{const m=high.nodes.length;if(i<3||i>m-4){n.fixed=true;n.h=i<3?11.16:11.13}})
const same=[]
for(const [a,b] of crossings){let best=null;for(const [d,i] of a.at)for(let k=-6;k<=6;k++){const p=d.nodes[i+k];if(p)for(const [e,j] of b.at)for(let l=-6;l<=6;l++){const q=e.nodes[j+l];if(!q||d===e)continue;const g=hypot(p.x-q.x,p.z-q.z);if(!best||g<best[0])best=[g,p,q]}}if(best)same.push(best.slice(1))}
for(let k=0;k<4000;k++){
 for(const c of chains){
  const p=c.nodes,max_=c.nodes[1].at[0][0],most=max_.wide?.05:max_.pass?.115:max_.paved?.08:.115
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],l=hypot(b.x-a.x,b.z-a.z),over=abs(b.h-a.h)-most*l
   if(over>0){const m=Math.sign(b.h-a.h)*over*.5;if(!a.fixed)a.h+=m*(b.fixed?2:1);if(!b.fixed)b.h-=m*(a.fixed?2:1)}
   // Crests and dips are rounded off.
   if(i<p.length-1&&!b.fixed)b.h+=(max_.pass?.04:.3)*((a.h+p[i+1].h)/2-b.h)
  }
 }
 for(const [a,b] of same){const w=a.fixed?1:b.fixed?0:a.at[0][0].wide?.85:b.at[0][0].wide?.15:.5,m=a.h*w+b.h*(1-w);if(!a.fixed)a.h=m;if(!b.fixed)b.h=m}
 if(k<3200)for(const n of nodes)if(!n.fixed)n.h=max(1.5,n.h+(n.want-n.h)*.012)
}
save(n=>[cut(n.x),cut(n.z),round(n.h*100)/100])
const far=marks.map(m=>hypot(m[0]-m[2],m[1]-m[3])).sort((a,b)=>a-b),dig=nodes.map(n=>abs(n.h-n.bare)).sort((a,b)=>a-b)
console.log('moved: half within',far[far.length>>1].toFixed(0),'m, furthest',far.at(-1).toFixed(0),'m; cut or filled: half within',dig[dig.length>>1].toFixed(1),'m, most',dig.at(-1).toFixed(1),'m')
