// The drag strip: one dead straight run on a long island of its own off the east coast, from the level of the
// northern mountains to that of the city's southern shore. Pure layout data, shared by terrain, roads and the map.
const {sin,min,max,abs,hypot,ceil}=Math
export const strip={name:'Hoshimi Drag Strip',x:1560,north:-1885,south:2625,half:9,turn:15,level:3.2,wide:44,from:1440}
strip.length=strip.south-strip.north
const ease=(v,a,b)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
// The middle of the tarmac every 1.85 m. Both ends open out, so that any car can turn round there.
export const stripLine=(()=>{
 const n=ceil(strip.length/1.85),list=[]
 for(let i=0;i<=n;i++){const z=strip.north+strip.length*i/n,end=min(z-strip.north,strip.south-z);list.push({x:strip.x,y:strip.level,z,half:strip.half+(strip.turn-strip.half)*(1-ease(end,38,95)),line:0})}
 return list
})()
// Metres from the shore, positive on the island.
export function stripShore(x,z){
 const u=abs(x-strip.x)-strip.wide+22,v=max(strip.north-z,z-strip.south)-6
 const wave=3.2*sin(z*.021+x*.012)+2.1*sin(z*.057-x*.03)+1.1*sin(z*.17+x*.11)
 return 22-(hypot(max(0,u),max(0,v))+min(0,max(u,v)))+wave
}
// Level from edge to edge, down to a beach all round.
export const stripHeight=s=>s<=0?max(-5,s*.31):.05+(strip.level-.05)*ease(s,0,13)
export const onStrip=x=>x>strip.from
