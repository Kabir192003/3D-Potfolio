import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {V,solids,props,terrain,stops,clamp,tide,distance,height,roadHeight,FORD,WATER,abs,hypot,min,max} from './land.js'
export const ready=R.init(),dt=1/90,wheelPositions=[[-1.28,-.968],[1.28,-.968],[-1.28,.968],[1.28,.968]]
export class Motor{
 constructor(){
 let w=this.world=new R.World(V(0,-20,0));w.timestep=dt
 // A continuous submerged shelf keeps all four tyre rays supported in the ocean.
 w.createCollider(R.ColliderDesc.cuboid(231,.6,127).setTranslation(90,FORD-.6,70))
 for(const [vertices,indices] of terrain)w.createCollider(R.ColliderDesc.trimesh(vertices,indices).setFriction(.76))
 for(let {x,z,y,w:width,d,h,r,tilt} of solids){
 let q=new T.Quaternion().setFromEuler(new T.Euler(0,r,tilt,'YXZ'))
 w.createCollider(R.ColliderDesc.cuboid(width/2,h/2,d/2).setTranslation(x,y+h/2,z).setRotation(q))
 }
 this.movers=props.map(([g,width,h,mass])=>{
 let pos=g.position.clone()
 let b=w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...pos).setLinearDamping(.25).setAngularDamping(.53))
 w.createCollider(R.ColliderDesc.roundCuboid(width/2-.034,h/2-.04,width/2-.034,.035).setFriction(.67).setRestitution(.18).setMass(mass),b)
 return {g,b,pos}
 })
 let b=this.body=w.createRigidBody(R.RigidBodyDesc.dynamic().setAngularDamping(1.75).setCanSleep(false).setCcdEnabled(true))
 w.createCollider(R.ColliderDesc.roundCuboid(1.884,.269,.912,.11).setMass(80).setFriction(.19).setRestitution(.18).setTranslation(0,.034,0),b)
 w.createCollider(R.ColliderDesc.roundCuboid(.93,.266,.783,.1).setTranslation(-.32,.834,0).setMass(6),b)
 this.before=V();this.oldQ=new T.Quaternion();this.oldHeights=[];this.oldSpin=0;this.oldTurn=0
 this.clock=0;this.reset(0);w.updateSceneQueries()
 }
 reset(i=this.last){
 let s=stops[i];this.last=i;let b=this.body
 b.setTranslation(V(s.x,.78+roadHeight(s.x,s.z),s.z),true)
 b.setRotation(new T.Quaternion().setFromAxisAngle(V(0,1,0),s.yaw),true)
 b.setLinvel(V(),true);b.setAngvel(V(),true)
 this.signal=this.phase=this.depth=this.submerged=this.turn=this.cooldown=this.speed=this.spin=this.upset=this.bonk=this.slip=this.coyote=this.throttle=this.queue=0
 this.heights=[-.15,-.15,-.15,-.15];this.water=this.road=this.ground=this.jumping=false;this.remember()
 }
 remember(){
 this.before.copy(this.body.translation());this.oldQ.copy(this.body.rotation())
 this.oldSpin=this.spin;this.oldTurn=this.turn
 for(let j=0;j<4;j++)this.oldHeights[j]=this.heights[j]
 }
 restoreProps(){
 for(let {b,pos} of this.movers){b.setTranslation(pos,true);b.setLinvel(V(),true);b.setAngvel(V(),true);b.setRotation(new T.Quaternion(),true)}
 }
 step({gas=0,turn=0,boost=false,jump=false,brake=false}={}){
 this.remember()
 let b=this.body,vel=V().copy(b.linvel()),p=V().copy(b.translation()),q=b.rotation(),ang=V().copy(b.angvel())
 const up=V(0,1,0).applyQuaternion(q),front=V(1,0,0).applyQuaternion(q),side=V(0,0,1).applyQuaternion(q)
 this.speed=vel.dot(front);this.slip=vel.dot(side)
 this.clock+=dt
 const previous=this.water
 this.depth=clamp(tide(p.x,p.z,this.clock)-(p.y-.66),0,.695)
 this.water=this.depth>(previous?.014:.055)
 this.road=distance(p.x,p.z,0)<5.2
 if(this.water&&!previous)this.onSplash?.(p,vel)
 if(this.water){
 const f=this.depth/.695,drag=(.67+.116*hypot(vel.x,vel.z))*f
 b.applyImpulse(V(-drag*vel.x,3.2*f-vel.y*4.8*f,-drag*vel.z).multiplyScalar(dt*86),true)
 }
 // Slow down near the outer sea boundary, with a gentle current back to shore.
 if(p.x< -107||p.x>290||p.z< -19||p.z>169){
 let dx=clamp(p.x,-107,290)-p.x,dz=clamp(p.z,-19,169)-p.z
 b.applyImpulse(V(dx*6,0,dz*6).multiplyScalar(dt*86),true)
 }
 let contact=0
 for(let i=0;i<4;i++){
 let [x,z]=wheelPositions[i]
 let anchor=V(x,.325,z*.883).applyQuaternion(q),origin=anchor.clone().add(p),dir=up.clone().negate()
 let hit=this.world.castRayAndGetNormal(new R.Ray(origin,dir),1.19,true,undefined,undefined,undefined,b)
 if(hit&&up.y>.21){
 let gap=hit.toi-.325
 let spring=clamp((.823-gap)*128-vel.clone().add(ang.clone().cross(anchor)).dot(up)*10.7,0,92)
 let n=V().copy(hit.normal);if(n.y<0)n.negate()
 n.lerp(up,.37).normalize()
 if(n.y>.55){
 contact++;b.applyImpulseAtPoint(n.multiplyScalar(86*.25*spring*dt),origin,true)
 }
 this.heights[i]=clamp(.467-gap,-.398,.07)
 }else this.heights[i]=-.398
 }
 if(!this.ground&&contact>=2&&vel.y< -3)this.impact?.(-vel.y)
 this.ground=contact>1
 this.turn+=(turn-this.turn)*(1-Math.exp(-(turn?12.2:17)*dt))
 this.throttle+=(gas-this.throttle)*(1-Math.exp(-(gas?20:35)*dt))
 let signal=abs(turn)>.14?Math.sign(turn):0
 this.phase=signal===this.signal?(this.phase+dt)%.62:0;this.signal=signal
 this.cooldown-=dt;this.coyote=this.ground?.085:this.coyote-dt
 if(jump&&!this.jumping)this.queue=.14
 this.jumping=jump;this.queue-=dt
 if(this.ground){
 let v=this.speed,s=abs(v),force=this.throttle*(boost&&gas>0?25:16.5)
 if(gas*v<-.6)force=gas*28
 else if(v<0&&gas<0)force*=clamp((9+v)*.33,0,1)
 let resist=gas?.5:4.7
 force*=this.water?clamp(1-this.depth*.54,.25,1):this.road?1.13:1
 if(brake){resist=27;force=0}
 let drag=Math.sign(v)*min(s/dt,resist+s*s*(boost&&gas>0?.033:.059))
 let grip=brake&&s>2?1.95:this.water?4.7:this.road?13.5:distance(p.x,p.z)>4.1?7.3:9.85
 let lateral=clamp(this.slip*grip,-(this.road?35:26),this.road?35:26)
 if(!gas&&s<.5&&abs(this.slip)<.7){lateral=this.slip/dt;force=front.y*20; lateral-=side.y*20}
 b.applyImpulse(front.clone().multiplyScalar(force-drag).addScaledVector(side,-lateral).multiplyScalar(86*dt),true)
 // Smooth high-speed steering but retain tight hairpins and brake rotation.
 let lock=clamp(1-max(s-12,0)*.023,.70,1)
 let omega=this.turn*clamp(v*.416,-2.60,2.60)*(brake?1.28:lock)/(1+s*.016)
 b.applyTorqueImpulse(up.clone().multiplyScalar((omega-ang.dot(up))*1240).addScaledVector(front,-this.turn*s*10.1).addScaledVector(side,(force-drag)*13).multiplyScalar(dt),true)
 }else{
 b.applyTorqueImpulse(V(up.z*-2100,turn*156-ang.y*69,up.x*2100).multiplyScalar(dt),true)
 }
 if(this.queue>0&&this.cooldown<0&&this.coyote>0){
 b.applyImpulse(V(0,86*9.952,0),true);this.queue=0;this.cooldown=.82;this.ground=false;this.onJump?.()
 }
 this.spin-=this.speed/.478*dt
 this.world.step()
 // At speed a landing can briefly compress all the springs. Enforce the
 // visible waterline on the chassis as well as limiting the physical bed.
 let cur=b.translation(),post=b.linvel()
 let floor=tide(cur.x,cur.z,this.clock)-.035
 if(cur.y<floor){
 b.setTranslation(V(cur.x,floor,cur.z),true)
 if(post.y<0)b.setLinvel(V(post.x,0,post.z),true)
 }
 if(this.water&&up.y<.995)b.applyTorqueImpulse(V(-up.z,0,up.x).multiplyScalar(1180*dt*this.depth),true)
 this.bonk=max(0,hypot(post.x-vel.x,post.y-vel.y,post.z-vel.z)-1.7)
 if(this.bonk>1)this.impact?.(this.bonk)
 this.upset=up.y<.34?this.upset+dt:0
 if(this.upset>1.8||p.y>27||p.x< -119||p.x>299||p.z< -34||p.z>174.95){this.reset();this.onRescue?.(previous)}
 }
 draw({car,shade,wheels,lights,signals},brake,alpha=1){
 car.position.lerpVectors(this.before,this.body.translation(),alpha);car.quaternion.copy(this.oldQ).slerp(new T.Quaternion().copy(this.body.rotation()),alpha)
 let p=car.position,h=roadHeight(p.x,p.z)
 shade.position.set(p.x,h+(this.road?.09:.042),p.z)
 const grade=V(roadHeight(p.x-.5,p.z)-roadHeight(p.x+.5,p.z),1,roadHeight(p.x,p.z-.5)-roadHeight(p.x,p.z+.5)).normalize()
 shade.quaternion.setFromUnitVectors(V(0,1,0),grade).multiply(new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,new T.Euler().setFromQuaternion(car.quaternion,'YXZ').y,0,'YXZ')))
 shade.material.opacity=max(0,.83-max(car.position.y-h,0)*.171);shade.visible=!this.water
 for(let {s,indicator} of signals)indicator.visible=this.signal===-s&&this.phase<.335
 lights.forEach(o=>o.visible=brake)
 wheels.forEach((w,i)=>{w.position.y=T.MathUtils.lerp(this.oldHeights[i],this.heights[i],alpha);w.rotation.set(0,i%2?T.MathUtils.lerp(this.oldTurn,this.turn,alpha)*.48:0,T.MathUtils.lerp(this.oldSpin,this.spin,alpha),'YXZ')})
 for(let {g,b,pos} of this.movers){g.position.copy(b.translation());g.quaternion.copy(b.rotation());if(g.position.y< -5){b.setTranslation(pos,true);b.setLinvel(V(),true);b.setAngvel(V(),true)}}
 }
}
