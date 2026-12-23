// Draws the rival cars. Every car model becomes a handful of instanced meshes,
// so a full grid costs little more than one extra car.
import * as T from 'three'
import {scene,basic,glow,blob} from './art.js'
import {vehicleFinish} from './materials.js'
import {cars} from './cars.js'
import {groundBelow} from './land.js'
const REST=.8,MAX=8,{hypot}=Math
const pose=new T.Matrix4(),base=new T.Matrix4(),part=new T.Matrix4(),spin=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),p=new T.Vector3(),one=new T.Vector3(1,1,1),tint=new T.Color()
class Model{
 constructor(id,look){
  this.id=id;const {chassis,wheels,hubs,extras,layout}=look;this.layout=layout
  const home=chassis.parent;if(home)home.remove(chassis)
  chassis.updateMatrix();chassis.updateMatrixWorld(true)
  this.lamps=basic(0xffffff);this.tails=basic(0xffffff);this.chassis=chassis.matrix.clone()
  const inverse=new T.Matrix4(),swap=new Map([[extras.paint,vehicleFinish(0xffffff,'paint')],[extras.drivingLights,this.lamps],[extras.rearLights,this.tails]])
  swap.get(extras.paint).side=extras.paint.side
  this.body=[];this.wheels=[]
  const make=(m,list,n,local)=>{
   const mat=swap.get(m.material)||m.material,o=new T.InstancedMesh(m.geometry,mat,n)
   o.castShadow=m.castShadow;o.receiveShadow=m.receiveShadow;o.renderOrder=m.renderOrder;o.frustumCulled=false;o.userData.unfaded=true;o.count=0
   if(mat!==m.material)o.setColorAt(0,tint.setHex(0xffffff))
   scene.add(o);list.push({o,local,kind:m.material===extras.paint?'paint':m.material===extras.rearLights?'tail':mat===this.lamps?'lamp':null});return list.at(-1)
  }
  const rolling=new Set([...wheels,...(hubs||[])])
  const walk=(node,list,n,root,extra)=>{
   if(!node.visible||node.isSprite||node.isLight)return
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
export class Fleet{
 constructor(wardrobe){this.wardrobe=wardrobe;this.models=new Map();this.glows=[];this.shades=[]}
 // Bodies are converted on demand, before the countdown.
 async ready(ids){
  for(const id of new Set(ids))if(!this.models.has(id)){const look=await this.wardrobe.load(id,true);if(!this.models.has(id))this.models.set(id,new Model(id,look))}
 }
 hide(){if(this.hidden)return;this.hidden=true;for(const m of this.models.values())for(const k of m.all){k.o.count=0;k.o.visible=false}for(const g of [...this.glows,...this.shades])g.visible=false}
 draw(rivals,eye,extras,night){
  if(!rivals.length)return this.hide()
  this.hidden=false
  for(const m of this.models.values()){m.n=0;m.lamps.color.copy(extras.drivingLights.color);m.tails.color.setHex(0xffffff)}
  while(this.glows.length<rivals.length*4)this.glows.push(glow(scene,0,-50,0,.9,0xffffff))
  while(this.shades.length<rivals.length){const s=blob(scene,0,-50,0,5.6,2.9,.7,0x0b0a0e);s.material.polygonOffset=true;s.material.polygonOffsetFactor=-2;this.shades.push(s)}
  for(const g of [...this.glows,...this.shades])g.visible=false
  rivals.forEach((r,k)=>{
   const m=this.models.get(r.id)||this.models.get('highland');if(!m||hypot(r.pose.x-eye.x,r.pose.z-eye.z)>420)return
   const n=m.n++,s=r.pose
   q.setFromEuler(e.set(s.roll,s.yaw,s.pitch,'YXZ'));pose.compose(p.set(s.x,s.y+REST,s.z),q,one);base.multiplyMatrices(pose,m.chassis)
   for(const b of m.body){
    b.o.setMatrixAt(n,part.multiplyMatrices(pose,b.local))
    if(b.kind==='paint')b.o.setColorAt(n,tint.setHex(r.colour))
    if(b.kind==='tail')b.o.setColorAt(n,tint.setHex(0xff1606).multiplyScalar(s.brake?3.4:.8+night*1.2))
   }
   for(const w of m.wheels){
    spin.makeRotationFromEuler(e.set(0,w.i%2?s.steer:0,w.turns?s.spin:0,'YXZ')).setPosition(m.spots[w.i])
    w.o.setMatrixAt(n,part.multiplyMatrices(base,spin).multiply(w.local))
   }
   const shade=this.shades[k];shade.visible=true;shade.position.set(s.x,groundBelow(s.x,s.z,s.y+1)+.085,s.z);shade.rotation.set(-Math.PI/2,0,s.yaw)
   const {head,tail,size:sc,gauge}=m.layout
   for(let j=0;j<4;j++){
    const g=this.glows[k*4+j],at=j<2?head:tail;g.visible=j<2?night>.12:s.brake||night>.12
    g.position.set(at[0]+(j<2?.06:-.1),at[1],(j%2?1:-1)*at[2]).applyMatrix4(base);g.material.color.setHex(j<2?0xffebcc:0xff1700);g.material.opacity=j<2?.5*night:s.brake?.75:.3*night;g.scale.setScalar(j<2?1.2:1)
   }
  })
  for(const m of this.models.values())for(const {o} of m.all){o.count=m.n;o.visible=m.n>0;o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true}
 }
}
