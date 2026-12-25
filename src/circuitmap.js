// Plan of the Hoshimi Ring, the race circuit on the headland west of the city: its line
// and gradients, the shore around it, the access road and the pit lane. Pure layout data,
// shared by terrain, navigation, physics, the race calendar and the builder.
import {CatmullRomCurve3,Vector3} from 'three'
const {hypot,min,max,abs,floor,sin,cos,atan2}=Math,clamp=(v,a,b)=>min(b,max(a,v)),ease=(v,a,b)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
export const ring={name:'Hoshimi Ring',half:6.4,x:-740,z:1700,west:-1228,east:-264,north:1212,south:2222}
// Driven clockwise. x, z and the height of the road in metres. A straight carries several
// points in one line, so the curve through them stays straight.
const plan=[
 // Pit straight, south along the city side.
 [-384,1400,6],[-384,1470,6.2],[-384,1560,6.8],[-384,1660,7.6],[-384,1760,8.6],[-384,1850,9.6],[-384,1915,10.2],
 // Hairpin, then down to the foot of the climb.
 [-386,1950,10.3],[-398,1972,10],[-419,1976,9.4],[-438,1960,8.4],[-456,1930,6.6],[-482,1888,4.4],[-508,1850,3.4],
 // Left, right and left again up a slope of one in six.
 [-532,1822,4.2],[-562,1810,8],[-590,1816,13.6],[-617,1822,19.6],[-648,1822,24.4],[-682,1832,27],
 // The long straight, still rising.
 [-740,1856,28.6],[-810,1885,30.4],[-880,1914,32.4],[-950,1943,34.6],[-1020,1972,36.8],[-1072,1993.5,38.2],
 // Right, left and right over the summit.
 [-1106,2005,38.8],[-1130,1996,38.8],[-1141,1974,38.4],[-1156,1951,37.6],[-1166,1922,36],[-1156,1892,33.8],[-1130,1874,31.4],
 // Down to a tight hairpin and back.
 [-1092,1862,28.2],[-1050,1850,25],[-1012,1838,22.4],[-990,1822,21],[-990,1800,20.2],[-1010,1786,19.4],[-1044,1782,18],
 // One long double right on the hillside.
 [-1086,1772,16.2],[-1122,1746,14.6],[-1140,1706,13.2],[-1132,1664,12],[-1102,1636,11.2],
 // Right and left, then the fast sweep back north.
 [-1066,1618,10.8],[-1042,1594,10.4],[-1036,1562,10],[-1048,1528,9.4],[-1072,1494,8.8],[-1092,1452,8.2],
 [-1094,1406,7.6],[-1072,1364,7.2],[-1030,1336,7],[-976,1324,7],
 // Flat out along the northern shore.
 [-910,1326,7.2],[-840,1338,7.6],[-770,1346,7.9],[-700,1340,7.8],[-630,1322,7.3],[-566,1308,6.8],[-510,1305,6.4],
 // Right, left and right again on to the pit straight.
 [-474,1310,6.2],[-456,1326,6.1],[-446,1344,6],[-428,1354,6],[-406,1356,6],[-390,1370,6]
]
// Evenly spaced points along the middle of the track, about 1.85 m apart. Each knows its
// heading, its bend (1 / radius, positive to the right) and the ground kept clear beside it.
const smoothRun=(v,n,times,loop=true)=>{for(let k=0;k<times;k++){const o=v.slice(),m=v.length;for(let i=0;i<m;i++){const a=loop?o[(i+m-1)%m]:o[max(0,i-1)],b=loop?o[(i+1)%m]:o[min(m-1,i+1)];v[i]=(a+2*o[i]+b)/4}}return v}
export const START=1590
export const lap=(()=>{
 const s=new CatmullRomCurve3(plan.map(([x,z,y])=>new Vector3(x,y,z)),true,'centripetal');s.arcLengthDivisions=4000
 const p=s.getSpacedPoints(floor(s.getLength()/1.85)).slice(0,-1)
 // Even out the bends and the gradient, so that no kink, crest or dip has an edge.
 for(const [axis,times] of [['x',14],['z',14],['y',60]]){const v=smoothRun(p.map(q=>q[axis]),0,times);p.forEach((q,i)=>{q[axis]=v[i]})}
 // The lap is counted from the start line, two thirds of the way back along the pit straight.
 const line=p.reduce((b,q,i)=>abs(q.x+384)<2&&abs(q.z-START)<abs(p[b].z-START)?i:b,p.findIndex(q=>abs(q.x+384)<2));p.unshift(...p.splice(line))
 const n=p.length,at=i=>p[(i%n+n)%n];let run=0
 p.forEach((q,i)=>{
  const a=at(i-1),b=at(i+1),l=hypot(b.x-a.x,b.z-a.z);q.tx=(b.x-a.x)/l;q.tz=(b.z-a.z)/l;q.nx=-q.tz;q.nz=q.tx;q.s=run;run+=hypot(b.x-q.x,b.z-q.z)
  const c=at(i-4),d=at(i+4),t=atan2(d.z-q.z,d.x-q.x)-atan2(q.z-c.z,q.x-c.x);q.bend=atan2(sin(t),cos(t))/((hypot(d.x-q.x,d.z-q.z)+hypot(q.x-c.x,q.z-c.z))/2)
 })
 const bend=smoothRun(p.map(q=>q.bend),0,6);p.forEach((q,i)=>{q.bend=bend[i]});p.length_=run
 // Outside a bend the run-off widens to 15 m more, from before the corner until well after it.
 for(const [k,side] of [[0,-1],[1,1]]){
  const want=p.map(q=>ease(-side*q.bend,1/130,1/38)),wide=want.map((_,i)=>{let v=0;for(let j=-24;j<=20;j++)v=max(v,want[((i+j)%n+n)%n]*(j<0?1-max(0,-j-14)/12:1-max(0,j-12)/10));return v});smoothRun(wide,0,40)
  p.forEach((q,i)=>{(q.off??=[0,0])[k]=wide[i]})
 }
 // Where the cars run: the straightest way round between the edges. The tarmac darkens there.
 const off=new Float64Array(n),edge=ring.half-1.3
 for(const k of [24,12,6,3])for(let pass=0;pass<70;pass++)for(let i=0;i<n;i++){
  const q=p[i],l=(i-k+n)%n,r=(i+k)%n,a=p[l],b=p[r],x=(a.x+a.nx*off[l]+b.x+b.nx*off[r])/2-q.x,z=(a.z+a.nz*off[l]+b.z+b.nz*off[r])/2-q.z,w=x*q.nx+z*q.nz
  off[i]=clamp(off[i]+(w-off[i])*.8,-edge,edge)
 }
 smoothRun(off,0,8);p.forEach((q,i)=>{q.line=off[i]})
 return p
})()
export const lapLength=lap.length_
const line=(pts,half)=>{const s=new CatmullRomCurve3(pts.map(([x,z])=>new Vector3(x,0,z)),false,'centripetal');s.arcLengthDivisions=800;const p=s.getSpacedPoints(Math.ceil(s.getLength()/1.85));p.half=half;return p}
// Height of the pit straight at any place beside it.
const straight=lap.filter(q=>abs(q.x+384)<1.2&&q.tz>.9).sort((a,b)=>a.z-b.z)
export function straightLevel(z){
 if(z<=straight[0].z)return straight[0].y
 for(let i=1;i<straight.length;i++)if(z<=straight[i].z){const a=straight[i-1],b=straight[i];return a.y+(b.y-a.y)*(z-a.z)/(b.z-a.z)}
 return straight.at(-1).y
}
// The pit lane runs along the inside of the pit straight.
export const PITHALF=4,pit={x:-399,wall:-392.6,from:1462,to:1822,garages:[1490,1790],front:-406.5,back:-423}
export const pitLane=line([[-385.6,1382],[-388.4,1402],[-393.4,1426],[-397.6,1448],[-399,1470],[-399,1560],[-399,1660],[-399,1760],[-399,1806],[-397.6,1828],[-393.4,1852],[-388.6,1876],[-385.4,1898]],PITHALF)
for(const p of pitLane)p.y=straightLevel(p.z)
// The city runs on to the circuit: Harbour Avenue ends at the pit straight, and Circuit Road
// passes behind the grandstands and comes back along Stadium Avenue.
export const CITY=3,GATE={x:-384,z:1432,open:8},ACCESS=5.2,avenues=[1432,1788],circuitRoadX=-328
export const access=line([[-250,1432],[-290,1432],[-328,1432],[-352,1432],[-380,1432]],ACCESS)
{const top=straightLevel(1432);for(const p of access)p.y=CITY+(top-CITY)*ease(-p.x,338,374)}
export const behind=line([[-328,1432],[-328,1470],[-328,1600],[-328,1740],[-328,1764],[-328,1779],[-327,1784],[-324,1787],[-319,1788],[-304,1788],[-250,1788]],ACCESS)
for(const p of behind)p.y=CITY
// Offset of the pit lane to the right of the straight, or 0 where there is none.
export function pitOffset(z){if(z<1384||z>1896)return 0;let b=pitLane[0],d=1e9;for(const p of pitLane){const e=abs(p.z-z);if(e<d){d=e;b=p}}return -384-b.x}
// Where the barrier stands: metres from the middle of the track on the left (0) and right (1).
export function barrierAt(q,k){
 let o=ring.half+4.8+15*q.off[k]
 if(k&&abs(q.x+384)<4&&q.tz>.9){const p=pitOffset(q.z);if(p>0)o=max(o,p+PITHALF+2.6)}
 return o
}
// ---- the land -------------------------------------------------------------------------
const CELL=24,key=(x,z)=>floor(x/CELL)*1000+floor(z/CELL),cells=new Map(),REACH=72
const add=(p,flat,i=-1)=>{for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++){const k=key(p.x+u*CELL,p.z+v*CELL);if(!cells.has(k))cells.set(k,[]);cells.get(k).push({x:p.x,z:p.z,y:p.y,flat,i})}}
lap.forEach((p,i)=>add(p,ring.half+6+14*max(...p.off),i));for(const p of pitLane)add(p,PITHALF+5);for(const p of [...access,...behind])if(p.x<-266)add(p,ACCESS+4)
const box=(x,z)=>x>ring.west-60&&x<ring.east&&z>ring.north-60&&z<ring.south+60
const none={d:99,i:-1,side:0}
// Nearest point of the track: distance from its middle, station and side.
export function nearLap(x,z){
 if(!box(x,z))return none
 const list=cells.get(key(x,z));if(!list)return none
 let best=1e9,i=-1;for(const p of list)if(p.i>=0){const d=(p.x-x)**2+(p.z-z)**2;if(d<best){best=d;i=p.i}}
 if(i<0)return none
 const p=lap[i],side=(x-p.x)*p.nx+(z-p.z)*p.nz,along=(x-p.x)*p.tx+(z-p.z)*p.tz
 return {d:abs(along)<2?abs(side):Math.sqrt(best),i,side}
}
const fence=lap.filter((_,i)=>i%6===0),inside=(x,z)=>{let on=false;for(let i=0;i<fence.length;i++){const a=fence[i],b=fence[(i||fence.length)-1];if(a.z>z!==b.z>z&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)on=!on}return on}
const STEP=10,W=Math.ceil((ring.east-ring.west)/STEP)+14,H=Math.ceil((ring.south-ring.north)/STEP)+14
let broad=null
// Metres from the shore and the lie of the land away from the road, on a coarse grid.
function survey(){
 const few=lap.filter((_,i)=>i%5===0);broad=new Float32Array(W*H*2)
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=ring.west-60+i*STEP,z=ring.north-60+j*STEP;let sum=0,tot=0,low=1e9
  for(const p of few){const d=(p.x-x)**2+(p.z-z)**2,w=1/(d+500)**1.6;sum+=w;tot+=w*p.y;if(d<low)low=d}
  low=Math.sqrt(low);const k=2*(j*W+i);broad[k]=inside(x,z)?54+low:54-low;broad[k+1]=tot/sum
 }
}
function coarse(x,z,c){
 if(!broad)survey()
 const u=clamp((x-ring.west+60)/STEP,0,W-1.001),v=clamp((z-ring.north+60)/STEP,0,H-1.001),i=floor(u),j=floor(v),a=u-i,b=v-j,k=2*(j*W+i)+c
 return (broad[k]*(1-a)+broad[k+2]*a)*(1-b)+(broad[k+2*W]*(1-a)+broad[k+2*W+2]*a)*b
}
// Signed distance to the shore of the headland, positive on land.
export function ringShore(x,z){
 if(!box(x,z))return -400
 const wave=5*sin(x*.031+z*.019)+3.5*sin(z*.053-x*.027)+1.6*sin(x*.13+z*.09)
 if(x>-266)return -400
 return max(coarse(x,z,0)+wave,x>-470?70-hypot(max(0,-335-x),max(0,abs(z-1693)-369))+.7*wave:-400)
}
const inPits=(x,z)=>max(-472-x,x+368,1462-z,z-1806)
// The paved yard between the garages and the pit lane, and round the trucks behind them.
export const yard=(x,z)=>max(-468-x,x+395.6,1466-z,z-1802)
export function ringHeight(x,z,s=ringShore(x,z)){
 if(s<=0)return max(-5,s*.31)
 const hills=5.5+4.6*sin(x*.017+z*.011)+3.4*sin(z*.026-x*.013)+1.5*sin(x*.05+z*.037)
 let y=coarse(x,z,1),sum=0,tot=0,gap=1e9
 const list=cells.get(key(x,z))
 if(list)for(const p of list){const d=(p.x-x)**2+(p.z-z)**2;if(d>REACH*REACH)continue;const w=1/(d+.6)**2.4;sum+=w;tot+=w*p.y;gap=min(gap,Math.sqrt(d)-p.flat)}
 const p=inPits(x,z);y+=hills*ease(min(gap,p),6,44)
 y+=(CITY-y)*ease(x,-368,-338)
 if(sum)y+=(tot/sum-y)*(1-ease(gap,0,44))
 if(p<26)y+=(straightLevel(clamp(z,1462,1806))-y)*(1-ease(p,0,26))
 // Towards the city everything comes down to street level.
 y+=(CITY-y)*ease(x,-336,-322)
 // The land falls to a stony beach, but never under a road.
 const shore=ease(s,0,24);return .05+(y-.05)*(gap<0||x>-340&&z>1280&&z<2105?1:shore+(1-shore)*(1-ease(gap,0,10)))
}
export const inRing=(x,z)=>box(x,z)&&ringShore(x,z)>0
// What the tyres meet there: tarmac, a bed of gravel, or nothing special.
export function ringSurface(x,z){
 if(!box(x,z))return null
 const q=nearLap(x,z)
 if(q.d<ring.half+1.3)return 'asphalt'
 if(yard(x,z)<0)return 'asphalt'
 if(q.i>=0&&trapAt(q.i,q.side>0?1:0,q.d))return 'gravel'
 return null
}
// The striped kerbs along the edge of the lap: the same stretches that raceway.js paves with them.
let kerbs
function kerbed(i,k){
 if(!kerbs){
  const n=lap.length,at=j=>lap[(j%n+n)%n]
  const near=(j,k)=>{const q=at(j);return (k?q.line:-q.line)>ring.half-2.7&&[-44,-30,-16,0,16,30].some(d=>Math.abs(at(j+d).bend)>1/140)||(k?q.bend:-q.bend)>1/95}
  kerbs=[0,1].map(k=>lap.map((_,j)=>{let on=false;for(let d=-3;d<=3;d++)on||=near(j+d,k);return on}))
 }
 return kerbs[k][i]
}
export function onKerb(x,z){if(!box(x,z))return false;const q=nearLap(x,z);return q.i>=0&&q.d>ring.half-.15&&q.d<ring.half+1.3&&kerbed(q.i,q.side>0?1:0)}
// Gravel lies outside the bends, from three metres past the kerb to just short of the barrier.
export const trap=(i,k)=>{const q=lap[i],w=q.off[k];return w>.3&&!(k&&pitOffset(q.z)&&abs(q.x+384)<9)?[ring.half+3.4+(1-ease(w,.3,.5))*5,barrierAt(q,k)-1.5]:null}
const trapAt=(i,k,d)=>{const t=trap(i,k);return !!t&&d>t[0]&&d<t[1]}
// Trees keep behind the barriers, out of the pits and away from the stands.
export function wooded(x,z){
 const q=nearLap(x,z);if(q.i>=0&&q.d<barrierAt(lap[q.i],q.side>0?1:0)+5)return false
 return inPits(x,z)>6&&!(x>-376&&z>1400&&z<1880)
}

// The city blocks between Circuit Road and the old quay: from, to and what stands there.
export const cityBlocks=[[1284,1424.6,'flats'],[1439.4,1540,'shops'],[1552,1668,'towers'],[1680,1780.6,'shops'],[1795.4,1900,'flats'],[1912,2010,'towers'],[2022,2104,'park']]
export const blockWest=(z0,z1)=>z0>1430&&z1<1790?circuitRoadX+ACCESS+.6:-332
// Whether a spot is paved over by one of them.
export const onBlock=(x,z,pad=.4)=>x<-270.2+pad&&x>-332-pad&&cityBlocks.some(([a,b])=>z>a-pad&&z<b+pad&&x>blockWest(a,b)-pad)
