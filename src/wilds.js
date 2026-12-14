// Three new regions beyond the island, each joined to it by a causeway road:
//  - Dune Sea   (west)  : golden dunes, sandstone and dry riverbeds
//  - Frostpeak  (east)  : snow fields, ice patches and a high massif
//  - Ashlands   (south) : black ash plains and a volcano with a lava crater
// This module is self-contained (maths and colours only) so land.js can use it for the
// terrain, the road index and the tyre surface without import cycles.
import * as T from 'three'
const {sin,cos,hypot,abs,min,max,PI,sqrt,exp}=Math
const sm=(x,a,b)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export const regions=[
 {id:'dunes',name:'Dune Sea',kind:'sand',cx:-262,cz:118,rx:112,rz:92,links:[[[-88,112],[-176,118]]]},
 {id:'frost',name:'Frostpeak',kind:'snow',cx:420,cz:78,rx:106,rz:94,links:[[[278,75],[345,78]]]},
 {id:'ash',name:'Ashlands',kind:'ash',cx:140,cz:442,rx:128,rz:104,links:[[[108,298],[116,368]]]}
]
export const volcano={x:150,z:452,r:70,crater:17}
// Drivable road loops through every region (the land.js road index and the path shader use them).
export const wildRoads=[
 {n:150,points:[[-88,112],[-130,114],[-176,118],[-205,128],[-232,150],[-268,164],[-305,146],[-322,112],[-304,74],[-266,58],[-228,70],[-205,96],[-176,118]]},
 {n:70,points:[[-232,150],[-246,190],[-280,198]]},
 {n:150,points:[[278,75],[310,76],[345,78],[378,100],[418,122],[462,108],[486,76],[462,42],[424,34],[388,52],[378,100]]},
 {n:70,points:[[418,122],[430,92],[452,66]]},
 {n:170,points:[[108,298],[110,330],[116,368],[142,388],[190,392],[222,430],[214,476],[168,500],[116,486],[84,448],[96,408],[116,368]]},
 {n:60,points:[[222,430],[198,450],[176,446],[168,452]]}
]
const noise=(x,z)=>sin(x*.071+z*.043)*.5+sin(z*.113-x*.057+1.7)*.3+sin((x+z)*.031)*.2
const rough=(x,z)=>sin(x*.31+z*.17)*.5+sin(z*.43-x*.29)*.5
function segDist(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],f=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
 return hypot(x-(a[0]+dx*f),z-(a[1]+dz*f))
}
function blobEdge(r,x,z){
 const q=hypot((x-r.cx)/r.rx,(z-r.cz)/r.rz)
 return (1-q)*min(r.rx,r.rz)+5*sin(x*.05+z*.031)+3*sin(z*.09-x*.07)
}
function edgeOf(r,x,z){
 let e=blobEdge(r,x,z)
 for(const [a,b] of r.links)e=max(e,8-segDist(x,z,a,b)+1.4*sin(x*.13+z*.09))
 return e
}
// Positive inside land, negative in the sea (roughly metres from the coast).
export function wildEdge(x,z){
 let best=-999
 for(const r of regions){
 if(abs(x-r.cx)>r.rx+110||abs(z-r.cz)>r.rz+110)continue
 const e=edgeOf(r,x,z);if(e>best)best=e
 }
 return best
}
export const inWild=(x,z,m=-4)=>wildEdge(x,z)>m
function regionAt(x,z){
 let best=null,be=-999
 for(const r of regions){
 if(abs(x-r.cx)>r.rx+110||abs(z-r.cz)>r.rz+110)continue
 const e=edgeOf(r,x,z);if(e>be){be=e;best=r}
 }
 return best&&be>-24?{r:best,e:be}:null
}
function relief(r,x,z,blob){
 switch(r.id){
 case 'dunes':{
 const d1=1-abs(sin(x*.043+sin(z*.021)*1.6)),d2=1-abs(sin(z*.031+x*.012+2)),d3=sin((x+z)*.09)
 return 2.2+5.4*d1**1.5+2.6*d2**1.6+1.1*d3+1.2*noise(x,z)
 }
 case 'frost':{
 const m1=1-abs(sin(x*.018+z*.011+sin(z*.027)*1.3)),m2=1-abs(sin(z*.022-x*.013+1)),pk=exp(-(((x-448)**2+(z-66)**2)/(2*46*46)))
 return 4+7.5*m1**1.3*m2**1.2+22*pk+1.6*noise(x,z)
 }
 default:{
 const dx=x-volcano.x,dz=z-volcano.z,d=hypot(dx,dz),cone=1-sm(d,6,volcano.r)
 let h=2.1+1.1*noise(x,z)+22*cone**1.35
 if(d<volcano.crater+4)h-=8.5*(1-sm(d,3,volcano.crater+4))
 return h
 }
 }
}
// Height of the new lands, or null outside their reach so the island formula takes over.
export function wildHeight(x,z){
 const w=regionAt(x,z);if(!w)return null
 const {r,e}=w
 if(e<0)return -4.5*sm(-e,0,12)
 const blob=sm(blobEdge(r,x,z),-24,34)
 return (.35+relief(r,x,z,blob)*blob)*sm(e,0,10)
}
const c1=new T.Color(),c2=new T.Color()
function rocky(x,z){return noise(x*1.9+7,z*1.9-3)+.45*rough(x*.7,z*.7)}
// The surface under a tyre, used for grip, dust colour and body tint.
export function wildKind(x,z){
 const w=regionAt(x,z);if(!w||w.e<0)return null
 const {r}=w,blob=blobEdge(r,x,z)
 if(blob<4)return 'gravel'
 if(r.id==='dunes')return rocky(x,z)>.58?'rocks':'sand'
 if(r.id==='frost')return noise(x*1.4+9,z*1.4+4)>.42&&rough(x*.3,z*.3)>-.2?'ice':'snow'
 return hypot(x-volcano.x,z-volcano.z)<volcano.crater||rocky(x,z)>.5?'rocks':'ash'
}
// Vertex colour of the ground. Returns true if it handled the point.
export function wildColor(x,z,y,out){
 const w=regionAt(x,z);if(!w||w.e<-2)return false
 const {r,e}=w,blob=blobEdge(r,x,z),ripple=.045*sin(x*.9+z*.4)+.03*sin(x*.31-z*.6)
 if(r.id==='dunes'){
 out.setHex(0xf0c47e).lerp(c1.setHex(0xd9a25e),sm(noise(x*.5,z*.5),-.2,.7)).lerp(c2.setHex(0xa0704a),sm(rocky(x,z),.5,.75)*.85)
 out.multiplyScalar(.97+ripple)
 }else if(r.id==='frost'){
 out.setHex(0xf3f8ff).lerp(c1.setHex(0xa9d6ee),sm(noise(x*1.4+9,z*1.4+4),.35,.6)*.8)
 out.lerp(c2.setHex(0x6c6a72),sm(y,13,24)*.5*sm(rough(x*.2,z*.2),-.4,.5)).multiplyScalar(.98+ripple*.8)
 }else{
 const d=hypot(x-volcano.x,z-volcano.z)
 out.setHex(0x2a2625).lerp(c1.setHex(0x5a5552),sm(noise(x*.8,z*.8),-.1,.6)*.8)
 const crack=abs(sin(x*.21+sin(z*.13)*2))*abs(sin(z*.17+sin(x*.11)*2))
 out.lerp(c2.setHex(0xff5a14),(1-sm(crack,.01,.05))*.9*sm(d,14,26)*(1-sm(d,120,150)))
 out.lerp(c2.setHex(0xff7a1c),1-sm(d,volcano.crater*.55,volcano.crater*.8))
 out.multiplyScalar(.98+ripple)
 }
 // Wet, darker beach where the land meets the sea; bare shingle along the causeways.
 if(blob<4)out.lerp(c1.setHex(0x9a8b78),sm(4-blob,0,6)*.7)
 out.lerp(c1.setHex(r.id==='frost'?0xdfeaf3:0xc8a77a),1-sm(e,0,5))
 return true
}
export function regionName(x,z){const w=regionAt(x,z);return w&&w.e>3?w.r.name:''}
// Where the player may drive freely. Used by the boundary push in the physics.
export const wildZone=(x,z)=>wildEdge(x,z)>-18
export const wildHandling={
 sand:[.8,5.4,2.4,.05],snow:[.72,3.9,2.6,.05],ice:[.9,1.9,.5,.012],ash:[.86,6.2,1.8,.03]
}
export const bounds={minX:-440,maxX:580,minZ:-40,maxZ:580}
