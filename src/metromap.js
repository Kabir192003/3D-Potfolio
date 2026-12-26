// Plan of Hoshimi City on its island in the southern bay: the shoreline, the street
// grid, and the elevated expressway that arrives over two bridges. Pure layout data,
// shared by terrain, navigation, physics and the building generator.
const {abs,max,min,hypot,PI,sin,cos}=Math
// Local coordinates (u, v) start at the scramble crossing; the ring road runs along
// the edges west, east, north and south. All values are metres.
export const metro={name:'Hoshimi City',x:330,z:1432,west:-574,east:574,north:-178,south:1157,halfU:600,halfV:691.5,cv:489.5,corner:46,level:3}
export const metroPoint=(u,v)=>[metro.x+u,metro.z+v]
// Signed distance to the quay wall, positive on the island.
export function metroShore(x,z){
 const u=abs(x-metro.x)-metro.halfU+metro.corner,v=abs(z-metro.z-metro.cv)-metro.halfV+metro.corner
 if(u>400||v>400)return -400
 return metro.corner-hypot(max(u,0),max(v,0))-min(max(u,v),0)
}
export const inMetro=(x,z)=>metroShore(x,z)>0
export const PITCHU=82,PITCHV=89,COLUMNS=14,ROWS=15
export const lines={u:Array.from({length:COLUMNS+1},(_,i)=>metro.west+i*PITCHU),v:Array.from({length:ROWS+1},(_,j)=>metro.north+j*PITCHV)}
export const AVENUE=9.6,STREET=5.7,WALK=4.4
// Six avenues: the two that cross at the scramble, two further out, one by the stadium and one through the south.
export const wideU=u=>abs(u)%328===0,wideV=v=>v===0||v===356||v===890
export const half=(axis,i)=>(axis==='u'?wideU:wideV)(lines[axis][i])?AVENUE:STREET
// Super-blocks swallow the streets between them.
export const estates=[{name:'park',i:7,j:6,w:3,h:2},{name:'stadium',i:4,j:6,w:2,h:2},{name:'port',i:12,j:7,w:2,h:3},{name:'gardens',i:4,j:12,w:3,h:2}]
const estateAt=(i,j)=>estates.find(e=>i>=e.i&&i<e.i+e.w&&j>=e.j&&j<e.j+e.h)
// A ramp from the expressway fills the street beside it for one block.
export const ramped=[[5,2+1],[9,2+1],[2,9],[12,9]]
// Is the street along line k open between the crossings j and j+1 (or i and i+1)?
const openU=(k,j)=>{const a=estateAt(k-1,j);return !(a&&a===estateAt(k,j))&&!ramped.some(r=>r[0]===k&&r[1]===j)}
const openV=(k,i)=>{const a=estateAt(i,k-1);return !(a&&a===estateAt(i,k))}
const names={u:{0:'Central Avenue','-328':'Ginkgo Avenue',328:'Exchange Avenue'},v:{0:'Harbour Avenue',356:'Stadium Avenue',890:'Bayfront Avenue'}}
// Every ground street as a centre line with its half width and its lane count.
export const grid=[]
{
 const {west:w,east:e,north:n,south:s}=metro,r=26,loop=[]
 for(const [cu,cv,a0] of [[e-r,n+r,-PI/2],[e-r,s-r,0],[w+r,s-r,PI/2],[w+r,n+r,PI]]){
  for(let i=0;i<=6;i++)loop.push([cu+r*cos(a0+i*PI/12),cv+r*sin(a0+i*PI/12)])
  // Extra points hold the long sides straight.
  const a=a0+PI/2,x=cu+r*cos(a),y=cv+r*sin(a),dx=-sin(a),dy=cos(a),far=abs(dx)>.5?e-w-2*r:s-n-2*r
  for(const f of [6,16,far/4,far/2,far*.75,far-16,far-6])loop.push([x+dx*f,y+dy*f])
 }
 grid.push({name:'Bayside Drive',half:STREET,loop:true,points:loop})
 const runs=(axis,k,count,open,point)=>{
  const at=lines[axis][k],wide=half(axis,k)>STREET,cross=lines[axis==='u'?'v':'u'];let run=null
  const close=()=>{if(run?.length>1)grid.push({name:names[axis][at]||'',half:half(axis,k),[axis]:at,points:run});run=null}
  for(let j=0;j<count;j++){
   if(!open(k,j)){close();continue}
   const a=cross[j]+(wide&&j===0?4:0),b=cross[j+1]-(wide&&j===count-1?4:0)
   run??=[point(at,a)];run.push(point(at,b))
  }
  close()
 }
 for(let k=1;k<COLUMNS;k++)runs('u',k,ROWS,openU,(u,v)=>[u,v])
 for(let k=1;k<ROWS;k++)runs('v',k,COLUMNS,openV,(v,u)=>[u,v])
}
export const lots=[]
for(let j=0;j<ROWS;j++)for(let i=0;i<COLUMNS;i++){
 const e=estateAt(i,j);if(e&&(e.i!==i||e.j!==j))continue
 const I=i+(e?.w||1),J=j+(e?.h||1)
 const u0=lines.u[i]+half('u',i)+WALK,u1=lines.u[I]-half('u',I)-WALK,v0=lines.v[j]+half('v',j)+WALK,v1=lines.v[J]-half('v',J)-WALK
 lots.push({i,j,I,J,estate:e?.name,u0,u1,v0,v1,u:(u0+u1)/2,v:(v0+v1)/2,w:u1-u0,d:v1-v0})
}
// Elevated expressway in world coordinates, with the road height as third value. From
// the west bridge it passes downtown, swings west and runs all the way round the south.
// Two lanes each way on the main deck.
export const DECK=12,DECKHALF=8.3,RAMPHALF=4.1,BEND=53
export function expressway(startY,endY){
 const p=[[172,1029,startY],[171.4,1036,startY+.12],[170.5,1047,startY+.55],[169,1066,startY+1.5],[167.5,1100,14.6],[166.6,1140,15.6],[166,1180,14.9],[166,1220,13.2],[166,1262,DECK],[166,1320,DECK],[166,1380,DECK],[166,1440,DECK],[166,1468,DECK]]
 const R=BEND,add=(x,z)=>p.push([x,z,DECK]),turn=(cx,cz,a0,a1)=>{for(let i=1;i<8;i++){const a=a0+(a1-a0)*i/8;add(cx+R*cos(a),cz+R*sin(a))}}
 // Straights carry a point every 55 m so the curve through them stays on the street.
 const straight=(x0,z0,x1,z1)=>{const n=max(1,Math.round(hypot(x1-x0,z1-z0)/55));for(let i=0;i<=n;i++)add(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n)}
 const [w,e]=[metro.x-164,metro.x+164],[W,E]=[metro.x-410,metro.x+410],n=metro.z+89,s=metro.z+623
 turn(w-R,n-R,0,PI/2);straight(w-R,n,W+R,n);turn(W+R,n+R,-PI/2,-PI);straight(W,n+R,W,s-R);turn(W+R,s-R,PI,PI/2)
 straight(W+R,s,E-R,s)
 turn(E-R,s-R,PI/2,0);straight(E,s-R,E,n+R);turn(E-R,n+R,0,-PI/2);straight(E-R,n,e+R,n);turn(e+R,n-R,PI/2,PI)
 p.push([494,1468,DECK],[494,1440,DECK],[494,1380,DECK],[494,1320,DECK],[494,1262,DECK],[494,1220,13.2],[493.4,1180,14.9],[490,1140,15.6],[483,1100,14.6],[473.5,1066,endY+1.5],[467.6,1047,endY+.55],[465.2,1040,endY+.12],[464,1034,endY])
 return p
}
// Where the main line bends away, a ramp carries straight on down to the street. It
// stays level until the main deck has cleared it, then eases into an even slope.
const LEVEL=1503,LAND=1606,EASE=.22
const slope=u=>u<EASE?u*u/(2*EASE*(1-EASE)):u>1-EASE?1-(1-u)**2/(2*EASE*(1-EASE)):(u-EASE/2)/(1-EASE)
export const ramps=[[166,0],[494,0],[-80,534],[740,534]].map(([x,s])=>[1450,1466,1484,LEVEL,...Array.from({length:13},(_,i)=>LEVEL+(LAND-LEVEL)*(i+1)/13)].map(z=>{
 const top=DECK-.012;return [x,z+s,z<=LEVEL?top:top-(top-metro.level-.02)*slope((z-LEVEL)/(LAND-LEVEL))]
}))
// Two arched street bridges join the coast road further out and land at Bayside Drive.
// Each is one straight line from the junction, with a single bend at the quay.
export const ARCHU=492,SPUR=40
export const arches=[[-272,1006,-ARCHU,70],[724,990,ARCHU,75]].map(([x0,z0,u,R])=>{
 const x=metro.x+u,z=1214,l=hypot(x-x0,z-z0),dx=(x-x0)/l,dz=(z-z0)/l,side=dx<0?-1:1
 const angle=Math.acos(dz),T=R*Math.tan(angle/2),deck=[],at=t=>[x0+dx*t,z0+dz*t]
 const n=8;for(let i=0;i<=n;i++)deck.push(at(SPUR+(l-T-SPUR)*i/n))
 for(let i=1;i<=5;i++){const a=angle*(1-i/5);deck.push([x-side*R*(1-cos(a)),z+T-R*sin(a)])}
 deck.push([x,1243],[x,metro.z+metro.north])
 return {spur:[at(0),at(SPUR/2),at(SPUR+2)],deck}
})
// Akari Lane: a narrow shopping street through three blocks, from the north to the monorail station. Its middle
// swings a little in every block. half: the way that stays clear, wall: where the houses begin.
// Signs and awnings that stand out from the walls. Cars pass below them; only the camera keeps clear of them.
export const hangings=[]
export const lane={name:'Akari Lane',x:metro.x-42.95,z0:metro.z-83.4,length:256,half:3.1,wall:4.2,width:20,blocks:[[6,1],[6,2],[6,3]]}
const swings=[1.7,-2.1,1.9]
export const laneMiddle=z=>{const j=Math.floor((z-metro.z+89)/89);if(j<0||j>2)return lane.x;const [a,b]=[[-78.9,-14],[14,78.9],[99.1,167.9]][j],t=min(1,max(0,(z-metro.z-a)/(b-a)));return lane.x+swings[j]*sin(PI*t)**2}
export const laneAt=(x,z,pad=0)=>z>lane.z0&&z<lane.z0+lane.length&&abs(x-laneMiddle(z))<lane.half+pad
// Filled in once the roads exist: every elevated line with its half width.
export const decks=[]
const cells=new Map(),key=(x,z)=>Math.floor(x/12)*1000+Math.floor(z/12)
export function addDeck(line,half,more){
 decks.push({line,half,...more})
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],s={a,b,half,i,dx:b.x-a.x,dz:b.z-a.z}
  s.inv=1/(s.dx*s.dx+s.dz*s.dz||1)
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){const k=key(a.x+u*12,a.z+v*12);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s)}
 }
}
// Where decks can be found at all: the bay round the city and the sea east of the country.
export const bridged=(x,z)=>z>1000||x>1330
// Closest elevated road: distance outside its edge (negative on the deck) and height.
const none={gap:99,y:0,s:null}
export function deckAt(x,z,skip=null){
 const list=cells.get(key(x,z));if(!list)return none
 let best=none
 for(const s of list){
  if(skip&&s.half===skip)continue
  const f=min(1,max(0,((x-s.a.x)*s.dx+(z-s.a.z)*s.dz)*s.inv)),d=hypot(x-s.a.x-f*s.dx,z-s.a.z-f*s.dz)-s.half
  if(d<best.gap)best={gap:d,y:s.a.y+f*(s.b.y-s.a.y),s}
 }
 return best
}
// Lawns where real grass grows: a rectangle, a blade length and an optional test.
export const lawns=[]
export function lawnAt(x,z){for(const l of lawns)if(x>l.x0&&x<l.x1&&z>l.z0&&z<l.z1)return !l.free||l.free(x,z)?l:null;return null}
export const landmark={u:123,v:-44.5}
