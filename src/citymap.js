// Street plan of Valdoro, the big town on the dry plains. Pure layout data, shared
// by the terrain, the road network, the navigator and the building placement.
const {sin,cos,abs,max,min,hypot}=Math
export const city={name:'Valdoro',x:768,z:-396,turn:-.09,halfU:76,halfV:88}
const c=cos(city.turn),s=sin(city.turn)
// Street coordinates: u runs east, v runs south. A slow bend keeps the long
// streets from looking ruled, and closes the view at the end of each one.
export function cityPoint(u,v){
 const a=u+4.2*sin(v/43),b=v+3.6*sin(u/36+.6)
 return [city.x+a*c-b*s,city.z+a*s+b*c]
}
export function cityLocal(x,z){
 const dx=x-city.x,dz=z-city.z,a=dx*c+dz*s,b=-dx*s+dz*c
 let u=a,v=b
 for(let i=0;i<4;i++){u=a-4.2*sin(v/43);v=b-3.6*sin(u/36+.6)}
 return [u,v]
}
const path=(...list)=>list.map(p=>p.length===3?[p[0],p[1]]:cityPoint(p[0],p[1]))
const world=(x,z)=>[x,z,0]
export const ring=path([-76,-44],[-76,0],[-76,44],[-67,77],[-38,88],[0,88],[38,88],[67,77],[76,44],[76,0],[76,-44],[67,-77],[38,-88],[0,-88],[-38,-88],[-67,-77])
export const streets=[
 // The avenue crosses the whole town, past the south side of the plaza.
 path(world(658,-399),[-92,-1],[-76,0],[-38,0],[0,0],[38,0],[76,0],[98,8],world(888,-335)),
 path([0,0],[0,44],[0,88],[4,118],world(785,-239)),
 path([38,0],[38,-44],[38,-88],[34,-122],world(783,-554)),
 path([38,0],[38,44],[38,88]),
 path([-38,-88],[-38,-44],[-38,0],[-38,44],[-38,88]),
 path([-76,-44],[-38,-44],[0,-44],[38,-44],[76,-44]),
 path([-76,44],[-38,44],[0,44],[38,44],[76,44])
]
// The plaza with its cathedral, and the ordinary blocks of the town grid.
export const plaza={u:0,v:-22,w:62,d:30},precinct={u:0,v:-66,w:62,d:30}
export const blocks=[]
for(const u of [-57,-19,19,57])for(const v of [-66,-22,22,66])if(!(abs(u)<30&&v<0))blocks.push({u,v,w:24,d:30})
// Share of the levelled town ground, falling off into the surrounding hills.
export function townGround(x,z){
 if(abs(x-city.x)>190||abs(z-city.z)>210)return 0
 const [u,v]=cityLocal(x,z),d=hypot(max(0,abs(u)-city.halfU-9),max(0,abs(v)-city.halfV-9)),t=min(1,d/42)
 return 1-t*t*(3-2*t)
}
// Position, turn and half extents, for the ground shader.
export const cityFrame=[city.x,city.z,c,s],cityHalf=[city.halfU+3.5,city.halfV+3.5]
export const townLevel=(x,z)=>10.5-.052*cityLocal(x,z)[1]
