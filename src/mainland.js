import {prepareBiomes,landform,openness} from './biomes.js'
import {city,ring,streets,cityPoint,townGround,townLevel} from './citymap.js'
import {metro,metroShore,metroPoint,grid as cityGrid,expressway,ramps,arches,decks,addDeck,deckAt,DECKHALF,RAMPHALF,STREET} from './metromap.js'
import {lap,access,behind,ACCESS,pitLane,PITHALF,ring as circuit,ringShore,ringHeight} from './circuitmap.js'
import {strip,stripLine,stripShore,stripHeight,onStrip,harbourBridge,harbourDeck,coastBridge,coastDeck,mouth} from './strip.js'
import {lanes,coastHighway} from './lanes.js'
import eased from './eased.json' with {type:'json'}
import {CatmullRomCurve3,Vector3,MathUtils} from 'three'
const {cos,sin,abs,min,max,hypot,floor,exp}=Math
const {smoothstep:smooth,clamp}=MathUtils
export const bounds={west:-1240,east:1700,north:-1960,south:2700}
// The seeded scenery of the main island was laid out on this frame.
export const mainlandSouth=1120,mainlandEast=1420
export const outside=(x,z)=>x< -120||x>300||z< -35||z>315
export const roads=[],districts=[],outposts=[]
// Where a surveyed point lies now that the bends are eased.
export function shifted(x,z){
 let best=null,d=1e9
 for(const p of eased.marks){const e=hypot(p[0]-x,p[1]-z);if(e<d){d=e;best=p}}
 return best&&d<40?[x+best[2]-best[0],z+best[3]-best[1]]:[x,z]
}
function road(points,loop=false){
 points=eased.roads[roads.length]||points
 const spline=new CatmullRomCurve3(points.map(([x,z,y])=>new Vector3(x,typeof y==='number'?y:0,z)),loop)
 spline.arcLengthDivisions=1600
 const line=spline.getSpacedPoints(Math.ceil(spline.getLength()/1.85))
 roads.push(line)
 return line
}

// Landmarks are control points. Districts share junctions and country lanes.
function course(name,x,z,points){
 const id=districts.length,line=road(points)
 districts.push({name,x,z,id,line})
 for(const [u,v,y,place] of points){
  const label=place||typeof y==='string'&&y
  if(!label)continue
  const [a,b]=shifted(u,v)
  const p=line.reduce((best,p)=>hypot(a-p.x,b-p.z)<hypot(a-best.x,b-best.z)?p:best)
  const k=min(line.length-4,line.indexOf(p)),next=line[k+3]
  outposts.push({x:a,z:b,y:p.y||0,yaw:Math.atan2(line[k].z-next.z,next.x-line[k].x),name:label,place:name,region:id})
 }
 return line
}
export const {pass,skylarkBends,cedarRun,reedBanks,eastBends,southLight,oceanRoad}=lanes(course,road)
const country=roads.length
// The town streets come last, so the numbering of the older roads is stable.
road(ring,true).paved=true
for(const line of streets)road(line).paved=true
{const [x,z]=cityPoint(-19,0);outposts.push({x,z,yaw:-city.turn,name:city.name,place:'Windrush',region:11,city:true})}
// Road heights where the two bridges leave the coast road.
const BRIDGE=[11.13,11.16],LANDING=[8.05,8.02]
// Hoshimi City: ground streets first, then the expressway with its two ramps.
for(const {points,half,loop} of cityGrid){
 const line=road(points.map(([u,v])=>[...metroPoint(u,v),0]),!!loop)
 line.paved=true;line.metro=true;line.half=half
 for(const p of line)p.y=0
}
{
 const deck=(points,half)=>{const line=road(points);line.paved=line.metro=line.deck=true;line.half=half;addDeck(line,half)}
 deck(expressway(BRIDGE[0],BRIDGE[1]),DECKHALF)
 for(const r of ramps)deck(r,RAMPHALF)
 // The arched bridges leave the coast at road level and come down to the quay.
 for(const [k,{spur,deck:way}] of arches.entries()){
  const run=[0];for(let i=1;i<way.length;i++)run.push(run[i-1]+hypot(way[i][0]-way[i-1][0],way[i][1]-way[i-1][1]))
  const end=run[way.length-3]
  deck(way.map(([x,z],i)=>{const t=min(1,run[i]/end);return [x,z,LANDING[k]+(metro.level+.03-LANDING[k])*smooth(t,0,1)+2.6*sin(t*Math.PI)**2]}),STREET)
  const line=road(spur);line.paved=line.metro=line.spur=true;for(const p of line)p.y=LANDING[k]+.05
 }
}
// Coast Highway: two lanes each way. It leaves the city over the east bridge, climbs past
// Valdoro into the northern mountains and comes back down the west to the other bridge.
export const highway=road(eased.highway||coastHighway)
highway.paved=highway.highway=true
// The race circuit on the headland west of the city, its pit lane and the road that leads
// to it. They bring their own ground (circuitmap.js).
for(const [points,half] of [[[...lap,lap[0]],circuit.half],[pitLane,PITHALF],[access,ACCESS],[behind,ACCESS]]){
 const line=points.map(p=>{const v=new Vector3(p.x,p.y,p.z);v.half=half;v.extra=max(0,half-3.95);if(p.line!=null)v.line=p.line;return v})
 line.paved=line.circuit=true;if(half!==ACCESS)line.raced=true;roads.push(line)
}
// The drag strip on its island.
{
 const line=stripLine.map(p=>{const v=new Vector3(p.x,p.y,p.z);v.half=p.half;v.extra=p.half-3.95;v.line=0;return v})
 line.paved=line.circuit=line.raced=line.strip=true;roads.push(line)
}
// Its two bridges, each with the slip of road that joins it to the tarmac, and the turning off the coast road.
{
 const straight=(a,b,z,y)=>{const n=Math.ceil(abs(b-a)/1.85);return Array.from({length:n+1},(_,i)=>{const x=a+(b-a)*i/n;return new Vector3(x,y(x),z)})}
 const deck=(line,half,more)=>{line.paved=line.metro=line.deck=true;line.half=half;addDeck(line,half,more);roads.push(line)}
 const slip=points=>{const line=points.map(p=>{const v=new Vector3(p.x,p.y,p.z);v.half=p.half;v.extra=p.half-3.95;return v});line.paved=line.metro=line.spur=true;roads.push(line)}
 let from=null;for(const line of roads.slice(0,country))if(line.paved)for(const p of line)if(!from||hypot(p.x-1336,p.z-coastBridge.z)<hypot(from.x-1336,from.z-coastBridge.z))from=p
 coastBridge.level=from.y
 slip(straight(from.x,coastBridge.from+1.5,coastBridge.z,()=>from.y).map(p=>({x:p.x,y:p.y,z:p.z,half:coastBridge.half+4.5*(1-smooth(p.x-from.x,5,15))})))
 {const line=straight(coastBridge.from,coastBridge.to,coastBridge.z,coastDeck);deck(line,coastBridge.half,{leads:[line,[...line].reverse()]})}
 {const line=straight(harbourBridge.from,harbourBridge.to,harbourBridge.z,harbourDeck);deck(line,harbourBridge.half,{leads:[line],quay:true})}
 for(const b of [coastBridge,harbourBridge])slip(mouth(b))
}
// Half the width of the tarmac or gravel at every point. A country road has two full
// lanes and a hard strip, a trail two cars side by side, the highway two carriageways.
// extra is what a road has gained over the lanes the scenery was laid out for; every
// distance to a road is measured from there, so verges, trees and banks move with it.
export const PAVED=3.95,TRAIL=2.95,HIGHWAY=11.4
for(const [i,line] of roads.entries()){
 if(line.metro||line.circuit)continue
  const lane=line.paved?PAVED:TRAIL,gain=line.highway?HIGHWAY-lane:i>=country?0:line.paved?1.75:1.45
 for(const [k,p] of line.entries()){
  // Roads narrow where they enter the old valley, the highway where it meets a bridge.
  const far=max(-120-p.x,p.x-300,-35-p.z,p.z-315)
  p.extra=gain*smooth(far,0,45)
  if(line.highway)p.extra=DECKHALF+.05-lane+(HIGHWAY-DECKHALF-.05)*smooth(min(k,line.length-1-k)*1.85,8,90)
  p.half=lane+p.extra
 }
}
// A bend is wider than a straight: up to 1.6 m more tarmac where the road turns hardest.
for(const line of roads.slice(0,country)){
 const n=line.length,more=line.map((p,i)=>{const a=line[max(0,i-5)],b=line[min(n-1,i+5)],u=p.x-a.x,v=p.z-a.z,w=b.x-p.x,q=b.z-p.z,turn=abs(Math.atan2(u*q-v*w,u*w+v*q))/(hypot(u,v)+hypot(w,q)||1)*2;return i<5||i>n-6?0:1.6*smooth(turn,.009,.034)})
 for(let k=0;k<6;k++)for(let i=1;i<n-1;i++)more[i]=(more[i-1]+2*more[i]+more[i+1])/4
 for(let i=0;i<n;i++){const p=line[i],k=more[i]*min(1,p.extra);p.extra+=k;p.half+=k}
}
for(const [name,u,v,yaw,side,about] of [
 [metro.name,0,-30,1,13,'The scramble crossing in the heart of the city. Towers and neon all around, the expressway two blocks west and east.'],
 ['Akari Lane',-42.95,-74,-1,3.9,'A narrow brick lane full of lanterns and light boxes, three blocks long. It crosses Harbour Avenue beside the scramble and ends at the monorail station.'],
 ['Old Hoshimi',-492,490,1,8.2,'Tiled roofs, narrow lanes and power lines. The five-storey pagoda stands one block north-east.'],
 ['Hoshimi Stadium',0,420,1,13,'Take the tunnel on the north or south side and drive out onto the pitch. The city park is across the avenue.'],
 ['Hoshimi Harbour',492,418,-1,8.2,'Container stacks, trucks and a ship under the cranes. The gate is straight ahead.'],
 ['South Quarter',0,934,1,13,'The newer half of the city: a second skyline along Bayfront Avenue, quiet gardens and hotels that look out over the open bay.'],
 [circuit.name,-672,0,2,7.4,'A three-kilometre race circuit at the end of Harbour Avenue: two long straights, a climb of one in six and fourteen corners. Keep left at the pit straight and the lap is yours.']]){
 const [x,z]=metroPoint(u,v);outposts.push({x,z,yaw:yaw*Math.PI/2,name,place:'the southern bay',region:19,metro:true,side,about})}
outposts.push({x:strip.x,z:strip.north+22,yaw:-Math.PI/2,name:strip.name,place:'the eastern sea',region:19,metro:true,side:20,about:'Four and a half kilometres of dead straight, level tarmac on an island of its own. No bends, no traffic, nothing to hit: find out what your car can really do. The Harbour Bridge leads here from the end of Harbour Avenue, the Coast Bridge from the country. Turn round at either end.'})
prepareBiomes(bounds,districts,roads)

export function region(x,z){
 if(!outside(x,z))return null
 let best=Infinity,area
 for(const d of districts){
  const v=(x-d.x)**2+1.3*(z-d.z)**2
  if(v<best){best=v;area=d}
 }
 return area
}
// Road pieces by map square. A square lists every piece that comes within reach of it.
const SQUARE=14
const cell=(x,z)=>floor(x/SQUARE)*1000+floor(z/SQUARE)
export function register(map,seg,reach,size=SQUARE,key=cell){
 const {x,z,dx,dz}=seg,l=dx*dx+dz*dz||1,far=reach+size*.7072
 for(let u=floor((min(x,x+dx)-reach)/size);u<=floor((max(x,x+dx)+reach)/size);u++)for(let v=floor((min(z,z+dz)-reach)/size);v<=floor((max(z,z+dz)+reach)/size);v++){
  const a=(u+.5)*size-x,b=(v+.5)*size-z,t=clamp((a*dx+b*dz)/l,0,1);if((a-t*dx)**2+(b-t*dz)**2>far*far)continue
  const k=key(a+x,b+z);if(!map.has(k))map.set(k,[]);map.get(k).push(seg)
 }
}
const grid=new Map(),passCells=new Map(),highCells=new Map(),joinCells=new Map(),BANK=30,RAMP=80
for(const line of roads)if(!line.circuit&&(!line.metro||line.spur))for(let i=1;i<line.length;i++){
 const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,extra=a.extra||0
 const seg={x:a.x,z:a.z,a,b,y:a.y,dy:b.y-a.y,dx,dz,inv:1/(dx*dx+dz*dz),extra,wider:(b.extra||0)-extra}
 register(grid,seg,12+max(extra,extra+seg.wider))
 if(line.highway)register(highCells,seg,RAMP+HIGHWAY)
 else if(a.y>.01||b.y>.01)register(passCells,seg,24)
}
// Distance to the nearest road, less what that road has gained in width.
export function approachDistance(x,z){
 const list=grid.get(cell(x,z))
 if(!list)return 12
 let best=12
 for(const s of list){
  const u=x-s.x,v=z-s.z,t=clamp((u*s.dx+v*s.dz)*s.inv,0,1),d=(u-t*s.dx)**2+(v-t*s.dz)**2,e=s.extra+t*s.wider
  if(best+e>0&&d<(best+e)**2)best=Math.sqrt(d)-e
 }
 return best
}
// Country roads that come near the highway.
for(const line of roads)if(!line.circuit&&!line.metro&&!line.highway)for(let i=1;i<line.length;i++){
 const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;if(highCells.has(cell(a.x,a.z)))register(joinCells,{x:a.x,z:a.z,dx,dz,inv:1/(dx*dx+dz*dz)},28)
}
// 1 on a country road, 0 well away from it.
function joining(x,z){
 const list=joinCells.get(cell(x,z));if(!list)return 0
 let best=784;for(const s of list){const u=x-s.x,v=z-s.z,t=clamp((u*s.dx+v*s.dz)*s.inv,0,1);best=min(best,(u-t*s.dx)**2+(v-t*s.dz)**2)}
 return 1-smooth(Math.sqrt(best),8,28)
}
// The highway is level from edge to edge and rises gently. The country falls or climbs
// to it over a grassy bank, a road over a long ramp that a car can take at speed.
function graded(x,z,base){
 const list=highCells.get(cell(x,z));if(!list||highway.level!==true)return base
 let best=1e9,y=0,half=0
 for(const s of list){
  const u=x-s.x,v=z-s.z,t=clamp((u*s.dx+v*s.dz)*s.inv,0,1),d=(u-t*s.dx)**2+(v-t*s.dz)**2
  if(d<best){best=d;y=s.a.y+t*(s.b.y-s.a.y);half=s.a.half+t*(s.b.half-s.a.half)}
 }
 const off=Math.sqrt(best)-half;if(off>=RAMP)return base
 return y+(base-y)*smooth(off,1.4,off<=1.4?BANK:BANK+(RAMP-BANK)*joining(x,z))
}
function hollow(x,z,a,b,w,h){
 const u=(x-a)/w,v=(z-b)/h
 return (Math.sqrt(u*u+v*v)-1)*min(w,h)
}
// Small spatial buckets keep the number of distance tests independent of
// the number of towns and lakes, including during terrain construction.
const localKey=(x,z)=>floor(x/80)*1000+floor(z/80)
function nearby(entries){
 const cells=new Map()
 for(const e of entries){
  for(let u=-e.range;u<=e.range;u+=80)for(let v=-e.range;v<=e.range;v+=80){
   const key=localKey(e.x+u,e.z+v)
   if(!cells.has(key))cells.set(key,[])
   cells.get(key).push(e)
  }
 }
 return cells
}
const basins=nearby([
 [-595,25,102,83,1],[365,-375,104,72,1],[710,620,113,97,1],[-126,656,96,66,.72],
 [-372,-213,79,36],[-163,68,31,76],[65,443,77,32],[102,484,24,64],
 [279,246,60,99],[633,177,42,65],[388,487,47,36],[-228,531,44,57],
 [-772,-609,39,33],[-422,-575,116,43],[-403,-577,70,69],
 [139,-635,58,39],[1145,-588,57,51],[-932,-72,102,63],
 [-879,-110,49,71],[-959,375,67,92],[1100,307,64,65],
 [1091,309,83,31],[-898,838,26,28],[35,936,84,38],
 [615,898,65,21],[591,913,27,19],[1120,830,31,42],
 // Sea inlets break up the outer shore and frame the headlands.
 [-1212,-353,94,105],[-1208,108,66,103],[-1197,775,102,121],
 [-706,1110,174,90],[-121,1110,101,132],[343,1083,75,92],
 [787,1092,118,82],[1351,631,80,107],[1408,-23,108,106],
 [1395,-721,90,88],[940,-925,60,40],[210,-850,66,56],
 [-587,-824,120,46],[-1187,-847,70,123],
 // Mountain lakes and the bays of the far north.
 [-560,-1245,62,46],[-940,-1255,54,58],[-330,-1590,44,34],[235,-1200,72,38],[610,-1440,44,58],[720,-1180,40,60],[1080,-1260,52,40],
 [-1228,-1130,80,95],[-1130,-1750,120,90],[60,-1905,150,70],[640,-1900,120,64],[1370,-1130,84,80],[1340,-1660,120,110],[-430,-1890,90,66]
].map(([x,z,w,h,strength=.51])=>({x,z,w,h,strength,range:80*Math.ceil((max(w,h)*(1+56/min(w,h)))/80)})))
export function coast(x,z,d){
 if(onStrip(x))return stripShore(x,z)
 const tide=.5*sin(x*.38+z*.44)+1.04*sin(x*.21-.093*z)
 const surf=13*sin(.038*x+.021*z)+8*cos(.057*z-.014*x)+4*sin(.091*x-.135*z)+tide
 const u=(x-90)/1302,v=(z-140)/(z<140?2068:927)
 const uu=u*u*u*u,vv=v*v*v*v
 let water=min(1392-x,x+1212,z+1932,1092-z,(1-uu*uu-vv*vv)*139+surf)
 const lakes=basins.get(localKey(x,z))
 if(lakes)for(const l of lakes)water=min(water,hollow(x,z,l.x,l.z,l.w,l.h)+l.strength*surf)
 if(x>-160&&x<340&&z>-100&&z<355){
  const inset=max(-93-x+sin(z*.055)*8,x-269+sin(z*.065)*9,
    -z-34+cos(x*.043)*9,z-297+sin(x*.043)*6)
  water=min(water,inset)
 }
 if(water<30&&z>955)water=max(water,42*villageFootprint(x,z)-12)
 water=max(water,9.3+.68*tide-d*1.21-12*smooth(d,8,12))
 // A headland carries the foot of the eastern street bridge out over the bay.
 if(x>660&&x<810&&z>940&&z<1090){const t=clamp((z-985)/52,0,1);water=max(water,54+.4*surf-1.35*hypot(x-722-24*t,z-985-52*t))}
 return z>1130?max(water,metroShore(x,z),ringShore(x,z)):water
}
function passHeight(x,z,base){
 const set=passCells.get(cell(x,z))
 if(!set)return base
 let weight=0,total=0
 for(const a of set){
  const u=x-a.x,v=z-a.z,t=clamp((u*a.dx+v*a.dz)*a.inv,0,1)
  const r2=(u-t*a.dx)**2+(v-t*a.dz)**2
  if(r2>=484)continue
  const factor=1/(1+r2*.028),w=factor**3*(1-smooth(r2,150,484))
  weight+=w
  total+=(a.y+t*a.dy)*w
 }
 return base+(total/(weight||1)-base)*smooth(Math.sqrt(weight),.005,.59)
}
function mound(x,z,a,b,w,h){return exp(-(((x-a)/w)**2+((z-b)/h)**2))}
// The outer districts have longer wavelengths than the original technical
// circuits. Hills are broad enough to take at road speed with short, steep
// faces on the unpaved side of the ridge.
function plateau(x,z){
 const folds=7+2.7*sin(x*.013+z*.007)+2*cos(x*.011-z*.016)+1.3*sin(x*.02-z*.013)
 let h=folds
 if(x>640){
  const k=smooth(x,640,860)
  h+=k*(11*mound(x,z,933,545,176,190)+14*mound(x,z,1043,973,142,189))
 }
 if(x< -520){
  const k=smooth(-x,520,760)
  const north=23*mound(x,z,-1054,-577,184,158)+17*mound(x,z,-817,-272,185,158)
  const west=20*mound(x,z,-1146,354,141,174)+18*mound(x,z,-772,324,180,158)
  h+=k*(north+west+18*mound(x,z,-1005,919,164,159))
 }
 if(abs(x)<880){
  const k=1-smooth(abs(x),580,880)
  if(z<0){
   h+=k*(26*mound(x,z,-72,-699,181,160)+19*mound(x,z,323,-564,166,151)
    +14*mound(x,z,525,-527,149,137))
  }else{
   h+=k*(24*mound(x,z,-417,788,161,171)+16*mound(x,z,255,931,122,109)
    +15*mound(x,z,571,750,149,124))
  }
 }
 // The northern range: a broad snow massif with lower ridges to the west and east.
 if(z< -860)h+=smooth(-z,860,1180)*(58*mound(x,z,-60,-1440,430,330)+34*mound(x,z,-740,-1480,330,270)+30*mound(x,z,880,-1370,300,300)+16*mound(x,z,430,-1500,220,240))
 return h
}
function grade(x,z){
 const k=max(smooth(-x,514,780),smooth(x,727,956),smooth(max(-324-z,z-628),0,200))
 let elevation
 if(k===1)elevation=plateau(x,z)
 else{
  const base=oldGrade(x,z)
  elevation=k?base+(plateau(x,z)-base)*k:base
 }
 if(x>740){
  const fold=(z+64)/280,flank=smooth(x,740,1114)*(1-smooth(x,1114,1520))
  const crest=flank*exp(-fold*fold)
  elevation+=53*crest+(7-elevation)*smooth(crest,0,.62)
 }
 return elevation
}
function oldGrade(x,z){
 const valley=4.2+1.6*sin(.026*x+.014*z)+1.2*cos(z*.031-x*.016)+1.1*cos(x*.029-z*.036)
 const west=16*mound(x,z,-346,414,108,155)+11*mound(x,z,-203,-116,122,98)
 const downs=13*mound(x,z,52,-216,172,111)+9*mound(x,z,499,469,119,125)
 const slope=10*mound(x,z,508,-152,146,101)
 const summit=76*mound(x,z,539,106,131,119)+14*mound(x,z,466,89,66,119)
 // Broad shoulders flank a sheltered stream valley. Keep these profiles
 // local so the engineered gradient on Granite Reach remains unchanged.
 let folds=0
 if(x< -220){
  const spur=9*mound(x,z,-457,87,68,124)+8*mound(x,z,-309,121,63,92)
  const cut=4*mound(x,z,-381+19*sin(z*.029),106,48,99)
  const cliff=10*mound(x,z,-475,404,76,85)-6*mound(x,z,-398,473,63,85)
  folds=(spur-cut+cliff)*smooth(-x,220,292)
 }else if(z< -118&&x<220){
  folds=smooth(-z,118,230)*(5*mound(x,z,-40,-240,78,78)-5*mound(x,z,42,-200,57,79))
 }else if(z>360&&x>330){
  folds=smooth(z,360,450)*(7*mound(x,z,560,534,96,98)-4*mound(x,z,501,466,67,62))
 }
 return (valley+west+downs+slope+summit+folds)*smooth(max(-120-x,x-300,-35-z,z-315),0,85)
}
// The first metres of every bridge on the coast: distance outside the deck, distance
// along it from the road that leads to it, and its height there.
let mouths=null
function approach(x,z){
 if(!decks.length||z>1085)return null
 mouths??=[[decks[0].line,DECKHALF],[[...decks[0].line].reverse(),DECKHALF],...decks.filter(d=>d.half===STREET).map(d=>[d.line,STREET])].map(([line,half])=>{const m=[{...line[0],r:0}];m.half=half;for(let i=1;m[m.length-1].r<34;i++){const p=line[i],o=m[m.length-1];m.push({x:p.x,y:p.y,z:p.z,r:o.r+hypot(p.x-o.x,p.z-o.z)})}return m})
 let best=null
 for(const m of mouths)if(abs(m[0].x-x)<62&&abs(m[0].z-z)<62)for(let i=1;i<m.length;i++){
  const a=m[i-1],b=m[i],dx=b.x-a.x,dz=b.z-a.z,l=b.r-a.r;let t=((x-a.x)*dx+(z-a.z)*dz)/(l*l);if(i>1)t=max(0,t);if(i<m.length-1)t=min(1,t)
  const far=hypot(x-a.x-t*dx,z-a.z-t*dz);if(!best||far<best.far)best={far,gap:far-m.half,r:a.r+t*l,y:a.y+max(0,t)*(b.y-a.y)}
 }
 return best&&best.gap<24&&best.r>-7&&best.r<34?best:null
}
// The same for the Coast Bridge: the headland is level with the deck where it begins and falls away under it.
function landfall(x,z,s,top){
 const r=x-coastBridge.from,y=coastDeck(x),gap=abs(z-coastBridge.z)-coastBridge.half
 const met=top+(y-.03-top)*(1-smooth(gap,.6,24))*smooth(r,-7,0)*(1-smooth(r,15.5,27))*smooth(s,0,8)
 return met+(min(met,y-.43-.05*max(0,r-14))-met)*smooth(r,15.5,19)*(1-smooth(gap,1,8))
}
export function transition(x,z,d,s,base){
 let y=0,k=0
 if(x<-95&&x>=-120&&abs(z-118)<18){
  k=smooth(-x,95,101)
 }else if(z<0&&z>=-35&&abs(x-44)<18){
  y=.12*(1-smooth(-z,0,35));k=smooth(-z,0,6)
 }else if(x>266&&x<343&&abs(z-75)<22){
  y=6.1*(1-smooth(x,266,326));k=smooth(x,266,270)*(1-smooth(x,307,343))
 }else if(z>296&&z<354&&abs(x-104)<30){
  y=8.98*(1-smooth(z,296,354));k=smooth(z,296,300)*(1-smooth(z,328,354))
 }
 return base+(y-base)*k*(1-smooth(d,4,10))*smooth(s,0,3)
}
// Survey elongated building sites in road coordinates. Flatten the street
// and immediate frontage, with a gradual transition back to pasture.
const townNames=['Rowan Farm','Honey Fields','Pinecrest','Dawn Orchard','Reed Village']
const sites=nearby(outposts.map((a,i)=>{
 a.village=!a.city&&!a.metro&&(i>=32?i%4===0:townNames.includes(a.name))
 return {x:a.x,z:a.z,level:a.y||grade(a.x,a.z),range:a.village?240:80,
  tx:cos(a.yaw),tz:-sin(a.yaw),length:a.village?(i>=32?80:49):0,region:a.region,name:a.name}
}).filter(a=>a.region!==4&&a.name!=='Skylark Gate'&&a.name!==city.name&&!a.metro))
function frontage(a,u,v){
 if(a.region<8)return 1-smooth(Math.sqrt(u*u+v*v),39,102)
 const along=abs(u*a.tx+v*a.tz),across=abs(v*a.tx-u*a.tz)
 return (1-smooth(along,a.length,a.length+93))*(1-smooth(across,29,133))
}
export function villageFootprint(x,z){
 const list=sites.get(localKey(x,z))
 let k=0
 if(list)for(const a of list)if(a.length)k=max(k,frontage(a,x-a.x,z-a.z))
 return k
}
export function relief(x,z,d,s){
 if(onStrip(x))return stripHeight(s)
 if(s<=0)return max(-5,s*.31)
 if(z>1180&&metroShore(x,z)>0)return metro.level
 if(z>1130&&x<circuit.east)return ringHeight(x,z,s)
 let line=grade(x,z),blend=smooth(d,5.3,12)
 const list=sites.get(localKey(x,z))
 if(list)for(const a of list){
  const u=x-a.x,v=z-a.z
  const k=a.length?frontage(a,u,v):(1-smooth(Math.sqrt(u*u+v*v),4,27))*(a.region<8?1:.22)
  line+=(a.level-line)*k
  blend*=1-k
 }
 // Valdoro stands on levelled ground that climbs gently towards the cathedral.
 // Its suburbs scale the steep slopes just outside the ring road.
 const town=townGround(x,z)
 if(town>0){line+=(townLevel(x,z)-line)*town;blend*=1-town}
 if(abs(x-city.x)<200&&abs(z-city.z)<220){
  const slope=smooth(openness(x,z),9,33)*(1-smooth(town,.55,1))
  line+=slope*(z<city.z+40?25:13)*smooth(town,0,.12)
 }
 const ridge=1.42*sin(x*.121+.05*z)+.92*cos(z*.16-x*.065)+.24*sin(z*.49+x*.27)
 const rough=(ridge+2.56*sin(x*.059-z*.043)+1.32*cos(x*.032+z*.1))*blend
 // Whole mountains, mesas and dunes rise between the roads, clear of towns.
 const form=blend>.2?landform(x,z,s)*blend:0
 const hills=max(0,form+line+rough*(.7+min(line/24,1.35))*smooth(max(-120-x,x-300,-35-z,z-315),0,28))
 const shoreFade=smooth(s,0,27)
 const top=graded(x,z,passHeight(x,z,transition(x,z,d,s,hills*(shoreFade+(1-shoreFade)*(1-smooth(d,5,12))))))
 if(x>1330&&abs(z-coastBridge.z)<40)return landfall(x,z,s,top)
 if(z<985||z>1130)return top
 // Keep the ground below the approach of the bridges.
 const k=z>1020?deckAt(x,z):null,below=k&&k.gap<9&&d>4.5?min(top,k.y-.22-.6*smooth(d,4.5,12)+5*smooth(k.gap,1.5,9)):top
 const q=approach(x,z);if(!q)return below
 // The coast road and its verges meet the expressway deck at one level. The ground
 // then drops away under the span.
 const met=below+(q.y-.03-below)*(1-smooth(q.gap,.6,24))*smooth(q.r,-7,0)*(1-smooth(q.r,14,30))
 // It drops only underneath, so a road that joins from the side meets the deck level.
 return met+(min(met,below,q.y-.43)-met)*smooth(q.r,12,16)*(1-smooth(q.gap,-1.4,-.4))
}
// Survey the highway: the ground it crosses, smoothed until no slope is steeper than
// about one in eighteen and no crest unsettles a fast car.
{
 if(!eased.highway?.[0]?.[2]){
 const n=highway.length,ends=[BRIDGE[1],BRIDGE[0]]
 let y=highway.map((p,i)=>i<14?ends[0]:i>n-15?ends[1]:max(3.4,relief(p.x,p.z,0,30)))
 for(let k=0;k<420;k++){const o=y;y=o.map((v,i)=>i<8?ends[0]:i>n-9?ends[1]:(o[i-1]+2*v+o[i+1])/4+.04*(o[max(0,i-4)]+o[min(n-1,i+4)]-2*v))}
 highway.forEach((p,i)=>{p.y=y[i]});}else{for(let i=0;i<14;i++){highway[i].y=BRIDGE[1];highway.at(-1-i).y=BRIDGE[0]}}
 highway.level=true
}
// Country roads that simply lie on the land take its short steep steps with them. Survey those too: no more than
// about one in seven, and both ends stay where they meet other roads. Only the stretches that change are laid anew.
for(const line of roads){
 if(!line.paved||line.metro||line.circuit||line.highway||line.length<30||line.some(p=>p.y>.01))continue
 const n=line.length,ground=line.map(p=>relief(p.x,p.z,0,30)),gap=line.map((p,i)=>i?hypot(p.x-line[i-1].x,p.z-line[i-1].z):0);let y=[...ground]
 for(let k=0;k<400;k++)for(let i=1;i<n;i++){
  const most=.13*gap[i],over=y[i]-y[i-1],push=(abs(over)-most)/2*(over>0?1:-1);if(abs(over)<=most)continue
  if(i-1<6)y[i]-=2*push;else if(i>n-7)y[i-1]+=2*push;else{y[i]-=push;y[i-1]+=push}
 }
 for(let k=0;k<24;k++)y=y.map((v,i)=>i<6||i>n-7?v:(y[i-1]+2*v+y[i+1])/4)
 const moved=y.map((v,i)=>abs(v-ground[i])>.06),laid=moved.map((_,i)=>moved.slice(max(0,i-14),i+15).some(Boolean))
 for(let i=1;i<n;i++)if(laid[i]||laid[i-1]){const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;register(passCells,{x:a.x,z:a.z,y:y[i-1],dy:y[i]-y[i-1],dx,dz,inv:1/(dx*dx+dz*dz)},24)}
}
