// Plan of Hoshimi City on its island in the southern bay: the shoreline, the street
// grid, and the elevated expressway that arrives over two bridges. Pure layout data,
// shared by terrain, navigation, physics and the building generator.
const {abs,max,min,hypot,PI,sin,cos,atan2,sqrt}=Math
export const metro={name:'Hoshimi City',x:330,z:1432,halfU:272,halfV:202,corner:46,level:3}
export const metroPoint=(u,v)=>[metro.x+u,metro.z+v]
// Signed distance to the quay wall, positive on the island.
export function metroShore(x,z){
 const u=abs(x-metro.x)-metro.halfU+metro.corner,v=abs(z-metro.z)-metro.halfV+metro.corner
 if(u>400||v>400)return -400
 return metro.corner-hypot(max(u,0),max(v,0))-min(max(u,v),0)
}
export const inMetro=(x,z)=>metroShore(x,z)>0
export const lines={u:[-246,-164,-82,0,82,164,246],v:[-178,-89,0,89,178]}
export const AVENUE=9.6,STREET=5.7,WALK=4.4
const half=(axis,i)=>lines[axis][i]===0?AVENUE:STREET
// Every ground street as a centre line with its half width and its lane count.
export const grid=[]
{
 const [w,e]=[-246,246],[n,s]=[-178,178],r=26,loop=[]
 for(const [cu,cv,a0] of [[e-r,n+r,-PI/2],[e-r,s-r,0],[w+r,s-r,PI/2],[w+r,n+r,PI]]){
  for(let i=0;i<=6;i++)loop.push([cu+r*cos(a0+i*PI/12),cv+r*sin(a0+i*PI/12)])
  // Extra points hold the long sides straight.
  const a=a0+PI/2,x=cu+r*cos(a),y=cv+r*sin(a),dx=-sin(a),dy=cos(a),far=abs(dx)>.5?2*(e-r):2*(s-r)
  for(const f of [6,16,far/2,far-16,far-6])loop.push([x+dx*f,y+dy*f])
 }
 grid.push({name:'Bayside Drive',half:STREET,loop:true,points:loop})
 for(const u of lines.u.slice(1,-1)){
  const end=abs(u)===164?89:178
  grid.push({name:u?'':'Central Avenue',half:u?STREET:AVENUE,u,points:[[u,u?-178:-174],[u,-89],[u,0],[u,89],...(end>89?[[u,u?178:174]]:[])]})
 }
 for(const v of lines.v.slice(1,-1))grid.push({name:v?'':'Harbour Avenue',half:v?STREET:AVENUE,v,points:[v?-246:-242,-164,-82,0,82,164,v?246:242].map(u=>[u,v])})
}
export const lots=[]
for(let i=0;i<6;i++)for(let j=0;j<4;j++){
 const u0=lines.u[i]+half('u',i)+WALK,u1=lines.u[i+1]-half('u',i+1)-WALK,v0=lines.v[j]+half('v',j)+WALK,v1=lines.v[j+1]-half('v',j+1)-WALK
 lots.push({i,j,u0,u1,v0,v1,u:(u0+u1)/2,v:(v0+v1)/2,w:u1-u0,d:v1-v0})
}
// Elevated expressway in world coordinates, with the road height as third value.
export const DECK=12,DECKHALF=6.1,RAMPHALF=4.1
export function expressway(startY,endY){
 const p=[[172,1029,startY],[171.4,1036,startY+.12],[170.5,1047,startY+.55],[169,1066,startY+1.5],[167.5,1100,14.6],[166.6,1140,15.6],[166,1180,14.9],[166,1220,13.2],[166,1262,DECK],[166,1320,DECK],[166,1380,DECK],[166,1440,DECK],[166,1468,DECK]]
 const R=53,turn=(cx,cz,a0)=>{for(let i=1;i<8;i++){const a=a0+i*PI/16;p.push([cx+R*cos(a),cz+R*sin(a),DECK])}}
 // Sweep left above the southern street, then left again towards the east bridge.
 for(let i=1;i<8;i++){const a=PI-i*PI/16;p.push([166+R+R*cos(a),1468+R*sin(a),DECK])}
 for(const x of [226,280,330,380,434])p.push([x,1521,DECK])
 for(let i=1;i<8;i++){const a=PI/2-i*PI/16;p.push([494-R+R*cos(a),1468+R*sin(a),DECK])}
 p.push([494,1468,DECK],[494,1440,DECK],[494,1380,DECK],[494,1320,DECK],[494,1262,DECK],[494,1220,13.2],[493.4,1180,14.9],[490,1140,15.6],[483,1100,14.6],[473.5,1066,endY+1.5],[467.6,1047,endY+.55],[465.2,1040,endY+.12],[464,1034,endY])
 return p
}
export const ramps=[166,494].map(x=>[[x,1450,DECK-.012],[x,1466,DECK-.012],[x,1478,DECK-.25],[x,1490,DECK-.95],[x,1520,DECK-3.1],[x,1550,DECK-5.3],[x,1578,DECK-7.3],[x,1590,metro.level+.75],[x,1599,metro.level+.12],[x,1606,metro.level+.02]])
// Filled in once the roads exist: every elevated line with its half width.
export const decks=[]
const cells=new Map(),key=(x,z)=>Math.floor(x/12)*1000+Math.floor(z/12)
export function addDeck(line,half){
 decks.push({line,half})
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],s={a,b,half,i,dx:b.x-a.x,dz:b.z-a.z}
  s.inv=1/(s.dx*s.dx+s.dz*s.dz||1)
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){const k=key(a.x+u*12,a.z+v*12);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s)}
 }
}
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
export const landmark={u:123,v:-44.5}
