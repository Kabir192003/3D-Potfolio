// The festival calendar: every race, where it runs and what it pays.
import {districts,pass} from './mainland.js'
import {roadLines,sampleLand,roadGap} from './land.js'
import {lap,ring as hoshimi} from './circuitmap.js'
import {metro,decks,AVENUE,STREET} from './metromap.js'
import {route} from './nav.js'
import {course} from './raceline.js'
const {hypot,PI,cos,sin,min,max,abs,atan2}=Math
const loop=(id,opt={})=>()=>course(districts[id].line,{closed:true,half:3.3,...opt})
// A street circuit through the city from corner to corner, with the turns rounded off.
function streets(corners,{closed=true,half=5}={}){
 return ()=>{
  const p=corners.map(([u,v,wide])=>({x:metro.x+u,z:metro.z+v,wide})),n=p.length,out=[],at=(x,z)=>out.push({x,z,y:metro.level})
  for(let i=0;i<n;i++){
   const b=p[i];if(!closed&&(i===0||i===n-1)){at(b.x,b.z);continue}
   const a=p[(i+n-1)%n],c=p[(i+1)%n],la=hypot(b.x-a.x,b.z-a.z),lc=hypot(c.x-b.x,c.z-b.z),r=min(11,la*.42,lc*.42)
   const ux=(a.x-b.x)/la,uz=(a.z-b.z)/la,wx=(c.x-b.x)/lc,wz=(c.z-b.z)/lc
   for(let k=0;k<=8;k++){const t=k/8,s=1-t;at(b.x+ux*r*s*s+wx*r*t*t,b.z+uz*r*s*s+wz*r*t*t)}
  }
  return course(out,{closed,half,smooth:2})
 }
}
// Follows the road network through a list of places.
function through(points,opt={}){
 return ()=>{
  const all=[]
  // A place marked true lies on the expressway: take the nearest point of its deck.
  const at=points.map(([x,z,raised])=>{if(!raised)return [x,z];const p=decks[0].line.reduce((a,b)=>hypot(b.x-x,b.z-z)<hypot(a.x-x,a.z-z)?b:a);return [p.x,p.z,p.y]})
  for(let i=1;i<at.length;i++){const [a,b,h]=at[i-1],[c,d,k]=at[i],r=route(a,b,c,d,h,k);r.points[0]=at[i-1];r.points[r.points.length-1]=at[i];for(const p of r.points.slice(all.length?1:0))all.push(p)}
  // The planner starts and ends at open ground beside the road: keep to the road itself.
  const line=curve(all.slice(1,-1).filter((p,i,a)=>!i||hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>3).map(p=>({x:p[0],z:p[1],y:p[2]>5&&p[1]>1000?p[2]:null})))
  // As wide as the road is there, but no wider than a country road where it crosses a highway.
  for(const p of line)if(p.y==null)p.half=max(opt.half??3.2,min(5.7,-roadGap(p.x,p.z)))
  return course(line,{half:3.2,smooth:4,...opt})
 }
}
function curve(p){
 const out=[],n=p.length
 for(let i=0;i<n-1;i++){
  const a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[min(n-1,i+2)]
  for(let k=0;k<5;k++){const t=k/5,h=(q,r,s,u)=>.5*(2*r+(s-q)*t+(2*q-5*r+4*s-u)*t*t+(3*r-q-3*s+u)*t*t*t);out.push({x:h(a.x,b.x,c.x,d.x),z:h(a.z,b.z,c.z,d.z),y:b.y!=null&&c.y!=null?b.y+(c.y-b.y)*t:null})}
 }
 out.push(p[n-1]);return out
}
const ring=()=>course(roadLines.find(l=>l.metro&&l.a.length>40&&hypot(l.a[0].x-l.a.at(-1).x,l.a[0].z-l.a.at(-1).z)<2).a.map(p=>({x:p.x,z:p.z,y:metro.level})),{closed:true,half:4.4})
const skyway=()=>course(decks[0].line.slice(6,-6),{half:7.4})
export const kinds={
 road:{name:'Road',about:'Clean asphalt and fast corners',colour:'#2fa8ff',icon:'M5 21 9 3h6l4 18M12 5v3m0 3v3m0 3v3'},
 dirt:{name:'Dirt',about:'Gravel, clay and slides',colour:'#e08b2c',icon:'M3 19l5-9 4 5 3-6 6 10zM6 6h.01M12 4h.01M18 6h.01'},
 street:{name:'Street',about:'Hoshimi City after dark',colour:'#c64bff',icon:'M4 21V9l5-3v15M9 21V3l7 4v14M16 21v-9l4 2v7M2 21h20'},
 drag:{name:'Drag',about:'One straight, one launch',colour:'#ff3f5e',icon:'M4 20V4M4 5h14l-3 3.5L18 12H4M9 16h11'},
 tour:{name:'Showpiece',about:'The long ones',colour:'#ffc23c',icon:'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6-4.5-4.2 6.1-.8z'}
}
// laps, credits for a win, light: time of day the race starts in, field: rivals.
export const races=[
 {id:'ring',kind:'road',name:'Hoshimi Ring Grand Prix',place:'Hoshimi Ring',laps:3,pay:22000,make:()=>course(lap.map(p=>({x:p.x,z:p.z,y:p.y})),{closed:true,half:hoshimi.half,smooth:1})},
 {id:'rowan',kind:'road',name:'Rowan Sound Circuit',place:'Rowan Sound',laps:2,pay:9000,make:loop(0)},
 {id:'juniper',kind:'road',name:'Juniper Cape Loop',place:'Juniper Cape',laps:2,pay:9500,make:loop(2)},
 {id:'windrush',kind:'road',name:'Windrush Ring',place:'Windrush',laps:2,pay:10500,make:loop(11)},
 {id:'alder',kind:'road',name:'Alder Valley Grand Prix',place:'Alder Valley',laps:2,pay:15000,make:loop(14)},
 {id:'peregrine',kind:'road',name:'Peregrine Ridge Classic',place:'Peregrine Ridge',laps:2,pay:16000,light:'dusk',make:loop(15)},
 {id:'hightor',kind:'road',name:'High Tor Hill Climb',place:'Granite Reach',laps:1,pay:9000,make:()=>course(pass,{half:3.2})},
 {id:'heather',kind:'dirt',name:'Heather Cliffs Scramble',place:'Heather Cliffs',laps:2,pay:10000,make:loop(5,{kind:'dirt',half:3})},
 {id:'fernwater',kind:'dirt',name:'Fernwater Rally Loop',place:'Fernwater',laps:2,pay:10000,make:loop(6,{kind:'dirt',half:3})},
 {id:'chestnut',kind:'dirt',name:'Chestnut Vale Trail',place:'Chestnut Vale',laps:1,pay:9000,make:through([[882,266],[966,333],[1022,443],[1183,395],[1269,333],[1175,221]],{kind:'dirt',half:2.7})},
 {id:'oakmarsh',kind:'dirt',name:'Oakmarsh Backroads',place:'Oakmarsh',laps:1,pay:8500,light:'dusk',make:through([[-1104,-58],[-989,-150],[-973,-228],[-881,-239],[-792,-134],[-733,-10]],{kind:'dirt',half:2.7})},
 {id:'neon',kind:'street',name:'Neon Grid',place:'Hoshimi City',laps:2,pay:16000,light:'night',make:streets([[-200,0],[-82,0],[-82,-89],[164,-89],[164,0],[328,0],[328,267],[82,267],[82,356],[-328,356],[-328,0]])},
 {id:'bayside',kind:'street',name:'Bayside Midnight Run',place:'Hoshimi City',laps:1,pay:15000,light:'night',make:ring},
 {id:'skyway',kind:'street',name:'Skyway Sprint',place:'Hoshimi Expressway',laps:1,pay:14000,light:'night',make:skyway},
 {id:'harbour',kind:'drag',name:'Harbour Avenue Quarter Mile',place:'Hoshimi City',laps:1,pay:6000,field:3,distance:402.34,make:streets([[-520,0],[500,0]],{closed:false,half:8.4})},
 {id:'stadium',kind:'drag',name:'Stadium Avenue Half Mile',place:'Hoshimi City',laps:1,pay:8000,field:3,light:'night',distance:804.67,make:streets([[-540,356],[540,356]],{closed:false,half:8.4})},
 {id:'tour',kind:'tour',name:'The Grand Tour',place:'Coast to city',laps:1,pay:45000,make:through([[-942,-499],[-505,-716],[-10,-475],[513,-730],[1008,-456],[1244,-257],[874,366],[991,698],[640,993],[464,1034],[494,1250,true],[740,1700,true],[330,2055,true]],{half:3.4})}
]
const made=new Map()
export function track(id){
 if(!made.has(id)){
  const e=races.find(r=>r.id===id),t=e.make()
  if(e.distance)t.finish=min(t.length,40+e.distance)
  // Cars that are home roll out past the line instead of parking on it.
  else t.finish=t.closed?t.length:t.length-min(50,t.length*.1)
  // Gates about every 160 m. The last one is the finish line.
  const n=Math.max(2,Math.round(t.finish/160));t.gates=e.distance?[t.finish]:Array.from({length:n},(_,i)=>t.finish*(i+1)/n)
  made.set(id,t)
 }
 return made.get(id)
}
export const lengthOf=e=>{const t=track(e.id);return (e.distance||t.length)*e.laps}
// Where the race begins, for the map and the start marker in the world.
export function startOf(id){const p=track(id).mid[0];return {x:p.x,z:p.z,yaw:atan2(-p.tz,p.tx)}}
