import {villages,villageView,villageStats} from './villages.js'
import {bounds} from './land.js'
import {verge} from './impacts.js'
import {patches} from './open.js'
import {waysides} from './waysides.js'
import * as T from 'three'
import {settle,V,height,sampleLand,shore,distance,solid,sin,cos,TAU,PI,rand,pick,abs} from './land.js'
import {districts,roads,outposts,region,outside} from './mainland.js'
import {scene,batch,box,cyl,mesh,group,rock,beam,lamp,glow,basic,bake,label,animations,ink,cream,wood,teal,windows,beacons} from './art.js'
import {Branches} from './branches.js'
import {finish,cottageGlass} from './materials.js'
import {leafCloud,leafMaterial} from './nature.js'
import {growPines} from './pines.js'
import {plant} from './wildflowers.js'
import {detailLayer} from './detail.js'
import {plantFar,models} from './forest.js'

const brick=0xb3432a,slate=0x30414d,brass=0xe49d37,oak=0x7d442f
const timber=(...args)=>finish(box(...args),1)
const hues=[0x64763a,0x475f33,0xc79592,0x606f3d,0x3b5936]
const tiles=new Map(),reserves=new Map()
export const census={trees:0,boulders:0,hedges:0,posts:0,buildings:0,flowers:0}
const key=(x,z)=>Math.floor(x/35)*1000+Math.floor(z/35)
function place(kind,x,z,size,angle=0,shade=1){
 const id=key(x,z),y=sampleLand(x,z)-.068
 if(!tiles.has(id))tiles.set(id,{center:V(Math.floor(x/35)*35+17.5,0,Math.floor(z/35)*35+17.5),lists:new Map()})
 if(kind<6)plantFar(kind,x,y,z,size,shade)
 const {lists}=tiles.get(id)
 if(!lists.has(kind))lists.set(kind,[])
 const item={shade,matrix:new T.Matrix4().makeRotationY(angle).scale(V(size,size,size)).setPosition(x,y,z)}
 lists.get(kind).push(item)
 if(kind===8||kind===10)verge(item,kind,x,y,z,angle)
}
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
// Shared geometry for the full grove, including the same wind, leaf sprays,
// roots, timber grain and needles used in the original harbour.
function treeModel(kind,far,full){
 const trunk=new T.Group(),c=kind<5?hues[kind]:0x234d32
 if(kind===5){
  finish(cyl(trunk,0x665144,0,full?3.54:2.38,0,.177,full?7.53:5.08,8,.029),4)
  if(!full)for(let i=0;i<4;i++)cyl(trunk,[0x1d4834,0x275838,0x3e6b3b,0x597c42][i],0,1.94+i*.92,0,(1.67-.29*i)*(full?.81:1),2.46,10,.023)
  if(!full)return [merged(trunk)]
  const tree=growPines({x:0,y:0,z:0,s:1},far)
  tree.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:tree.material.map,alphaTest:tree.material.alphaTest,side:T.DoubleSide})
  return [merged(trunk),tree]
 }
 // Narrow upright alders, spreading oaks and shorter flowering fruit trees.
 // Match the far trunk and branch tips so the silhouette survives each LOD.
 const rise=[1.23,1.53,1.06,1.36,1.49][kind]
 const span=[1.24,.97,1.22,1.05,1.36][kind]
 const limbs=!far&&full?new Branches(0,0,0,1,kind*7.14):null
 if(!limbs)finish(cyl(trunk,0x624b38,0,1.38,0,.17,3.04,8,.081),4)
 const leaves=[]
 for(let i=0;i<6;i++){
  const a=i*2.39+kind,r=span*(i===5?.21:1.04+.22*sin(a*.86))
  const b=1.01+rise*(1.55+i*.253+.28*cos(a*1.12)+(i===5?.71:0))
  const p=V(cos(a)*r,b,sin(a)*r),size=1.19+.23*sin(i*2.31+kind)+.13*(span-1)
  if(limbs)limbs.fork(p,i)
  else beam(trunk,0x614d3c,V(0,1.43,0),p,.062)
  const core=mesh(trunk,new T.IcosahedronGeometry(1,0),c,...p)
  core.scale.setScalar(size*(full||far?.32:.99))
  core.scale.y*=.87
  finish(core,3)
  leaves.push([...p,size,c,kind===2])
 }
 limbs?.bake(trunk)
 const models=[merged(trunk)]
 if(full)models.push({geometry:leafCloud(leaves,far?32:kind===2?133:103),material:leafMaterial(),leaves:true})
 return models
}
function prop(kind,far,full){
 const g=new T.Group()
 if(kind===6){
  for(let i=0;i<3;i++)rock(g,[0x716864,0x887869,0x625e55][i],.44*i-.39,.12,.17*cos(i*2),1.09-.16*i,1.26-.32*i,.91)
 }else if(kind===7){
  const cloud=[]
  for(let i=0;i<3;i++){
   const p=[i*.47-.47,.31+.19*sin(i*2),.16*cos(i*2)],c=[0x4d602c,0x66722f,0x3a5628][i]
   finish(rock(g,c,...p,.315),3);cloud.push([...p,.63,c,false,true])
  }
  if(full&&!far)return [merged(g),{geometry:leafCloud(cloud,29),material:leafMaterial(),leaves:true}]
 }else if(kind===8){
  timber(g,oak,0,.48,0,.16,1.44,.17)
  box(g,cream,0,1.01,0,.184,.236,.19)
  box(g,brick,0,1.05,0,.19,.108,.2)
 }else if(kind===9){
  for(let i=0;i<3;i++){
   const y=i===2?1.41:.48,z=i===2?0:i-.5
   cyl(g,0xcb8d38,0,y,z,.523,1.27,16).rotation.z=PI/2
   for(const a of [-.35,.35])cyl(g,0x714836,a,y,z,.541,.058,16).rotation.z=PI/2
  }
 }else{
  timber(g,oak,0,.48,0,.15,1.46,.14)
  for(const y of [.35,.83])timber(g,wood,0,y,0,2.14,.135,.089)
 }
 return [merged(g)]
}
// Bake each stand once, including its world-space transforms, tint and
// bounds. Only attach the groups in front of the fog horizon. A camera
// turn or a return trip never regenerates the trees or reallocates buffers.
const center=V(Infinity,0,Infinity),tint=new T.Color()
const hidden=new T.Matrix4().makeTranslation(0,-800,0)
let detailed=true
function bakeCountry(){
 for(let kind=0;kind<=10;kind++){
  const parts=kind<6?treeModel(kind,false,detailed):prop(kind,false,detailed)
  if(detailed&&kind<5)parts[0].distant=treeModel(kind,true,false)[0].geometry
  for(const part of parts)if(part.leaves){
   // Share actual leaf vertices between both levels. The extra three
   // sprays have already faded to zero before this index buffer takes over.
   const coarse=new T.BufferGeometry(),geo=part.geometry,ix=[]
   for(const [name,attr] of Object.entries(geo.attributes))coarse.setAttribute(name,attr)
   for(let i=0;i<geo.index.count;i+=24)for(let k=0;k<6;k++)ix.push(geo.index.array[i+k])
   coarse.setIndex(ix)
   part.distant=coarse
  }
  parts.tree=kind<6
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
  tile.lists.clear()
 }
}
export function surroundings(pos){
 if((pos.x-center.x)**2+(pos.z-center.z)**2<9)return
 center.copy(pos)
 villageView(pos)
 const radius=detailed?219:118
 for(const tile of tiles.values()){
  const {center:p,group}=tile
  const range=(p.x-pos.x)**2+(p.z-pos.z)**2
  if(range>radius*radius){
   if(group.parent)group.removeFromParent()
   continue
  }
  if(!group.parent)scene.add(group)
  const far=range>85*85
  if(tile.far===far)continue
  tile.far=far
  for(const m of group.children){
   const part=m.userData.stand
   m.geometry=far&&part.distant?part.distant:part.geometry
   m.castShadow=!far&&!part.leaves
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
const glass=cottageGlass()
function lodge(g,color){
 finish(box(g,slate,0,-.66,0,5.61,2.91,4.02),5)
 for(let k=0;k<5;k++){
  const y=.53-.267*k
  for(let n=0;n<6;n++)finish(box(g,k%2?0x786960:0x716356,(n-2.5)*.906,y,2.034,.894,.254,.118),2)
 }
 for(const i of [-1,1]){
  const pane=box(g,glass,i*2.761,2.04,0,.065,1.35,1.25)
  windows.push(pane)
  for(const j of [-1,0,1]){
   box(g,cream,2.804*i,2.04+j*.69,0,.074,.075,1.41)
   box(g,cream,2.804*i,2.04,j*.645,.074,1.46,.074)
  }
  for(const j of [-1,1])box(g,teal,2.797*i,2.04,j*.991,.068,1.41,.551)
 }
 for(let j=0;j<13;j++)timber(g,j===0?oak:color,0,.82+j*.22,0,5.51,.211,3.83)
 for(const i of [-1,1]){
  box(g,cream,i*2.68,2,1.89,.16,3.19,.18)
  for(let j=0;j<8;j++){
   const r=1-j/8
   timber(g,color,0,3.64+.175*j,i*1.82,5.24*r,.17,.16)
  }
  for(let j=0;j<12;j++){
   const x=i*(j+.5)*.2667
   finish(box(g,j%3?slate:0x394857,x,5.15-abs(x)*.536,0,.313,.14,4.74),7,2).rotation.z=-i*.49
  }
  cyl(g,ink,i*3.19,3.39,0,.093,4.93,8).rotation.x=PI/2
  cyl(g,slate,i*2.85,1.68,-1.69,.062,3.68,8)
  for(const a of [-1,1]){
   const x=i*1.61+a*.89
   timber(g,teal,x,2.03,1.948,.448,1.41,.083)
   for(let j=-4;j<=4;j++)box(g,0x32746a,x,2.07+j*.151,2.011,.417,.093,.092).rotation.x=-.19
  }
  timber(g,cream,i*1.59,4.11,2.34,3.7,.2,.17).rotation.z=-i*.49
  const pane=box(g,glass,i*1.61,2.03,1.94,1.19,1.25,.04)
  windows.push(pane)
  for(let j=-1;j<=1;j++){
   box(g,cream,i*1.61+j*.62,2.03,1.98,.078,1.38,.081)
   box(g,cream,i*1.61,2.03+j*.629,1.98,1.28,.071,.081)
  }
  timber(g,oak,i*1.61,1.25,2.17,1.41,.31,.36)
  for(let j=0;j<7;j++)rock(g,j%2?0xffc448:0xd64736,i*1.61+(j-3)*.17,1.51,2.21,.13)
 }
 timber(g,oak,0,1.81,1.964,1.17,2.34,.12)
 for(let i=-5;i<4;i++)timber(g,wood,0,.15+.17*i,2.94-.25*i,1.83,.21,.33)
 for(const i of [-1,1]){
  timber(g,cream,.614*i,1.79,1.98,.088,2.36,.139)
  timber(g,oak,.841*i,.59,2.88,.085,1.33,.092)
  timber(g,wood,.841*i,1.44,2.47,.112,.107,1.19).rotation.x=.42
 }
 box(g,brass,.411,1.76,2.067,.109,.14,.108)
 timber(g,cream,0,3.04,1.98,1.34,.097,.139)
 finish(box(g,brick,1.52,4.57,-.98,.53,2.13,.53),5)
 cyl(g,ink,1.52,5.86,-.98,.15,.41,12)
 box(g,slate,1.52,5.66,-.98,.71,.16,.71)
}

function settlements(links){
 for(const [i,p] of outposts.entries()){
  const {name,yaw}=p
  // Put the buildings on the dry side and leave both road arms open.
  let score=-Infinity,cx,cz,a
  for(let j=0;j<16;j++){
   const r=yaw+PI*j/8,x=p.x-11*sin(r),z=p.z-11*cos(r)
   const clearance=distance(p.x-6.5*sin(r),p.z-6.5*cos(r))
   // Check the whole platform, not just its centre above a switchback.
   const site=sampleLand(x,z)
   let rise=0
   for(const u of [-2.7,2.7])for(const v of [-2.2,2.2])
    rise=Math.max(rise,abs(site-sampleLand(x+cos(r)*u+sin(r)*v,z-sin(r)*u+cos(r)*v)))
   const q=2.61*clearance-6*Math.max(0,rise-.85)+Math.min(9,distance(x,z))+.29*Math.min(20,shore(x,z))-1.22*abs(height(x,z)-height(p.x,p.z))+1.38*cos(r-yaw)
   if(q>score){cx=x;cz=z;a=r;score=q}
  }
  p.scenic=a+((i%2)?.48:-.54)
  ;[cx,cz]=settle(cx,cz,5.8,5.8,a,1.2)
  const y=height(cx,cz),g=group(batch,cx,y,cz)
  g.rotation.y=a
  reserve(cx,cz,7);reserve(p.x,p.z,10)
  finish(cyl(g,0x776558,0,-.61,0,2.47,1.46,18),5)
  const tower=/Light|Lantern|Beacon/.test(name),wind=/Mill|Windward/.test(name)
  const platform=/Point|Hill|Tidewatch|Rest|Tor|Bluff|Rock|Quarry/.test(name)
  const h=tower?15:wind?9:platform?8:4
  p.tall=h
  if(tower){beacon(g);beacons.push(V(cx,y+13.99,cz))}
  else if(wind)mill(g,cx,y,cz,a)
  else if(platform)watch(g)
  else lodge(g,[brick,teal,0xcb8036,0x627d8b,0xc96a4a][i%5])
  census.buildings++
  solid(cx,y-1,cz,h===4?5.5:4,h+1,4,a)
  if(platform&&!tower&&!wind)solid(cx,y+7.86,cz,4.8,1.66,4.8,a)
  if(h===4)solid(cx+2.64*sin(a),y-.33,cz+2.64*cos(a),1.85,1.57,1.3,a)
  const [x,z]=settle(p.x-6.48*sin(a),p.z-6.48*cos(a),3.9,.5,a,.9),base=height(x,z)
  const sign=group(batch,x,base,z);sign.rotation.y=a
  for(const s of [-1,1]){
   timber(sign,oak,s*1.59,.98,0,.17,2.53,.174)
   box(sign,brass,s*1.59,2.26,0,.22,.134,.22)
  }
  box(sign,teal,0,1.66,0,3.96,1.04,.179)
  label(sign,name.toUpperCase(),0,1.69,.097,3.64,.691)
  timber(sign,wood,0,2.19,0,4.06,.104,.259)
  solid(x,base,z,3.71,2.17,.155,a)
  links.push({i:i+20,p:V(x,base+1.66,z),r:2,h:.72})
  const lampSide=distance(x+cos(a)*2.68,z-sin(a)*2.68)>distance(x-cos(a)*2.68,z+sin(a)*2.68)?1:-1
  lamp(x+lampSide*cos(a)*2.68,z-lampSide*sin(a)*2.68)
  label(sign,name.toUpperCase(),0,1.69,-.097,3.64,.691).rotation.y=PI
  for(const side of [-1,1]){
   const x=cx+side*9.22*cos(a),z=cz-side*9.22*sin(a)
   if(distance(x,z)<7.69||shore(x,z)<5||!clear(x,z)||abs(height(x,z)-height(x+3*sin(a),z+3*cos(a)))>1.16)continue
   const h=height(x,z)
   const house=group(batch,x,h,z);house.rotation.y=a+side*.12
   lodge(house,[0xefab55,0xf5ebca,0x44796c,0xa44734][(i+side+1)%4])
   solid(x,h-.63,z,5.52,4.71,4,a+side*.12)
   const yaw=house.rotation.y
   solid(x+2.64*sin(yaw),h-.33,z+2.64*cos(yaw),1.85,1.57,1.3,yaw)
   reserve(x,z,5.1);census.buildings++
  }
 }
}

export function country(links,full){
 detailed=full
 settlements(links)
 villages(reserve,clear)
 census.buildings+=villageStats.buildings
 waysides(clear,reserve,census,full)
 for(const [k,path] of roads.entries()){
  const side=k%2?-1:1
  for(let j=2;j<path.length-1;j++){
   const p=path[j],next=path[j+1],a=Math.atan2(p.z-next.z,next.x-p.x)
   for(const sign of [-1,1]){
    const x=p.x+5.23*sin(a)*sign,z=p.z+5.23*cos(a)*sign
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
 for(let x0=bounds.minX;x0<bounds.maxX-4;x0+=5.8)for(let z0=bounds.minZ;z0<bounds.maxZ-4;z0+=5.8){
  const x=x0+rand(1.48,4.32),z=z0+rand(1.48,4.32)
  if(!outside(x,z))continue
  const land=region(x,z)
  if(!land||shore(x,z)<2.13||distance(x,z)<6.16||!clear(x,z))continue
  if(lanes.get(key(x,z))?.some(p=>abs((x-p.x)*p.s-(z-p.z)*p.c)<2.95&&abs((x-p.x)*p.c+(z-p.z)*p.s)<p.reach)){
   if(distance(x,z)>6.6)place(7,x,z,.52,.71)
   continue
  }
  // Leave a narrow view through the trees opposite the village entrance.
  if(outposts.slice(land.id*4,land.id*4+4).some(p=>{
   const dx=x-p.x,dz=z-p.z
   const along=dx*sin(p.scenic)+dz*cos(p.scenic)
   return along>0&&along<32&&abs(dx*cos(p.scenic)-dz*sin(p.scenic))<4.2
  }))continue
  const stand=.45*sin(x*.084+z*.149)+.34*sin(x*.168-.039*z)+.21*cos(z*.292)
  const id=land.id%8
  if(rand()>.56+.36*stand+(id===2?.18:0)){
   if(rand()<.078&&distance(x,z)<11){
    const type=id===1||id===3||id===7?9:6
    place(type,x,z,1.18,rand(0,TAU));solid(x,height(x,z),z,1.53,1.39,1.48);census.boulders++
   }
   continue
  }
  const s=rand(.72,1.52)*(1+.152*stand)
  let kind=rand()<.154?6:rand()<(id===2||id===4?.76:id===1||id===3?.16:.36)?5:
   pick([[0,1,1,2,3],[0,4,4,2,0],[0,3,3,4,1],[0,2,2,2,4],[1,1,3,4,3],[0,1,1,3,4],[0,3,4,4,2],[0,3,1,2,4]][id])
  // Trees cannot take root on a sheer cut. Keep the same random stream
  // so the layout on adjacent pasture and the driving line stay stable.
  const dx=sampleLand(x+1,z)-sampleLand(x-1,z),dz=sampleLand(x,z+1)-sampleLand(x,z-1)
  if(dx*dx+dz*dz>7.84)kind=6
  const base=sampleLand(x,z)
  place(kind,x,z,s,rand(0,TAU),rand(.74,1.23))
  if(kind===6){solid(x,base-.12,z,1.6*s,1.26*s,1.45*s);census.boulders++}
  else{
   solid(x,base-.1,z,.35*s,3.55*s,.35*s);census.trees++
  }
  for(let j=0;j<3;j++){
   const u=x+rand(-2.87,2.87),v=z+rand(-2.87,2.87)
   if(!clear(u,v)||distance(u,v)<4.58||shore(u,v)<.86)continue
   place(7,u,v,rand(.63,1.39),rand(0,TAU),rand(.75,1.14));census.hedges++
  }
 }
 bakeCountry()
}
