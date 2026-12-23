import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {V,clamp} from './land.js'

// Fragile verge furniture is already instanced. Index the baked transforms
// once, then test only the cells intersecting the swept front of the SUV.
const posts=new Map()
const cell=(x,z)=>Math.floor(x/12)*1000+Math.floor(z/12)
export function verge(item,kind,x,y,z,yaw){
 const id=cell(x,z)
 if(!posts.has(id))posts.set(id,[])
 posts.get(id).push({item,kind,x,y,z,yaw})
}
const cap=64
const oak=0xad6030
// Geometry, dimensions, colour and local offset for each fragment.
const pieces={
 cone:[
  [0,.59,.09,.59,0x1e2b30,0,-.415,0],
  [1,.51,.47,.51,0xed451c,0,-.145,0],
  [1,.29,.26,.29,0xffefcf,0,.24,0],
  [1,.18,.12,.18,0xed451c,0,.409,0]
 ],
 crate:[
  ...[-1,1].flatMap(s=>[[0,.96,.085,.89,0xc9793e,0,.445*s,0],
   [0,.093,.82,.95,0xa14d27,.42*s,0,0],[0,.77,.82,.085,0xd78c46,0,0,.44*s]]),
  ...[-1,1].map(s=>[0,.13,.94,.085,0xf5a549,.43*s,0,.536])
 ],
 tyres:[-1,0,1].map(i=>[2,1.03,.333,1.03,i?0x253444:0xe5472c,0,i*.352,0]),
 fence:[[0,.15,1.12,.14,oak,0,.56,0],[0,2.14,.135,.089,0xb65a31,0,.35,.13],[0,2.14,.135,.089,0xb65a31,0,.83,.13]],
 stake:[[0,.16,.89,.17,oak,0,.45,0],[0,.19,.23,.18,0xffefcf,0,1.01,0],[0,.19,.099,.2,0xb3432a,0,1.06,0]]
}
const unit=V(1,1,1),orientation=new T.Quaternion(),tmp=new T.Matrix4(),axis=V(0,1,0)
const groups=0x00020001 // debris contacts the terrain, never other fragments or tyre rays
export class Impacts{
 constructor(world,movers,car){
  this.world=world
  this.queue=new R.EventQueue(true)
  this.byId=new Map()
  this.truck=new Set()
  this.adopt(car)
  for(const mover of movers){
   const collider=mover.b.collider(0)
   collider.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
   this.byId.set(collider.handle,mover)
  }
  this.active=[];this.damaged=[];this.hits=[]
  const parent=movers[0]?.g.parent
  const mat=new T.MeshLambertMaterial()
  this.meshes=[new T.BoxGeometry(),new T.CylinderGeometry(.28,.5,1,9),new T.CylinderGeometry(.5,.5,1,16)].map(geo=>{
   const m=new T.InstancedMesh(geo,mat,cap)
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   m.setColorAt(0,new T.Color());m.count=0;m.frustumCulled=false
   m.castShadow=m.receiveShadow=true;m.visible=false
   parent?.add(m)
   return m
  })
 }
 // Follow the colliders of the current car.
 adopt(car,[long,wide]=[4.8,2.12]){this.half=long/2+.26;this.wide=wide/2+.11;this.truck.clear();for(let i=0;i<car.numColliders();i++)this.truck.add(car.collider(i).handle)}
 retire(i){
  this.world.removeRigidBody(this.active[i].body)
  this.active.splice(i,1)
 }
 clear(){
  while(this.active.length)this.retire(0)
  for(const p of this.damaged){p.broken=false;p.refresh?.()}
  this.damaged.length=0
  for(const mesh of this.meshes)mesh.visible=false
 }
 burst(type,point,rotation,velocity,speed,t){
  const q=new T.Quaternion().copy(rotation)
  const kick=clamp(speed*.32,1,9)
  for(const [kind,w,h,d,colour,x,y,z] of pieces[type]){
   if(this.active.length>=cap)this.retire(0)
   const local=V(x,y,z).applyQuaternion(q)
   const pos=V().copy(point).add(local)
   const v=V().copy(velocity).multiplyScalar(type==='tyres'?.83:.55)
   const phase=2.4*this.active.length+pos.x*3.1+pos.z
   v.x+=kick*(local.x*.55+Math.sin(phase)*.36)
   v.z+=kick*(local.z*.55+Math.cos(phase)*.36)
   v.y=clamp(v.y,-.35,3)+kick*(.41+.34*Math.abs(Math.sin(phase*1.7)))
   const spin=V(Math.cos(phase),Math.sin(phase*.5),Math.sin(phase)).multiplyScalar(3+kick*1.31)
   const body=this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...pos)
    .setRotation(q).setLinvel(...v).setAngvel(spin).setLinearDamping(.47).setAngularDamping(.83).setCcdEnabled(true))
   const shape=kind?R.ColliderDesc.cylinder(h/2,w/2):R.ColliderDesc.cuboid(w/2,h/2,d/2)
   this.world.createCollider(shape.setRestitution(kind===2?.52:.29).setFriction(.68).setCollisionGroups(groups).setMass(type==='tyres'?1.55:.36),body)
   this.active.push({body,kind,scale:V(w,h,d),color:new T.Color(colour),end:t+6.6+.7*Math.sin(phase)})
  }
  this.onBreak?.(type)
 }
 step(car,vel,front,side,up,t){
  this.world.step(this.queue)
  const hits=this.hits;hits.length=0
  this.queue.drainCollisionEvents((a,b,start)=>{
   if(!start)return
   const target=this.truck.has(a)?b:this.truck.has(b)?a:null
   const obj=this.byId.get(target)
   if(obj&&!obj.broken&&!hits.includes(obj))hits.push(obj)
  })
  const speed=Math.hypot(vel.x,vel.z)
  for(const obj of hits){
   const {b,g,type}=obj
   // A nudge leaves the original dynamic body intact. Hard impacts split
   // the object after the solver has transferred momentum to it.
   const imparted=V().copy(b.linvel())
   if(speed<(type==='cone'?9:6.5)||imparted.lengthSq()<9)continue
   const point=b.translation(),rotation=b.rotation()
   obj.broken=true;g.visible=false;b.setEnabled(false)
   this.burst(type,point,rotation,imparted.clampLength(0,31),speed,t)
  }
  const p=car.translation()
  for(let i=this.active.length-1;i>=0;i--){
   const f=this.active[i],q=f.body.translation()
   if(t>f.end||(p.x-q.x)**2+(p.z-q.z)**2>65*65)this.retire(i)
  }
  if(speed<.75||up.y<.45)return
  const delta=V(),rotation=new T.Quaternion()
  for(let x=Math.floor((p.x-5)/12);x<=Math.floor((p.x+5)/12);x++)
  for(let z=Math.floor((p.z-5)/12);z<=Math.floor((p.z+5)/12);z++){
   const list=posts.get(x*1000+z)
   if(!list)continue
   for(const post of list){
    const {item,kind,x,y,z,yaw}=post
    if(item.broken)continue
    delta.set(x-p.x,y+.63-p.y,z-p.z)
    if(Math.abs(delta.dot(up))>.85)continue
    const a=delta.dot(front),b=delta.dot(side),rail=kind===10
    // Project the whole rail onto the two chassis axes, including its ends.
    const u=Math.cos(yaw),v=-Math.sin(yaw)
    if(Math.abs(a)>this.half+(rail?1.07*Math.abs(u*front.x+v*front.z):0)||
       Math.abs(b)>this.wide+(rail?1.07*Math.abs(u*side.x+v*side.z):0))continue
    if(rail&&Math.abs(delta.x*v-delta.z*u)>2.56*Math.abs(front.x*v-front.z*u)+1.15*Math.abs(side.x*v-side.z*u)+.08)continue
    item.broken=true;item.refresh?.();this.damaged.push(item)
    this.burst(rail?'fence':'stake',V(x,y,z),rotation.setFromAxisAngle(axis,yaw),vel,speed,t)
    car.applyImpulse(V().copy(vel).multiplyScalar(rail?-1.35:-.42),true)
   }
  }
 }
 draw(t){
  for(const mesh of this.meshes)mesh.count=0
  for(const f of this.active){
   const mesh=this.meshes[f.kind],index=mesh.count++
   tmp.compose(f.body.translation(),orientation.copy(f.body.rotation()),f.scale)
   if(f.end-t<.5)tmp.scale(unit.clone().multiplyScalar(clamp(2*(f.end-t),0,1)))
   mesh.setMatrixAt(index,tmp);mesh.setColorAt(index,f.color)
  }
  for(const mesh of this.meshes){
   mesh.visible=mesh.count>0
   if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }
 }
}
