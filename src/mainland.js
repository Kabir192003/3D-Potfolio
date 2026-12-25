import {prepareBiomes,landform,openness} from './biomes.js'
import {city,ring,streets,cityPoint,townGround,townLevel} from './citymap.js'
import {metro,metroShore,metroPoint,grid as cityGrid,expressway,ramps,arches,decks,addDeck,deckAt,DECKHALF,RAMPHALF,STREET} from './metromap.js'
import {lap,access,behind,ACCESS,pitLane,PITHALF,ring as circuit,ringShore,ringHeight} from './circuitmap.js'
import {uplands} from './uplands.js'
import {CatmullRomCurve3,Vector3,MathUtils} from 'three'
const {cos,sin,abs,min,max,hypot,floor,exp}=Math
const {smoothstep:smooth,clamp}=MathUtils
export const bounds={west:-1240,east:1420,north:-840,south:2240}
// The seeded scenery of the main island was laid out on this frame.
export const mainlandSouth=1120
export const outside=(x,z)=>x< -120||x>300||z< -35||z>315
export const roads=[],districts=[],outposts=[]
function road(points,loop=false){
 const spline=new CatmullRomCurve3(points.map(([x,z,y])=>new Vector3(x,typeof y==='number'?y:0,z)),loop)
 spline.arcLengthDivisions=1600
 const line=spline.getSpacedPoints(Math.ceil(spline.getLength()/1.85))
 roads.push(line)
 return line
}

// Landmarks are control points. Districts share junctions and country lanes.
function course(name,x,z,points){
 const id=districts.length,line=road(points,true)
 districts.push({name,x,z,id,line})
 for(const [a,b,y,place] of points){
  const label=place||typeof y==='string'&&y
  if(!label)continue
  const p=line.reduce((best,p)=>hypot(a-p.x,b-p.z)<hypot(a-best.x,b-best.z)?p:best)
  const next=line[(line.indexOf(p)+3)%(line.length-1)]
  outposts.push({x:a,z:b,yaw:Math.atan2(p.z-next.z,next.x-p.x),name:label,place:name,region:id})
 }
 return line
}
course('Rowan Sound',-379,-228,[
 [-415,-299,'North Light'],[-363,-327],[-312,-310],[-279,-269],[-217,-282],[-142,-251,'Rowan Farm'],
 [-173,-203],[-248,-218],[-286,-185],[-269,-139],[-305,-103],[-372,-92,'Tidewatch'],
 [-429,-61],[-502,-111],[-488,-163],[-540,-201,'Kelp Bay'],[-507,-252],[-448,-252]
])
course('Skylark Downs',59,-195,[
 [6,-308,'Sky Mill'],[72,-324],[147,-280],[199,-298],[276,-265,'Honey Fields'],
 [239,-220],[165,-211],[132,-156],[165,-98],[114,-76],[58,-111,'Skylark Gate'],
 [18,-152],[-34,-134],[-81,-170,'Long Beach'],[-142,-251],[-99,-286],[-62,-256]
])
course('Juniper Cape',532,-215,[
 [459,-302,'Juniper Point'],[525,-322],[588,-275],[659,-286],[696,-212,'Copper Lantern'],
 [654,-172],[588,-185],[569,-138],[631,-85],[609,-51],[539,-71,'Cedar Camp'],
 [455,-109],[426,-164],[371,-151],[333,-196,'Pinecrest'],[396,-253]
])
course('Mallow Banks',-411,117,[
 [-405,7,'Dawn Orchard'],[-355,29],[-310,-10],[-232,1],[-219,56],[-255,72],[-266,86],[-251,103],
 [-217,128,'Mallow Ferry'],[-263,161],[-311,147],[-358,197],[-343,241],[-354,279,'Whale Rock'],
 [-389,276],[-407,249],[-428,185],[-499,186,'Bankside Mill'],[-536,122],[-475,105],[-452,54]
])
// Engineering elevations in metres for both sides of the mountain.
export const pass=course('Granite Reach',527,167,[
 [365,158,9,'Granite Gate'],[396,194,12],[386,248,16],[426,268,20],[481,236,25,'Quarry Bend'],
 [528,219,28],[542,199,31],[521,183,34],[454,204,41],[427,184,44],[448,161,47],
 [512,155,53],[536,139,56],[524,119,59],[464,126,64],[447,108,66],[472,89,69],
 [531,91,74],[557,113,78,'High Tor'],[592,125,77],[610,105,73],[582,73,69],
 [514,57,62],[494,34,58],[520,12,54],[603,39,45],[656,21,39,'Cloud Rest'],
 [637,-6,35],[562,-24,26],[494,-19,20],[465,15,16],[394,26,12],[349,67,9]
])
course('Heather Cliffs',-405,451,[
 [-478,351,'Red Bluff'],[-449,292],[-395,310],[-386,373],[-316,396],
 [-249,355],[-185,379,'Foxglove Hill'],[-135,452],[-198,481],[-273,463],[-286,523],
 [-347,582,'Heather Beacon'],[-415,537],[-458,551],[-524,509,'Driftwood'],[-537,434],[-481,408]
])
course('Fernwater',77,471,[
 [114,371,'Fern Lodge'],[178,340],[219,372],[195,416],[260,462,'Marsh Mill'],
 [215,521],[146,534],[132,588],[59,608,'Sand Dollar'],[12,570],[20,507],
 [-46,477],[-108,512,'Willowmere'],[-134,439],[-88,390],[-21,416],[33,380]
])
course('Southwind',531,488,[
 [400,370,'Reed Village'],[494,389],[580,340],[624,392],[694,411,'Windward'],
 [730,485],[693,532],[601,520],[542,598,'South Light'],[450,584],[402,528],
 [338,532,'Salt Barns'],[299,493],[335,419]
])
const j=(id,i)=>{const p=outposts[id*4+i];return [p.x,p.z]}
road([[-142,-251],[-135,-211],[-105,-190],[-119,-163],[-177,-131],[-185,-81],[-155,-4],[-189,22],[-219,56]])
road([[-507,-252],[-433,-215],[-407,-157],[-351,-163],[-286,-185]])
road([[-429,-61],[-482,-20],[-452,54]])
road([[-372,-92],[-337,-50],[-310,-10],[-300,52],[-266,86]])
road([[18,-152],[43,-203],[108,-232],[147,-280]])
road([[239,-220,7.27],[295,-239,5.4],[333,-196,6.6],[327,-134,6.46],[389,-87,9],[394,26,12]])
road([[396,-253],[467,-218],[517,-237],[588,-185]])
road([[609,-51],[680,-69],[722,-10],[711,24],[685,56],[711,108],[693,138],[674,176],[702,239],[633,287],[580,340]])
road([[349,67],[316,24],[346,-48],[284,-102],[208,-79],[165,-98]])
road([[-475,105],[-422,142],[-372,124],[-373,76],[-300,52],[-266,86]])
road([[-536,122],[-550,193],[-503,229],[-533,293],[-478,351]])
road([[-354,279],[-294,253],[-268,298],[-212,290],[-185,379]])
road([[-217,128],[-156,183],[-182,242],[-268,298]])
road([[-537,434],[-495,444],[-464,476],[-439,468],[-427,437],[-391,423],[-361,435],[-331,425],[-316,396]])
road([[-415,537],[-389,488],[-321,478],[-273,463]])
road([[-347,582],[-274,610],[-199,572],[-146,582],[-108,512]])
road([[-88,390],[-126,342],[-185,379]])
road([[20,507],[58,475],[106,495],[147,440],[195,416]])
road([[260,462],[282,418],[335,419]])
road([[132,588],[216,592],[249,556],[322,582],[402,528]])
road([[219,372,3.22],[287,334,4],[320,278,6],[386,248,16]])
road([[426,268,20],[461,307,13],[434,336,9],[400,370,7.27]])
road([[481,236,25],[583,253,16],[633,287,10.81]])
road([[494,389],[470,434],[528,458],[577,427],[601,470],[693,532]])
road([[450,584],[482,562],[486,530],[465,494],[481,474],[510,483],[528,458]])
// Secondary circuits branch at existing bends. The north shore follows
// the inlet, then climbs into the folds of the downs and the cedar forest.
road([[-507,-252],[-503,-277],[-478,-287],[-451,-316],[-415,-299]])
road([[-502,-111],[-471,-133],[-446,-104],[-412,-112],[-407,-157]])
export const skylarkBends=road([[-62,-256],[-33,-275],[-6,-245],[-18,-207],[-53,-206],[-81,-211],[-91,-192],[-81,-170]])
road([[-18,-207],[12,-188],[43,-203]])
road([[147,-280],[188,-265],[204,-241],[165,-211]])
export const cedarRun=road([[467,-218],[458,-195],[468,-179],[492,-174],[518,-148],[498,-116],[455,-109]])
road([[518,-148],[538,-167],[569,-138]])
// West bank orchards, pastureland and the ridge above Heather Cliffs.
road([[-452,54],[-421,65],[-394,50],[-373,76]])
road([[-422,142],[-445,162],[-428,185]])
road([[-407,249],[-449,237],[-468,208],[-499,186]])
road([[-449,292],[-411,276],[-389,276]])
road([[-478,351],[-444,342],[-426,377],[-389,392],[-391,423]])
road([[-464,476],[-477,507],[-458,551]])
road([[-321,478],[-333,509],[-373,526],[-347,582]])
// Low roads run along the reed beds. A second route high above the eastern
// shore gives a choice between the long sweep and the tight valley bends.
road([[-88,390],[-74,426],[-98,458],[-78,481],[-46,477]])
export const reedBanks=road([[195,416],[219,451],[200,479],[166,481],[146,534]])
road([[249,556],[230,527],[260,462]])
road([[580,340],[557,381],[577,427]])
export const eastBends=road([[601,470],[630,441],[661,457],[694,411]])
export const southLight=road([[542,598],[531,562],[566,534],[566,499],[601,470]])
export const oceanRoad=road([[711,108],[741,141],[728,169],[738,201],[702,239]])
road([[-88,118],[-123,116],[-163,91],j(3,1)])
road([[44,4],[45,-26],[51,-62],j(1,2)])
road([[266,75],[298,75],[323,89],[349,67]])
road([[104,296],[104,322],[96,345],j(6,0)])

uplands(course,road)
const country=roads.length
// The town streets come last, so the numbering of the older roads is stable.
road(ring,true).paved=true
for(const line of streets)road(line).paved=true
{const [x,z]=cityPoint(-19,0);outposts.push({x,z,yaw:-city.turn,name:city.name,place:'Windrush',region:11,city:true})}
// Road heights where the two bridges leave the coast road.
const BRIDGE=[11.13,11.16],LANDING=[8.05,6.45]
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
  const line=road(spur);line.paved=line.metro=line.spur=true
 }
}
// Coast Highway: two lanes each way. It leaves the city over the east bridge, runs
// round the whole country between the districts and comes back to the west bridge, so
// together with the expressway it is one endless loop.
export const highway=road([
 [464,1034],[462,1008],[463,950],[462,880],[445,800],[424,715],[441,664],[500,641],[590,652],[690,648],
 [770,612],[806,535],[806,440],[814,330],[803,215],[800,100],[789,-10],[797,-110],[786,-196],[735,-262],
 [660,-306],[575,-352],[470,-374],[350,-380],[215,-372],[90,-388],[-40,-381],[-170,-392],[-320,-390],[-460,-396],
 [-565,-388],[-622,-335],[-634,-240],[-622,-120],[-606,10],[-618,130],[-612,250],[-598,360],[-604,470],[-594,570],
 [-530,633],[-420,640],[-290,636],[-150,652],[-40,662],[42,704],[94,784],[126,872],[156,955],[170,1006],[172,1029]
])
highway.paved=highway.highway=true
// The race circuit on the headland west of the city, its pit lane and the road that leads
// to it. They bring their own ground (circuitmap.js).
for(const [points,half] of [[[...lap,lap[0]],circuit.half],[pitLane,PITHALF],[access,ACCESS],[behind,ACCESS]]){
 const line=points.map(p=>{const v=new Vector3(p.x,p.y,p.z);v.half=half;v.extra=max(0,half-3.95);if(p.line!=null)v.line=p.line;return v})
 line.paved=line.circuit=true;if(half!==ACCESS)line.raced=true;roads.push(line)
}
// Half the width of the tarmac or gravel at every point. A country road has two full
// lanes and a hard strip, a trail two cars side by side, the highway two carriageways.
// extra is what a road has gained over the lanes the scenery was laid out for; every
// distance to a road is measured from there, so verges, trees and banks move with it.
export const PAVED=3.95,TRAIL=2.95,HIGHWAY=11.4
for(const [i,line] of roads.entries()){
 if(line.metro||line.circuit)continue
 line.paved??=(i<33&&![5,6,9,12,17,21,25,27,32].includes(i))||i>=54&&i<58
 const lane=line.paved?PAVED:TRAIL,gain=line.highway?HIGHWAY-lane:i>=country?0:line.paved?1.75:1.45
 for(const [k,p] of line.entries()){
  // Roads narrow where they enter the old valley, the highway where it meets a bridge.
  const far=max(-120-p.x,p.x-300,-35-p.z,p.z-315)
  p.extra=gain*smooth(far,0,45)
  if(line.highway)p.extra=DECKHALF+.05-lane+(HIGHWAY-DECKHALF-.05)*smooth(min(k,line.length-1-k)*1.85,8,90)
  p.half=lane+p.extra
 }
}
for(const [name,u,v,yaw,side,about] of [
 [metro.name,0,-30,1,13,'The scramble crossing in the heart of the city. Towers and neon all around, the expressway two blocks west and east.'],
 ['Akari Lane',-42.95,-74,-1,3.9,'A narrow brick lane full of lanterns and light boxes, three blocks long. It crosses Harbour Avenue beside the scramble and ends at the monorail station.'],
 ['Old Hoshimi',-492,490,1,8.2,'Tiled roofs, narrow lanes and power lines. The five-storey pagoda stands one block north-east.'],
 ['Hoshimi Stadium',0,420,1,13,'Take the tunnel on the north or south side and drive out onto the pitch. The city park is across the avenue.'],
 ['Hoshimi Harbour',492,418,-1,8.2,'Container stacks, trucks and a ship under the cranes. The gate is straight ahead.'],
 [circuit.name,-672,0,2,7.4,'A three-kilometre race circuit at the end of Harbour Avenue: two long straights, a climb of one in six and fourteen corners. Keep left at the pit straight and the lap is yours.']]){
 const [x,z]=metroPoint(u,v);outposts.push({x,z,yaw:yaw*Math.PI/2,name,place:'the southern bay',region:19,metro:true,side,about})}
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
const grid=new Map(),passCells=new Map(),highCells=new Map(),BANK=30
for(const line of roads)if(!line.circuit&&(!line.metro||line.spur))for(let i=1;i<line.length;i++){
 const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,extra=a.extra||0
 const seg={x:a.x,z:a.z,a,b,y:a.y,dy:b.y-a.y,dx,dz,inv:1/(dx*dx+dz*dz),extra,wider:(b.extra||0)-extra}
 register(grid,seg,12+max(extra,extra+seg.wider))
 if(line.highway)register(highCells,seg,BANK+HIGHWAY)
 else if(a.y>.01||b.y>.01)register(passCells,seg,22)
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
// The highway is level from edge to edge and rises gently. The country falls or climbs
// to it over a grassy bank.
function graded(x,z,base){
 const list=highCells.get(cell(x,z));if(!list||highway.level!==true)return base
 let best=1e9,y=0,half=0
 for(const s of list){
  const u=x-s.x,v=z-s.z,t=clamp((u*s.dx+v*s.dz)*s.inv,0,1),d=(u-t*s.dx)**2+(v-t*s.dz)**2
  if(d<best){best=d;y=s.a.y+t*(s.b.y-s.a.y);half=s.a.half+t*(s.b.half-s.a.half)}
 }
 return y+(base-y)*smooth(Math.sqrt(best)-half,1.4,BANK)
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
 [1317,-721,113,88],[807,-841,149,92],[177,-817,74,81],
 [-587,-824,156,56],[-1087,-847,96,123]
].map(([x,z,w,h,strength=.51])=>({x,z,w,h,strength,range:80*Math.ceil((max(w,h)*(1+56/min(w,h)))/80)})))
export function coast(x,z,d){
 const tide=.5*sin(x*.38+z*.44)+1.04*sin(x*.21-.093*z)
 const surf=13*sin(.038*x+.021*z)+8*cos(.057*z-.014*x)+4*sin(.091*x-.135*z)+tide
 const u=(x-90)/1302,v=(z-140)/927
 const uu=u*u*u*u,vv=v*v*v*v
 let water=min(1392-x,x+1212,z+812,1092-z,(1-uu*uu-vv*vv)*139+surf)
 const lakes=basins.get(localKey(x,z))
 if(lakes)for(const l of lakes)water=min(water,hollow(x,z,l.x,l.z,l.w,l.h)+l.strength*surf)
 if(x>-160&&x<340&&z>-100&&z<355){
  const inset=max(-93-x+sin(z*.055)*8,x-269+sin(z*.065)*9,
    -z-34+cos(x*.043)*9,z-297+sin(x*.043)*6)
  water=min(water,inset)
 }
 if(water<30&&z>955)water=max(water,42*villageFootprint(x,z)-12)
 water=max(water,9.3+.68*tide-d*1.21-12*smooth(d,8,12))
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
 return passHeight(x,z,valley+west+downs+slope+summit+folds)*smooth(max(-120-x,x-300,-35-z,z-315),0,85)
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
 return {x:a.x,z:a.z,level:grade(a.x,a.z),range:a.village?240:80,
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
 const top=graded(x,z,transition(x,z,d,s,hills*(shoreFade+(1-shoreFade)*(1-smooth(d,5,12)))))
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
 const n=highway.length,ends=[BRIDGE[1],BRIDGE[0]]
 let y=highway.map((p,i)=>i<14?ends[0]:i>n-15?ends[1]:max(3.4,relief(p.x,p.z,0,30)))
 for(let k=0;k<420;k++){const o=y;y=o.map((v,i)=>i<8?ends[0]:i>n-9?ends[1]:(o[i-1]+2*v+o[i+1])/4+.04*(o[max(0,i-4)]+o[min(n-1,i+4)]-2*v))}
 highway.forEach((p,i)=>{p.y=y[i]});highway.level=true
}
