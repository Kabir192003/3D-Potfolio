import {patchWeight} from './open.js'
// One set of geometry per species. Only the near tiles draw individual
// leaf sprays, needles, wildflowers and the fine detail on the verge.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {scene} from './art.js'
import {height,shore,distance,solid,places,solids} from './land.js'
import {outside,bounds,region} from './mainland.js'
const {cos,sin,PI,floor,abs,max,hypot}=Math
const TAU=2*PI
let seed=345743
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const lod=[],cell=48
export function updateForest(pos){
 for(const [x,z,r,mesh] of lod)mesh.visible=abs(x-pos.x)<r&&abs(z-pos.z)<r&&(x-pos.x)**2+(z-pos.z)**2<r*r
 for(const [,,,m] of lod)if(m.userData.detail?.visible)m.visible=false
}
const green=[0x648133,0x829339,0x749343,0x568139,0x497238]
function model(kind,detailed){
 const pieces=[]
 function part(shape,x,y,z,w,h,d,c,a=0,b=0){
  let g=shape.index?shape.toNonIndexed():shape
  g.deleteAttribute('uv')
  g.scale(w,h,d);g.rotateZ(a);g.rotateY(b);g.translate(x,y,z)
  const p=g.attributes.position,col=new Float32Array(p.count*3)
  const rgb=new T.Color(c)
  for(let i=0;i<p.count;i++)rgb.clone().multiplyScalar(.73+Math.min(.6,p.getY(i)*.089)).toArray(col,3*i)
  g.setAttribute('color',new T.BufferAttribute(col,3))
  pieces.push(g)
 }
 const ball=()=>new T.IcosahedronGeometry(1,0)
 const pole=(n=6)=>new T.CylinderGeometry(.56,1,1,n)
 const leaves=(x,y,z,sz,colour)=>{
  for(let i=0;i<30;i++){
   const a=2.4*i,u=random()*2-1,w=Math.sqrt(1-u*u),s=sz*(.14+random()*.23)
   part(new T.PlaneGeometry(1,1),x+cos(a)*w*sz*.86,y+u*sz*.79,z+sin(a)*w*sz*.86,s*1.6,s,s,colour,(random()-.5)*2.6,-a+1)
  }
 }
 if(kind==='fir'){
  part(pole(),0,3.8,0,.24,7.9,.24,0x664125)
  const needles=[0x183e2c,0x1e4b39,0x275437,0x366030,0x507839,0x648342]
  for(let i=0;i<6;i++){
   const r=1.79-.245*i,y=2.3+i*.98
   part(new T.ConeGeometry(1,1,9),0,y,0,r,2.52,r,needles[i],.023*i,1.76*i)
   if(detailed)for(let k=0;k<14;k++){
    const a=2.4*k+i,u=r*(.53+.47*random())
    part(new T.ConeGeometry(1,1,4),cos(a)*u,y-.81+random()*.55,sin(a)*u,.37*r,.96,.29*r,needles[i],1.06,-a)
   }
  }
 }else if(kind==='ash'||kind==='scrub'){
  const tree=kind==='ash'
  if(tree)part(pole(),0,1.86,0,.24,4.35,.24,0x735334,.037)
  for(let i=0;i<(tree?8:4);i++){
   const a=i*2.39,w=(1-i*.11)*(tree?1.87:.94),y=tree?3.73+i*.36:.46+i*.094
   const c=green[i%5],r=(.83+random()*.37)*(tree?1.46:.7)
   const x=cos(a)*w,z=sin(a)*w
   if(tree&&i<5)part(pole(4),x*.5,y-1.09,z*.5,.116,2.77,.116,0x69422e,-w*.49,-a)
   part(ball(),x,y,z,r,r*.91,r,c,.36*i,a)
   if(detailed)leaves(x,y,z,r,c)
  }
 }else if(kind==='flower'){
  for(let i=0;i<8;i++){
   const x=random()*1.36,z=random(),h=.31+random()*.39
   part(pole(3),x,h*.5-.05,z,.02,h+.125,.02,0x62802c)
   part(new T.CircleGeometry(1,7),x,h,z,.112,.12,.1,0xfffcde,0,2.4*i)
   part(new T.CircleGeometry(1,7).rotateX(-1),x,h+.01,z,.117,.105,.1,0xfff9df,0,2.4*i)
   part(ball(),x,h+.025,z,.057,.061,.057,0xe29d29)
  }
 }else{
  for(let i=0;i<4;i++)part(ball(),random()-.5,.16,random()-.5,.73,.32+random()*.55,.56,0x81796a,random(),random()*3)
 }
 return mergeGeometries(pieces)
}
export function forest(){
 const table=new Map(),templates=new Map(),material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const tree=(x,y,z,r,kind,tint)=>{
  const a=floor(x/cell),b=floor(z/cell),k=a+':'+b+kind
  if(!table.has(k))table.set(k,{a,b,kind,items:[]})
  table.get(k).items.push([x,y,z,r,random()*TAU,tint])
 }
 const reserved=new Set(),key=(x,z)=>floor(x/6)*10000+floor(z/6)
 for(const p of solids)for(let a=-p.w/2-1;a<p.w/2+6;a+=5)for(let b=-p.d/2-1;b<p.d/2+6;b+=5)reserved.add(key(p.x+a,p.z+b))
 for(let a=bounds.west;a<bounds.east;a+=3.8)for(let b=bounds.north;b<bounds.south;b+=3.8){
  const x=a+random()*3.5,z=b+random()*3.5
  if(!outside(x,z)||shore(x,z)<1.9||reserved.has(key(x,z)))continue
  const d=distance(x,z)
  if(d<4.2||patchWeight(x,z).w>.24||places.some(p=>hypot(p.x-x,p.z-z)<9))continue
  const y=height(x,z)
  if(y<.3)continue
  const area=region(x,z).id
  const wood=.61*sin(x*.047+z*.035)+.49*cos(z*.056-x*.012)+.23*sin(x*.135-z*.098)
  const abundance=[.19,.12,.29,.45,.26,.21,.23,.15][area]+.32*wood
  const tint=[0xe9f9e4,0xfffaeb,0xdbeae2,0xf5ebca,0xe9fbe1][floor(random()*5)]
  if(d>5.1&&random()<abundance){
   const fir=random()<[.27,.13,.58,.34,.82,.39,.2,.3][area]
   const s=(.63+random()*.77)*(y>59?.69:1)
   tree(x,y-.15,z,s,fir?'fir':'ash',!fir&&random()<.11?0xffbc75:tint)
   solid(x,y,z,.34*s,3.7*s,.34*s)
  }else if(random()<.18)tree(x,y-.1,z,.59+random()*.82,'scrub',tint)
  else if(random()<(area===4?.29:.072))tree(x,y-.19,z,.52+random()*1.43,'stone',tint)
  else if(random()<(d<7?.69:.29))tree(x,y,z,.68+random()*.68,'flower',[0xffffff,0xffcf40,0xb7baff,0xffad81][floor(random()*4)])
 }
 const o=new T.Object3D(),col=new T.Color()
 for(const {a,b,kind,items} of table.values()){
  const x=(a+.5)*cell,z=(b+.5)*cell
  const add=near=>{
   const k=kind+near
   if(!templates.has(k))templates.set(k,model(kind,near))
   const m=new T.InstancedMesh(templates.get(k),material,items.length)
   items.forEach(([x,y,z,r,angle,c],i)=>{
    o.position.set(x,y,z);o.rotation.y=angle;o.scale.setScalar(r);o.updateMatrix()
    m.setMatrixAt(i,o.matrix);m.setColorAt(i,col.set(c))
   })
   m.castShadow=kind!=='flower';m.receiveShadow=true
   scene.add(m);lod.push([x,z,near?91:kind==='flower'?80:kind==='scrub'||kind==='stone'?119:221,m])
   return m
  }
  const base=add(false)
  if(kind==='ash'||kind==='fir'||kind==='scrub'){
   const close=add(true)
   // Near and far representations share transforms. Never draw both.
   base.userData.detail=close
  }
 }
}
