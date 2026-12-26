import * as T from 'three'
import {outside,approachDistance,coast,relief,districts,bounds as frame,mainlandSouth,mainlandEast} from './mainland.js'
const {sin,cos,hypot,abs,min,max,PI,floor,atan2}=Math
const sm=(x,a,b)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export const lands=districts.map(d=>({cx:d.x,cz:d.z,rx:182,rz:175,id:d.name}))
export const bounds={minX:frame.west,maxX:frame.east,minZ:frame.north,maxZ:frame.south}
const noise=(x,z)=>sin(x*.071+z*.043)*.5+sin(z*.113-x*.057+1.7)*.3+sin((x+z)*.031)*.2
const rough=(x,z)=>sin(x*.31+z*.17)*.5+sin(z*.43-x*.29)*.5
// Four lands that merge with the island's coasts. Lakes keep the shoreline interesting.
const basinContours=[
 {id:'moor',cx:-215,cz:95,rx:128,rz:108,hill:1,lakes:[[-190,60,22,14],[-250,140,28,16],[-150,150,16,12]]},
 {id:'north',cx:62,cz:-70,rx:152,rz:86,hill:.8,lakes:[[20,-95,24,15],[110,-70,20,13]]},
 {id:'east',cx:405,cz:118,rx:132,rz:122,hill:1.7,lakes:[[360,60,20,14],[430,170,26,16]]},
 {id:'low',cx:150,cz:402,rx:172,rz:98,hill:.7,lakes:[[90,420,30,18],[220,380,24,15],[160,450,26,14]]}
]
function oval(x,z,a,b,w,h){return (hypot((x-a)/w,(z-b)/h)-1)*min(w,h)}
function edgeOf(l,x,z){
 const q=hypot((x-l.cx)/l.rx,(z-l.cz)/l.rz)
 let e=(1-q)*min(l.rx,l.rz)+6*sin(x*.05+z*.031)+4*sin(z*.09-x*.07)+2.5*sin(x*.17+z*.2)
 for(const [a,b,w,h] of l.lakes)e=min(e,oval(x,z,a,b,w,h)+.6*sin(x*.4+z*.3))
 return e
}
// Positive on the new land, negative in the sea (roughly metres from the coast).
export function valleyEdge(x,z){
 let best=-999
 for(const l of basinContours){
 if(abs(x-l.cx)>l.rx+80||abs(z-l.cz)>l.rz+80)continue
 const e=edgeOf(l,x,z);if(e>best)best=e
 }
 return best
}
function landAt(x,z){
 let best=null,be=-999
 for(const l of basinContours){
 if(abs(x-l.cx)>l.rx+80||abs(z-l.cz)>l.rz+80)continue
 const e=edgeOf(l,x,z);if(e>be){be=e;best=l}
 }
 return best&&be>-24?{l:best,e:be}:null
}
// Height of the new land. `s` is the island shore value there (negative where the island is sea).
export function valleyLandHeight(x,z,s){
 const w=landAt(x,z);if(!w)return null
 const {l,e}=w
 if(e<0)return -4.5*sm(-e,0,12)
 const hills=sin(x*.031)*cos(z*.027)+.5*sin((x+z)*.017+1)+.6*sin(x*.052-z*.041)
 const ridge=1-abs(sin(x*.019+z*.012+sin(z*.03)*1.2))
 const relief=2.6+l.hill*(3.2*hills+4.6*ridge**1.6)+1.4*noise(x,z)
 return max(1.5,relief)*sm(e,0,14)*sm(-s,0,18)+.12*sm(e,0,3)
}
// Keep the original valley, trial courses, fords and their tyre surfaces intact.
export function landEdge(x,z){
 if(!outside(x,z)){
  const m=max(-120-x,x-300,-35-z,z-315)
  if(m<=-20||m<=-6&&z>280&&abs(x-104)>22)return valleyEdge(x,z)
  return max(valleyEdge(x,z),coast(x,z,approachDistance(x,z)))
 }
 return coast(x,z,approachDistance(x,z))
}
export function landHeight(x,z,edge=landEdge(x,z)){
 return relief(x,z,approachDistance(x,z),edge)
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
 const x=bounds.minX+rnd()*(mainlandEast-bounds.minX),z=bounds.minZ+rnd()*(mainlandSouth-bounds.minZ)
 if(!ok(x,z))continue
 const rx=5+rnd()*9,rz=rx*(.55+rnd()*.6)
 if(list.some(p=>hypot(p.x-x,p.z-z)<(p.rx+rx)*.9))continue
 list.push({x,z,rx,rz,yaw:rnd()*PI,seed:rnd()*10,kind:PATCH_KINDS[floor(rnd()*PATCH_KINDS.length)]})
 }
 return list
}
export const landNames=districts.map(d=>d.name)
export const placeInfo={
 hut:'A snug trail hut with a warm lamp in the window. A good place to stop and look back at the trail you came along.',
 camp:'A small camp with tents, a fire pit and log seats. The ground around it is churned by tyres.',
 stones:'A ring of old standing stones. Drive slowly through the gaps and see how the light moves across them.',
 lookout:'A timber lookout tower with a ladder and a view over the open land. Select Orbit in settings to look around.',
 picnic:'A quiet picnic spot by the trail, with a table and benches in the grass.',
 farm:'A working farm with a big red barn, a silo, hay bales and fences. The tracks around it are muddy after rain.'
}
