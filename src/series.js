// The festival calendar: every race, where it runs and what it pays.
import {districts,pass,shifted} from './mainland.js'
import {roadLines,sampleLand,roadGap} from './land.js'
import {lap,ring as hoshimi} from './circuitmap.js'
import {metro,decks,AVENUE,STREET} from './metromap.js'
import {route} from './nav.js'
import {course} from './raceline.js'
const {hypot,PI,cos,sin,min,max,abs,atan2}=Math
// The roads of these districts, driven one after another from end to end.
const along=(ids,opt={})=>()=>{const all=[];for(const id of ids){const l=id<0?[...districts[-id].line].reverse():districts[id].line;for(const p of l)if(!all.length||hypot(p.x-all.at(-1).x,p.z-all.at(-1).z)>.5)all.push(p)}return course(all,{half:3.3,smooth:5,...opt})}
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
  const at=points.map(([x,z,raised])=>{if(!raised)return shifted(x,z);const p=decks[0].line.reduce((a,b)=>hypot(b.x-x,b.z-z)<hypot(a.x-x,a.z-z)?b:a);return [p.x,p.z,p.y]})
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
 {id:'rowan',kind:'road',name:'Rowan Sound Run',place:'Rowan Sound',laps:1,pay:9000,make:through([[-205,-800],[-255,-500],[-330,-400],[-350,-45],[-345,300],[-355,490],[-395,690],[-465,775],[-355,955]])},
 {id:'juniper',kind:'road',name:'Juniper Cape Sprint',place:'Juniper Cape',laps:1,pay:9500,make:along([-11,-2])},
 {id:'windrush',kind:'road',name:'North Coast Dash',place:'Silverpine',laps:1,pay:12500,make:through([[-1060,-1500],[-740,-1640],[-140,-1715],[420,-1705],[880,-1690]])},
 {id:'alder',kind:'road',name:'West Coast Grand Prix',place:'Alder Valley',laps:1,pay:16000,make:along([-22,8,13,14,17])},
 {id:'peregrine',kind:'road',name:'East Coast Classic',place:'Peregrine Ridge',laps:1,pay:16000,light:'dusk',make:along([-27,12,15,16])},
 {id:'hightor',kind:'road',name:'High Tor Crossing',place:'Granite Reach',laps:1,pay:9000,make:()=>course(pass,{half:3.2})},
 {id:'frostfell',kind:'road',name:'Frostfell Climb',place:'Frostfell',laps:1,pay:13000,make:along([10,24])},
 {id:'heather',kind:'dirt',name:'Heather Cliffs Scramble',place:'Heather Cliffs',laps:1,pay:10000,make:through([[-415,390],[-355,490],[-285,545],[-200,590],[-110,560],[-60,590],[15,560],[60,480],[122,400]],{kind:'dirt',half:2.7})},
 {id:'fernwater',kind:'dirt',name:'Fernwater Rally',place:'Fernwater',laps:1,pay:10000,make:through([[215,800],[150,690],[135,565],[275,555],[355,490],[310,370]],{kind:'dirt',half:2.7})},
 {id:'chestnut',kind:'dirt',name:'Chestnut Vale Trail',place:'Chestnut Vale',laps:1,pay:9000,make:through([[1235,180],[1140,210],[1055,270],[1080,360],[1000,430]],{kind:'dirt',half:2.7})},
 {id:'oakmarsh',kind:'dirt',name:'Oakmarsh Backroads',place:'Oakmarsh',laps:1,pay:8500,light:'dusk',make:through([[-860,-285],[-885,-90],[-900,10],[-880,120],[-890,320],[-900,430]],{kind:'dirt',half:2.7})},
 {id:'moor',kind:'dirt',name:'Hollin Moor Rally',place:'Hollin Moor',laps:1,pay:12000,make:through([[-740,-1640],[-885,-1510],[-860,-1405],[-720,-1340],[-755,-1240],[-780,-1140],[-900,-1080],[-910,-970],[-900,-755]],{kind:'dirt',half:2.7})},
 {id:'neon',kind:'street',name:'Neon Grid',place:'Hoshimi City',laps:2,pay:16000,light:'night',make:streets([[-200,0],[-82,0],[-82,-89],[164,-89],[164,0],[328,0],[328,267],[82,267],[82,356],[-328,356],[-328,0]])},
 {id:'bayside',kind:'street',name:'Bayside Midnight Run',place:'Hoshimi City',laps:1,pay:15000,light:'night',make:ring},
 {id:'skyway',kind:'street',name:'Skyway Sprint',place:'Hoshimi Expressway',laps:1,pay:14000,light:'night',make:skyway},
 {id:'harbour',kind:'drag',name:'Harbour Avenue Quarter Mile',place:'Hoshimi City',laps:1,pay:6000,field:3,distance:402.34,make:streets([[-520,0],[500,0]],{closed:false,half:8.4})},
 {id:'stadium',kind:'drag',name:'Stadium Avenue Half Mile',place:'Hoshimi City',laps:1,pay:8000,field:3,light:'night',distance:804.67,make:streets([[-540,356],[540,356]],{closed:false,half:8.4})},
 {id:'tour',kind:'tour',name:'The Grand Tour',place:'Coast to city',laps:1,pay:45000,make:through([[-1040,-570],[-680,-575],[-290,-610],[20,-600],[310,-750],[385,-940],[380,-1220],[460,-1340],[820,-1310],[880,-1190],[1170,-1120],[1240,-770],[1160,-330],[1265,60],[1330,400],[1190,940],[724,990],[464,1034],[494,1250,true],[740,1700,true],[330,2055,true]],{half:3.4})}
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
