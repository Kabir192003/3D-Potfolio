import {villages,villageView,villageStats,villageGroups} from './villages.js'
import {bounds} from './land.js'
import {verge} from './impacts.js'
import {patches} from './open.js'
import {waysides} from './waysides.js'
import * as T from 'three'
import {settle,V,height,sampleLand,shore,distance,room,shoulder,solid,sin,cos,TAU,PI,rand,pick,abs,smooth} from './land.js'
import {districts,roads,outposts,region,outside,mainlandSouth,mainlandEast,skylarkBends,cedarRun,reedBanks,southLight,eastBends,oceanRoad} from './mainland.js'
import {scene,batch,box,cyl,mesh,group,rock,beam,lamp,glow,basic,bake,label,compact,animations,ink,cream,wood,teal,windows,beacons} from './art.js'
import {finish} from './materials.js'
import {principals} from './villages.js'
import {growPines} from './pines.js'
import {bole} from './branches.js'
import {plant} from './wildflowers.js'
import {detailLayer,sight,still} from './detail.js'
import {plantFar,models} from './forest.js'
import {townGround} from './citymap.js'
import {buildCity,cityView,cityStats,cityGroups} from './city.js'
import {ring,ringShore,wooded} from './circuitmap.js'
import {buildMetro,metroView,metroStats} from './metro.js'
import {biomeKind,biomeAt,snowCover,openness,fieldAt,COAST,CANYON,DUNES,SNOW,JUNGLE,TROPIC,BLOOM,AUTUMN,SAVANNA} from './biomes.js'
import {flora,isTree,lastKind,PALM,FANPALM,SAGUARO,AGAVE,ACACIA,MAPLE,BIRCH,SNOWPINE,GIANT,BANANA,FERN,REDROCK,DRYBUSH,CYPRESS,SNOWBUSH,SNOWROCK,LAVENDER,MARIGOLD,ROSE,SCREE,ZELKOVA,HEDGE} from './flora.js'

const brick=0xb3432a,slate=0x30414d,brass=0xe49d37,oak=0x6b4e38
const timber=(...args)=>finish(box(...args),1)
const tiles=new Map(),reserves=new Map()
export const census={trees:0,boulders:0,hedges:0,posts:0,buildings:0,flowers:0}
const key=(x,z)=>Math.floor(x/35)*1000+Math.floor(z/35)
function place(kind,x,z,size,angle=0,shade=1){
 const id=key(x,z),y=sampleLand(x,z)-.068
 kind=native(kind,x,z)
 const cold=wintry(kind,x,z,y)
 if(cold===null)return
 // Snow pines are clothed to the ground, so they stay clear of the lane.
 if(cold===SNOWPINE&&kind!==SNOWPINE)size=Math.min(size,Math.max(.8,(distance(x,z)-2.6)/2.1))
 kind=cold
 if(!tiles.has(id))tiles.set(id,{center:V(Math.floor(x/35)*35+17.5,0,Math.floor(z/35)*35+17.5),lists:new Map()})
 if(isTree(kind))plantFar(kind,x,y,z,size,shade)
 const {lists}=tiles.get(id)
 if(!lists.has(kind))lists.set(kind,[])
 const item={shade,matrix:new T.Matrix4().makeRotationY(angle).scale(V(size,size,size)).setPosition(x,y,z)}
 lists.get(kind).push(item)
 if(kind===8||kind===10)verge(item,kind,x,y,z,angle)
}
// Hedges, stones and stray trees of the shared scenery take the local form.
function native(kind,x,z){
 if(kind>7||z>1180)return kind
 const land=biomeKind(x,z,1)
 if(land===COAST||land===BLOOM)return kind
 if(kind===6)return land===CANYON||land===DUNES?REDROCK:land===SNOW?SNOWROCK:6
 if(kind===7)return land===SNOW?SNOWBUSH:land===CANYON||land===DUNES||land===SAVANNA?DRYBUSH:land===JUNGLE?FERN:land===TROPIC?((x*5.1+z*2.7)%1>.5?FERN:7):7
 return {[CANYON]:SAGUARO,[DUNES]:PALM,[SNOW]:SNOWPINE,[JUNGLE]:GIANT,[TROPIC]:PALM,[AUTUMN]:kind%2?MAPLE:BIRCH,[SAVANNA]:ACACIA}[land]
}
// Above the snow line and along the edge of the snow country only conifers,
// frosted shrubs and rock stand. No blossom or broad leaves in winter.
const broad=new Set([0,1,2,3,4,MAPLE,BIRCH,CYPRESS,ACACIA])
function wintry(kind,x,z,y){
 const snow=snowCover(x,z,y)
 if(snow>.42){
  if(broad.has(kind)||kind===5)return SNOWPINE
  if(kind===7||kind===DRYBUSH||kind===FERN||kind===AGAVE)return SNOWBUSH
  if(kind===6)return SNOWROCK
  if(kind===LAVENDER||kind===MARIGOLD||kind===ROSE||kind===9)return null
  return kind
 }
 // A belt of green pine separates the snow from the farmland.
 return broad.has(kind)&&(snow>.03||frost(x,z)>.06)?5:kind
}
const frost=(x,z)=>Math.max(...[[0,0],[34,0],[-34,0],[0,34],[0,-34]].map(([a,b])=>biomeAt(x+a,z+b)[SNOW]))
// What grows where: share of ground with a plant on it, and a weighted mix.
const habitat={
 [COAST]:{share:.60,mix:null,under:[[7,3]]},
 [CANYON]:{share:.44,mix:[[SAGUARO,26],[6,24],[AGAVE,24],[DRYBUSH,26]],under:[[AGAVE,1],[DRYBUSH,2],[SCREE,2]]},
 [DUNES]:{share:.17,mix:[[SAGUARO,16],[AGAVE,34],[DRYBUSH,34],[6,16]],under:[[DRYBUSH,2],[AGAVE,1]]},
 [SNOW]:{share:.62,mix:[[SNOWPINE,84],[6,16]],under:[[SNOWBUSH,2],[SNOWROCK,.4]]},
 [JUNGLE]:{share:.80,mix:[[GIANT,40],[PALM,18],[4,16],[BANANA,20],[6,6]],under:[[FERN,4],[BANANA,2]]},
 [TROPIC]:{share:.50,mix:[[PALM,62],[FANPALM,10],[4,12],[BANANA,12],[6,4]],under:[[FERN,2],[7,1],[BANANA,.7]]},
 [BLOOM]:{share:.40,mix:[[2,20],[4,30],[0,22],[CYPRESS,16],[6,6],[3,6]],under:[[7,2]]},
 [AUTUMN]:{share:.72,mix:[[MAPLE,48],[BIRCH,24],[5,13],[4,8],[6,7]],under:[[7,1],[DRYBUSH,1.3]]},
 [SAVANNA]:{share:.30,mix:[[ACACIA,56],[DRYBUSH,24],[6,12],[AGAVE,8]],under:[[DRYBUSH,2.4],[SCREE,.6]]}
}
const small=new Set([AGAVE,DRYBUSH,BANANA,FERN,7])
let plantSeed=77003
const chance=()=>((plantSeed=Math.imul(plantSeed,1664525)+1013904223>>>0)/4294967296)
const between=(a,b)=>a+(b-a)*chance()
function draw(mix){let r=chance()*mix.reduce((s,q)=>s+q[1],0);for(const [k,w] of mix)if((r-=w)<0)return k;return mix[0][0]}
function vegetate(x,z,land,stand){
 const biome=biomeKind(x,z,between(-1,1)),home=habitat[biome],id=land.id%8
 // City approaches are wider than country roads, so measure from their real edge.
 const road=Math.min(distance(x,z),room(x,z)+3.95)
 const base=sampleLand(x,z),dx=sampleLand(x+1,z)-sampleLand(x-1,z),dz=sampleLand(x,z+1)-sampleLand(x,z-1),steep=dx*dx+dz*dz
 if(biome===BLOOM&&flowerField(x,z,steep))return
 let share=home.share+.34*stand
 // Palms crowd around water in dry country. High peaks and dunes stay bare.
 const wet=shore(x,z),oasis=(biome===DUNES||biome===CANYON||biome===SAVANNA)&&wet<17
 if(oasis)share=.62
 if(biome===SNOW)share*=1-.75*smooth(base,34,62)
 if(biome===DUNES&&openness(x,z)>26)share*=.45
 if(chance()>share){
  if(chance()<.078&&road<11&&biome!==JUNGLE&&biome!==SNOW){
   const hay=(biome===COAST||biome===BLOOM||biome===SAVANNA)&&(id===1||id===3||id===7)
   if(road<6.7)return
   place(hay?9:6,x,z,1.18,between(0,TAU));solid(x,height(x,z),z,1.53,1.39,1.48);census.boulders++
  }else if(chance()<.6){const k=draw(home.under);place(k,x,z,between(.7,1.35),between(0,TAU),between(.78,1.16));census.hedges++}
  return
 }
 let kind=oasis?draw([[PALM,8],[FERN,2],[BANANA,1]]):home.mix?draw(home.mix):
  chance()<.14?6:chance()<(id===2||id===4?.70:id===1||id===3?.16:.34)?5:
  [[0,1,1,3,3],[0,4,4,2,0],[0,3,3,4,1],[0,4,2,3,4],[1,1,3,4,3],[0,1,1,3,4],[0,3,4,4,2],[0,3,1,2,4]][id][Math.floor(chance()*5)]
 // Trees cannot take root on a sheer cut.
 if(steep>7.84)kind=biome===JUNGLE&&steep<14?FERN:6
 // Woodland trees stand 8 to 20 m tall, as they do beside a real road.
 let s=between(.80,1.62)*(1+.152*stand)*(small.has(kind)?.92:kind===6||kind===GIANT||kind===SAGUARO?1.12:kind===PALM||kind===FANPALM?1.24:1.42)
 // Conifers are clothed to the ground. Keep their skirts out of the lane.
 if(kind===5||kind===SNOWPINE||kind===CYPRESS)s=Math.min(s,Math.max(.8,(road-2.6)/2.1))
 // Rocks keep a full car width of verge between them and the lane.
 if(kind===6){s=Math.min(s,(road-5.1)/.86);if(s<.55){place(draw(home.under),x,z,1,between(0,TAU));return}}
 place(kind,x,z,s,between(0,TAU),between(.80,1.18))
 if(kind===6){solid(x,base-.12,z,1.6*s,1.1*s,1.45*s);census.boulders++}
 else if(!small.has(kind)){solid(x,base-.1,z,(kind===GIANT||kind===SAGUARO?.6:.35)*s,3.55*s,(kind===GIANT||kind===SAGUARO?.6:.35)*s);census.trees++}
 const n=biome===JUNGLE?5:biome===DUNES?1:3
 for(let j=0;j<n;j++){
  const u=x+between(-2.87,2.87),v=z+between(-2.87,2.87)
  if(!clear(u,v)||distance(u,v)<4.72||shore(u,v)<.86)continue
  place(draw(home.under),u,v,between(.66,1.42),between(0,TAU),between(.78,1.14));census.hedges++
 }
}
// Cut-flower farms: striped fields of lavender, marigold and roses.
function flowerField(x,z,steep){
 const f=fieldAt(x,z)
 if(!f||steep>1.4||openness(x,z)<9.5)return false
 if(f.path)return true
 const c=cos(f.turn),s=sin(f.turn)
 for(let a=-2.9;a<2.9;a+=1.45)for(let b=-2.9;b<2.9;b+=1.45){
  // Snap to the planted rows, so neighbouring samples continue each line.
  const u=Math.round(((x+a)*c+(z+b)*s)/1.62)*1.62,v=Math.round((-(x+a)*s+(z+b)*c)/1.45)*1.45
  const px=u*c-v*s,pz=u*s+v*c,mark=Math.round(u/1.62)*4096+Math.round(v/1.45)+f.id*7e7
  if(rows.has(mark)||fieldAt(px,pz)?.id!==f.id||distance(px,pz)<8||!clear(px,pz)||shore(px,pz)<3)continue
  rows.add(mark);place([LAVENDER,MARIGOLD,ROSE,LAVENDER,MARIGOLD][f.crop],px,pz,between(.92,1.12),f.crop%3===1?PI+between(-.14,.14):-f.turn+PI/2,between(.88,1.1));census.flowers++
 }
 return true
}
const rows=new Set()
function reserve(x,z,r){
 const p={x,z,r}
 for(let i=Math.floor((x-r)/35);i<=Math.floor((x+r)/35);i++)
  for(let j=Math.floor((z-r)/35);j<=Math.floor((z+r)/35);j++){
   const k=i*1000+j
   if(!reserves.has(k))reserves.set(k,[])
   reserves.get(k).push(p)
  }
}
function clear(x,z){
 const list=reserves.get(key(x,z))
 if(list)for(const p of list)if((x-p.x)**2+(z-p.z)**2<p.r*p.r)return false
 return true
}
function merged(g){
 const dest=new T.Group()
 bake(g,dest)
 return dest.children[0]
}
// The pine keeps the needles of the original harbour.
function treeModel(full){
 const trunk=new T.Group()
 if(full)bole(trunk,0,0,0,.165,7.3)
 else finish(cyl(trunk,0x5b4c3f,0,2.38,0,.177,5.08,8,.029),4)
 if(!full){
  for(let i=0;i<4;i++)cyl(trunk,[0x1d4834,0x275838,0x3e6b3b,0x597c42][i],0,1.94+i*.92,0,1.67-.29*i,2.46,10,.023)
  return [merged(trunk)]
 }
 const tree=growPines({x:0,y:0,z:0,s:1},false)
 tree.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:tree.material.map,alphaTest:tree.material.alphaTest,side:T.DoubleSide})
 return [merged(trunk),tree]
}
function prop(kind){
 const g=new T.Group()
 if(kind===8){
  // Slim roadside marker with a dark band and a reflector on both faces.
  box(g,0xd9dad6,0,.44,0,.12,1.06,.13)
  box(g,0x23272a,0,.79,0,.124,.20,.134)
  for(const s of [-1,1])box(g,0xe2752c,s*.064,.79,0,.006,.13,.06)
 }else if(kind===9){
  for(let i=0;i<3;i++){
   const y=i===2?1.41:.48,z=i===2?0:i-.5
   cyl(g,0xcb8d38,0,y,z,.523,1.27,16).rotation.z=PI/2
   for(const a of [-.35,.35])cyl(g,0x714836,a,y,z,.541,.058,16).rotation.z=PI/2
  }
 }else{
  // Split-rail fence in silvered chestnut.
  timber(g,0x6f6052,0,.46,0,.13,1.42,.12)
  for(const [y,r] of [[.30,.012],[.63,-.016],[.95,.009]])timber(g,0x7d6e5e,0,y,.05,2.16,.10,.055).rotation.z=r
 }
 return [merged(g)]
}
// Bake each stand once, including its world-space transforms, tint and
// bounds. Only attach the groups in front of the fog horizon. A camera
// turn or a return trip never regenerates the trees or reallocates buffers.
const center=V(Infinity,0,Infinity),tint=new T.Color(),near=new Set()
const hidden=new T.Matrix4().makeTranslation(0,-800,0)
let detailed=true
function bakeCountry(){
 for(let kind=0;kind<=lastKind;kind++){
  const grown=kind!==5&&(kind<8||kind>10)
  const parts=grown?flora(kind,false,detailed,merged):kind===5?treeModel(detailed):prop(kind)
  if(detailed&&grown){const plain=flora(kind,true,true,merged);parts[0].distant=plain[0].geometry;if(parts[1]&&!parts[1].leaves)parts[1].distant=plain[1].geometry}
  for(const part of parts)if(part.leaves){
   // Share actual leaf vertices between both levels. The extra three
   // sprays have already faded to zero before this index buffer takes over.
   const coarse=new T.BufferGeometry(),geo=part.geometry,ix=[]
   for(const [name,attr] of Object.entries(geo.attributes))coarse.setAttribute(name,attr)
   for(let i=0;i<geo.index.count;i+=24)for(let k=0;k<6;k++)ix.push(geo.index.array[i+k])
   coarse.setIndex(ix)
   part.distant=coarse
  }
  if(kind===LAVENDER||kind===MARIGOLD||kind===ROSE)for(const part of parts)part.crop=kind
  parts.tree=isTree(kind)
  models.push(parts)
 }
 for(const tile of tiles.values()){
  const group=tile.group=new T.Group()
  group.matrixAutoUpdate=false
  for(const [kind,items] of tile.lists){
   let first
   for(const part of models[kind]){
    const m=new T.InstancedMesh(part.geometry,part.material,items.length)
    m.matrixAutoUpdate=false;m.receiveShadow=true
    m.userData.stand=part
    // Knee-high flowers never hide the car, so they stay solid around it.
    m.userData.unfaded=part.crop===LAVENDER||part.crop===ROSE
    if(part.customDepthMaterial)m.customDepthMaterial=part.customDepthMaterial
    if(first){
     m.instanceMatrix=first.instanceMatrix;m.instanceColor=first.instanceColor
    }else{
     first=m
     for(const [i,p] of items.entries()){
      m.setMatrixAt(i,p.matrix)
      m.setColorAt(i,tint.setRGB(p.shade,p.shade,p.shade))
      if(kind===8||kind===10)p.refresh=()=>{
       m.setMatrixAt(i,p.broken?hidden:p.matrix)
       m.instanceMatrix.needsUpdate=true
      }
     }
    }
    m.computeBoundingSphere()
    m.boundingSphere.radius+=1.3
    group.add(m)
   }
  }
  still(group);tile.lists.clear()
 }
}
export function crownShadows(on){
 for(const {group} of near)for(const m of group.children){
  if(!m.isInstancedMesh||m.userData.stand?.leaves)continue
  if(on){m.userData.cast=m.castShadow;m.castShadow=true}else m.castShadow=m.userData.cast
 }
}
// All groups that hang in the scene only near the car.
export const comings=()=>[...[...tiles.values()].map(t=>t.group).filter(Boolean),...villageGroups(),...cityGroups()]
export function surroundings(pos){
 if((pos.x-center.x)**2+(pos.z-center.z)**2<9)return
 center.copy(pos)
 villageView(pos);cityView(pos);metroView(pos)
 const radius=(detailed?219:118)*sight.k,k2=sight.k**2
 for(const tile of tiles.values()){
  const {center:p,group}=tile
  const range=(p.x-pos.x)**2+(p.z-pos.z)**2
  if(range>radius*radius){
   if(group.parent){group.removeFromParent();near.delete(tile)}
   continue
  }
  if(!group.parent){scene.add(group);near.add(tile)}
  // Knee-high crops thin out sooner than trees, two tiles from the car.
  const far=range>85*85*k2,close=range<46*46*k2,step=far?2:close?0:1
  if(tile.step===step)continue
  tile.step=step
  for(const m of group.children){
   const part=m.userData.stand
   m.geometry=(part.crop?!close:far)&&part.distant?part.distant:part.geometry
   m.castShadow=!far&&!part.leaves&&(!part.crop||close)
   m.layers.set(far?detailLayer:0)
  }
 }
}

function beacon(g){
 for(let j=0;j<5;j++){
  const r=2.34-.18*j
  finish(cyl(g,j===1||j===3?brick:cream,0,1.23+2.52*j,0,r,2.52,32,r-.18),6)
  cyl(g,slate,0,2.52*j,0,r+.032,.076,32)
 }
 for(let i=0;i<6;i++)timber(g,oak,(i-2.5)*.212,1,2.33,.2,2.03,.101)
 for(const h of [.26,1.67])box(g,ink,0,h,2.39,1.31,.102,.056)
 cyl(g,brass,.42,1.04,2.44,.076,.13).rotation.x=PI/2
 for(let j=0;j<12;j++){
  const a=j*PI/6
  beam(g,slate,V(1.544*sin(a),11.74,1.544*cos(a)),V(2.012*sin(a),12.69,2.012*cos(a)),.067)
 }

 for(const y of [12.73,15.17])cyl(g,slate,0,y,0,2.08,.36,24)
 const lens=cyl(g,basic(0xffcc79),0,13.95,0,1.11,2.2,20)
 windows.push(lens)
 for(let j=0;j<16;j++){
  const a=j*PI/8
  cyl(g,ink,1.91*cos(a),13.3,1.91*sin(a),.046,.92,6)
  if(j%2===0)cyl(g,ink,1.22*cos(a),13.95,1.22*sin(a),.075,2.21,6)
 }
 mesh(g,new T.TorusGeometry(1.94,.054,6,32),ink,0,13.76,0).rotation.x=PI/2
 cyl(g,brick,0,15.88,0,1.88,1.31,20,.17)
 cyl(g,brass,0,16.91,0,.073,.93)
 glow(g,0,14,1.35,3.5,0xffcb71)
 for(let j=0;j<3;j++){
  const t=j*2.4,h=j*3.4+3.3,r=2.22-j*.26
  box(g,ink,r*sin(t),h,r*cos(t),.67,1.3,.16,t)
  box(g,cream,r*sin(t),h+.69,r*cos(t),.88,.113,.23,t)
 }
}
function mill(g,x,y,z,yaw){
 finish(cyl(g,cream,0,4.27,0,2.44,9.52,24,1.66),6)
 cyl(g,slate,0,10.05,0,2.18,2.25,16,.21)
 for(const h of [2.4,6.6,8.85])cyl(g,oak,0,h,0,2.55-.081*h,.18,16)
 const sails=group(scene,x,y+7.86,z)
 sails.rotation.y=yaw
 const rotor=group(sails,0,0,2.65)
 for(let i=0;i<4;i++){
  const blade=group(rotor);blade.rotation.z=i*PI/2
  box(blade,oak,0,3.03,0,.163,6.26,.15)
  box(blade,0xe5bb79,.62,3.95,.016,1.18,4.01,.04)
  for(let j=0;j<9;j++)box(blade,wood,.62,1.94+j*.5,.07,1.3,.061,.082)
  box(blade,oak,1.21,3.94,.07,.092,4.12,.09)
 }
 cyl(rotor,brick,0,0,.16,.43,.69,14).rotation.x=PI/2
 compact(rotor)
 animations.push(t=>{rotor.rotation.z=t*.39})
}
function watch(g){
 for(const i of [-1,1])for(const j of [-1,1]){
  timber(g,oak,i*1.66,4,j*1.66,.25,9.66,.25)
  for(let k=0;k<2;k++)beam(g,wood,V(i*1.66,k*4,j*1.66),V(-i*1.66,4+k*4,j*1.66),.09)
 }
 for(let i=0;i<16;i++)timber(g,wood,0,8,(i-7.5)*.303,4.8,.22,.295)
 for(let i=-1;i<=1;i++)for(const j of [-1,1]){
  timber(g,oak,0,9+i*.42,j*2.28,4.76,.112,.112)
  timber(g,oak,j*2.28,9+i*.42,0,.112,.112,4.76)
 }
 for(let j=0;j<23;j++)timber(g,wood,0,j*.35,1.75,1.12,.093,.13)
 for(const j of [-1,1])timber(g,oak,.53*j,4,1.75,.09,8.12,.14)
 cyl(g,brick,1.65,10.9,1.65,.055,4)
 box(g,brass,2.46,12.41,1.65,1.64,.85,.042)
}
function settlements(links){
 for(const [i,p] of outposts.entries()){
  const {name,yaw}=p
  if(p.metro){p.scenic=yaw;p.tall=60;links.push({i:i+20,p:V(p.x+p.side,height(p.x,p.z)+1.6,p.z-4),r:2,h:.72});continue}
  if(p.city){
   // The town itself is the landmark. Its card opens from the plaza corner.
   p.scenic=yaw;p.tall=30;links.push({i:i+20,p:V(p.x+6,height(p.x,p.z)+1.6,p.z-7),r:2,h:.72});continue
  }
  // Put the buildings on the dry side and leave both road arms open.
  let score=-Infinity,cx,cz,a
  const wide=Math.max(0,-distance(p.x,p.z))
  // Where several roads meet, it stands further back.
  for(const far of [11,15,20,26])for(let j=0;j<16;j++){
   const r=yaw+PI*j/8,x=p.x-(far+wide)*sin(r),z=p.z-(far+wide)*cos(r)
   const clearance=distance(p.x-(6.5+wide)*sin(r),p.z-(6.5+wide)*cos(r))
   // Check the whole platform, not just its centre above a switchback.
   const site=sampleLand(x,z)
   let rise=0
   for(const u of [-2.7,2.7])for(const v of [-2.2,2.2])
    rise=Math.max(rise,abs(site-sampleLand(x+cos(r)*u+sin(r)*v,z-sin(r)*u+cos(r)*v)))
   const q=2.61*clearance-6*Math.max(0,rise-.85)+Math.min(9,distance(x,z))+.29*Math.min(20,shore(x,z))-1.22*abs(height(x,z)-height(p.x,p.z))+1.38*cos(r-yaw)-9*Math.max(0,8-distance(x,z))-1.1*(far-11)
   if(q>score){cx=x;cz=z;a=r;score=q}
  }
  p.scenic=a+((i%2)?.48:-.54)
  const tower=/Light|Lantern|Beacon/.test(name),wind=/Mill|Windward/.test(name)
  const platform=/Point|Hill|Tidewatch|Rest|Tor|Bluff|Rock|Quarry/.test(name),dwelling=!tower&&!wind&&!platform
  if(dwelling&&p.village){p.tall=8;reserve(p.x,p.z,10);nameboard(links,i,p,a);continue}
  ;[cx,cz]=settle(cx,cz,...(dwelling?[13,13]:tower?[7.6,7.6]:[5.8,5.8]),a,dwelling?3:1.6)
  const y=height(cx,cz),g=group(batch,cx,y,cz)
  g.rotation.y=a
  reserve(cx,cz,dwelling?8.4:7);reserve(p.x,p.z,10)
  // A house stands level with the highest corner of its plot.
  let home=y
  if(dwelling)for(const u of [-5.2,0,5.2])for(const v of [-4,0,4])home=Math.max(home,sampleLand(cx+cos(a)*u+sin(a)*v,cz-sin(a)*u+cos(a)*v)-.12)
  else finish(cyl(g,0x776558,0,-.61,0,2.47,1.46,18),5)
  const h=tower?15:wind?9:platform?8:4
  p.tall=h
  if(tower){beacon(g);beacons.push(V(cx,y+13.99,cz))}
  else if(wind)mill(g,cx,y,cz,a)
  else if(platform)watch(g)
  else if(!p.village)principals.push({town:p,x:cx,y:home,z:cz,r:a})
  census.buildings++
  if(!dwelling)solid(cx,y-1,cz,4,h+1,4,a)
  if(platform&&!tower&&!wind)solid(cx,y+7.86,cz,4.8,1.66,4.8,a)
  nameboard(links,i,p,a)
 }
}
function nameboard(links,i,p,a){
  const {name}=p
  const out=6.1+Math.max(0,-distance(p.x,p.z)),[x,z]=settle(p.x-out*sin(a),p.z-out*cos(a),2.5,.4,a,.9),base=height(x,z)
  // A village name board: 2.4 m wide with its lettering at bonnet height.
  const sign=group(batch,x,base,z);sign.rotation.y=a;sign.scale.setScalar(.62)
  for(const s of [-1,1]){
   timber(sign,oak,s*1.59,.98,0,.17,2.53,.174)
   box(sign,brass,s*1.59,2.26,0,.22,.134,.22)
  }
  box(sign,teal,0,1.66,0,3.96,1.04,.179)
  label(sign,name.toUpperCase(),0,1.69,.097,3.64,.691)
  timber(sign,wood,0,2.19,0,4.06,.104,.259)
  solid(x,base,z,2.3,1.36,.14,a)
  links.push({i:i+20,p:V(x,base+1.05,z),r:1.4,h:.6})
  const lampSide=distance(x+cos(a)*1.9,z-sin(a)*1.9)>distance(x-cos(a)*1.9,z+sin(a)*1.9)?1:-1
  lamp(x+lampSide*cos(a)*1.9,z-lampSide*sin(a)*1.9)
  label(sign,name.toUpperCase(),0,1.69,-.097,3.64,.691).rotation.y=PI
}

// Race routes keep a clear run-off outside every tight bend, where a car that
// arrives too fast slides wide.
function runoffs(){
 for(const line of [skylarkBends,cedarRun,reedBanks,southLight,eastBends,oceanRoad])for(let i=5;i<line.length-5;i++){
  const p=line[i],a=line[i-5],b=line[i+5]
  const ux=p.x-a.x,uz=p.z-a.z,vx=b.x-p.x,vz=b.z-p.z,turn=Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz)
  if(abs(turn)<.3)continue
  const l=Math.hypot(b.x-a.x,b.z-a.z)||1,side=turn>0?1:-1,nx=side*(b.z-a.z)/l,nz=-side*(b.x-a.x)/l
  for(const r of [6,10,14])reserve(p.x+nx*r,p.z+nz*r,3.6)
 }
}

export function country(links,full){
 detailed=full
 runoffs()
 settlements(links)
 villages(reserve,clear)
 if(full)buildCity(reserve,(kind,x,z,size)=>{
  place(kind,x,z,size,x*1.7+z,1)
  if(kind!==AGAVE)solid(x,height(x,z)-.1,z,.35*size,3.5*size,.35*size)
 },clear)
 if(full)buildMetro((kind,x,z,size,_y,_pad,turn=x*1.7+z)=>{
  place(kind,x,z,size,turn,1)
  if(kind!==AGAVE&&kind!==HEDGE)solid(x,height(x,z)-.1,z,.35*size,3.5*size,.35*size)
 },reserve)
 census.buildings+=villageStats.buildings+cityStats.buildings+metroStats.buildings
 waysides(clear,reserve,census,full)
 for(const [k,path] of roads.entries()){
  // The highway brings its own rails and markers.
  if(path.metro||path.highway||path.circuit)continue
  const side=k%2?-1:1
  for(let j=2;j<path.length-1;j++){
   const p=path[j],next=path[j+1],a=Math.atan2(p.z-next.z,next.x-p.x)
   for(const sign of [-1,1]){
    const off=(5.23+(p.extra||0))*sign,x=p.x+off*sin(a),z=p.z+off*cos(a)
    if(!outside(x,z)||distance(x,z)<4.4||!clear(x,z))continue
    if(side===sign&&j%29<13&&shore(x,z)>2){
     place(10,x,z,1,a);census.posts++
    }else if(j%7===0){
     place(8,x,z,1,a);census.posts++
    }
    if(j%57===0&&sign===side&&shore(x,z)>1.8)lamp(x,z,true)
    if(full&&.58*sin(x*.52+z*.13)+.42*cos(x*.37-z*.76)>-.21){
     for(let l=0;l<8;l++){
      const u=x+rand(-1,1),v=z+rand(-1,1)
      if(distance(u,v)<4.11||shore(u,v)<1)continue
      plant(u,height(u,v),v,rand(.37,.91),pick([cream,0xffce34,0xffedc4,0xfa7e41,0xb994e9]))
      census.flowers++
     }
    }
   }
  }
 }
 // Leave the driving line through each off-road surface and its runout
 // clear of solid trunks. Short undergrowth continues across the verge.
 const lanes=new Map()
 for(const p of patches){
  const c=cos(p.yaw),s=sin(p.yaw),reach=p.rx+15
  const mark={...p,c,s,reach}
  for(let a=-35;a<=35;a+=35)for(let b=-35;b<=35;b+=35){
   const id=key(p.x+a,p.z+b)
   if(!lanes.has(id))lanes.set(id,[])
   lanes.get(id).push(mark)
  }
 }
 // Stratified sampling keeps the trees separated, with clumps, sheltered
 // orchards and gaps in the canopy. All transforms persist across travel.
 for(let x0=bounds.minX;x0<mainlandEast-4;x0+=5.8)for(let z0=bounds.minZ;z0<mainlandSouth-4;z0+=5.8){
  const x=x0+rand(1.48,4.32),z=z0+rand(1.48,4.32)
  if(!outside(x,z))continue
  const land=region(x,z)
  if(!land||shore(x,z)<2.13||distance(x,z)<6.16||!clear(x,z)||townGround(x,z)>.02)continue
  if(lanes.get(key(x,z))?.some(p=>abs((x-p.x)*p.s-(z-p.z)*p.c)<2.95&&abs((x-p.x)*p.c+(z-p.z)*p.s)<p.reach)){
   if(distance(x,z)>6.6)place(7,x,z,.52,.71)
   continue
  }
  // Only low growth right beside a wide road.
  if(shoulder(x,z)){if(chance()<.55)place(draw(habitat[biomeKind(x,z,0)].under),x,z,between(.6,1.1),between(0,TAU),between(.78,1.16));continue}
  // Leave a narrow view through the trees opposite the village entrance.
  if(outposts.slice(land.id*4,land.id*4+4).some(p=>{
   const dx=x-p.x,dz=z-p.z
   const along=dx*sin(p.scenic)+dz*cos(p.scenic)
   return along>0&&along<32&&abs(dx*cos(p.scenic)-dz*sin(p.scenic))<4.2
  }))continue
  const stand=.45*sin(x*.084+z*.149)+.34*sin(x*.168-.039*z)+.21*cos(z*.292)
  vegetate(x,z,land,stand)
 }
 forest()
 bakeCountry()
}
// Woodland, clearings and undergrowth round the circuit, up to its fences.
function forest(){
 for(let x0=ring.west;x0<-276;x0+=7)for(let z0=ring.north;z0<ring.south;z0+=7){
  const x=x0+between(1,6),z=z0+between(1,6);if(ringShore(x,z)<7||x>-338&&z>1270||!clear(x,z)||distance(x,z)<8||!wooded(x,z))continue
  const stand=.5*sin(x*.031+z*.022)+.5*sin(z*.041-x*.017);if(stand<-.55&&chance()<.85)continue
  vegetate(x,z,{id:2},stand)
 }
}

