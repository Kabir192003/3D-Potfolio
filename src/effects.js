import {wake} from './waves.js'
import {axle,extension} from './motor.js'
import * as T from 'three'
import {V,PI,TAU,rand,cos,sin,pick,abs,max,min,height,clamp,smooth,tide,WATER,roadHeight,onBridge} from './land.js'
import {scene,mesh,group,lights,windows,beacons,glow,basic,cream} from './art.js'
import {air,skyState} from './sky.js'
import {setFocus} from './nature.js'
const color=c=>new T.Color(c)
// Twin dipped beams in the headlight projector's coordinate system.
function beamPattern(){
 const n=128,data=new Uint8Array(n*n*4)
 for(let i=0;i<n*n;i++){
  const x=Math.abs((i%n+.5)/n-.5),y=(Math.floor(i/n)+.5)/n-.5
  const spread=.074+.16*(.5-y)
  const lobe=Math.exp(-((x-.142)**2)/(spread*spread)-y*y*7)
  const edge=1-smooth(y,.16,.29)
  const power=Math.round(255*edge*(.23+.77*lobe))
  data.set([power,power,power,255],4*i)
 }
 const tex=new T.DataTexture(data,n,n)
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

export class Daylight {
 constructor(rig){
 const sun=this.sun=new T.DirectionalLight(0xffedd3,2.2);sun.castShadow=true
 sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:.4,far:154})
 sun.shadow.normalBias=.019;sun.shadow.bias=-.00007;sun.shadow.radius=2
 this.sky=new T.HemisphereLight(0xfffaff,0xffdbcd,1.58)
 this.fill=new T.DirectionalLight(0xbde9ff,.51);this.fill.position.set(6,5,-12)
 scene.add(sun,sun.target,this.sky,this.fill)
 this.local=Array.from({length:3},()=>{let b=new T.PointLight(0xffa12f,0,8.4,1.68);scene.add(b);return b})
 this.head=new T.SpotLight(0xffefcf,0,25,.5,.75,1.45)
 this.head.map=beamPattern()
 this.lenses=rig.extras
 this.head.position.set(2.31+extension,.57,0);this.head.target.position.set(8.7,-.99,0)
 this.tail=new T.PointLight(0xff1d06,0,3.4,1.5);this.tail.position.set(-2.31-extension,.24,0)
 rig.car.add(this.head,this.tail,this.head.target)
 this.headGlow=[]
 // Auxiliary roof lights. State 0: lamps lit but no throw (as before); 1: full beam; 2: off.
 this.auxLens=rig.aux.lens;this.auxState=0
 this.auxSpots=[-1,1].map(s=>{
 const l=new T.SpotLight(0xfff4de,0,75,.3,.55,1.05)
 l.position.set(.862+extension,1.82,s*.42);l.target.position.set(28+extension,-.5,s*.12)
 rig.car.add(l,l.target);return l
 })
 this.auxBeams=[-1,1].map(s=>{
 // A faint cone of lit air so the beam reads as a beam, not just a pool on the ground.
 const g=new T.ConeGeometry(3.6,26,24,1,true);g.translate(0,-13,0)
 const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xfff0c8,transparent:true,opacity:.05,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}))
 m.position.set(.9+extension,1.82,s*.42);m.rotation.z=PI/2-.045;m.rotation.x=-s*.02;m.visible=false;m.renderOrder=2
 rig.car.add(m);return m
 })

 for(let s of [-1,1])this.headGlow.push(glow(rig.car,2.32+extension,.59,s*.77,1.91,0xffb548))
 const b=this.beacon=new T.SpotLight(0xffe8a9,0,40,.248,.91,1.18)
 b.position.set(-11.15,4.92,-4.249);scene.add(b,b.target)
 this.tower=glow(scene,-11.15,4.91,-3.56,4.61,0xffb64a)
 this.mode='auto'
 }
 setAux(n){
 this.auxState=n
 this.auxLens.color.setHex(n===2?0x2b2418:0xffcc66)
 for(const l of this.auxSpots)l.intensity=n===1?650:0
 for(const b of this.auxBeams)b.visible=n===1
 }
 step(t,follow,brake,car){
 const {dir,warm,night,altitude}=skyState(t,this.mode)
 this.moon=night;this.dusk=warm
 const on=smooth(night+warm*.54,.21,.76)
 const sun=this.sun
 // Stabilize the shadow projection on a texel grid while driving.
 const right=V(dir.z,0,-dir.x).normalize(),up=V().crossVectors(dir,right)
 const anchor=sun.target.position.copy(follow),size=64/sun.shadow.mapSize.x
 for(const axis of [right,up]){
  const v=anchor.dot(axis)
  anchor.addScaledVector(axis,Math.round(v/size)*size-v)
 }
 sun.position.copy(anchor).addScaledVector(dir,72)
 sun.intensity=4.35*smooth(altitude,-.04,.29)+night*.68
 sun.color.copy(air.radiance.value)
 this.sky.color.set(0xc5deff).lerp(color(0xffddbe),warm*.42).lerp(color(0x739bd8),night)
 this.sky.groundColor.set(0xc79b77).lerp(color(0x464568),night)
 this.sky.intensity=1.52-.24*warm-.71*night
 this.fill.color.set(0xffe6c6).lerp(color(0xffc798),warm).lerp(color(0x99aaff),night)
 this.fill.intensity=.41-.24*night
 this.fill.position.set(6,4,9)
 scene.fog.color.copy(air.horizon.value).multiplyScalar(.69+.16*night+.19*warm)
 scene.fog.near=20;scene.fog.far=151-48*night
 scene.background.copy(scene.fog.color);setFocus(car)
 this.lenses.drivingLights.color.set(0xffefd7).multiplyScalar(.84+on*4)
 this.lenses.rearLights.color.set(0xff180a).multiplyScalar(.78+on*1.4)
 this.head.intensity=174*on;this.tail.intensity=brake?4.7:1.55*on;this.tower.material.opacity=.31+on*.65
 for(let g of this.headGlow)g.material.opacity=.018+.66*on
 const lighting=color(0x274756).lerp(color(0xffbd66),on).multiplyScalar(1+on*.82)
 for(let pane of windows)pane.material.color.copy(lighting)
 const tower=beacons.reduce((a,b)=>a.distanceToSquared(follow)<=b.distanceToSquared(follow)?a:b)
 const tall=tower!==beacons[0],radius=tall?41:18
 this.beacon.position.copy(tower)
 this.beacon.distance=tall?63:40
 this.beacon.intensity=(tall?491:172)*on
 this.beacon.target.position.set(tower.x+cos(t*.716)*radius,0,tower.z+sin(t*.716)*radius)
 let bulbColor=color(0xffcd6b).lerp(color(0xffefad),on)
 for(let l of lights){
 l.halo.material.opacity=.03+.89*on;l.bulb.material.color.copy(bulbColor).multiplyScalar(1+on*3);l.pool.material.opacity=on*.243
 l.dist=l.pos.distanceToSquared(follow)
 }
 lights.sort((a,b)=>a.dist-b.dist)
 for(let i=0;i<this.local.length;i++){
 let b=this.local[i],l=lights[i];b.position.copy(l.pos);b.intensity=(1-smooth(l.dist,144,370))*on*26.7
 }
 }
}
// Read interpolated wheel transforms only after the stock motor has drawn
// its suspension. Contact patches never take part in tyre ray casts.
export function contactShadows({car,shade,wheels,extras},road){
 for(const [i,w] of wheels.entries()){
  const patch=extras.footprints[i]
  const c=patch.position.copy(w.position).applyQuaternion(car.quaternion).add(car.position)
  const base=roadHeight(c.x,c.z)
  patch.material.opacity=.93*(1-smooth(c.y-base,.65,1.2))
  patch.visible=base>WATER&&patch.material.opacity>.01
  if(patch.visible){
   c.y=base+(road?.076:.034)
   patch.quaternion.copy(shade.quaternion)
  }
 }
}
export function effects(car,shaderWater=false){
 const pool=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),210)
 scene.add(pool);pool.frustumCulled=false;pool.count=0;pool.setColorAt(0,color(cream))
 let a=[],o=new T.Object3D(),col=new T.Color(),ripples=[],marks=[],last=[null,null],when=0,stir=0
 // Simple rings are only needed by the software renderer.
 const ring=shaderWater?null:new T.RingGeometry(.947,1,42)
 function ripple(x,z){
 if(!ring)return
 let obj=ripples.find(v=>!v.visible)
 if(!obj){
 if(ripples.length>=32)return
 obj=mesh(scene,ring,new T.MeshBasicMaterial({color:0xf2ffff,transparent:true,opacity:.7,depthWrite:false,side:T.DoubleSide}))
 obj.rotation.x=-PI/2;obj.castShadow=obj.receiveShadow=false;obj.renderOrder=3;ripples.push(obj)
 }
 obj.position.set(x,WATER+.11,z);obj.visible=true;obj.life=1
 }
 function puff(x,y,z,c,kind,force=1){
 if(a.length>=208)return
 const s=kind==='dust'?rand(.079,.193):rand(.033,.098)
 a.push({x,y,z,dx:rand(-2,2)*force,dy:rand(1.2,3.8)*force,dz:rand(-2,2)*force,s,c,kind,life:1,span:kind==='foam'?.49:rand(.46,.79)})
 }
 function splash(p,v){
 for(let j=0;j<34;j++)puff(p.x+rand(-1,1),WATER+.06,p.z+rand(-1,1),pick([0xefffff,0x93f4fa,0xbfffea]),'foam',1+min(1,abs(v.y)*.12))
 ripple(p.x,p.z)
 }
 let tails=[-1,1].map(s=>{
 let base=group(car,-2-extension,.11,s*.72)
 let m=mesh(base,new T.CylinderGeometry(.075,.011,1,8),basic(0xffb37f),-.5,0,0)
 m.rotation.z=-PI/2;glow(base,-.15,0,0,1.36,0xff1837);return base
 })
 let winds=Array.from({length:4},(_,j)=>{
 let g=new T.BufferGeometry(),a=new T.BufferAttribute(new Float32Array(24*3),3)
 g.setAttribute('position',a)
 let obj=new T.Line(g,new T.LineBasicMaterial({transparent:true,opacity:.43,depthWrite:false,color:0xfff9d6}))
 obj.frustumCulled=false;scene.add(obj);return {a,obj,age:-j*2.38,x:0,z:0}
 })
 function update(m,dt,t,hits,state){
 let p=car.position,speed=abs(m.speed),trail=m.ground&&(speed>1.3||m.silt>.26&&m.sliding>.24),sliding=state.brake||abs(m.slip)>2.35
 wake.step(p,t,speed,m.water)
 for(let q of winds){
 q.age+=dt
 if(q.age>1.92){q.age=-rand(4.1,10.2);q.obj.visible=false;continue}
 if(q.age<0){q.obj.visible=false;continue}
 if(!q.obj.visible||q.x===0){q.x=p.x+rand(-14,6);q.z=p.z+rand(-10,10);q.obj.visible=true}
 let v=q.age/1.92
 for(let j=0;j<24;j++){
 let f=v*10-j*.175*sin(v*PI),x=q.x+f,z=q.z+f*.42+.52*sin(f*.861)
 let y=max(WATER,height(x,z))+1.126+.21*sin(f*.84)
 q.a.setXYZ(j,x,y,z)
 }
 q.a.needsUpdate=true;q.obj.material.opacity=sin(v*PI)*.57
 }
 for(let q of tails){q.visible=state.boost&&state.gas>0&&speed>4;q.scale.x=.54+speed*.058+.18*sin(42*t)}
 if(trail){
 for(let s of [-1,1]){
 let r=V(-axle,-.68,s*1.092).applyQuaternion(car.quaternion).add(p),i=s<0?0:1
 const kind=m.contacts.find(c=>c.i===i*2)?.kind
 const slush=kind==='slush',wet=slush||kind==='mud'
 r.y=roadHeight(r.x,r.z)+.065
 if(m.water&&t>stir){
 ripple(r.x,r.z)
 const sideways=V(0,0,s).applyQuaternion(car.quaternion)
 const amount=clamp(speed/10,.18,1)
 for(let j=0;j<4+amount*6&&a.length<208;j++){
  puff(r.x,WATER+.127,r.z,0xc3fffc,'foam')
  const droplet=a[a.length-1],scatter=amount*rand(1.3,4)
  droplet.dx+=sideways.x*scatter
  droplet.dz+=sideways.z*scatter
  droplet.dy*=.69+amount*.53
  droplet.s*=.39+amount*.38
 }
 if(s===1)stir=t+.09
 }else if(!m.water&&t>when&&(!m.road||sliding)){
 if(wet||kind==='gravel'||kind==='rocks'){
 const f=V(1,0,0).applyQuaternion(car.quaternion)
 const scatter=wet?(slush?[0xcbac83,0x8e7155,0xa48a71]:[0x5a321f,0x763a24,0x9a5634]):[0x776259,0xa08069,0xb69168]
 for(let j=0;j<(wet?5:1)&&a.length<208;j++){
 puff(r.x,r.y,r.z,pick(scatter),'clay',wet?1.38:.74)
 const b=a[a.length-1],yaw=rand(.72,2.4)*s
 const fling=m.speed+(slush?m.sliding*state.gas*9:0)
 b.dx+=-f.x*fling*.38-f.z*yaw;b.dz+=-f.z*fling*.38+f.x*yaw
 if(wet)b.s*=1.33
 }
 }
 if(!wet)puff(r.x,r.y,r.z,hits?pick([0xb4e356,0x73ad28,0xffd865]):m.road?0xadb5bc:0xfad091,hits?'grass':'dust')
 if(s===1)when=t+.03
 }
 if(!m.water&&!onBridge(r.x,r.z,.12)&&(sliding||speed>10||kind||m.dirt>.2)){
 let prev=last[i],len=prev?r.distanceTo(prev):0
 if(len>.255&&len<2){
 let q=marks.find(q=>!q.visible)
 if(!q){
 if(marks.length>=138)q=marks.shift()
 else {q=mesh(scene,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x39251a,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));q.castShadow=q.receiveShadow=false}
 marks.push(q)
 }
 q.position.lerpVectors(prev,r,.5)
 const dx=(r.x-prev.x)/len,dz=(r.z-prev.z)/len
 const vertices=q.geometry.attributes.position
 const width=wet?.246:.178
 for(let k=0;k<4;k++){
 const u=(k%2?1:-1)*(.5*len+.018),v=(k<2?1:-1)*width
 const x=dx*u-dz*v,z=dz*u+dx*v
 vertices.setXYZ(k,x,roadHeight(x+q.position.x,z+q.position.z)-q.position.y+(m.road?.075:.03),z)
 }
 vertices.needsUpdate=true;q.material.side=T.DoubleSide
 q.visible=true;q.life=1;q.density=wet?.54:sliding?.41:m.dirt>.2?.33:.167
 q.fade=wet?.071:.2
 }
 if(!prev||len>.255)last[i]=r
 }else last[i]=null
 }
 }else last=[null,null]
 for(let q of marks)if(q.visible){q.life-=dt*q.fade;q.visible=q.life>0;q.material.opacity=q.density*q.life}
 for(let q of ripples)if(q.visible){q.life-=dt*.91;q.visible=q.life>0;q.material.opacity=.6*q.life;q.scale.setScalar(.14+2.65*(1-q.life));q.position.y=tide(q.position.x,q.position.z,t)+.064}
 let count=0
 for(let v of a){
 v.life-=dt/v.span;if(v.life<0)continue
 v.x+=v.dx*dt;v.y+=v.dy*dt;v.z+=v.dz*dt;v.dy-=dt*(v.kind==='dust'?4.4:12.9)
 if(v.kind==='clay'&&v.dy<0&&v.y<height(v.x,v.z)){v.life=0;continue}
 let s=v.s*v.life*(v.kind==='dust'?1.89-v.life:1)
 o.position.set(v.x,v.y,v.z);o.scale.set(s,v.kind==='grass'?s*.31:s,s);o.rotation.set(v.life*6.4,v.x,v.z);o.updateMatrix()
 pool.setMatrixAt(count,o.matrix);pool.setColorAt(count,col.setHex(v.c));count++
 }
 pool.count=count;pool.instanceMatrix.needsUpdate=true;pool.instanceColor.needsUpdate=true
 a=a.filter(v=>v.life>0)
 }
 return {update,splash,clear:()=>{wake.clear();stir=when=0;a=[];last=[null,null];[...marks,...ripples].forEach(q=>q.visible=false)}}
}
