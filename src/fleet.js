// Draws the rival cars. The closest are full bodies with a cabin, each model a handful of
// instanced meshes; the rest of the field is drawn by the crowd.
import * as T from 'three'
import {scene,basic} from './art.js'
import {vehicleFinish} from './materials.js'
import {groundBelow} from './land.js'
import {cars} from './cars.js'
import {footing} from './crowd.js'
const REST=.8,MAX=2,{hypot}=Math
const pose=new T.Matrix4(),base=new T.Matrix4(),part=new T.Matrix4(),spin=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),p=new T.Vector3(),one=new T.Vector3(1,1,1),tint=new T.Color()
class Model{
 constructor(id,look){
  this.id=id;const {chassis,wheels,hubs,extras,layout}=look;this.layout=layout
  const home=chassis.parent;if(home)home.remove(chassis)
  chassis.updateMatrix();chassis.updateMatrixWorld(true)
  this.lamps=basic(0xffffff);this.tails=basic(0xffffff);this.chassis=chassis.matrix.clone()
  const inverse=new T.Matrix4(),own=cars[id]?.body?.roof,painted=own===undefined?[extras.paint,extras.roof]:[extras.paint],swap=new Map([[extras.roof,vehicleFinish(own??0xffffff,'paint')],[extras.paint,vehicleFinish(0xffffff,'paint')],[extras.drivingLights,this.lamps],[extras.beamLights,this.lamps],[extras.rearLights,this.tails]])
  for(const m of [extras.paint,extras.roof])if(m)swap.get(m).side=m.side
  this.body=[];this.wheels=[]
  const make=(m,list,n,local)=>{
   const mat=swap.get(m.material)||m.material,o=new T.InstancedMesh(m.geometry,mat,n)
   o.castShadow=m.castShadow;o.receiveShadow=m.receiveShadow;o.renderOrder=m.renderOrder;o.frustumCulled=false;o.userData.unfaded=true;o.count=0
   if(mat!==m.material&&!(mat===swap.get(extras.roof)&&own!==undefined))o.setColorAt(0,tint.setHex(0xffffff))
   scene.add(o);list.push({o,local,kind:painted.includes(m.material)?'paint':m.material===extras.rearLights?'tail':mat===this.lamps?'lamp':null});return list.at(-1)
  }
  const rolling=new Set([...wheels,...(hubs||[])])
  const walk=(node,list,n,root,extra)=>{
   if(!node.visible||node.isSprite||node.isLight||node.material?.isShaderMaterial||node.userData.plate)return
   if(node.isMesh&&!(node.material.transparent&&!node.renderOrder))Object.assign(make(node,list,n,new T.Matrix4().multiplyMatrices(inverse.copy(root).invert(),node.matrixWorld)),extra)
   for(const c of node.children)if(!rolling.has(c))walk(c,list,n,root,extra)
  }
  walk(chassis,this.body,MAX,new T.Matrix4(),{})
  // Wheels keep their own frame, so they can turn and steer.
  for(const [i,w] of wheels.entries()){
   walk(w,this.wheels,MAX,w.matrixWorld,{i,turns:true})
   if(hubs)walk(hubs[i],this.wheels,MAX,hubs[i].matrixWorld,{i,turns:false})
  }
  this.spots=wheels.map(w=>w.position.clone().setY((-REST-layout.seat)/layout.size+layout.tyre))
  if(home)home.add(chassis)
  this.all=[...this.body,...this.wheels]
 }
}
const lean=new T.Quaternion(),hub=new T.Vector3()
export class Fleet{
 constructor(wardrobe,crowd){this.wardrobe=wardrobe;this.crowd=crowd;this.models=new Map()}
 // Bodies are converted on demand, before the countdown.
 async ready(ids){
  await this.crowd.load([...new Set(ids)])
  for(const id of new Set(ids))if(!this.models.has(id)){const look=await this.wardrobe.load(id,true);if(!this.models.has(id))this.models.set(id,new Model(id,look))}
 }
 hide(){if(this.hidden)return;this.hidden=true;for(const m of this.models.values())for(const k of m.all){k.o.count=0;k.o.visible=false}}
 draw(rivals,eye,extras,night,blend=1){
  if(!rivals.length)return this.hide()
  this.hidden=false
  for(const m of this.models.values()){m.n=0;m.lamps.color.set(0xfff2de).multiplyScalar(2+night*2);m.tails.color.setHex(0xffffff)}
  // Only the closest two show their cabin; the others are one light mesh each.
  const near=rivals.map(r=>[hypot(r.pose.x-eye.x,r.pose.z-eye.z),r]).filter(a=>a[0]<26).sort((a,b)=>a[0]-b[0]).slice(0,2).map(a=>a[1])
  for(const r of rivals){
   const s=r.view(blend),m=near.includes(r)&&this.models.get(r.id);lean.setFromEuler(e.set(s.roll,s.yaw,s.pitch,'YXZ'))
   state.spin=s.spin;state.steer=s.steer;state.brake=s.brake?1:0;state.floor=groundBelow(s.x,s.z,s.y+1);state.bare=!!m;state.plate=r.n*17+5;this.crowd.put(r.id,s.x,s.y,s.z,lean,r.colour,state)
   if(!m)continue
   const n=m.n++;pose.compose(p.set(s.x,s.y+REST,s.z),q.copy(lean),one);base.multiplyMatrices(pose,m.chassis)
   for(const b of m.body){
    b.o.setMatrixAt(n,part.multiplyMatrices(pose,b.local))
    if(b.kind==='paint')b.o.setColorAt(n,tint.setHex(r.colour))
    if(b.kind==='tail')b.o.setColorAt(n,tint.setHex(0xff1606).multiplyScalar(s.brake?3.4:.8+night*1.2))
   }
   const lift=m.spots.map(at=>footing(hub.copy(at).applyMatrix4(base),cars[r.id].tyre))
   for(const w of m.wheels){
    spin.makeRotationFromEuler(e.set(0,w.i%2?s.steer:0,w.turns?s.spin:0,'YXZ')).setPosition(m.spots[w.i]);spin.elements[13]+=lift[w.i]
    w.o.setMatrixAt(n,part.multiplyMatrices(base,spin).multiply(w.local))
   }
  }
  for(const m of this.models.values())for(const {o} of m.all){o.count=m.n;o.visible=m.n>0;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true}
 }
}
const state={}
