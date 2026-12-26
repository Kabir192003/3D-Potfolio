// The drag strip: one dead straight run on a long island off the east coast, from the level of the
// northern mountains to that of the city's southern shore. Pure layout data, shared by terrain, roads and the map.
const {sin,min,max,abs,hypot,ceil,exp,PI}=Math
export const strip={name:'Hoshimi Drag Strip',x:1560,north:-1885,south:2625,half:9,turn:15,level:3.2,wide:44,from:1440}
strip.length=strip.south-strip.north
const ease=(v,a,b)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
// The middle of the tarmac every 1.85 m. Both ends open out, so that any car can turn round there.
export const stripLine=(()=>{
 const n=ceil(strip.length/1.85),list=[]
 for(let i=0;i<=n;i++){const z=strip.north+strip.length*i/n,end=min(z-strip.north,strip.south-z);list.push({x:strip.x,y:strip.level,z,half:strip.half+(strip.turn-strip.half)*(1-ease(end,38,95)),line:0})}
 return list
})()
// Two bridges reach it. The Harbour Bridge carries on from the end of Harbour Avenue; the Coast Bridge leaves the coast
// road of the country, whose level it learns when the roads are laid. quay: where the city's own street takes over.
export const harbourBridge={z:1432,from:1532,quay:930,to:904,half:8.3,towers:[1040,1422],sill:3.03}
export const coastBridge={z:-580,from:1356,to:1532,half:5.7,level:10.2,arch:[1394,1500]}
// Eases into a slope of one in fourteen and over a long crest, so a fast car never leaves the deck.
export function harbourDeck(x){
 const {from,quay,sill}=harbourBridge,L=from-quay,e=min(max(0,x-quay),from-x),a=80,b=160,g=.07,c=L/2-b
 return sill+(strip.level-sill)*max(0,x-quay)/L+(e<a?g*e*e/(2*a):e<b?g*(e-a/2):g*(b-a/2)+g*c/2*(1-((L/2-e)/c)**2))
}
export const coastDeck=x=>{const t=min(1,max(0,(x-coastBridge.from)/(coastBridge.to-coastBridge.from)));return coastBridge.level+(strip.level-coastBridge.level)*ease(t,0,1)+1.5*sin(PI*t)**2}
// A slip of road from the island end of a bridge to the tarmac. It opens out like a trumpet for the turn.
export const mouth=({z,half})=>[...Array.from({length:12},(_,i)=>{const x=1533-1+i*(strip.x-strip.half-1532)/11,w=half+(half>7?9:6.5)*ease(x,1539,1551)**1.6;return {x,y:strip.level,z,half:w}}),{x:strip.x,y:strip.level,z,half:4}]
// Metres from the shore, positive on the island.
export function stripShore(x,z){
 const u=abs(x-strip.x)-strip.wide+22,v=max(strip.north-z,z-strip.south)-6
 const wave=3.2*sin(z*.021+x*.012)+2.1*sin(z*.057-x*.03)+1.1*sin(z*.17+x*.11)+(x<strip.x?9*exp(-(((z-harbourBridge.z)/34)**2))+8*exp(-(((z-coastBridge.z)/28)**2)):0)
 return 22-(hypot(max(0,u),max(0,v))+min(0,max(u,v)))+wave
}
// Level from edge to edge, down to a beach all round.
export const stripHeight=s=>s<=0?max(-5,s*.31):.05+(strip.level-.05)*ease(s,0,13)
export const onStrip=x=>x>strip.from
// On or beside the tarmac itself, not out on a bridge.
export const atStrip=x=>abs(x-strip.x)<24
