import {Impacts} from './impacts.js'
import {CollisionGrid} from './streaming.js'
import {patch,nearest,siltDepth} from './trail.js'
import {inWild,wildKind,inPlay,patchSilt} from './surfaces.js'
import {cars,surfaces,G} from './cars.js'
import {hangings} from './metromap.js'
import {Drivetrain} from './drivetrain.js'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {bounds,V,solids,props,terrain,trailBodies,stops,clamp,tide,distance,height,roadHeight,groundBelow,FORD,WATER,abs,hypot,min,max} from './land.js'
const sinusoid=t=>Math.sin(12*t),tint=new T.Color(),foot=new T.Vector3()
export const ready=R.init(),dt=1/90,radius=.621,extension=.5,axle=1.34+extension
// The truck is modelled a quarter larger than life. Draw it at the size of a
// real long-wheelbase off-roader about its contact patches: 4.8 m by 2.2 m on
// 0.9 m tyres. The springs and the chassis keep their own dimensions.
export const size=.8,gauge=.76,tread=.92,seat=-(1-size)*(radius+.15)-.035
// Physical masses are scaled so that 1 unit is about 31 kg, which keeps the
// props, traffic and debris in proportion to the car.
const UNIT=86/2650,REST=.8
// Half wheelbase and half track of the car on the road, for tyre tracks.
export const stance={reach:axle*size,track:1.092*gauge}
export const wheelPositions=[[-axle,-1.092],[axle,-1.092],[-axle,1.092],[axle,1.092]]
export class Motor{
 constructor(car='highland',spec=null){
 let w=this.world=new R.World(V(0,-20,0));w.timestep=dt
 // A continuous submerged shelf keeps all four tyre rays supported in the ocean.
 w.createCollider(R.ColliderDesc.cuboid((bounds.maxX-bounds.minX)/2+20,.6,(bounds.maxZ-bounds.minZ)/2+20).setTranslation((bounds.maxX+bounds.minX)/2,FORD-.6,(bounds.minZ+bounds.maxZ)/2))
 const grid=this.grid=new CollisionGrid(w)
 for(const [vertices,indices] of terrain){
  const end=vertices.length
  grid.register((vertices[0]+vertices[end-3])/2,(vertices[2]+vertices[end-1])/2,
    ()=>w.createCollider(R.ColliderDesc.trimesh(vertices,indices).setFriction(.76).setCollisionGroups(0x0001ffff)))
 }
 this.hulls=new Map()
 for(const {points,type} of trailBodies){
 const desc=R.ColliderDesc.convexHull(points)
 if(desc)this.hulls.set(w.createCollider(desc.setFriction(.65)).handle,type)
 }
 for(let {x,z,y,w:width,d,h,r,tilt} of solids){
 let q=new T.Quaternion().setFromEuler(new T.Euler(0,r,tilt,'YXZ'))
 grid.register(x,z,()=>w.createCollider(R.ColliderDesc.cuboid(width/2,h/2,d/2).setTranslation(x,y+h/2,z).setRotation(q)))
 }
 // What hangs over the pavement is there for the camera alone.
 for(const {x,y,z,w:wide,h,d,r} of hangings)grid.register(x,z,()=>w.createCollider(R.ColliderDesc.cuboid(wide/2,h/2,d/2).setTranslation(x,y,z).setRotation({x:0,y:Math.sin(r/2),z:0,w:Math.cos(r/2)}).setSensor(true).setCollisionGroups(0x00040004)))
 this.movers=props.map(([g,width,h,mass,type])=>{
 let pos=g.position.clone()
 let b=w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...pos).setLinearDamping(.25).setAngularDamping(.53))
 w.createCollider(R.ColliderDesc.roundCuboid(width/2-.034,h/2-.04,width/2-.034,.035).setFriction(.67).setRestitution(.18).setMass(mass),b)
 return {g,b,pos,type}
 })
 let b=this.body=w.createRigidBody(R.RigidBodyDesc.dynamic().setAngularDamping(.35).setCanSleep(false).setCcdEnabled(true).setGravityScale(G/20))
 this.setCar(car,true,spec)
 this.impacts=new Impacts(w,this.movers,b)
 this.impacts.adopt(b,this.spec.size)
 this.trail=0;this.before=V();this.oldQ=new T.Quaternion();this.oldHeights=[];this.oldSpin=0;this.oldTurn=0
 this.clock=0;this.reset(0);w.updateSceneQueries()
 }
 // Swap the vehicle: hull, weight, balance, springs and drivetrain.
 setCar(id,first=false,spec=null){
 // A tuned spec has the same shape as the factory one. Lowering drops the body over its wheels.
 const c=this.spec=spec||cars[id]||cars.highland,b=this.body,[long,wide,tall]=c.size
 this.car=cars[id]?id:'highland';this.bump=max(.03,c.travel[0]-(c.lower||0));this.rest=REST-(c.lower||0);this.drive=new Drivetrain(c);this.drive.manual=!!this.manual
 while(b.numColliders())this.world.removeCollider(b.collider(0),false)
 // Heights are measured from the body origin, which rides .8 m above the road.
 const hull=(x,low,high,l,w,r)=>this.world.createCollider(R.ColliderDesc.roundCuboid(l/2-r,(high-low)/2-r,w/2-r,r).setDensity(0).setFriction(.19).setRestitution(.12).setTranslation(x,(high+low)/2-REST,0),b)
 const waist=max(tall*.56,c.belly+.34)
 hull(0,c.belly,waist,long*.97,wide*.97,.1)
 hull(-long*.06,waist-.12,tall-.02,long*(tall<1.5?.4:.56),wide*.78,.1)
 const mass=this.mass=c.mass*UNIT,front=c.base*(1-c.front),rear=c.base*c.front
 stance.reach=c.base/2;stance.track=c.track/2
 this.com=V(c.base/2-front,c.cg-REST,0)
 const yaw=mass*front*rear*(c.front<.5?.92:1.02)
 this.yawInertia=yaw
 b.setAdditionalMassProperties(mass,this.com,V(mass*(c.track*.37)**2,yaw,yaw*.96),{x:0,y:0,z:0,w:1},true)
 this.anchors=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>[x*c.base/2,z*c.track/2])
 // Springs from the ride frequency, bars from the roll angle at 1 g.
 this.springs=[1-c.front,c.front].map((share,f)=>{
  const m=c.mass*share/2,k=(2*Math.PI*c.ride[1-f])**2*m
  return {load:m*G,k,bump:2*c.damp[0]*Math.sqrt(k*m),rebound:2*c.damp[1]*Math.sqrt(k*m)}
 })
 // A tall car would tip before its tyres slide. Its suspension carries part of the side force
 // higher up, so that whatever tyres it wears, it slides at half the force that would tip it.
 const arm=min(c.cg,c.track/2/max(1.45,2.1*c.grip[1]))
 this.prop=c.cg-arm
 const wanted=c.mass*G*c.cg/(c.lean*Math.PI/180)*arm/min(c.cg,c.track/2.9),own=(this.springs[0].k+this.springs[1].k)*c.track**2/2
 const extra=max(0,wanted-own)/c.track**2
 this.bars=[extra*(1-c.bar),extra*c.bar]
 if(first)return
 this.impacts.adopt(b,c.size)
 this.reset()
 }
 // How far one can see from here before a building is in the way. Posts, trees and cars do not count.
 sight(from,dir,far){
  const hit=this.world.castRay(new R.Ray(from,dir),far,true,undefined,0x00010001,undefined,this.body,c=>{const h=c.halfExtents?.();return h?max(h.x,h.z)>2.5&&h.y>1.5:c.radius?.()>2.5})
  return hit?max(5,hit.toi-1.2):far
 }
 // The same for the camera, which is as big as a ball and must stay on this side of every wall: how far it can move
 // from a point before it touches a building, a bridge or a roof.
 room(from,dir,far,size=.42){
  const hit=this.world.castShape(from,{x:0,y:0,z:0,w:1},dir,this.ball??=new R.Ball(size),far,false,undefined,0x00050005,undefined,this.body,c=>{if(c.isSensor())return true;const h=c.halfExtents?.();return h?max(h.x,h.z)>1.6&&h.y>1.1||min(h.x,h.z)>1.6:c.radius?.()>2.5})
  return hit?max(0,hit.toi-.04):far
 }
 // Is there room for the car to stand here, clear of trees, rocks, walls and other cars?
 free(x,z,yaw){
  this.grid.sync(x,z);this.world.updateSceneQueries();const [long,wide]=this.spec.size
  return !this.world.intersectionWithShape(V(x,height(x,z)+1.3,z),new T.Quaternion().setFromAxisAngle(V(0,1,0),yaw),new R.Cuboid(long/2+.4,.6,wide/2+.4),undefined,0x00010001,undefined,this.body)
 }
 reset(i=this.last,s=stops[i]){
 this.grid.sync(s.x,s.z);this.world.updateSceneQueries()
 this.last=i;let b=this.body
 if(this.stuck)b.setBodyType(R.RigidBodyType.Dynamic,true)
 this.stuck=false;this.bog=0;this.silt=0;this.trail=0;this.armed=this.burning=this.waits=false;this.launching=this.donut=this.wound=this.burnt=0
 this.drive.reset()
 // Start on top of whatever lies under the car, such as a rock step, instead of inside it.
 const level=s.y!=null?groundBelow(s.x,s.z,s.y+1):roadHeight(s.x,s.z),[long,wide]=this.spec.size;let rest=level
 for(const [u,w] of [...this.anchors,[0,0],[long*.45,0],[-long*.45,0],[long*.25,0],[-long*.25,0],...[-1,1].flatMap(k=>[-.42,-.2,0,.2,.42].map(f=>[long*f,k*wide*.3]))]){
 const x=s.x+u*Math.cos(s.yaw)+w*Math.sin(s.yaw),z=s.z-u*Math.sin(s.yaw)+w*Math.cos(s.yaw)
 const hit=this.world.castRay(new R.Ray(V(x,level+1.5,z),V(0,-1,0)),2,true,undefined,0x00010001,undefined,b)
 if(hit&&hit.toi>.2)rest=max(rest,level+1.5-hit.toi)
 }
 b.setTranslation(V(s.x,this.rest+.03+min(rest,level+.9),s.z),true)
 b.setRotation(new T.Quaternion().setFromAxisAngle(V(0,1,0),s.yaw),true)
 b.setLinvel(V(),true);b.setAngvel(V(),true)
 this.blink=this.swung=this.signal=this.phase=this.depth=this.submerged=this.turn=this.speed=this.spin=this.upset=this.bonk=this.slip=this.throttle=0
 this.brakeAmt=this.pitch=this.pitchV=this.roll=this.rollV=this.ax=this.ay=this.lastSpeed=0;this.steer=this.oldSteer=0;this.spins=[0,0,0,0];this.oldSpins=[0,0,0,0];this.surface='dirt';this.dirt=0;this.sliding=0;this.contacts=[];this.roughness=0
 this.heights=Array(4).fill(radius-this.rest);this.water=this.road=this.ground=false;this.remember()
 }
 remember(){
 this.before.copy(this.body.translation());this.oldQ.copy(this.body.rotation())
 this.oldSpin=this.spin;this.oldTurn=this.turn
 this.oldSteer=this.steer
 for(let j=0;j<4;j++){this.oldHeights[j]=this.heights[j];this.oldSpins[j]=this.spins[j]}
 }
 restoreProps(){
 this.impacts.clear()
 for(const prop of this.movers){
  const {b,g,pos}=prop
  prop.broken=false;g.visible=true;b.setEnabled(true)
  b.setTranslation(pos,true);b.setLinvel(V(),true);b.setAngvel(V(),true);b.setRotation(new T.Quaternion(),true)
  g.position.copy(pos);g.quaternion.identity()
 }
 }
 // Loss of forward motion gives the silt time to pack around the wheels.
 // Wheelspin and ploughing sideways speed it up. Traction returns on dry soil.
 bogStep(gas,boost,turn){
 const deep=clamp((this.silt-.29)/.48,0,1)
 const speed=abs(this.speed),slow=clamp(1-speed/5.0,0,1)
 const churn=abs(gas)*(boost?2.45:.94)
 const scrub=abs(turn)*.48+min(1,abs(this.slip)*.24)
 const dig=deep*slow*(.43+churn+scrub)
 const clear=(1-deep)*1.85+clamp((speed-3.5)/3,0,1)*.86
 this.bog=clamp(this.bog+(dig-clear)*dt,0,1)
 if(this.bog>=1&&deep>.45&&speed<1.6&&abs(this.slip)<1.4){
 this.stuck=true;this.speed=this.slip=0
 this.body.setLinvel(V(),true);this.body.setAngvel(V(),true)
 this.body.setBodyType(R.RigidBodyType.Fixed,true)
 this.onStuck?.()
 }
 }
 // The gearbox in the driver's hands, or back on automatic. It stays so when the car changes.
 byHand(on){this.manual=this.drive.manual=!!on}
 step({gas=0,turn=0,boost=false,brake=false,both=0}={}){
 this.remember()
 let b=this.body,vel=V().copy(b.linvel()),p=V().copy(b.translation()),q=b.rotation(),ang=V().copy(b.angvel())
 this.grid.sync(p.x,p.z)
 const up=V(0,1,0).applyQuaternion(q),front=V(1,0,0).applyQuaternion(q),side=V(0,0,1).applyQuaternion(q)
 this.speed=vel.dot(front);this.slip=vel.dot(side)
 this.clock+=dt
 if(this.stuck){
 // Only an explicit recovery can free the chassis. Keep the tyres and world live.
 this.throttle+=(gas-this.throttle)*.27
 this.sliding=abs(this.throttle)
 this.spin-=this.throttle*dt*14;for(let i=0;i<4;i++)this.spins[i]=this.spin
 this.phase=(this.phase+dt)%.62
 this.impacts.step(b,vel,front,side,up,this.clock)
 return
 }
 const c=this.spec,M=this.mass,com=V().copy(b.worldCom())
 const previous=this.water
 this.depth=clamp(tide(p.x,p.z,this.clock)-(p.y-.795),0,.695)
 this.water=this.depth>(previous?.014:.055)
 this.road=distance(p.x,p.z,0)<5.2
 if(this.water&&!previous)this.onSplash?.(p,vel)
 if(this.water){
 const f=this.depth/.695,drag=f*(.12+500*c.size[1]*.42*hypot(vel.x,vel.z)/c.mass)
 b.applyImpulse(V(-drag*vel.x,1.6*f-vel.y*3.2*f,-drag*vel.z).multiplyScalar(dt*M),true)
 }
 // Slow down near the outer sea boundary, with a gentle current back to shore.
 if(!inPlay(p.x,p.z)){
 let dx=clamp(clamp(p.x,-107,290)-p.x,-14,14),dz=clamp(clamp(p.z,-19,308)-p.z,-14,14)
 b.applyImpulse(V(dx*4,0,dz*4).multiplyScalar(dt*M),true)
 }
 let contact=0,mud=0,soft=0,rocks=0
 this.contacts.length=0;this.roughness=0;this.silt=0
 const south=p.z>175||inWild(p.x,p.z),links=[]
 for(let i=0;i<4;i++){
 const [x,z]=this.anchors[i],spring=this.springs[i%2]
 const origin=V(x,.325,z).applyQuaternion(q).add(p),dir=up.clone().negate()
 let hit=this.world.castRayAndGetNormal(new R.Ray(origin,dir),1.5,true,undefined,0x00010001,undefined,b)
 let gap=hit&&up.y>.21?hit.toi-.325:9
 if(gap<9){
 const wk=south?wildKind(origin.x,origin.z):null,trail=south&&!wk?nearest(origin.x,origin.z):null
 let kind=this.pad||wk||(south?patch(origin.x,origin.z,trail):null)
 const silt=kind==='slush'?(wk?patchSilt(origin.x,origin.z):siltDepth(trail)):0
 if(!kind){const d=distance(origin.x,origin.z,0);kind=d<5.2?'asphalt':distance(origin.x,origin.z)<4.4?'dirt':'grass'}
 // The ground yields more as the wheel digs. This drops both the wheel
 // and the sprung body into the visible surface without moving the terrain.
 gap+=silt*(.062+this.bog*.32)
 const point=origin.clone().addScaledVector(dir,hit.toi),arm=point.clone().sub(com),at=ang.clone().cross(arm).add(vel)
 // Linear spring with a progressive bump stop, softer damping in bump than in rebound.
 const squash=min(this.rest-gap,c.travel[0]+.16),rate=at.dot(up),over=max(0,squash-this.bump)
 let load=spring.load+spring.k*squash+over*over*spring.k*28-rate*(rate>0?spring.rebound:spring.bump)*(1+over*6)
 let n=V().copy(hit.normal);if(n.y<0)n.negate()
 n.lerp(up,.3).normalize()
 if(squash>-c.travel[1]&&n.y>.5){
 if(south||this.pad){
 if(kind==='mud'||kind==='slush')mud++
 if(kind==='mud'||kind==='slush'||kind==='sand'||kind==='snow'||kind==='ash'||kind==='ice')soft++
 const obstacle=this.hulls.get(hit.collider.handle)
 if(obstacle)rocks++
 this.silt+=silt*.25
 this.contacts.push({i,kind,obstacle,silt})
 }
 contact++;links.push({i,kind,silt,load,squash,n,point,at})
 }
 this.heights[i]=clamp(radius-gap,radius-REST-c.travel[1],radius-REST+(c.lower||0)+c.travel[0]+.18)
 this.roughness=max(this.roughness,abs(this.heights[i]-this.oldHeights[i]))
 }else this.heights[i]=max(radius-REST-c.travel[1],this.heights[i]-2.4*dt)
 }
 // Anti-roll bars tie each axle together so the body leans less, while each wheel still follows its own bump.
 for(const [l,r] of [[0,2],[1,3]]){
 const a=links.find(k=>k.i===l),d=links.find(k=>k.i===r)
 if(a&&d){const t=(a.squash-d.squash)*this.bars[l%2];a.load+=t;d.load-=t}
 }
 for(const k of links)k.load=clamp(k.load,0,c.mass*G*1.25)
 if(!this.ground&&contact>=2&&vel.y< -3)this.impact?.(-vel.y)
 this.ground=contact>1
 this.surface=this.water?'water':wildKind(p.x,p.z)||(p.z>175?patch(p.x,p.z):this.road?'asphalt':'dirt')
 if(this.ground&&!this.water&&this.silt>0)this.bogStep(gas,boost,turn)
 else this.bog=max(0,this.bog-2*dt)
 this.dirt=clamp(this.dirt+dt*(this.water?-1.31:mud*.065*min(1,abs(this.speed)/2)),0,1)
 if(this.ground&&south&&rocks)this.onRough?.(this.roughness)
 const v=this.speed,s=abs(v),yawRate=ang.dot(up)
 // The driver turns the wheel at a limited rate, and no further than the front
 // tyres can use at this speed. With hands off, the wheels trail into a slide.
 const wet=this.water?.8:1,mean=links.length?links.reduce((a,k)=>a+this.gripOf(k)*wet,0)/links.length:1,muy=c.grip[1]*mean
 const drift=s>3?Math.atan2(this.slip,s):0,slack=links.length?links.reduce((a,k)=>a+(surfaces[k.kind]||surfaces.asphalt).slack,0)/links.length:1
 // Direction in which the front axle travels. Beyond the best slip angle more lock only scrubs.
 const heading=Math.atan2((yawRate*c.base*(1-c.front)-this.slip)*(v<0?0:1),max(s,1.5)),bite=c.peak[1]*slack*.98+max(0,1-s/7)*c.steer
 const aim=clamp(turn?clamp(turn*c.steer,heading-bite*abs(turn),heading+bite*abs(turn)):v>3?-drift*.9*clamp((abs(drift)-.05)*12,0,1):0,-c.steer,c.steer)
 const wind=(turn?9:9.5)*dt;this.steer+=clamp(aim-this.steer,-wind,wind);this.turn=clamp(this.steer/.48,-1.2,1.2)
 this.throttle+=(gas-this.throttle)*(1-Math.exp(-(gas?64:59)*dt))
 // Hazards first, then the blinker the driver set, which cancels once the bend is behind the car. Left is 1.
 if(this.blink){this.swung+=yawRate*dt*this.blink;if(this.swung>.5&&turn*this.blink<.1&&abs(yawRate)<.12)this.blink=0}
 let signal=this.hazard?2:this.blink||(this.auto!==false&&abs(turn)>.14?Math.sign(turn):0)
 this.phase=signal===this.signal?(this.phase+dt)%.62:0;this.signal=signal
 if(this.stuck)return
  // Three things to do with a powerful car. Both pedals at a standstill: the car waits on its brakes with the engine at
 // its launch revs, and lets fly when the brake is let go. Handbrake and throttle at a standstill: the front brakes hold,
 // the rear tyres spin. Full lock and full throttle, kept on for a while: the tail comes round and the car turns on the spot.
 const dry=this.ground&&!this.water&&this.silt<.05
 if(both>.35&&dry&&abs(v)<1.5&&!this.stuck){this.armed=true;gas=both;brake=false}
 else{
  // Both pedals on the move simply brake, whichever way the car rolls.
  if(both>.35){if(abs(v)<1){gas=0;brake=true}else gas=v<0?both:-both}
  if(this.armed){this.armed=false;if(gas>.5&&!brake)this.launching=3.2;else this.waits=gas<0}
 }
 // Lifting off the accelerator alone leaves the car on its brakes: reverse needs a fresh press of the pedal.
 if(this.waits){if(gas<0&&abs(v)<1.5){gas=0;brake=true}else this.waits=false}
 if(this.launching>0)this.launching=gas>.5&&!brake&&dry?this.launching-dt:0
 this.burning=!this.armed&&brake&&gas>.4&&dry&&(this.burning?s<9:abs(v)<3)
 const lock=abs(turn)>.9&&gas>.9&&!brake&&!this.armed&&dry&&up.y>.9?Math.sign(turn):0
 if(!lock||lock!==this.lockWay){this.wound=0;this.lockWay=lock;this.soon=s<3}
 else this.wound+=max(0,yawRate*lock)*dt
 // From rest it comes round almost at once. A car that merely takes a tight corner is left alone, in a race even longer.
 const wheeling=this.donut>0?abs(turn)>.55&&turn*this.donutWay>0&&gas>.6&&!brake&&dry&&s<14&&!this.armed:lock&&s<17&&this.wound>(this.racing?3.6:this.soon?.6:1.9)
 if(wheeling&&!(this.donut>0))this.donutWay=lock
 this.donut=wheeling?min(1,this.donut+dt*2.2):max(0,this.donut-dt*3.5)
 const burn=this.burning||this.donut>.25&&wheeling;this.burnt=burn?this.burnt+dt:0
 // One pedal axis: against the direction of travel it brakes, then it selects reverse.
 const backing=gas<0&&v<.8||gas===0&&v<-.3,against=!this.donut&&gas>0&&v<-1||gas<0&&v>=.8
 const pedal=against?abs(gas):0,throttle=against||brake&&!this.burning?0:abs(gas)
 this.brakeAmt+=((brake||against||this.armed?1:0)-this.brakeAmt)*(1-Math.exp(-(brake||against||this.armed?61:20)*dt))
 const wheels=[0,1,2,3].map(()=>({load:0,vx:v,vy:0,kind:'asphalt',grip:1}))
 for(const k of links){
 const f=k.i%2,turnBy=f?this.steer:0
 k.along=front.clone().applyAxisAngle(up,turnBy);k.along.addScaledVector(k.n,-k.along.dot(k.n)).normalize();k.across=k.along.clone().cross(k.n).normalize()
 const e=wheels[k.i];e.load=k.load;e.vx=k.at.dot(k.along);e.vy=k.at.dot(k.across);e.kind=k.kind;e.grip=this.gripOf(k)*wet
 }
 const push=this.drive.step(dt,wheels,{gas:throttle,brake:pedal,hand:brake,sport:boost,speed:v,reverse:backing,mode:this.armed?'armed':burn?'burn':this.launching>0?'launch':'',held:this.burning})
 let rolling=0
 // Turning on the spot: the tyres have let go, and what grip is left swings the car round a point beside its nose. Never
 // more force than the tyres could give, so a wall or a kerb still stops it.
 if(this.donut>0){
  const way=this.donutWay,k=this.donut,g=muy*G,rate=clamp(.62*Math.sqrt(g),.9,1.95),pace=g*.62/rate,flat=V().copy(vel).addScaledVector(up,-vel.dot(up))
  const to=front.clone().multiplyScalar(pace*.62).addScaledVector(side,way*pace*.78),pull=up.clone().multiplyScalar(way*rate).cross(to).add(to.sub(flat).multiplyScalar(2.6))
  b.applyImpulse(pull.clampLength(0,g*.95).multiplyScalar(k*M*dt),true)
  const most=g*M*c.base*.5;b.applyTorqueImpulse(up.clone().multiplyScalar(clamp((way*rate-yawRate)*this.yawInertia*5,-most,most)*k*dt),true)
 }else if(this.burning){
  // The locked front wheels are the pivot: steering walks the tail round, hands off keeps it straight.
  const most=muy*G*M*c.base*.22;b.applyTorqueImpulse(up.clone().multiplyScalar(clamp((turn*.85-yawRate)*this.yawInertia*7,-most,most)*dt),true)
 }
 const freed=1-.9*this.donut
 for(const k of links){
 let {fx,fy}=push[k.i];fx*=freed;fy*=freed;const surface=surfaces[k.kind]||surfaces.asphalt
 // Silt piles up in front of the wheel. A measured throttle carries speed across the pool.
 const deep=k.silt,spin=abs(gas)*(boost?1.65:1)
 if(deep>0){fx*=max(.05,1-.2*deep-.9*this.bog);rolling+=k.load*(deep*(.09+.12*max(0,1-s/11)+spin*spin*.1)+this.bog*.3)/G/c.mass}
 rolling+=k.load*surface.roll/G/c.mass
 const load=k.n.clone().multiplyScalar(k.load)
 b.applyImpulseAtPoint(load.addScaledVector(k.along,fx).multiplyScalar(UNIT*dt),k.point,true)
 b.applyImpulseAtPoint(k.across.clone().multiplyScalar(fy*UNIT*dt),k.point.clone().addScaledVector(up,this.prop),true)
 }
 // Air drag, downforce and rolling resistance.
 const air=.5*1.2*vel.length(),resist=min(s/dt*.5,rolling*G)*Math.sign(v)
 b.applyImpulse(vel.clone().multiplyScalar(-air*c.drag*UNIT*dt).addScaledVector(up,air*s*c.lift*UNIT*dt).addScaledVector(front,-resist*M*dt),true)
 for(let i=0;i<4;i++)this.spins[i]-=this.drive.wheel[i]*dt
 this.spin=this.spins[0]
 this.sliding=this.ground?clamp((max(...[0,1,2,3].map(i=>abs(this.drive.wheel[i])*c.tyre-abs(wheels[i].vx)))-.6)/6,0,1)*(gas?1:0):0
 this.skid=max(...this.drive.slide)
 if(this.ground){
 // Stability control brakes single wheels to keep the car on the line the driver asks
 // for. The same system turns the nose in as soon as the wheel moves.
 const limit=muy*G*.98/max(s,2),ask=clamp(v*this.steer/(c.base+.0022*v*v),-limit,limit)
 const wrong=yawRate-ask,loose=Math.sign(wrong)===Math.sign(yawRate)&&abs(yawRate)>abs(ask)
 // On a straight the brakes keep the car dead in line.
 // Braking into a bend throws the weight onto the front tyres: the nose digs in and the tail steps out by a set
 // angle, more with more pedal and lock. Letting go of either brings the car back in line. Every car slides alike.
 const press=brake?0:min(1,pedal*1.7)*min(1,abs(turn)*1.25)*clamp((s-6)/6,0,1);
 // Loose ground: the car floats. With power on in a bend the tail hangs out and stays there, and it
 // takes longer to come back in line, but the slide has a limit the driver can lean on.
 const float=clamp((slack-1.08)/.8,0,1),swing=float*(brake?0:.62*min(1,abs(turn)*1.2)*clamp(abs(throttle)*1.3,0,1)*clamp((v-5)/8,0,1)),slide=max(press,swing);this.floating=float
 this.trail+=(slide-this.trail)*(1-Math.exp(-(slide>this.trail?9-3*float:6-3.6*float)*dt))
 if(this.donut>0);else if(this.trail>.03&&!brake&&v>4){const most=muy*G*M*c.track*.9,aimed=ask*(1+.3*this.trail)+(Math.sign(turn)*(.42+.17*c.grip[1])*(1-.3*clamp((s-24)/22,0,1))*this.trail-drift)*3.2*this.trail;b.applyTorqueImpulse(up.clone().multiplyScalar(clamp((aimed-yawRate)*this.yawInertia*(4+8*this.trail),-most,most)*dt),true)}
 else if(s>4&&!brake&&abs(wrong)>(pedal>.1&&!turn?.004:.06)){const most=muy*G*M*c.track*(loose?boost?.05:.2:.42)*(1-.45*float*(pedal>.1&&!turn?0:1));b.applyTorqueImpulse(up.clone().multiplyScalar(clamp(-wrong*this.yawInertia*(pedal>.1&&!turn?26:loose?7:10),-most,most)*dt),true)}
 // Roll control. When a bump or a kerb lifts one side, a push back to the ground, firmer the further
 // it leans and never much more than its own weight on one side could give. Leaning with the ground costs nothing.
 if(links.length){
  const level=V();for(const k of links)level.add(k.n);level.normalize()
  const tip=Math.atan2(-side.dot(level),up.dot(level)),rate=ang.dot(front),over=abs(tip)-.1
  if(over>0&&abs(tip)<1.2){const most=M*G*c.track*.6,inertia=M*(c.track*.37)**2;b.applyTorqueImpulse(front.clone().multiplyScalar(clamp(-Math.sign(tip)*over*inertia*160-rate*inertia*14,-most,most)*dt),true)}
 }
 // Hold the car on a slope once it has stopped.
 if(!gas&&s<.6&&abs(this.slip)<.6){
 const down=V(0,-G,0).addScaledVector(up,G*up.y),still=vel.clone().addScaledVector(up,-vel.dot(up))
 b.applyImpulse(still.multiplyScalar(-.35*M).addScaledVector(down,-M*dt),true)
 b.applyTorqueImpulse(up.clone().multiplyScalar(-yawRate*this.yawInertia*.2),true)
 }
 }else{
 // A little help to land on the wheels.
 b.applyTorqueImpulse(V(up.z*-620,turn*70-ang.y*24,up.x*620).addScaledVector(ang,-26).multiplyScalar(dt*M/86),true)
 }
 this.impacts.step(b,vel,front,side,up,this.clock)
 this.ax+=((this.speed-this.lastSpeed)/dt-this.ax)*(1-Math.exp(-14*dt));this.lastSpeed=this.speed
 this.ay+=(yawRate*v-this.ay)*(1-Math.exp(-14*dt))
 // At speed a landing can briefly compress all the springs. Enforce the
 // visible waterline on the chassis as well as limiting the physical bed.
 let cur=b.translation(),post=b.linvel()
 let floor=tide(cur.x,cur.z,this.clock)+.1
 if(cur.y<floor){
 b.setTranslation(V(cur.x,floor,cur.z),true)
 if(post.y<0)b.setLinvel(V(post.x,0,post.z),true)
 }
 if(this.water&&up.y<.995)b.applyTorqueImpulse(V(-up.z,0,up.x).multiplyScalar(560*dt*this.depth*M/86),true)
 this.bonk=max(0,hypot(post.x-vel.x,post.y-vel.y,post.z-vel.z)-1.7)
 if(this.bonk>1)this.impact?.(this.bonk)
 this.upset=up.y<.34?this.upset+dt:0
 if(this.upset>1.8||(p.y>40&&p.y>height(p.x,p.z)+40)||!inPlay(p.x,p.z,12)){this.reset();this.onRescue?.(previous)}
 }
 // Grip of the ground under one wheel for this car's tyres.
 gripOf({kind}){const g=(surfaces[kind]||surfaces.asphalt).grip;return g<1?min(1,g*this.spec.loose):g}
 draw({car,shade,wheels,hubs,lights,signals,extras,layout},brake,alpha=1){
 car.position.lerpVectors(this.before,this.body.translation(),alpha);car.quaternion.copy(this.oldQ).slerp(new T.Quaternion().copy(this.body.rotation()),alpha)
 let p=car.position,ground=(x,z)=>groundBelow(x,z,p.y),h=ground(p.x,p.z)
 shade.position.set(p.x,h+.012,p.z)
 const grade=V(ground(p.x-.5,p.z)-ground(p.x+.5,p.z),1,ground(p.x,p.z-.5)-ground(p.x,p.z+.5)).normalize()
 shade.quaternion.setFromUnitVectors(V(0,1,0),grade).multiply(new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,new T.Euler().setFromQuaternion(car.quaternion,'YXZ').y,0,'YXZ')))
 shade.material.opacity=max(0,.83-max(car.position.y-h,0)*.171);shade.visible=!this.water
 for(let {s,indicator} of signals){indicator.visible=(this.stuck||this.signal===2||this.signal===-s)&&this.phase<.335;indicator.material.userData.sweep?.(this.phase/.2)}
 lights.forEach(o=>o.visible=brake)
 // A tyre always stands on the road, however far the springs are pressed. The bump stops keep it out of the arch.
 const drop=i=>T.MathUtils.lerp(this.oldHeights[i],this.heights[i],alpha)
 wheels.forEach((w,i)=>{
  const turn=i%2?T.MathUtils.lerp(this.oldSteer,this.steer,alpha):0
  w.position.y=(drop(i)-radius-layout.seat)/layout.size+layout.tyre
  // On a rough or slanting spot the road can be higher under one edge of a tyre than under its middle.
  if(!this.silt&&!this.water){
   const r=layout.tyre*layout.size,[ax,az]=this.anchors[i],hub=drop(i)-radius+r;let up=0
   for(const f of [-.24,0,.24])for(const s of [-.1,.1]){foot.set(ax+Math.sin(f)*r,hub-Math.cos(f)*r,az+s).applyQuaternion(car.quaternion).add(p);up=max(up,ground(foot.x,foot.z)-foot.y)}
   w.position.y+=min(up,.16)/layout.size
  }
  if(hubs){hubs[i].position.y=w.position.y;hubs[i].rotation.y=turn}
  w.rotation.set(0,turn,T.MathUtils.lerp(this.oldSpins[i],this.spins[i],alpha),'YXZ')
 })
 if(extras){
 for(const o of extras.reverse)o.visible=this.speed<-.26
 extras.mud.visible=this.dirt>.02
 extras.mud.material.opacity=this.dirt*.96
 // The body picks up the colour of whatever it is driving through: brown mud, pale sand, white snow, dark ash.
 const coat={mud:0x5a321f,slush:0x8e7155,sand:0xd9b878,snow:0xf2f6ff,ash:0x55504d,ice:0xcfe8ff,clay:0xb5582f}[this.surface]
 if(coat){this.coatColour??=new T.Color(0x925332);this.coatColour.lerp(tint.setHex(coat),.015);extras.mud.material.color.copy(this.coatColour)}
 if(!this.water&&this.speed>6&&(this.surface==='sand'||this.surface==='snow'||this.surface==='ash'))this.dirt=min(1,this.dirt+dt*.03)
 extras.whip.rotation.z=.13+clamp(this.speed*.012,-.11,.26)+sinusoid(this.clock)*(.014+this.roughness*.89)
 for(const [i,strut] of extras.struts.entries()){
 const y=wheels[i].position.y
 strut.position.y=(y+.32)/2;strut.scale.y=.32-y
 }
 }
 this.impacts.draw(this.clock)
 for(let {g,b,pos,broken} of this.movers){if(broken)continue;g.position.copy(b.translation());g.quaternion.copy(b.rotation());if(g.position.y< -5){b.setTranslation(pos,true);b.setLinvel(V(),true);b.setAngvel(V(),true)}}
 }
}
