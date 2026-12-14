// Open world: bigger land around the island (same meadow, forest and ochre-dirt style), a generated
// network of dirt trails, and ground patches (mud, gravel, sand, rock, clay, scrub) with their own grip.
// Self-contained maths so land.js can build the terrain and the road index from it without import cycles.
import * as T from 'three'
const {sin,cos,hypot,abs,min,max,PI,sqrt,floor,atan2}=Math
const sm=(x,a,b)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// Four lands that merge with the island's coasts. Lakes keep the shoreline interesting.
export const lands=[
 {id:'moor',cx:-215,cz:95,rx:128,rz:108,hill:1,lakes:[[-190,60,22,14],[-250,140,28,16],[-150,150,16,12]]},
 {id:'north',cx:62,cz:-70,rx:152,rz:86,hill:.8,lakes:[[20,-95,24,15],[110,-70,20,13]]},
 {id:'east',cx:405,cz:118,rx:132,rz:122,hill:1.7,lakes:[[360,60,20,14],[430,170,26,16]]},
 {id:'low',cx:150,cz:402,rx:172,rz:98,hill:.7,lakes:[[90,420,30,18],[220,380,24,15],[160,450,26,14]]}
]
export const bounds={minX:-350,maxX:545,minZ:-165,maxZ:505}
const noise=(x,z)=>sin(x*.071+z*.043)*.5+sin(z*.113-x*.057+1.7)*.3+sin((x+z)*.031)*.2
const rough=(x,z)=>sin(x*.31+z*.17)*.5+sin(z*.43-x*.29)*.5
function oval(x,z,a,b,w,h){return (hypot((x-a)/w,(z-b)/h)-1)*min(w,h)}
function edgeOf(l,x,z){
 const q=hypot((x-l.cx)/l.rx,(z-l.cz)/l.rz)
 let e=(1-q)*min(l.rx,l.rz)+6*sin(x*.05+z*.031)+4*sin(z*.09-x*.07)+2.5*sin(x*.17+z*.2)
 for(const [a,b,w,h] of l.lakes)e=min(e,oval(x,z,a,b,w,h)+.6*sin(x*.4+z*.3))
 return e
}
// Positive on the new land, negative in the sea (roughly metres from the coast).
export function landEdge(x,z){
 let best=-999
 for(const l of lands){
 if(abs(x-l.cx)>l.rx+80||abs(z-l.cz)>l.rz+80)continue
 const e=edgeOf(l,x,z);if(e>best)best=e
 }
 return best
}
function landAt(x,z){
 let best=null,be=-999
 for(const l of lands){
 if(abs(x-l.cx)>l.rx+80||abs(z-l.cz)>l.rz+80)continue
 const e=edgeOf(l,x,z);if(e>be){be=e;best=l}
 }
 return best&&be>-24?{l:best,e:be}:null
}
// Height of the new land. `s` is the island shore value there (negative where the island is sea).
export function landHeight(x,z,s){
 const w=landAt(x,z);if(!w)return null
 const {l,e}=w
 if(e<0)return -4.5*sm(-e,0,12)
 const hills=sin(x*.031)*cos(z*.027)+.5*sin((x+z)*.017+1)+.6*sin(x*.052-z*.041)
 const ridge=1-abs(sin(x*.019+z*.012+sin(z*.03)*1.2))
 const relief=2.6+l.hill*(3.2*hills+4.6*ridge**1.6)+1.4*noise(x,z)
 return max(1.5,relief)*sm(e,0,14)*sm(-s,0,18)+.12*sm(e,0,3)
}
// ---- ground patches ------------------------------------------------------------------
const PATCH_KINDS=['mud','mud','gravel','gravel','sand','rocks','rocks','clay','clay','scrub','slush']
const TINT={slush:0x3a2a22,mud:0x45281a,gravel:0xa89a88,sand:0xf0cf94,rocks:0x7d7168,clay:0xb5582f,scrub:0x77793a}
export let patches=[]
const cells=new Map(),ck=(x,z)=>floor(x/24)*1000+floor(z/24)
export function setPatches(list){
 patches=list;cells.clear()
 for(const p of list){
 const r=max(p.rx,p.rz)*1.3
 for(let x=p.x-r;x<=p.x+r+24;x+=24)for(let z=p.z-r;z<=p.z+r+24;z+=24){
 const k=ck(x,z);if(!cells.has(k))cells.set(k,[]);const a=cells.get(k);if(!a.includes(p))a.push(p)
 }
 }
}
function weight(p,x,z){
 const dx=x-p.x,dz=z-p.z,c=cos(p.yaw),s=sin(p.yaw),u=(dx*c+dz*s)/p.rx,v=(-dx*s+dz*c)/p.rz
 const a=atan2(v,u),wob=1+.22*sin(a*3+p.seed)+.12*sin(a*5-p.seed*1.7)
 return 1-hypot(u,v)/wob
}
export function patchWeight(x,z){
 const list=cells.get(ck(x,z));let best=0,bp=null
 if(list)for(const p of list){const w=weight(p,x,z);if(w>best){best=w;bp=p}}
 return {w:bp?sm(best,0,.32):0,kind:bp?.kind||null,p:bp}
}
export function patchColor(x,z,out){
 const {w,kind}=patchWeight(x,z);if(!w)return
 const tint=new T.Color(TINT[kind]);tint.multiplyScalar(.92+.16*noise(x*1.3,z*1.3)+.05*sin(x*.8+z*.5))
 out.lerp(tint,w*.92)
}
// Rocky patches are lumpy, mud is rutted, sand rolls.
export function patchBump(x,z){
 const {w,kind}=patchWeight(x,z);if(!w)return 0
 if(kind==='rocks')return w*(.11*rough(x*.9,z*.9)+.06)
 if(kind==='sand')return w*.22*sin(x*.35+z*.27)
 if(kind==='mud')return -w*(.1+.06*sin(x*.9)*sin(z*.4))
 if(kind==='scrub')return w*.07*rough(x*1.5,z*1.5)
 if(kind==='slush')return -w*(.16+.05*sin(x*.7+z*.5))
 return 0
}
export function generatePatches(ok,count=130){
 let seed=7741
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const list=[]
 for(let tries=0;tries<count*60&&list.length<count;tries++){
 const x=bounds.minX+rnd()*(bounds.maxX-bounds.minX),z=bounds.minZ+rnd()*(bounds.maxZ-bounds.minZ)
 if(!ok(x,z))continue
 const rx=9+rnd()*18,rz=rx*(.5+rnd()*.6)
 if(list.some(p=>hypot(p.x-x,p.z-z)<(p.rx+rx)*.9))continue
 list.push({x,z,rx,rz,yaw:rnd()*PI,seed:rnd()*10,kind:PATCH_KINDS[floor(rnd()*PATCH_KINDS.length)]})
 }
 return list
}
// ---- trail network ---------------------------------------------------------------------
// ok(x,z) must say whether a point is dry, open ground that is clear of buildings. Trails that
// would cross water or an obstacle are dropped, so everything returned is drivable.
export function generateTrails(ok,hubCount,anchors=[],islandCount=16,pass=ok){
 let seed=1291
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const trails=[]
 const curve=pts=>new T.CatmullRomCurve3(pts.map(([x,z])=>new T.Vector3(x,0,z)))
 const valid=(c,n,test=ok)=>{
 const s=c.getSpacedPoints(n)
 return s.every(p=>test(p.x,p.z))
 }
 const hubs=[]
 for(const l of lands){
 const mine=[]
 for(let t=0;t<hubCount*30&&mine.length<hubCount;t++){
 const x=l.cx+(rnd()*2-1)*l.rx*.85,z=l.cz+(rnd()*2-1)*l.rz*.85
 if(!ok(x,z)||landEdge(x,z)<24)continue
 if(mine.some(h=>hypot(h[0]-x,h[1]-z)<48))continue
 mine.push([x,z])
 }
 hubs.push(mine)
 }
 // Hubs across the original island too, so its open ground gets trails.
 const inner=[]
 for(let t=0;t<islandCount*40&&inner.length<islandCount;t++){
 const x=-85+rnd()*370,z=-4+rnd()*300
 if(!ok(x,z)||landEdge(x,z)>-4)continue
 if(inner.some(h=>hypot(h[0]-x,h[1]-z)<42))continue
 inner.push([x,z])
 }
 hubs.push(inner)
 const degree=new Map()
 const link=(a,b,test=ok,maxLen=260)=>{
 for(let k=0;k<5;k++){
 const mx=(a[0]+b[0])/2+(rnd()*2-1)*(14+k*6),mz=(a[1]+b[1])/2+(rnd()*2-1)*(14+k*6)
 const c=curve([a,[mx,mz],b]),len=c.getLength()
 if(len>maxLen)return false
 const n=max(16,floor(len/4))
 if(valid(c,n,test)){trails.push({points:[a,[mx,mz],b],n:max(20,floor(len/6))});degree.set(a,(degree.get(a)||0)+1);degree.set(b,(degree.get(b)||0)+1);return true}
 }
 return false
 }
 const key=(a,b)=>a[0]+','+a[1]+'|'+b[0]+','+b[1]
 const done=new Set()
 for(const list of hubs){
 for(const a of list){
 const near=list.filter(b=>b!==a).sort((p,q)=>hypot(p[0]-a[0],p[1]-a[1])-hypot(q[0]-a[0],q[1]-a[1])).slice(0,3)
 for(const b of near){
 if(done.has(key(a,b))||done.has(key(b,a)))continue
 done.add(key(a,b));link(a,b)
 }
 }
 }
 // Join each land to the island's roads through the closest hub to every anchor point.
 for(const a of anchors){
 for(const list of hubs.slice(0,lands.length)){
 let best=null,bd=1e9
 for(const h of list){const d=hypot(h[0]-a[0],h[1]-a[1]);if(d<bd){bd=d;best=h}}
 if(best&&bd<300)link(a,best,pass,340)
 }
 }
 // Every hub (and so every place) gets at least one trail, falling back to a gentler ground test.
 const all=hubs.flat()
 for(const h of all){
 if(degree.get(h))continue
 const near=all.filter(o=>o!==h).sort((p,q)=>hypot(p[0]-h[0],p[1]-h[1])-hypot(q[0]-h[0],q[1]-h[1])).slice(0,6)
 for(const o of near)if(link(h,o,pass,340))break
 }
 return {trails,hubs}
}

// ---- named places ------------------------------------------------------------------------
// Each place sits at a trail hub, so every one can be reached by trail and used as a destination.
const PLACE_DEFS=[
 [['Heather Hut','hut'],['Standing Stones','stones'],['Peat Cutters Camp','camp'],['Fern Gully Lookout','lookout'],['Moorland Picnic','picnic']],
 [['North Farm','farm'],['Old Quarry','stones'],['Birch Camp','camp'],['Seabird Lookout','lookout'],['Shore Picnic','picnic']],
 [['Highland Lodge','hut'],['Eagle Rock Lookout','lookout'],['Ridge Camp','camp'],['Cairn Field','stones'],['Upper Farm','farm']],
 [['Lowland Farm','farm'],['Marsh Lookout','lookout'],['Wagon Camp','camp'],['Orchard Hut','hut'],['Reed Picnic','picnic']],
 [['Old Barn','farm'],['Hilltop Lookout','lookout'],['Trail Camp','camp'],['Quiet Picnic','picnic']]
]
export function assignPlaces(hubs){
 const out=[]
 PLACE_DEFS.forEach((defs,i)=>{
 const list=hubs[i]||[]
 defs.forEach(([name,type],j)=>{const h=list[j];if(h)out.push({name,type,x:h[0],z:h[1],land:i})})
 })
 return out
}

export const landNames=['West Moor','North Shore','East Highlands','South Lowlands','Island trails']
export const placeInfo={
 hut:'A snug trail hut with a warm lamp in the window. A good place to stop and look back at the trail you came along.',
 camp:'A small camp with tents, a fire pit and log seats. The ground around it is churned by tyres.',
 stones:'A ring of old standing stones. Drive slowly through the gaps and see how the light moves across them.',
 lookout:'A timber lookout tower with a ladder and a view over the open land. Park below and drag the camera around.',
 picnic:'A quiet picnic spot by the trail, with a table and benches in the grass.',
 farm:'A working farm with a big red barn, a silo, hay bales and fences. The tracks around it are muddy after rain.'
}
