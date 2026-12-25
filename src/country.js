// Lanes for everyday traffic on the country roads. The paved roads form a network: every road is a lane each way
// between two junctions, and short curves lead from each lane into the others. Where two curves meet, one car waits.
import {roadLines,height} from './land.js'
const {hypot,min,max,abs,sqrt,round,atan2,sin,cos}=Math,wrap=a=>atan2(sin(a),cos(a)),gap=(a,b)=>hypot(a.x-b.x,a.z-b.z)
// The quiet valley in the middle and the small streets of Valdoro stay free of through traffic.
const used=r=>r.paved&&!r.metro&&!r.highway&&!r.circuit&&!r.deck&&r.n>99&&![213,217,218,219,220].includes(r.n)&&gap(r.a[0],r.a.at(-1))>60&&length(r.a)>60
const length=a=>a.reduce((s,p,i)=>i?s+gap(p,a[i-1]):0,0)
// Evenly spaced points with x, z, y and the speed that suits the bend. The ends are met exactly.
function path(line,speed,want,soft){
 const total=length(line),n=max(2,round(total/want)),step=total/n,pts=new Float32Array((n+1)*4);let i=1,d=0
 for(let k=0;k<=n;k++){
  const s=k*step;while(i<line.length-1&&d+gap(line[i],line[i-1])<s){d+=gap(line[i],line[i-1]);i++}
  const a=line[i-1],b=line[i],f=min(1,(s-d)/(gap(a,b)||1)),x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f;pts.set([x,z,height(x,z),speed],k*4)
 }
 const at=(k,q)=>pts[min(n,max(0,k))*4+q]
 for(let k=1;k<n;k++){const bend=abs(wrap(atan2(at(k+1,1)-at(k,1),at(k+1,0)-at(k,0))-atan2(at(k,1)-at(k-1,1),at(k,0)-at(k-1,0))))/step;if(bend>1e-4)pts[k*4+3]=min(speed,max(3.5,sqrt(soft/bend)))}
 pts[3]=pts[7];pts[n*4+3]=pts[n*4-1]
 for(let k=n-1;k>=0;k--)pts[k*4+3]=min(pts[k*4+3],sqrt(at(k+1,3)**2+2*1.9*step))
 return {pts,n,step,length:total,speed,cars:[],open:true}
}
export function countryLanes(){
 const lines=roadLines.filter(used),nodes=[],cuts=new Map(lines.map(r=>[r,new Map()]))
 const nodeAt=p=>{let n=nodes.find(n=>gap(n,p)<9);if(!n)nodes.push(n={x:p.x,z:p.z,ways:[],holds:[]});return n}
 // Roads are cut where another one ends on them or crosses them.
 for(const r of lines){cuts.get(r).set(0,nodeAt(r.a[0]));cuts.get(r).set(r.a.length-1,nodeAt(r.a.at(-1)))}
 for(const r of lines)for(const q of lines)if(q!==r)for(const p of [r.a[0],r.a.at(-1)]){
  let best=9,at=-1;q.a.forEach((o,k)=>{const d=gap(o,p);if(d<best){best=d;at=k}})
  if(at>5&&at<q.a.length-6)cuts.get(q).set(at,nodeAt(p))
 }
 // Two roads can also cross in the middle of both.
 for(const [i,r] of lines.entries())for(const q of lines.slice(i+1)){
  let best=9,at=null;r.a.forEach((o,j)=>{if(j>5&&j<r.a.length-6)q.a.forEach((p,k)=>{if(k>5&&k<q.a.length-6){const d=gap(o,p);if(d<best){best=d;at=[j,k]}}})})
  if(at&&![...cuts.get(r).values()].some(n=>gap(n,r.a[at[0]])<40)){const n=nodeAt(r.a[at[0]]);cuts.get(r).set(at[0],n);cuts.get(q).set(at[1],n)}
 }
 let edges=[]
 for(const r of lines){const c=[...cuts.get(r)].sort((a,b)=>a[0]-b[0]);for(let i=1;i<c.length;i++){const a=r.a.slice(c[i-1][0],c[i][0]+1);if(c[i-1][1]!==c[i][1]&&length(a)>40)edges.push({a,from:c[i-1][1],to:c[i][1],half:r.half||4})}}
 // Dead ends have nowhere to go on to.
 for(let n=-1;n!==edges.length;){n=edges.length;edges=edges.filter(e=>[e.from,e.to].every(v=>edges.some(o=>o!==e&&(o.from===v||o.to===v))))}
 for(const e of edges){e.from.ways.push({e,end:0});e.to.ways.push({e,end:1})}
 // How far from the junction a road stands clear of all the others there.
 const clear=(e,end)=>{const line=end?[...e.a].reverse():e.a,node=end?e.to:e.from,rest=node.ways.filter(w=>w.e!==e).map(w=>w.e.a),most=length(e.a)*.36;let d=0
  for(let i=1;i<line.length;i++){d+=gap(line[i],line[i-1]);if(d>most)return most;if(d>9&&rest.every(a=>a.every(o=>gap(o,line[i])>10.5)))return d}return most}
 const lanes=[],trimmed=(line,a,b)=>{const total=length(line),out=[];let d=0;line.forEach((p,i)=>{if(i)d+=gap(p,line[i-1]);if(d>=a&&d<=total-b)out.push({p,i})});return out}
 for(const e of edges){
  const a=clear(e,0),b=clear(e,1)
  e.lanes=[0,1].map(back=>{
   const line=back?[...e.a].reverse():e.a,keep=trimmed(line,back?b:a,back?a:b),half=p=>p.half||e.half
   const l=path(keep.map(({p,i})=>{const u=line[max(0,i-2)],v=line[min(line.length-1,i+2)],k=gap(u,v)||1,o=half(p)<5?half(p)/2+.1:(half(p)-.3)/2;return {x:p.x+(v.z-u.z)/k*o,z:p.z-(v.x-u.x)/k*o}}),21,3,4.6)
   l.from=back?e.to:e.from;l.to=back?e.from:e.to;l.edge=e;l.exits=[];lanes.push(l);return l
  })
 }
 const tip=(l,end)=>{const p=l.pts,i=end?l.n*4:0,j=end?i-4:4,s=end?1:-1,d=hypot(p[i]-p[j],p[i+1]-p[j+1]);return {x:p[i],z:p[i+1],dx:(p[i]-p[j])/d*s,dz:(p[i+1]-p[j+1])/d*s}}
 for(const node of nodes){
  const ins=lanes.filter(l=>l.to===node),outs=lanes.filter(l=>l.from===node);node.turns=[]
  for(const l of ins){
   const a=tip(l,1),ways=outs.filter(o=>o.edge!==l.edge).map(o=>{const b=tip(o,0);return {o,b,c:a.dx*b.dx+a.dz*b.dz}}).sort((p,q)=>q.c-p.c)
   for(const {o,b,c} of ways.filter((w,i)=>!i||w.c>-.1)){
    const d=hypot(a.x-b.x,a.z-b.z),k=d*(c>.7?.36:.5),line=Array.from({length:41},(_,i)=>{const t=i/40,m=1-t,A=m*m*m,B=3*m*m*t,C=3*m*t*t,D=t*t*t;return {x:A*a.x+B*(a.x+a.dx*k)+C*(b.x-b.dx*k)+D*b.x,z:A*a.z+B*(a.z+a.dz*k)+C*(b.z-b.dz*k)+D*b.z}})
    const q=path(line,c>.8?19:12,1.5,3.4);q.node=node;q.into=o;q.from=l;q.odds=c>.8?1:.28;l.exits.push(q);node.turns.push(q)
   }
  }
  // No curve may cut across a lane that takes no part in it.
  const cuts_=q=>[...ins,...outs].some(l=>l!==q.from&&l!==q.into&&l.pts.some((x,i)=>i%4===0&&q.pts.some((y,j)=>j%4===0&&hypot(x-y,l.pts[i+1]-q.pts[j+1])<2.7)))
  for(const l of ins){const fine=l.exits.filter(q=>!cuts_(q));if(fine.length&&fine.length<l.exits.length){l.exits=fine;node.turns=node.turns.filter(q=>q.from!==l||fine.includes(q))}}
  // Curves that come within a car's width of each other cannot be used at the same time.
  // Cars wait far enough back, and count as gone only once they are clear of every other curve.
  const swept=(l,own)=>{let most=0;l.pts.forEach((x,i)=>{if(i%4)return;const s=i/4*l.step,to=l.to===node?l.length-s:s;if(to<45&&to>most&&node.turns.some(q=>!own(q)&&q.pts.some((y,j)=>j%4===0&&hypot(x-y,l.pts[i+1]-q.pts[j+1])<3.1)))most=to});return most}
  for(const l of ins)l.wait=swept(l,q=>q.from===l);for(const l of outs)l.free=swept(l,q=>q.into===l)
  // The first stretch of the road it leads into belongs to a curve as well.
  const course=q=>{const p=[];for(let i=0;i<=q.n;i++)p.push(q.pts[i*4],q.pts[i*4+1]);const l=q.into;for(let i=1;i<=l.n&&i*l.step<l.free+4;i++)p.push(l.pts[i*4],l.pts[i*4+1]);return p}
  for(const q of node.turns)q.course=course(q)
  for(const q of node.turns)q.foes=new Set(node.turns.filter(r=>{if(r===q||r.from===q.from)return false;const a=q.course,b=r.course;for(let i=0;i<a.length;i+=2)for(let j=0;j<b.length;j+=2)if(hypot(a[i]-b[j],a[i+1]-b[j+1])<3.1)return true;return false}))
 }
 return {roads:lanes,turns:nodes.flatMap(n=>n.turns||[])}
}
