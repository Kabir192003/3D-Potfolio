import * as T from 'three'
import {sampleLand,distance,solid,roadGap} from './land.js'
import {districts,outposts,highway,register} from './mainland.js'
import {decks,STREET} from './metromap.js'
import {scene} from './art.js'
import {detailLayer} from './detail.js'
import {Masonry,townhouse,villageMaterial} from './village-models.js'
import {recordPlot} from './plots.js'
import {skyline} from './proxies.js'
import {homestead,yard,manner,SHED} from './homestead.js'
import {biomeKind} from './biomes.js'
import {kinds as everycar} from './crowd.js'
export {urban} from './plots.js'
// The principal house of each settlement, chosen where its name board stands.
export const principals=[]

const {hypot,abs,min,max,sin,cos,floor,PI}=Math
const paint=[
 [0xe3d7bb,0xacc0be,0xb7b49c,0xddd4c6,0xc1916c,0x788f93],
 [0xb78865,0x866754,0xdfc9a1,0x8c5141,0xa2957c,0xdfdabf],
 [0xcbbeac,0xe9e0cd,0x9ca99e,0x859d9d,0xcdb08e,0xab9e96],
 [0xe8c5a1,0xad8064,0x8fa49b,0xe6d6ac,0xeaecd8,0xc0877a]
]
const iron=0x323834,cement=0xb6aea1,wood=0x634939
const batches=[]
export const villageStats={buildings:0,shops:0,towns:[],sites:[],hamlets:[]}

// Metres left before something would stand too close to a road. Homes, steps, fences and parked cars
// leave 3 m beside a country road and 14 m beside the highway, the expressway and its ramps.
const express=new Map(),SQUARE=16,square=(x,z)=>floor(x/SQUARE)*1000+floor(z/SQUARE)
for(const [line,keep,half] of [[highway,14],...decks.map(d=>[d.line,d.half===STREET?6:14,d.half])])for(let i=1;i<line.length;i++){
 const p=line[i-1],q=line[i],off=(half??p.half)+keep,wider=(half??q.half)+keep-off
 register(express,{x:p.x,z:p.z,dx:q.x-p.x,dz:q.z-p.z,off,wider},off+max(0,wider)+6,SQUARE,square)
}
export function spare(x,z){
 let best=roadGap(x,z,highway)-3
 for(const s of express.get(square(x,z))||[]){
  const u=x-s.x,v=z-s.z,t=min(1,max(0,(u*s.dx+v*s.dz)/(s.dx*s.dx+s.dz*s.dz||1)));best=min(best,hypot(u-t*s.dx,v-t*s.dz)-s.off-t*s.wider)
 }
 return best
}
// Around each stop, sample the actual approach and departure tangents in
// order along the road, as far as it goes.
function street(p){
 const line=districts[p.region].line
 const start=line.reduce((k,a,i)=>hypot(a.x-p.x,a.z-p.z)<hypot(line[k].x-p.x,line[k].z-p.z)?i:k,0)
 const n=line.length-1,reach=p.region<8?38:51
 const at=i=>line[min(n,max(0,i+start))]
 const list=[]
 for(let i=-reach;i<=reach;i++){
  if(i+start<1||i+start>n-1)continue
  const a=at(i-1),b=at(i+1),q=at(i)
  list.push({x:q.x,z:q.z,i,half:q.half||3.95,extra:q.extra||0,yaw:Math.atan2(a.z-b.z,b.x-a.x)})
 }
 return list
}
// Separating-axis test including roof eaves. Lots on the inside of a bend
// have less frontage than lots on the outside.
function overlaps(a,b){
 const dx=a.x-b.x,dz=a.z-b.z
 if(dx*dx+dz*dz>169)return false
 const t=abs(a.c*b.c+a.s*b.s),u=abs(a.s*b.c-a.c*b.s)
 return abs(dx*a.c-dz*a.s)<a.w+t*b.w+u*b.d&&abs(dx*a.s+dz*a.c)<a.d+t*b.d+u*b.w&&
  abs(dx*b.c-dz*b.s)<b.w+t*a.w+u*a.d&&abs(dx*b.s+dz*b.c)<b.d+t*a.d+u*a.w
}
// setback: free ground between the edge of the road and whatever stands out furthest in front.
function survey(p,side,m,lots,clear,setback,steep=1.65){
 const r=side===1?p.yaw:p.yaw+PI,c=cos(r),s=sin(r),offset=p.half+setback+m.front+m.d/2
 const x=p.x-offset*s,z=p.z-offset*c
 if(!clear(x,z))return
 const lot={x,z,r,c,s,w:m.w/2+.34,d:m.d/2+.36}
 if(lots.some(q=>overlaps(lot,q)))return
 let low=Infinity,high=-Infinity,lintel=-Infinity,door=-Infinity
 for(const a of [-1,-.5,0,.5,1])for(const b of [-1,0,1]){
  const u=x+c*a*lot.w+s*b*lot.d,v=z-s*a*lot.w+c*b*lot.d
  const y=sampleLand(u,v)
  if(!clear(u,v)||y<.075||spare(u,v)<0||b===1&&spare(u+s*(m.front-.36),v+c*(m.front-.36))<0)return
  low=min(low,y);high=max(high,y)
  if(b===1){
   lintel=max(lintel,y)
   if(!a)door=y
  }
 }
 if(high-low>steep||steep<2&&(lintel-door>.39||high-door>.86))return
 const y=max(lintel+.19,high-.18)-(steep>2?.22:0)
 if(y-low>steep)return
 return {...lot,y,door}
}
function furniture(kind){
 const g=new Masonry(),box=g.box.bind(g)
 if(kind==='pole'){
  box(wood,0,3.55,0,.174,7.54,.174,6)
  box(wood,0,6.95,0,.183,.16,1.52,6)
  for(const z of [-.61,0,.61]){
   box(iron,0,7.078,z,.109,.29,.098)
   box(0xc9c5b1,0,7.187,z,.141,.102,.127)
  }
  box(0x5e6360,.165,5.188,.02,.213,.435,.291)
  for(const i of [1.01,1.309,5.44])box(iron,0,i,0,.186,.078,.186)
 }else if(kind==='lamp'){
  box(iron,0,1.798,0,.101,3.76,.101)
  box(iron,0,.277,0,.255,.564,.255)
  box(iron,0,3.65,0,.435,.121,.437)
  box(0xffe6aa,0,3.967,0,.327,.556,.327,5)
  for(const x of [-.155,.155])for(const z of [-.155,.155])box(iron,x,3.975,z,.03,.562,.03)
  box(iron,0,4.264,0,.535,.104,.535)
  box(iron,0,4.372,0,.312,.126,.31)
  box(iron,0,4.505,0,.095,.173,.095)
 }else if(kind==='planter'){
  box(wood,0,.214,0,1.27,.451,.56,6)
  for(const s of [-1,1])box(iron,.515*s,.202,0,.076,.476,.58)
  box(0x465b29,0,.54,0,1.29,.251,.63,10)
  for(let i=0;i<13;i++)box(i%2?0xa82f42:0xffe6be,.566*sin(i*31),.682+.065*cos(i*27),.213*cos(i*41),.157,.112,.129,0,i*1.52,i*.71)
 }else{
  for(const x of [-.587,.587]){
   box(iron,x,.221,0,.122,.508,.466)
   box(iron,x,.68,-.227,.129,.591,.096)
  }
  for(let j=0;j<3;j++){
   box(wood,0,.62+.136*j,-.179,1.57,.108,.073,6)
   box(wood,0,.468,.164-.131*j,1.57,.079,.119,6)
  }
 }
 return {id:kind,geometry:g.geometry()}
}
function local(p,side,d){
 const x=p.x-side*d*sin(p.yaw),z=p.z-side*d*cos(p.yaw)
 return [x,sampleLand(x,z)+.137,z]
}
function walk(g,path,side,start,end,register){
 let prev,length=0
 for(let i=start;i<=end;i++){
  const p=path[i],e=p.extra,a=local(p,side,4.26+e),b=local(p,side,4.47+e),c=local(p,side,8.3+e)
  if(distance(a[0],a[2])<4.04||distance(c[0],c[2])<6.12||
   spare(c[0],c[2])<0||min(a[1],b[1],c[1])<.17||abs(a[1]-c[1])>.6){prev=null;continue}
  const low=[a[0],a[1]-.5,a[2]]
  if(prev){
   const u=prev.a,v=prev.b,w=prev.c
   const d=hypot(a[0]-u[0],a[2]-u[2])
   if(d>.32&&d<3.7){
    const first=side>0?prev:{a,b,c,low},next=side>0?{a,b,c,low}:prev
    g.quad(cement,7,first.low,next.low,next.a,first.a,d,.5,length)
    g.quad(cement,7,first.a,next.a,next.b,first.b,d,.21,length)
    g.quad(0x998e7e,7,first.b,next.b,next.c,first.c,d,3.83,length)
    length+=d
    register((a[0]+u[0]+c[0]+w[0])/4,(a[2]+u[2]+c[2]+w[2])/4,p.yaw,d/2+.43,2.3)
   }
  }
  prev={a,b,c,low}
 }
}

function cables(g,a,b){
 const len=hypot(a.x-b.x,a.z-b.z)
 if(len>36||len<14)return
 for(const dz of [-.61,.61]){
  let last
  for(let i=0;i<=6;i++){
   const t=i/6
   const wirePoint=p=>[p.x+sin(p.r)*dz,p.y+7.219,p.z+cos(p.r)*dz]
   const u=wirePoint(a),v=wirePoint(b)
   const q=u.map((value,k)=>value+(v[k]-value)*t)
   q[1]-=.129*len*t*(1-t)
   if(last)g.wire(iron,last,q,.017)
   last=q
  }
 }
}

export function villages(reserve,clear){
 const models=Array.from({length:12},(_,i)=>townhouse(i))
 const extras=Object.fromEntries(['pole','lamp','planter','bench'].map(k=>[k,furniture(k)]))
 const mat=villageMaterial(),color=new T.Color(),mx=new T.Matrix4()
 hamlets(mat,clear,reserve)
 for(const town of outposts){
  if(!town.village)continue
  let seed=81214+town.region*1117
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const info={name:town.name,x:town.x,z:town.z,buildings:0,shops:0}
  const palette=paint[town.region%paint.length]
  const streetKit=new Masonry(),groups=new Map(),lots=[],walks=[]
  function install(m,x,y,z,r,c=0xffffff){
   if(!groups.has(m))groups.set(m,[])
   groups.get(m).push({x,y,z,r,c})
  }
  const path=street(town)
  let shopNo=floor(rand()*6)
  for(const side of [-1,1]){
   let start=Infinity,end=-Infinity,house=-1
   for(let j=1;j<path.length-1;j++){
    const p=path[j]
    const shop=abs(p.i)<29&&rand()<.52
    let id=shop?6+shopNo%6:floor(rand()*6)
    if(id===house)id=(id+1)%6
    const model=models[id]
    const lot=survey(p,side,model,lots,clear,3.05+(shop?.12:.29)*rand())
    if(!lot)continue
    house=id
    const {x,y,z,r,c,s,w,d,door}=lot
    lots.push(lot);start=min(start,j);end=max(end,j)
    const paintColor=palette[floor(rand()*palette.length)]
    install(model,x,y,z,r,paintColor)
    const deep=model.d*.5
    solid(x,y-1.91,z,model.w,model.h+2.35,model.d+.26,r)
    recordPlot(x,z,r,w+.3,d+.4)
    skyline(x,y-.4,z,r,model.w,model.h*.74,model.d,paintColor)
    if(shop){shopNo++;info.shops++}
    info.buildings++
    villageStats.sites.push({x,y,z,r,w:model.w,d:model.d,type:id,town:town.name})
    if(y-door>.27){
     const n=Math.ceil((y-door-.13)/.18)
     for(let k=0;k<n;k++){
      const depth=.30*(n-k)
      const u=x+s*(deep+depth*.5),v=z+c*(deep+depth*.5)
      const stair=new T.Matrix4().makeRotationY(r).setPosition(u,door+.135+(k+.5)*.177,v)
      const begin=streetKit.pos.length
      streetKit.box(cement,0,0,0,1.68,.177,depth,3)
      for(let f=begin;f<streetKit.pos.length;f+=3){
       new T.Vector3().fromArray(streetKit.pos,f).applyMatrix4(stair).toArray(streetKit.pos,f)
       new T.Vector3().fromArray(streetKit.norm,f).transformDirection(stair).toArray(streetKit.norm,f)
      }
     }
    }
    if(rand()<.67){
     const u=x+s*(deep+.69)+c*2,v=z+c*(deep+.69)-s*2
     if(spare(u,v)>.3)install(rand()<.25?extras.bench:extras.planter,u,sampleLand(u,v)+.14,v,r)
    }
    j+=3
   }
   if(!Number.isFinite(start))continue
   start=max(0,start-2);end=min(path.length-1,end+2)
   walk(streetKit,path,side,start,end,(x,z,r,w,d)=>{
    recordPlot(x,z,r,w,d);walks.push({x,z})
   })
   let last=null
   for(let i=start+2;i<end;i+=side===1?14:11){
    const p=path[i],r=p.yaw+(side===1?0:PI)
    const [x,y,z]=local(p,side,4.89+p.extra)
    if(!clear(x,z)||distance(x,z)<4.61||y<.2)continue
    const pole=side===1
    install(pole?extras.pole:extras.lamp,x,y-.09,z,r)
    solid(x,y-.22,z,.185,pole?7.46:4.39,.185,r)
    if(pole&&last)cables(streetKit,last,{x,y,z,r})
    last={x,y,z,r}
   }
  }
  for(const p of lots)reserve(p.x,p.z,hypot(p.w,p.d)+.58)
  for(let j=0;j<walks.length;j+=2)reserve(walks[j].x,walks[j].z,3.1)
  const group=new T.Group()
  group.matrixAutoUpdate=false
  for(const [m,items] of groups){
   const mesh=new T.InstancedMesh(m.geometry,mat,items.length)
   for(const [i,t] of items.entries()){
    mesh.setMatrixAt(i,mx.makeRotationY(t.r).setPosition(t.x,t.y,t.z))
    mesh.setColorAt(i,color.set(t.c))
   }
   mesh.computeBoundingSphere()
   group.add(mesh)
  }
  if(streetKit.ix.length)group.add(new T.Mesh(streetKit.geometry(),mat))
  for(const m of group.children){m.matrixAutoUpdate=false;m.receiveShadow=true;m.castShadow=true}
  batches.push({group,x:town.x,z:town.z})
  villageStats.buildings+=info.buildings;villageStats.shops+=info.shops;villageStats.towns.push(info)
 }
}
// The principal house backs away until its steps leave the road free as well.
function seat(p,m,clear){
 const c=cos(p.r),s=sin(p.r)
 for(let back=0;back<16;back+=.8)for(const along of [0,2,-2,5,-5,8,-8]){
  const x=p.x-s*back+c*along,z=p.z-c*back-s*along;let low=1e9,high=-1e9,ok=true
  for(const a of [-1,-.5,0,.5,1])for(const b of [-1,0,1]){
   const v=b*(m.d/2+.4)+(b===1?m.front:0),u=x+c*a*(m.w/2+.4)+s*v,w=z-s*a*(m.w/2+.4)+c*v,y=sampleLand(u,w)
   if(spare(u,w)<0||y<.2||hypot(u-p.x,w-p.z)>8.4&&!clear(u,w))ok=false
   low=min(low,y);high=max(high,y)
  }
  if(ok&&high-low<2.4)return {x,z,y:high-.12,r:p.r,c,s,w:m.w/2+.6,d:m.d/2+.6}
 }
}
// Every other settlement: six to ten homes in the local manner along both sides of
// the road, each with a fence, a shed or woodpile and usually a car.
function hamlets(mat,clear,reserve){
 const models=new Map(),get=(k,make)=>{if(!models.has(k))models.set(k,make(k));return models.get(k)}
 const mx=new T.Matrix4(),color=new T.Color()
 for(const town of outposts){
  if(town.village||town.city||town.metro)continue
  let seed=5519+town.region*911+floor(abs(town.x)*7)
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const groups=new Map(),lots=[],cars=[],put=(m,x,y,z,r,c=0xffffff)=>{if(!groups.has(m))groups.set(m,[]);groups.get(m).push({x,y,z,r,c})}
  const [kinds,palette]=manner[biomeKind(town.x,town.z)]||manner[0],path=street({...town,region:town.region})
  let turn=floor(rand()*kinds.length),count=0
  const build=(m,x,y,z,r)=>{
   const tone=palette[floor(rand()*palette.length)];put(m,x,y,z,r,tone)
   solid(x,y-1.9,z,m.w,m.h+1.9,m.d+.2,r);recordPlot(x,z,r,m.w+.4,m.d+.5);skyline(x,y-.4,z,r,m.w,m.h*.74,m.d,tone);villageStats.buildings++;count++;villageStats.sites.push({x,y,z,r,w:m.w,d:m.d,type:m.id,town:town.name})
  }
  const main=principals.find(q=>q.town===town)
  if(main){const m=get(kinds[0],homestead),q=seat(main,m,clear);if(q){build(m,q.x,q.y,q.z,q.r);lots.push(q)}}
  const first=lots.length
  for(const side of [-1,1])for(let j=2;j<path.length-2;j++){
   const kind=kinds[turn%kinds.length],m=get(kind,homestead),lot=survey(path[j],side,m,lots,clear,3.3+5*rand(),2.5)
   if(!lot)continue
   turn++;lots.push(lot);build(m,lot.x,lot.y,lot.z,lot.r);j+=3+floor(rand()*4)
  }
  // Yards come after all the houses, on ground that is still free.
  const free=(x,z,r)=>clear(x,z)&&spare(x,z)>r&&!lots.some(q=>{const a=x-q.x,b=z-q.z;return abs(a*q.c-b*q.s)<q.w+r&&abs(a*q.s+b*q.c)<q.d+r})
  for(const q of lots.slice(first)){
   const at=(u,v)=>[q.x+q.c*u+q.s*v,q.z-q.s*u+q.c*v],place=(k,make,u,v,r,size)=>{const [x,z]=at(u,v);if(!free(x,z,size))return false;const y=sampleLand(x,z);if(y<.2)return false;put(get(k,make),x,y,z,r);return [x,y,z]}
   const s=rand()<.5?1:-1
   if(rand()<.55){const p=place('woodpile',yard,s*(q.w+1.1),-.4,q.r+Math.PI/2,.7);if(p)solid(p[0],p[1]-.2,p[2],1.2,1.5,2.7,q.r)}
   if(rand()<.5){const p=place(SHED,homestead,-s*(q.w+2.6),-q.d+1.2,q.r,2);if(p)solid(p[0],p[1]-.5,p[2],3.4,3,2.7,q.r)}
   else if(rand()<.7)place('beds',yard,-s*(q.w+3),-1,q.r,2)
   // Rails along the front of the plot, open at the gate.
   for(let u=-q.w-1;u<=q.w+1;u+=2.44)if(abs(u)>1.6)place('fence',yard,u,q.d+2.2,q.r+(rand()-.5)*.03,.25)
   if(rand()<.62){const [x,z]=at(s*(q.w+1.9),q.d-1.2);if(free(x,z,2.2)&&abs(sampleLand(x,z)-sampleLand(...at(s*(q.w+1.9),q.d+1.2)))<.5){const y=sampleLand(x,z),r=q.r-Math.PI/2+(rand()-.5)*.2;cars.push({x,y,z,r,v:everycar[floor(rand()*everycar.length)],c:floor(rand()*99)});solid(x,y,z,4.3,1.45,1.75,r)}}
  }
  for(const p of lots)reserve(p.x,p.z,hypot(p.w,p.d)+.5)
  for(const p of cars)reserve(p.x,p.z,2.8)
  const group=new T.Group();group.matrixAutoUpdate=false
  for(const [m,items] of groups){
   const mesh=new T.InstancedMesh(m.geometry,mat,items.length)
   for(const [i,t] of items.entries()){mesh.setMatrixAt(i,mx.makeRotationY(t.r).setPosition(t.x,t.y,t.z));mesh.setColorAt(i,color.set(t.c))}
   mesh.computeBoundingSphere();mesh.matrixAutoUpdate=false;mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh)
  }
  batches.push({group,x:town.x,z:town.z,cars});villageStats.hamlets.push({name:town.name,homes:count})
 }
}
// Cars that stand beside the houses.
const parked=new T.Quaternion(),axis=new T.Vector3(0,1,0),off={lit:0}
export function parkedCars(crowd,pos){
 for(const q of batches)if(q.cars&&(q.x-pos.x)**2+(q.z-pos.z)**2<290*290)for(const c of q.cars)crowd.put(c.v.id,c.x,c.y+.02,c.z,parked.setFromAxisAngle(axis,c.r),c.v.colours[c.c%c.v.colours.length],off)
}
// Everything that is attached when the car comes near.
export function villageGroups(){return batches.map(q=>q.group)}
export function villageView(pos){
 for(const q of batches){
  const {group,x,z}=q
  const d=(x-pos.x)**2+(z-pos.z)**2
  if(d>290*290){
   if(group.parent)group.removeFromParent()
  }else{
   if(!group.parent)scene.add(group)
   const far=d>167*167
   for(const m of group.children){
    m.layers.set(far?detailLayer:0)
    m.castShadow=!far
   }
  }
 }
}
