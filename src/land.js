import valley from './valley.json' with {type:'json'}
import {roads,outposts,outside,transition,approachDistance,coast,relief,villageFootprint,register,PAVED,TRAIL} from './mainland.js'
import {nearest,route,sector,terrainY,softness,siltDepth} from './trail.js'
import {metroShore,metro,deckAt,bridged} from './metromap.js'
import {ringSurface,ringShore,onBlock} from './circuitmap.js'
import * as T from 'three'
import {valleyEdge,valleyLandHeight,landEdge,landHeight,patchColor,patchBump,patchWeight,setPatches,generatePatches,bounds} from './open.js'
export const {sin,cos,hypot,abs,min,max,PI,sqrt}=Math,TAU=PI*2
export const V=(...a)=>new T.Vector3(...a),clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep
let seed=98473
export const scenerySeed=value=>seed=value
// The original vegetation scatter uses conditional random draws. Survey its
// positions on the original valley before opening the four new exits.
let survey=false
export function surveyValley(on){survey=on}
const edgeAt=(x,z)=>survey?valleyEdge(x,z):landEdge(x,z)
export function rand(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296}
export const pick=a=>a[Math.floor(rand(0,a.length))]
export const stops=[
 ['Harbour green','Harbour green',0,2.1,-.155],
 ['Orchard','Orchard row',29,2,0],
 ['West lane','West lane',-28,2,PI],
 ['Blossom rise','Blossom rise',-23,30,.1],
 ['South shore','South shore',27,139,.1],
 ['Time trial','West Head',-45,70,0],
 ['Lagoon','Saltwater Cove',47,77,-PI/2],
 ['Star field','Stargazers field',64,28,0],
 ['Lagoon bend','Lagoon bend',83,52,-.27],
 ['Meadow','Gorse Valley',85,115,-.14],
 ['Valley','Valley green',-13,17,0],
 ['Lookout','Heather Pass',221,42,0],
 ['Campfire','Pine Hollow',181,118,-.6],
 ['Sea arches','Copper Strand',105,150,0],
 ['Village green','Village green',26,30,-.07],
 ['Wildflowers','Wildflower hill',155,43,-.32],
 ['Cliff trail','Cliff lookout',211,149,.17],
 ['Blossom walk','Cherry grove',20,47,-.48],
 ['River crossing','Timber bridge',108,86,0],
 ['Off-road trail','Copper Ridge',108,197,0]
].map(([name,place,x,z,yaw])=>({name,place,x,z,yaw}))
function line(points,n,loop=false){
 let s=new T.CatmullRomCurve3(points.map(([x,z])=>V(x,0,z)),loop)
 return s.getSpacedPoints(n)
}
export const track=line([[-50,70],[-25,70],[-12,81],[-12,102],[-32,118],[-33,146],[-53,154],[-81,146],[-89,125],[-82,111],[-59,111],[-48,107],[-46,98],[-52,91],[-75,91],[-87,83],[-85,73],[-72,69]],310,true)
export const mountain=line([[126,75],[157,43],[198,25],[224,42],[249,40],[266,75],[246,99],[251,134],[213,150],[184,123],[148,122],[128,101]],480,true)
const walks=[line([[-44,2],[0,2],[32,2],[60,8],[64,28],[92,54],[126,75]],166),line([[-5,1],[-8,16],[-23,30],[-43,45],[-49,70]],94),line([[-34,30],[25,30],[63,28]],98),line([[24,2],[25,30],[18,56],[47,77]],110),line([[26,30],[18,56],[3,80],[-11,91]],80),line([[-22,17],[16,17],[26,12]],48),line([[-30,149],[4,143],[39,137],[85,115],[127,101]],180),line([[110,64],[88,88],[85,115],[105,150],[153,122]],157),line([[51,77],[86,88]],38),line([[1,83],[4,143]],60)]
const index=new Map(),SQUARE=12,key=(x,z)=>Math.floor(x/SQUARE)*1000+Math.floor(z/SQUARE)
export const roadLines=[]
// Half of the driven width of a road in the old valley: the racing track with its
// kerbs, two paved lanes with their edge lines, or an unsealed trail.
export const laneHalf=(n,paved)=>n===0?5.86:paved?PAVED:TRAIL
// Core streets, through-roads and the switchbacks are paved. The farm runs and
// backcountry sprints are the unsealed alternatives.
function addToIndex(n,a){
 const paved=a.paved??[0,1,2,3,4,5,6,8,9].includes(n)
 roadLines.push({n,a,paved,half:a.half,deck:a.deck,metro:a.metro&&!a.spur,strip:a.strip,highway:a.highway,raced:a.raced,circuit:a.circuit})
 for(let j=1;j<a.length;j++){
 let p=a[j-1],dx=a[j].x-p.x,dz=a[j].z-p.z,d=dx*dx+dz*dz
 // half: from the middle to the edge. extra: how much wider than the lanes the scenery was made for.
 // A bridge deck is wider than a country road from its first metre.
 const half=a.half||p.half||laneHalf(n,paved),wide=a.deck?max(0,half-3.95):0,extra=p.extra||wide
 let s={line:a,x:p.x,z:p.z,dx,dz,d,n,paved,half,extra,wider:(a[j].extra||wide)-extra,deck:a.deck&&(a[j-1].z>1060||a[j-1].x>1330)}
 register(index,s,10+max(half-3.95,extra,extra+s.wider),SQUARE,key)
 }
}
for(let [n,a] of [track,mountain,...walks,line([[105,150],[108,165],[108,195]],46),route].entries())addToIndex(n,a)
export function onAsphalt(x,z){
 if(z>1180&&metroShore(x,z)>0)return true
 const list=index.get(key(x,z))
 if(list)for(const q of list){
  if(!q.paved)continue
  const dx=x-q.x,dz=z-q.z,f=clamp((dx*q.dx+dz*q.dz)/q.d,0,1),edge=q.n===0?5.18:q.half+f*q.wider-.15
  if((dx-f*q.dx)**2+(dz-f*q.dz)**2<edge*edge)return true
 }
 return false
}
// Metres from the edge of the nearest road other than skip, below zero on it. Knows of
// roads up to six metres away.
export function roadGap(x,z,skip=null,sealed=false){
 let best=99
 for(const q of index.get(key(x,z))||[]){
  if(q.line===skip||q.deck||sealed&&!q.paved)continue
  const a=x-q.x,b=z-q.z,f=clamp((a*q.dx+b*q.dz)/q.d,0,1);best=min(best,hypot(a-q.dx*f,b-q.dz*f)-q.half-f*q.wider)
 }
 return best
}
// The strip beside a road that stays free of trunks: 2.2 m, more beside a wider road.
export function shoulder(x,z){
 for(const q of index.get(key(x,z))||[]){
  const a=x-q.x,b=z-q.z,f=clamp((a*q.dx+b*q.dz)/q.d,0,1),e=q.extra+f*q.wider
  if(hypot(a-q.dx*f,b-q.dz*f)<q.half-q.extra+e+2.2+.45*e)return true
 }
 return false
}
// Distance to the middle of the nearest road, less what that road has gained in width,
// so it falls below zero in the middle of a wide one.
export function distance(x,z,kind=-1){
 let list=index.get(key(x,z)),best=12
 if(list)for(let q of list){
 if(kind>=0&&q.n!==kind)continue
 if(survey&&q.n>=100)continue
 let a=x-q.x,b=z-q.z,f=clamp((a*q.dx+b*q.dz)/q.d,0,1),d=(a-q.dx*f)**2+(b-q.dz*f)**2,e=q.extra+f*q.wider
 if(best+e>0&&d<(best+e)**2)best=sqrt(d)-e
 }return best
}
// Metres of free ground between a point and the edge of the nearest driving lane.
// Negative inside a lane. Always uses every road, also while the original valley
// scenery is being surveyed, so nothing can be left standing in a newer road.
export function room(x,z){
 const list=index.get(key(x,z));let best=9
 if(list)for(const q of list){
 if(q.deck)continue
 const a=x-q.x,b=z-q.z,f=clamp((a*q.dx+b*q.dz)/q.d,0,1)
 best=min(best,hypot(a-q.dx*f,b-q.dz*f)-q.half-f*q.wider)
 }
 return best
}
// Smallest clearance around a rotated rectangular footprint.
export function roomFor(x,z,w=0,d=0,r=0){
 if(w<.8&&d<.8)return room(x,z)-max(w,d)/2
 const c=cos(r),s=sin(r),nx=Math.ceil(w/.8)||1,nz=Math.ceil(d/.8)||1
 let best=9
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
 const u=(i/nx-.5)*w,v=(j/nz-.5)*d
 best=min(best,room(x+c*u+s*v,z-s*u+c*v))
 }
 return best
}
// Slide an object to the closest spot where its whole footprint stays off every
// driving lane with a shoulder to spare. Uses no random numbers, so the seeded
// scenery that follows keeps its place.
export function settle(x,z,w=.5,d=.5,r=0,pad=.7){
 if(roomFor(x,z,w,d,r)>=pad)return [x,z]
 for(let q=.4;q<22;q+=.4)for(let k=0;k<32;k++){
 const px=x+q*cos(k*PI/16),pz=z+q*sin(k*PI/16)
 if(roomFor(px,pz,w,d,r)>=pad&&shore(px,pz)>1.2)return [px,pz]
 }
 return [x,z]
}
// Push a point sideways until its distance() to every road is at least `gap` metres, so
// scenery never stands in the drive path or crowds its edge.
export function clear(x,z,gap){
 for(let pass=0;pass<4;pass++){
 const list=index.get(key(x,z));if(!list)break
 let best=gap,bx=0,bz=0,wide=0,hit=false
 for(const q of list){
 if(survey&&q.n>=100)continue
 const a=x-q.x,b=z-q.z,f=clamp((a*q.dx+b*q.dz)/q.d,0,1),px=q.x+q.dx*f,pz=q.z+q.dz*f,e=q.extra+f*q.wider,d=hypot(x-px,z-pz)-e
 if(d<best){best=d;bx=px;bz=pz;wide=e;hit=true}
 }
 if(!hit)break
 let dx=x-bx,dz=z-bz,len=Math.hypot(dx,dz)
 if(len<.01){dx=-list[0].dz;dz=list[0].dx;len=Math.hypot(dx,dz)||1}
 x=bx+dx/len*(gap+wide+.05);z=bz+dz/len*(gap+wide+.05)
 }
 // Where two roads meet one push can land in the other road. Search outwards for open ground.
 if(distance(x,z)<gap-.1){
 for(let r=gap;r<gap+8;r+=.5)for(let k=0;k<24;k++){
 const px=x+Math.cos(k*PI/12)*r,pz=z+Math.sin(k*PI/12)*r
 if(distance(px,pz)>=gap){return [px,pz]}
 }
 }
 return [x,z]
}
export const WATER=-.52,FORD=WATER-.70
// Planks, rails, vegetation clearance and physics use one local coordinate frame.
export const bridges=[[108,86,0],[117.4,118,0],[94,58.4,PI/2]]
export function onBridge(x,z,pad=0){
 if(x<85-pad||x>127+pad||z<49-pad||z>128+pad)return false
 for(let [a,b,r] of bridges){
 let dx=abs(x-a),dz=abs(z-b)
 if((r?dz:dx)<9.11+pad&&(r?dx:dz)<3.74+pad)return true
 }
 return false
}
export function approach(x,z){
 return onBridge(x,z,.85)||x>90&&x<126&&abs(z-86)<4.4||x>91&&x<135&&abs(z-118)<4.8||abs(x-94)<4.4&&z>41&&z<75
}
export const pads=[[221,39,6.1,10.36],[180,115,8.5,4.2],[155,40,6.8,1.58],[211,146,7.3,12.7],[266,75,5.1,6.1],[251,134,5.6,4.5]]
export function roadHeight(x,z){
 if(onBridge(x,z))return .106
 // Over the bay the bridge deck is the ground.
 if((z>1030||x>1330)&&metroShore(x,z)<0){const k=deckAt(x,z);if(k.gap<0)return k.y}
 return max(FORD,height(x,z))
}

export const tide=(x,z,t)=>WATER+.045*sin(x*.93+z*.37+t*1.6)+.018*sin(z*1.4-t*1.81)
function oval(x,z,a,b,w,h){return (hypot((x-a)/w,(z-b)/h)-1)*min(w,h)}
export function shore(x,z){
 if(!survey&&x<-18&&x>=-120&&z>169&&z<=315){
  const blend=smooth(-x,18,42)*smooth(z,169,196)
  const s=max(edgeAt(x,z),islandShore(x,z))
  return s+(min(8,(hypot((x+58)/24,(z-225)/33)-1)*17)-s)*blend
 }
 const w=edgeAt(x,z),s=islandShore(x,z)
 return w>s?w:s
}
function islandShore(x,z){
 let edge=min(z+8+sin(x*.25)*1.7+sin(x*.08)*3+x*x*.00038,169+sin(x*.12)*4+6*cos(x*.055)-z,103+x+sin(z*.14)*2,286-x+sin(z*.17)*4)
 edge=min(edge,max(x+39+sin(z*.19)*4,z-50),max(z-14-6*sin(x*.057)-.049*(x-120),-x+91+sin(z*.18)*7),max(z-53,x+42+sin(z*.2)*4))
 let l=min(oval(x,z,47,102,24,17),oval(x,z,60,98,15,12),oval(x,z,45,115,13,9))
 let waves=.48*sin(.51*x+.13*z)+.64*sin(.3*z-.15*x)
 let hole=min(oval(x,z,-59,127,17,10),oval(x,z,-31,87,9,10),oval(x,z,103,23,19,18),oval(x,z,49,49,15,9),oval(x,z,-5,121,5,11),oval(x,z,206,82,27,17),oval(x,z,157,88,14,12),oval(x,z,136,149,10,8))
 edge=min(edge, max(x+92,z-65),max(x+71,155-z),max(230-x,z-23),max(245-x,148-z))
 let channel=min(abs(x-113-5*cos(z*.11))-4.9,abs(z-62-4*sin(x*.12))-3.2)
 channel=max(channel,x-128,73-x,z-133)
 const mainland=min(edge,hole+waves,l+waves,channel+waves*.42)
 if(z<148)return mainland
 const link=min(6.6-abs(x-108)+.5*sin(z*.44),z-148,199-z)
 const peninsula=min(z-177+sin(.12*x)*3,310-z+cos(x*.14)*3,x+21+sin(z*.15)*3,260-x+sin(z*.11)*3,
 oval(x,z,76,249,28,21),oval(x,z,206,256,11,15),oval(x,z,12,302,18,8))
 return max(mainland,link,peninsula)
}
export function height(x,z){
 const base=baseHeight(x,z);return base+patchBump(x,z)*smooth(base,.15,.9)
}
function baseHeight(x,z){
 if(survey)return valleyHeight(x,z)
 if(outside(x,z))return landHeight(x,z)
 const margin=max(-120-x,x-300,-35-z,z-315)
 let base=valleyHeight(x,z)
 // Round the banks of the inlet west of Copper Ridge.
 if(x<-18&&z>169){
  const k=smooth(-x,18,42)*smooth(z,169,196)
  const r=hypot((x+58)/24,(z-225)/33)
  const bank=1.6+.93*sin(x*.084+z*.047)+.65*cos(z*.14-x*.048)
  base+=(min(bank,(r-1)*6)-base)*k
 }
 if(margin<=-35)return base
 // Preserve the south course to its furthest ford. Blend the new terrain
 // along the coast, then grade the four valley exit roads independently.
 const edgeWidth=z>280&&abs(x-104)>22?6:23
 const w=smooth(margin,-edgeWidth,0)
 const mix=base+(landHeight(x,z)-base)*w
 return transition(x,z,approachDistance(x,z),shore(x,z),mix)
}
function valleyHeight(x,z){
 const we=valleyEdge(x,z),s0=islandShore(x,z)
 if(we>-24&&we>s0){const w=valleyLandHeight(x,z,s0);if(w!==null)return w}
 let s=max(we,s0),uplift=smooth(x,132,215)*(8+4*sin(.077*x+.01*z)*cos(.069*z)+3*cos(z*.04))
 let base=uplift*smooth(s,-1,25)
 if(z>170){
 let d=smooth(z,170,178)
 let y=terrainY(x,z,nearest(x,z),s)
 if(d===1)return max(-5,y)
 return (1-d)*(s<0?max(s*.24,-4.5):base)+max(-5,y)*d
 }
 if(x>132&&s>0)for(let [cx,cz,r,h] of pads){
 const d=(x-cx)**2+(z-cz)**2
 if(d<(r+11)**2)base+=(h-base)*(1-smooth(sqrt(d),r,r+11))*smooth(s,0,6)
 }
 if(s>=0)return base
 // Keep the stream open under the bridge and taper the banks into the approaches.
 if(x>73&&x<129&&z>41&&z<134)return min(0,s*.392)
 if(distance(x,z,0)<6.13)return 0;let d=distance(x,z)
 return base-max(0,min(4.5,-s*.235))*smooth(d,3.8,5.6)
}
export function green(x,z,d=distance(x,z),s=shore(x,z)){
 const g=baseGreen(x,z,d,s);return g?g*(1-patchWeight(x,z).w):0
}
function baseGreen(x,z,d,s){
 if(edgeAt(x,z)>-2&&islandShore(x,z)<=0)return smooth(d+.34*sin(x*1.4+z*.16)+.28*sin(z*1.57),3.25,4.52)*smooth(s,.25,2.4)
 if(z>176)return smooth(d+.33*sin(x*1.27+z*.66)+.22*cos(z*1.71),3.7,5.55)*smooth(s,1,3)*smooth(height(x,z),-.24,.56)
 if(approach(x,z))return 0
 if(z>56&&x< -3&&distance(x,z,0)<6.15)return 0
 if(abs(x)<9&&z<.1&&z> -4.6)return .9
 if(z>11&&z<22&&x>-18&&x<16)return 0
 for(let q of stops)if(abs(x-q.x)<5.4&&z<q.z&&z>q.z-8.5&&q!==stops[0]&&q!==stops[17]&&q!==stops[18])return 0
 return smooth(d+.34*sin(x*1.4+z*.16)+.28*sin(z*1.57),3.25,4.52)*smooth(s,.25,2.4)
}
export const solids=[],props=[],terrain=[],trailBodies=[]
export function solid(x,y,z,w,h,d,r=0,tilt=0){solids.push({x,y,z,w,h,d,r,tilt})}
// Reuse the exact triangle plane and coverage for vegetation and navigation.
// These are visual queries. Wheel contacts continue to use Rapier.
const tiles=new Map()
function tileId(x,z){
 return Math.floor((x-bounds.minX)/35)+1024*Math.floor((z-bounds.minZ)/35)
}
export function sampleLand(x,z,channel=0){
 const tile=tiles.get(tileId(x,z))
 if(!tile)return channel===0?-5:channel===1?0:12
 const {n,a,b,field}=tile
 const u=(x-a)*n/35,v=(z-b)*n/35,i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(v))
 const du=u-i,dv=v-j,stride=(n+1)*3,k=(i+j*(n+1))*3+channel
 if(du+dv<=1)return field[k]*(1-du-dv)+field[k+3]*du+field[k+stride]*dv
 return field[k+stride+3]*(du+dv-1)+field[k+3]*(1-dv)+field[k+stride]*(1-du)
}
// Visual contacts use the rendered triangle plane. Spawn height and
// tyre physics retain the original analytic query and suspension rays.
export function visibleHeight(x,z){
 return onBridge(x,z)?.106:max(FORD,sampleLand(x,z))
}
// Ground below something at height y: the bridge deck when it is on or above
// the deck, otherwise the land underneath.
export function groundBelow(x,z,y){
 const k=bridged(x,z)?deckAt(x,z):null
 return k&&k.gap<.4&&y>k.y-1.4?k.y:visibleHeight(x,z)
}
export function groundGeometry(){
 const cells=[]
 const ochre=new T.Color(0xcf8c52),rust=new T.Color(0xa36945),shale=new T.Color(0x9a8271),peat=new T.Color(0x58372a),reed=new T.Color(0x7b8737)
 for(let a=bounds.minX;a<bounds.maxX;a+=35)for(let b=bounds.minZ;b<bounds.maxZ;b+=35){
 const island=a>=-120&&a<300&&b>=-35&&b<315
 const far=!island&&[0,.5,1].some(u=>[0,.5,1].some(v=>landEdge(a+u*35,b+v*35)>-20))
 if(!island&&!far){
 const sea=new T.PlaneGeometry(35,35,3,3);sea.rotateX(-PI/2);sea.translate(a+17.5,WATER,b+17.5)
 sea.setAttribute('depthToBed',new T.Float32BufferAttribute(new Float32Array(16).fill(5),1))
 cells.push({geo:null,sea,a,b});continue
 }
 const deep=metroShore(a+17.5,b+17.5)>28
 const n=deep?4:far&&a>=1420?12:far?(a< -610||a>=790||b< -385||b>=665?20:28):b>=175&&(a< -50||a>260)?12:56
 let geo=new T.PlaneGeometry(35,35,n,n);geo.rotateX(-PI/2);geo.translate(a+17.5,0,b+17.5)
 let p=geo.attributes.position,colors=[],depth=[],paths=[]
 const field=new Float32Array(p.count*3)
 tiles.set(tileId(a,b),{n,a,b,field})
 let sand=new T.Color(0xffbb71),earth=new T.Color(0x946035),turf=new T.Color(0x868c31),gold=new T.Color(0xb3a83b),color=new T.Color()
 for(let j=0;j<p.count;j++){
 const x=p.getX(j),z=p.getZ(j),d=distance(x,z),pw=patchWeight(x,z)
 let s,y,g,q=null
 if(outside(x,z)){
  // Evaluate the extended terrain once per sample. Collision meshes, the
  // road map, grass roots and tyre heights all use these same vertices.
  const approach=approachDistance(x,z)
  s=coast(x,z,approach)
  const base=relief(x,z,approach,s)
  y=base+(pw.w?patchBump(x,z)*smooth(base,.15,.9):0)
  g=smooth(d+.34*sin(x*1.4+z*.16)+.28*sin(z*1.57),3.25,4.52)*smooth(s,.25,2.4)*(1-pw.w)
  // No grass on the gravel beds and the paved yards of the circuit.
  if(z>1190&&(ringSurface(x,z)||onBlock(x,z)))g=0
 }else{
  s=shore(x,z);y=height(x,z);g=green(x,z,d,s);q=nearest(x,z)
 }
 const wet=softness(q),silt=siltDepth(q)
 field[3*j]=y;field[3*j+1]=g;field[3*j+2]=d
 p.setY(j,y);depth.push(WATER-y);paths.push(d,wet,(1-g)*smooth(s,.1,2.1),q&&sector(q.m).type==='slush'?.25+.75*silt:pw.kind==='slush'?.25+.75*pw.w:0)
 color.copy(sand).lerp(earth,.31*smooth(-s,0,3)).lerp(x>139?turf:gold,g).multiplyScalar(.98+rand(-.045,.045)+.04*sin(x*.7+z*.82))
 if(z>174&&islandShore(x,z)>-30&&landEdge(x,z)<0){
 const type=q&&sector(q.m).type
 const soil=type==='rocks'?shale:type==='logs'?rust:ochre
 color.lerp(soil,smooth(z,174,187)*(.83+.12*cos(x+.4*z))).lerp(peat,type==='slush'?wet*(.53+.47*silt):wet).lerp(reed,g*.85)
 }else color.lerp(ochre,.32*(1-g)*smooth(s,0,3))
 patchColor(x,z,color)
 colors.push(...color)
 }
 geo.setAttribute('surface',new T.Float32BufferAttribute(paths,4));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 const tyres=metroShore(a+17.5,b+17.5)>-40?p.array.slice():p.array
 // The paved city slab covers the soil, which drops away behind the quay wall
 // and under the canal.
 if(tyres!==p.array)for(let j=0;j<p.count;j++){const s=metroShore(p.getX(j),p.getZ(j));if(s>0)p.setY(j,s<2.7&&ringShore(-268,p.getZ(j))>0&&p.getX(j)< -262?metro.level-.06:metro.level-7.5)}
 terrain.push([tyres,new Uint32Array(geo.index.array)])
 let sea=null
 if(depth.some(d=>d>-.073)){
 sea=new T.PlaneGeometry(35,35,n,n);sea.rotateX(-PI/2);sea.translate(a+17.5,WATER,b+17.5)
 sea.setAttribute('depthToBed',new T.Float32BufferAttribute(depth,1))
 }
 cells.push({geo,sea,a,b})
 }
 // Keep scenery placement independent of the number of new terrain tiles.
 seed=464371380
 return cells
}

// Valley holds the five original feeder tracks and the surveyed terrain patches from main.
// Retain the original tyre contacts near the valley boundary.
for(const t of valley.trails.filter(t=>!t.points.every(([x,z])=>!outside(x,z)))){
 const pts=line(t.points,t.n)
 let r=[]
 for(const p of pts){
  if(!outside(p.x,p.z))r.push(p)
  else if(r.length){if(r.length>1)addToIndex(29,r);r=[]}
 }
 if(r.length>1)addToIndex(29,r)
}
export const openWorld={trails:[...valley.trails.filter(t=>t.points.every(([x,z])=>!outside(x,z))),...roads.map(line=>({line,points:line.map(p=>[p.x,p.z]),n:line.length-1}))]}
openWorld.trails.forEach((t,i)=>addToIndex((t.line?100:30)+i,t.line||line(t.points,t.n)))
const buildings=['hut','camp','lookout','farm','stones','picnic','lookout','camp']
export const places=outposts.map((p,i)=>({...p,land:p.region,type:buildings[i%8]}))
export const obstacles=valley.obstacles.filter(p=>!outside(p.x,p.z)&&approachDistance(p.x,p.z)>6)
export const obstaclePatches=valley.patches.filter(p=>p.kind==='slush')
setPatches([...valley.patches,...generatePatches((x,z)=>outside(x,z)&&distance(x,z)>10&&shore(x,z)>12&&height(x,z)>1&&!villageFootprint(x,z),1550)])
export {bounds}
