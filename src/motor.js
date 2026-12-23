import {Impacts} from './impacts.js'
import {CollisionGrid} from './streaming.js'
import {patch,handling,nearest,siltDepth} from './trail.js'
import {inWild,wildKind,extraHandling,inPlay,patchSilt} from './surfaces.js'
Object.assign(handling,extraHandling)
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {bounds,V,solids,props,terrain,trailBodies,stops,clamp,tide,distance,height,roadHeight,visibleHeight,FORD,WATER,abs,hypot,min,max} from './land.js'
const sinusoid=t=>Math.sin(12*t),tint=new T.Color()
export const ready=R.init(),dt=1/90,radius=.621,extension=.5,axle=1.34+extension
// The truck is modelled a quarter larger than life. Draw it at the size of a
// real long-wheelbase off-roader about its contact patches: 4.8 m by 2.2 m on
// 0.9 m tyres. The springs and the chassis keep their own dimensions.
export const size=.8,gauge=.76,tread=.92,seat=-(1-size)*(radius+.15)-.035
export const wheelPositions=[[-axle,-1.092],[axle,-1.092],[-axle,1.092],[axle,1.092]]
export class Motor{
 constructor(){
 let w=this.world=new R.World(V(0,-20,0));w.timestep=dt
 // A continuous submerged shelf keeps all four tyre rays supported in the ocean.
 w.createCollider(R.ColliderDesc.cuboid((bounds.maxX-bounds.minX)/2+20,.6,(bounds.maxZ-bounds.minZ)/2+20).setTranslation((bounds.maxX+bounds.minX)/2,FORD-.6,(bounds.minZ+bounds.maxZ)/2))
 const grid=this.grid=new CollisionGrid(w)
 for(const [vertices,indices] of terrain){
  const end=vertices.length
  grid.register((vertices[0]+vertices[end-3])/2,(vertices[2]+vertices[end-1])/2,
    ()=>w.createCollider(R.ColliderDesc.trimesh(vertices,indices).setFriction(.76)))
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
 this.movers=props.map(([g,width,h,mass,type])=>{
 let pos=g.position.clone()
 let b=w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...pos).setLinearDamping(.25).setAngularDamping(.53))
 w.createCollider(R.ColliderDesc.roundCuboid(width/2-.034,h/2-.04,width/2-.034,.035).setFriction(.67).setRestitution(.18).setMass(mass),b)
 return {g,b,pos,type}
 })
 let b=this.body=w.createRigidBody(R.RigidBodyDesc.dynamic().setAngularDamping(1.75).setCanSleep(false).setCcdEnabled(true))
 w.createCollider(R.ColliderDesc.roundCuboid(1.933+extension,.255,.96,.11).setMass(80).setFriction(.19).setRestitution(.18).setTranslation(0,.034,0),b)
 w.createCollider(R.ColliderDesc.roundCuboid(.99+extension,.315,.845,.1).setTranslation(-.32,.834,0).setMass(6),b)
 this.impacts=new Impacts(w,this.movers,b)
 this.before=V();this.oldQ=new T.Quaternion();this.oldHeights=[];this.oldSpin=0;this.oldTurn=0
 this.clock=0;this.reset(0);w.updateSceneQueries()
 }
 reset(i=this.last,s=stops[i]){
 this.grid.sync(s.x,s.z);this.world.updateSceneQueries()
 this.last=i;let b=this.body
 if(this.stuck)b.setBodyType(R.RigidBodyType.Dynamic,true)
 this.stuck=false;this.bog=0;this.silt=0
 b.setTranslation(V(s.x,.93+roadHeight(s.x,s.z),s.z),true)
 b.setRotation(new T.Quaternion().setFromAxisAngle(V(0,1,0),s.yaw),true)
 b.setLinvel(V(),true);b.setAngvel(V(),true)
 this.signal=this.phase=this.depth=this.submerged=this.turn=this.cooldown=this.speed=this.spin=this.upset=this.bonk=this.slip=this.coyote=this.throttle=this.queue=0
 this.brakeAmt=this.pitch=this.pitchV=this.roll=this.rollV=this.ax=this.ay=this.lastSpeed=0;this.surface='dirt';this.dirt=0;this.sliding=0;this.contacts=[];this.roughness=0
 this.heights=[-.15,-.15,-.15,-.15];this.water=this.road=this.ground=this.jumping=false;this.remember()
 }
 remember(){
 this.before.copy(this.body.translation());this.oldQ.copy(this.body.rotation())
 this.oldSpin=this.spin;this.oldTurn=this.turn
 for(let j=0;j<4;j++)this.oldHeights[j]=this.heights[j]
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
 this.stuck=true;this.speed=this.slip=0;this.queue=0
 this.body.setLinvel(V(),true);this.body.setAngvel(V(),true)
 this.body.setBodyType(R.RigidBodyType.Fixed,true)
 this.onStuck?.()
 }
 }
 step({gas=0,turn=0,boost=false,jump=false,brake=false}={}){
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
 this.spin-=this.throttle*dt*14
 this.phase=(this.phase+dt)%.62
 this.impacts.step(b,vel,front,side,up,this.clock)
 return
 }
 const previous=this.water
 this.depth=clamp(tide(p.x,p.z,this.clock)-(p.y-.795),0,.695)
 this.water=this.depth>(previous?.014:.055)
 this.road=distance(p.x,p.z,0)<5.2
 if(this.water&&!previous)this.onSplash?.(p,vel)
 if(this.water){
 const f=this.depth/.695,drag=(.67+.116*hypot(vel.x,vel.z))*f
 b.applyImpulse(V(-drag*vel.x,3.2*f-vel.y*4.8*f,-drag*vel.z).multiplyScalar(dt*86),true)
 }
 // Slow down near the outer sea boundary, with a gentle current back to shore.
 if(!inPlay(p.x,p.z)){
 let dx=clamp(clamp(p.x,-107,290)-p.x,-14,14),dz=clamp(clamp(p.z,-19,308)-p.z,-14,14)
 b.applyImpulse(V(dx*6,0,dz*6).multiplyScalar(dt*86),true)
 }
 let contact=0,traction=0,sideGrip=0,rolling=0,loose=0,mud=0,soft=0,rocks=0
 this.contacts.length=0;this.roughness=0;this.silt=0
 const south=p.z>175||inWild(p.x,p.z),links=[]
 for(let i=0;i<4;i++){
 let [x,z]=wheelPositions[i]
 let anchor=V(x,.325,z*.956).applyQuaternion(q),origin=anchor.clone().add(p),dir=up.clone().negate()
 let hit=this.world.castRayAndGetNormal(new R.Ray(origin,dir),1.5,true,undefined,0x00010001,undefined,b)
 if(hit&&up.y>.21){
 const wk=south?wildKind(origin.x,origin.z):null,road=south&&!wk?nearest(origin.x,origin.z):null
 const kind=wk||(south?patch(origin.x,origin.z,road):null)
 const silt=kind==='slush'?(wk?patchSilt(origin.x,origin.z):siltDepth(road)):0
 // The ground yields more as the wheel digs. This drops both the wheel
 // and the sprung body into the visible surface without moving the terrain.
 let gap=hit.toi-.325+silt*(.062+this.bog*.32)
 // Progressive spring with a bump stop, firmer damping on rebound than on compression.
 const squash=.959-gap,wheelV=vel.clone().add(ang.clone().cross(anchor)).dot(up)
 let spring=clamp(squash*126+(squash>.42?(squash-.42)**2*820:0)-wheelV*(wheelV>0?13.4:8.4),0,118)
 let n=V().copy(hit.normal);if(n.y<0)n.negate()
 n.lerp(up,south?.56:.37).normalize()
 if(n.y>.55){
 if(kind){
 const [power,grip,resistance,loss]=handling[kind]
 traction+=power;sideGrip+=grip;rolling+=resistance;loose+=loss
 if(kind==='mud'||kind==='slush')mud++
 if(kind==='mud'||kind==='slush'||kind==='sand'||kind==='snow'||kind==='ash'||kind==='ice')soft++
 const obstacle=this.hulls.get(hit.collider.handle)
 if(obstacle)rocks++
 this.silt+=silt*.25
 this.contacts.push({i,kind,obstacle,silt})
 }
 contact++;links.push({i,spring,squash,n,origin})
 }
 this.heights[i]=clamp(radius-gap,-.52,.146)
 this.roughness=max(this.roughness,abs(this.heights[i]-this.oldHeights[i]))
 }else this.heights[i]=-.52
 }
 // Anti-roll bars tie each axle together so the body leans less, while each wheel still follows its own bump.
 for(const [a,c] of [[0,2],[1,3]]){
 const l=links.find(k=>k.i===a),r=links.find(k=>k.i===c)
 if(l&&r){const t=clamp((l.squash-r.squash)*34,-24,24);l.spring=max(0,l.spring+t);r.spring=max(0,r.spring-t)}
 }
 for(const {spring,n,origin} of links)b.applyImpulseAtPoint(n.multiplyScalar(86*.25*spring*dt),origin,true)
 if(!this.ground&&contact>=2&&vel.y< -3)this.impact?.(-vel.y)
 this.ground=contact>1
 this.surface=this.water?'water':wildKind(p.x,p.z)||(p.z>175?patch(p.x,p.z):this.road?'asphalt':'dirt')
 if(this.ground&&!this.water&&this.silt>0)this.bogStep(gas,boost,turn)
 else this.bog=max(0,this.bog-2*dt)
 this.dirt=clamp(this.dirt+dt*(this.water?-1.31:mud*.065*min(1,abs(this.speed)/2)),0,1)
 this.sliding=south&&this.ground?(max(mud,soft*.7)/contact)*abs(gas)*max(0,1-abs(this.speed)/12):0
 if(this.ground&&south&&rocks)this.onRough?.(this.roughness)
 // Changing lock or releasing the wheel should arrest yaw quickly. Keep the
 // small inputs of a thumbstick proportional and slow the initial bite at speed.
 const steerRate=!turn?55:turn*this.turn<0?62:44-min(12,abs(this.speed)*.5)
 this.turn+=(turn-this.turn)*(1-Math.exp(-steerRate*dt))
 this.throttle+=(gas-this.throttle)*(1-Math.exp(-(gas?64:59)*dt))
 let signal=abs(turn)>.14?Math.sign(turn):0
 this.phase=signal===this.signal?(this.phase+dt)%.62:0;this.signal=signal
 if(this.stuck)return
 this.cooldown-=dt;this.coyote=this.ground?.085:this.coyote-dt
 if(jump&&!this.jumping)this.queue=.14
 this.jumping=jump;this.queue-=dt
 // Pedal and handbrake build up over a few frames instead of snapping to full force.
 const stopping=brake||gas*this.speed<-.6
 this.brakeAmt+=((stopping?1:0)-this.brakeAmt)*(1-Math.exp(-(stopping?61:20)*dt))
 if(this.ground){
 let v=this.speed,s=abs(v)
 const launch=max(0,1-s/11)
 let force=this.throttle*((boost&&gas>0?40:27)+(south?5:11)*launch)
 if(gas*v<-.6)force=gas*62
 else if(v<0&&gas<0)force*=clamp((9+v)*.33,0,1)
 let resist=gas?.5:9
 force*=this.water?clamp(1-this.depth*.54,.25,1):this.road?1.13:1
 if(south&&!this.water){
 force*=traction/contact
 resist+=rolling/contact+(loose/contact)*s*s+rocks*.33
 if(this.silt>0){
 const deep=this.silt,spin=abs(gas)*(boost?1.65:1)
 // A measured throttle carries speed across the pool. Excess wheelspin
 // dredges more material. In shallow slush only the loaded tyres are slowed.
 force*=max(.045,1-.24*deep-.88*this.bog)
 resist+=deep*(1.95+3*launch+spin*spin*1.94+abs(this.turn)*1.44+abs(this.slip)*.6)+this.bog*5.2
 }
 // Different wheel loads on a muddy verge pull the steering toward the rut.
 const pull=this.contacts.reduce((a,{i,kind})=>a+(i<2?-1:1)*handling[kind][2],0)
 b.applyTorqueImpulse(up.clone().multiplyScalar(-pull*v*1.6*dt),true)
 }
 // Build pressure quickly without sending the truck into reverse on
 // the same tick. The handbrake still frees the rear tyres for slides.
 const dry=!this.water&&this.silt===0&&!mud&&!rocks
 const road=dry&&(this.road||this.surface==='asphalt'||this.surface==='dirt'&&distance(p.x,p.z)<4.2)
 if(brake){resist=(dry?91:60)*clamp(this.brakeAmt*1.52,0,1);force=0}
 let drag=Math.sign(v)*min(s/dt,resist+s*s*(boost&&gas>0?.026:.042))
 if(!brake&&gas*v<-.6&&dry){
  const pressure=clamp(this.brakeAmt*1.62,0,1)
  force=-Math.sign(v)*Math.max(0,min(s/dt-abs(drag),(road?89:71)*abs(gas)*pressure))
 }else if(!brake&&gas>0&&v>=0&&road){
  // Short lower gears punch out of a bend. Blend out the extra torque
  // under steering lock so the tyres can still hold the original hairpins.
  const limit=(boost?150:120)/3.6
  const engage=T.MathUtils.smoothstep(v,11,20)*clamp(this.throttle,0,1)
  const reserve=(boost?53:43)-.016*v*v
  const thrust=min(reserve,(limit-v)*7.4)+front.y*20
  force*=1+.34*(1-abs(this.turn))
  force+=engage*(drag+thrust-force)
 }
 let grip=brake&&s>2?1.95+(1-this.brakeAmt)*9:this.water?4.7:south?sideGrip/contact:this.road?15.7:distance(p.x,p.z)>4.1?8.35:11.95
 grip*=1-clamp((abs(this.slip)-5)*.028,0,.24)
 let lateral=clamp(this.slip*grip,-(this.road?35:26),this.road?35:26)
 if(!gas&&s<.5&&abs(this.slip)<.7){lateral=this.slip/dt;force=front.y*20; lateral-=side.y*20}
 b.applyImpulse(front.clone().multiplyScalar(force-drag).addScaledVector(side,-lateral).multiplyScalar(86*dt),true)
 // Smooth high-speed steering but retain tight hairpins and brake rotation.
 let lock=clamp(1-max(s-12,0)*.02,.6,1)
 let omega=this.turn*clamp(v*.6,-2.9,2.9)*(south?.92-this.sliding*.15:1)*(brake?1+.28*this.brakeAmt+.18*this.brakeAmt*clamp(s/12,0,1):lock)/(1+s*.016)
 // Tyres can only supply so much sideways force, so very fast corners run wide.
 const bite=(this.road?34:south?sideGrip/contact*2:27)*(this.water?.5:1)*(brake?.7:1)
 const limit=max(1.3,bite/max(s,1))
 omega=clamp(omega,-limit,limit)
 b.applyTorqueImpulse(up.clone().multiplyScalar((omega-ang.dot(up))*(south?2850:3650)).addScaledVector(front,-this.turn*s*10.1).addScaledVector(side,(force-drag)*13).multiplyScalar(dt),true)
 }else{
 b.applyTorqueImpulse(V(up.z*-2100,turn*156-ang.y*69,up.x*2100).multiplyScalar(dt),true)
 }
 if(this.queue>0&&this.cooldown<0&&this.coyote>0&&this.silt<.35&&this.bog<.1){
 b.applyImpulse(V(0,86*9.952,0),true);this.queue=0;this.cooldown=.82;this.ground=false;this.onJump?.()
 }
 this.spin-=(this.speed+this.sliding*gas*7.9)/radius*dt
 this.impacts.step(b,vel,front,side,up,this.clock)
 this.suspension(up,ang)
 // At speed a landing can briefly compress all the springs. Enforce the
 // visible waterline on the chassis as well as limiting the physical bed.
 let cur=b.translation(),post=b.linvel()
 let floor=tide(cur.x,cur.z,this.clock)+.1
 if(cur.y<floor){
 b.setTranslation(V(cur.x,floor,cur.z),true)
 if(post.y<0)b.setLinvel(V(post.x,0,post.z),true)
 }
 if(this.water&&up.y<.995)b.applyTorqueImpulse(V(-up.z,0,up.x).multiplyScalar(1180*dt*this.depth),true)
 this.bonk=max(0,hypot(post.x-vel.x,post.y-vel.y,post.z-vel.z)-1.7)
 if(this.bonk>1)this.impact?.(this.bonk)
 this.upset=up.y<.34?this.upset+dt:0
 if(this.upset>1.8||(p.y>40&&p.y>height(p.x,p.z)+40)||!inPlay(p.x,p.z,12)){this.reset();this.onRescue?.(previous)}
 }
 // Spring and damper for body pitch and roll. Braking dives the nose, throttle
 // squats the tail and cornering leans the body onto the outside springs.
 suspension(up,ang){
 const accel=(this.speed-this.lastSpeed)/dt;this.lastSpeed=this.speed
 this.ax+=(accel-this.ax)*(1-Math.exp(-14*dt))
 const lateral=this.ground?ang.dot(up)*this.speed:0
 this.ay+=(lateral-this.ay)*(1-Math.exp(-14*dt))
 const wantPitch=this.ground?clamp(this.ax*.0036,-.075,.06):0,wantRoll=this.ground?clamp(this.ay*.0042,-.085,.085):0
 this.pitchV+=((wantPitch-this.pitch)*190-this.pitchV*11)*dt;this.pitch=clamp(this.pitch+this.pitchV*dt,-.1,.09)
 this.rollV+=((wantRoll-this.roll)*190-this.rollV*11)*dt;this.roll=clamp(this.roll+this.rollV*dt,-.11,.11)
 }
 draw({car,body,shade,wheels,lights,signals,extras},brake,alpha=1){
 if(body)body.rotation.set(this.roll,0,this.pitch,'XYZ')
 car.position.lerpVectors(this.before,this.body.translation(),alpha);car.quaternion.copy(this.oldQ).slerp(new T.Quaternion().copy(this.body.rotation()),alpha)
 let p=car.position,h=visibleHeight(p.x,p.z)
 shade.position.set(p.x,h+(this.road?.09:.042),p.z)
 const grade=V(visibleHeight(p.x-.5,p.z)-visibleHeight(p.x+.5,p.z),1,visibleHeight(p.x,p.z-.5)-visibleHeight(p.x,p.z+.5)).normalize()
 shade.quaternion.setFromUnitVectors(V(0,1,0),grade).multiply(new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,new T.Euler().setFromQuaternion(car.quaternion,'YXZ').y,0,'YXZ')))
 shade.material.opacity=max(0,.83-max(car.position.y-h,0)*.171);shade.visible=!this.water
 for(let {s,indicator} of signals)indicator.visible=(this.stuck||this.signal===-s)&&this.phase<.335
 lights.forEach(o=>o.visible=brake)
 // The springs are measured at the corners of the chassis. Find the same
 // plane under the drawn wheels, so every tyre still stands on the ground.
 const drop=i=>T.MathUtils.lerp(this.oldHeights[i],this.heights[i],alpha)
 const mean=(drop(0)+drop(1)+drop(2)+drop(3))/4
 wheels.forEach((w,i)=>{
  const along=drop(i)+drop(i^2)-2*mean,across=drop(i)+drop(i^1)-2*mean,twist=drop(i)-mean-along/2-across/2
  const y=mean+size*(along+across)/2+size*size*twist
  w.position.y=min(.12,(y-radius-seat)/size+radius*tread)
  w.rotation.set(0,i%2?T.MathUtils.lerp(this.oldTurn,this.turn,alpha)*.48:0,T.MathUtils.lerp(this.oldSpin,this.spin,alpha)/(size*tread),'YXZ')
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
 for(let i=0;i<4;i++){
 const y=wheels[i].position.y
 const strut=extras.struts[i];strut.position.y=(y+.32)/2;strut.scale.y=.32-y
 }
 }
 this.impacts.draw(this.clock)
 for(let {g,b,pos,broken} of this.movers){if(broken)continue;g.position.copy(b.translation());g.quaternion.copy(b.rotation());if(g.position.y< -5){b.setTranslation(pos,true);b.setLinvel(V(),true);b.setAngvel(V(),true)}}
 }
}
