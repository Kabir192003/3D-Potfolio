import {outside,bounds,mainlandEast} from './mainland.js'
import {beachDetail} from './detail.js'
import * as T from 'three'
import {scene} from './art.js'
import {air} from './sky.js'
import {sin,cos,TAU,height,distance,shore,onBridge,WATER} from './land.js'

// Small, non-colliding shore detail. Bins can be culled independently. Reject
// the road and the rally line so details never suggest a new obstruction.
export function dressShore(){
 let seed=711
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const bins=new Map()
 const rock=new T.IcosahedronGeometry(1,0)
 const stone=new T.MeshStandardMaterial({roughness:.72,flatShading:true})
 const grass=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 grass.onBeforeCompile=s=>{
  s.uniforms.clockTime=air.clockTime
  s.vertexShader='uniform float clockTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   transformed.x+=.12*position.y*position.y*sin(clockTime*1.72+instanceMatrix[3].x*.51+instanceMatrix[3].z*.56);
  `)
 }
 const leaves=[],shade=[]
 const root=new T.Color(0x443c21),tip=new T.Color(0xced07d)
 for(let i=0;i<32;i++){
  const a=i*2.39996,x=cos(a),z=sin(a),h=.39+random()*.6,r=random()*.33,w=.017+random()*.032
  const spread=.08+(1-h)*.68
  leaves.push(x*r-z*w,-.05,z*r+x*w,x*r+z*w,-.05,z*r-x*w,x*(r+spread),h,z*(r+spread))
  shade.push(...root,...root,...tip)
 }
 const tuft=new T.BufferGeometry()
 tuft.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
 tuft.setAttribute('color',new T.Float32BufferAttribute(shade,3))
 tuft.computeVertexNormals()
 const hues=[0x74716a,0x92745c,0x584d44,0x444849,0x8e8373]
 for(let j=0;j<408000;j++){
  const x=j<39000?random()*390-104:bounds.west+random()*(mainlandEast-bounds.west),z=j<39000?random()*323-12:bounds.north+random()*(bounds.south-bounds.north)
  if(j>=39000&&!outside(x,z))continue
  if(Math.abs(shore(x,z)+1.2)>2.7||onBridge(x,z,.35)||distance(x,z)<4.4)continue
  const y=height(x,z)
  if(y<WATER-.42||y>.13)continue
  const reeds=y>WATER+.06&&sin(x*.61+z*.14)+sin(z*.54)>.51
  const count=reeds?4:7
  const id=Math.floor(x/28)+','+Math.floor(z/28)
  if(!bins.has(id))bins.set(id,[[],[]])
  const list=bins.get(id)[+reeds]
  const scale=reeds?.69+random()*.44:.075+.275*random()
  for(let k=0;k<count;k++){
   const a=x+(random()-.5)*2,b=z+(random()-.5)*2
   const base=height(a,b)
   if(base<WATER-.24||base>.1||onBridge(a,b,.12))continue
   const r=scale*(k===0?1:.21+.64*random())
   const color=reeds?new T.Color(0xb7be87).lerp(new T.Color(0xe4c492),random()):new T.Color(hues[Math.floor(random()*hues.length)])
   list.push({x:a,y:base,z:b,r,color})
  }
 }
 const o=new T.Object3D()
 for(const lists of bins.values())for(const [kind,list] of lists.entries()){
  if(!list.length)continue
  const m=new T.InstancedMesh(kind?tuft:rock,kind?grass:stone,list.length)
  list.forEach(({x,y,z,r,color},i)=>{
   o.position.set(x,y,z)
   o.scale.set(r,r*(kind?1.13:.43+random()*.47),r*(.72+random()*.64))
   o.rotation.set(.16*random(),random()*TAU,.18*random())
   o.updateMatrix()
   m.setMatrixAt(i,o.matrix);m.setColorAt(i,color)
  })
  m.receiveShadow=true
  m.castShadow=!kind
  beachDetail(m,!kind)
  scene.add(m)
 }
}
