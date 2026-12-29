// Speed traps, speed zones and drift zones along the roads, each with three stars.
import {districts,pass} from './mainland.js'
import {course,pace,locate} from './raceline.js'
import {tuned,parts} from './tuning.js'
import {metro,decks} from './metromap.js'
import {roadGap} from './land.js'
const {hypot,round,max,min,abs,atan2,PI,floor,sin,cos}=Math
const mid=a=>a.map(p=>({x:p.x,z:p.z}))
const city=(u0,v0,u1,v1)=>[{x:metro.x+u0,z:metro.z+v0,y:metro.level},{x:metro.x+u1,z:metro.z+v1,y:metro.level}]
export const types={trap:{name:'Speed trap',colour:'#24d6ff',hex:0x24d6ff,unit:'km/h'},zone:{name:'Speed zone',colour:'#52f29a',hex:0x3fe88c,unit:'km/h average'},drift:{name:'Drift zone',colour:'#d56bff',hex:0xc94bff,unit:'points'}}
const cut=(line,a,b)=>line.slice(floor(line.length*a),floor(line.length*b))
// Goals were set by driving the stretch with the quickest car's racing line: 45, 64 and 84 % of it.
const zones=[
 ['Skerry straight','zone',()=>cut(districts[27].line,.1,.4)],['Silverpine run','zone',()=>cut(districts[23].line,.3,.6)],['Bayside east','zone',()=>city(574,0,574,480)],
 ['Skyway south','zone',()=>cut(decks[0].line,.43,.6)],['Bayside west','zone',()=>city(-574,60,-574,560)],['Stadium Avenue','zone',()=>city(-300,356,300,356)],
 ['Tor switchbacks','drift',()=>cut(pass,.3,.52)],['Gorge bends','drift',()=>cut(districts[26].line,.2,.45)],['Mallow lanes','drift',()=>cut(districts[3].line,.1,.4)],
 ['Drift Bay','drift',()=>cut(districts[17].line,.2,.6)],['Frostfell saddle','drift',()=>cut(districts[24].line,.35,.75)],['Ginkgo corners','drift',()=>[...city(-328,130,-328,12),...city(-317,0,-94,0),...city(-82,-11,-82,-70)]]
]
const key='coastal.stunts.v1',drifts=[4000,10000,19000]
export const stunts=[]
let ready=false
export function prepareStunts(){
 if(ready)return stunts;ready=true
 // Goals are set by a Bastion with every part fitted.
 const quick=tuned('g63',{parts:Object.fromEntries(Object.entries(parts).map(([k,p])=>[k,p.levels.length])),tune:{}})
 // Every district has a trap where its road is fastest.
 districts.forEach((d,i)=>{
  const t=course(d.line),p=pace(t,quick);const e=min(60,floor(t.count/4));let k=e;for(let j=e;j<t.count-e;j++)if(p.v[j]>p.v[k])k=j
  const c=t.mid[k],v=p.v[k]*3.6
  stunts.push({id:'trap'+i,type:'trap',name:d.name,x:c.x,z:c.z,yaw:atan2(-c.tz,c.tx),half:c.half,goals:[.5,.68,.88].map(k=>round(v*k/5)*5)})
 })
 for(const [name,u,v,yaw,goals] of [['Harbour Avenue',160,0,0,[140,190,245]],['Bayside south',0,1157,0,[150,200,255]],['Central Avenue',0,200,PI/2,[120,165,210]]])stunts.push({id:'trap'+name,type:'trap',name,x:metro.x+u,z:metro.z+v,yaw,half:u===0&&v===1157?5:8.4,y:metro.level,goals})
 for(const [name,type,make] of zones){
  const line=make();if(!line?.length)continue
  // Posts stand beside the tarmac, however wide the road is there.
  const t=course(line,{half:decks[0].line.includes(line[0])?7.4:line[0].y!=null?5:3.3}),a=t.mid[0],b=t.mid.at(-1),p=type==='zone'?pace(t,quick):null
  let time=0;if(p)for(let i=1;i<t.count;i++)time+=t.step/max(8,p.limit[i]);const avg=p?t.length/time*3.6:0
  stunts.push({id:type+name,type,name,track:t,length:t.length,x:a.x,z:a.z,yaw:atan2(-a.tz,a.tx),end:{x:b.x,z:b.z,yaw:atan2(-b.tz,b.tx),half:b.half},half:a.half,y:line[0].y,goals:type==='drift'?drifts.map(g=>round(g*min(1.4,t.length/330)/500)*500):[.45,.64,.84].map(k=>round(avg*k/5)*5)})
 }
 return stunts
}
// Where the two posts of a stunt stand: beside the tarmac and clear of every other road
// that meets it there. A side without room gets none.
export function posts(s){
 const out=[]
 for(const side of [-1,1])for(let w=s.half+1.35;w<s.half+13;w+=.5){
  const x=s.x+side*w*sin(s.yaw),z=s.z+side*w*cos(s.yaw)
  if(s.y>5||roadGap(x,z)>.3){out.push([x,z]);break}
 }
 return out
}
export class Stunts{
 constructor(){
  this.best={};this.on=null;this.inside=null
  try{const d=JSON.parse(localStorage.getItem(key));if(d&&typeof d==='object')for(const [k,v] of Object.entries(d))if(Number.isFinite(v)&&v>=0)this.best[k]=v}catch{}
 }
 stars(s,v=this.best[s.id]||0){return s.goals.filter(g=>v>=g).length}
 get total(){return stunts.reduce((a,s)=>a+this.stars(s),0)}
 settle(s,v){
  const before=this.stars(s),old=this.best[s.id]||0,best=v>old;if(best){this.best[s.id]=v;try{localStorage.setItem(key,JSON.stringify(this.best))}catch{}}
  this.onResult?.({stunt:s,value:v,stars:this.stars(s,v),gained:max(0,this.stars(s)-before),best,record:max(v,old)})
 }
 step(m,dt,dead=false){
  const p=m.body.translation(),v=m.body.linvel(),speed=hypot(v.x,v.z)
  if(dead||m.stuck){this.on=null;return}
  let near=null
  for(const s of stunts){
   if(s.type==='trap'){if(hypot(s.x-p.x,s.z-p.z)<s.half+2.4)near=s;continue}
   if(this.on)continue
   for(const [k,q] of [[0,s],[1,s.end]])if(hypot(q.x-p.x,q.z-p.z)<s.half+2&&speed>5){
    // Either end starts the zone when the car drives into it.
    const f=k?-1:1,into=(v.x*Math.cos(q.yaw)-v.z*Math.sin(q.yaw))*f
    if(into>3&&this.inside!==s){this.on={s,k,t:0,score:0,i:k?s.track.count-1:0,far:0};this.onStart?.(s)}
    near??=s
   }
  }
  if(near?.type==='trap'){
   // Measured where the car crosses the line between the posts.
   const across=(p.x-near.x)*Math.cos(near.yaw)-(p.z-near.z)*Math.sin(near.yaw)
   if(this.last?.s===near&&Math.sign(this.last.across)!==Math.sign(across)&&m.ground&&speed>4&&this.inside!==near){this.settle(near,round(speed*3.6));this.inside=near}
   this.last={s:near,across}
  }else this.last=null
  if(!near&&!this.on)this.inside=null
  const a=this.on;if(!a)return
  a.t+=dt;const t=a.s.track,at=locate(t,p.x,p.z,a.i,16);a.i=at.i;a.part=a.k?1-at.s/t.length:at.s/t.length
  if(a.s.type==='drift'){const angle=speed>5?abs(atan2(m.slip,max(1,abs(m.speed))))*180/PI:0;if(m.ground&&angle>8)a.score+=dt*min(50,angle)*min(160,speed*3.6)}
  a.value=a.s.type==='drift'?floor(a.score):round(max(0,a.part*t.length)/max(a.t,.3)*3.6)
  if(at.off>a.s.half+7||speed<1&&a.t>4||a.t>150){this.on=null;this.inside=a.s;this.onFail?.(a.s);return}
  if(a.part>.985){this.on=null;this.inside=a.s;this.settle(a.s,a.s.type==='drift'?floor(a.score):round(t.length/a.t*3.6))}
 }
}
