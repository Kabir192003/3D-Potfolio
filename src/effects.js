import {overlay} from './overlay.js'
import {wake} from './waves.js'
import {size} from './motor.js'
import {Haze,dusty} from './haze.js'
import * as T from 'three'
import {metroShore} from './metromap.js'
import {V,PI,TAU,rand,cos,sin,pick,abs,max,min,height,clamp,smooth,tide,WATER,visibleHeight,groundBelow,onBridge} from './land.js'
import {studio} from './materials.js'
import {scene,mesh,group,lights,windows,beacons,glow,basic,cream} from './art.js'
import {air,skyState} from './sky.js'
import {setFocus} from './nature.js'
// The key light looks up both shadow maps. The wide one is the second in the list.
T.ShaderChunk.shadowmap_pars_fragment+=`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
 float wideShade(){
  vec3 c=vDirectionalShadowCoord[1].xyz;c.z+=directionalLightShadows[1].shadowBias;
  vec2 edge=min(c.xy,1.-c.xy);if(min(edge.x,edge.y)<0.||c.z>1.)return 1.;
  vec2 s=directionalLightShadows[1].shadowMapSize,t=c.xy*s-.5,f=fract(t),uv=(floor(t)+.5)/s,o=1./s;
  float a=mix(texture2DCompare(directionalShadowMap[1],uv,c.z),texture2DCompare(directionalShadowMap[1],uv+vec2(o.x,0.),c.z),f.x);
  float b=mix(texture2DCompare(directionalShadowMap[1],uv+vec2(0.,o.y),c.z),texture2DCompare(directionalShadowMap[1],uv+o,c.z),f.x);
  return mix(1.,mix(a,b,f.y),smoothstep(0.,.03,min(edge.x,edge.y)));
 }
#endif
`
T.ShaderChunk.lights_fragment_begin=T.ShaderChunk.lights_fragment_begin.replace(/(#if \( NUM_DIR_LIGHTS > 0 \)[\s\S]*?)(RE_Direct\()/,`$1#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && ( UNROLLED_LOOP_INDEX < 1 )
  if(receiveShadow)directLight.color*=wideShade();
  #endif
  $2`)
// Every pixel used to work through every lamp there is. A lamp that is off, out of reach or behind the surface adds
// nothing, so its shadow, its pattern and its shine are left out. The picture stays the same to the last bit.
T.ShaderChunk.lights_fragment_begin=T.ShaderChunk.lights_fragment_begin
 .replace('if(receiveShadow)directLight.color*=wideShade();','if(directLight.visible&&receiveShadow)directLight.color*=wideShade();')
 .replace('getDirectionalLightInfo( directionalLight, directLight );',m=>m+`
  directLight.visible=max(directLight.color.r,max(directLight.color.g,directLight.color.b))>0.;
  #if defined( LAMBERT ) && !defined( THIN_LEAF ) || defined( STANDARD ) && !defined( USE_CLEARCOAT ) && !defined( USE_SHEEN )
  if(dot(geometryNormal,directLight.direction)<=0.){directLight.visible=false;directLight.color=vec3(0.);}
  #endif`)
 .replace(/spotColor = texture2D\( spotLightMap\[ SPOT_LIGHT_MAP_INDEX \], spotLightCoord\.xy \);/,'spotColor = directLight.visible ? texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy ) : vec4( 0. );')
 .replace(/RE_Direct\( directLight,/g,'if(max(directLight.color.r,max(directLight.color.g,directLight.color.b))>0.)RE_Direct( directLight,')
const color=c=>new T.Color(c)
// A projected dipped beam in the headlight projector's coordinate system.
function beamPattern(){
 const n=128,data=new Uint8Array(n*n*4)
 for(let i=0;i<n*n;i++){
  const x=Math.abs((i%n+.5)/n-.5),y=(Math.floor(i/n)+.5)/n-.5
  // Cut off above the horizon, with a bright core and a wide soft shoulder.
  const edge=1-smooth(y,.043,.125)
  const core=Math.exp(-x*x*32-y*y*86)
  const spill=Math.exp(-x*x*7-y*y*15)
  const power=Math.round(255*edge*(.57*core+.43*spill))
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
 // A second map covers the wide view: towers, houses and tree crowns out to 170 m,
 // or a whole city. It moves in steps and only then is it drawn again.
 const far=this.far=new T.DirectionalLight(0xffffff,0);far.castShadow=true
 far.shadow.mapSize.set(2048,2048);far.shadow.autoUpdate=false
 Object.assign(far.shadow.camera,{near:1,far:900});far.shadow.bias=-.0011;far.shadow.normalBias=.35
 this.farDir=V();this.farHalf=0;this.farDue=false
 scene.add(sun,sun.target,far,far.target,this.sky,this.fill)
 this.local=Array.from({length:3},()=>{let b=new T.PointLight(0xffd7a0,0,19,1.68);scene.add(b);return b})
 this.beam='normal'
 const pattern=beamPattern()
 this.projectors=[-1,1].map(side=>{
  const head=new T.SpotLight(0xfff1de,0,38,.51,.73,1.43)
  head.map=pattern
  const tail=new T.PointLight(0xff1d06,0,2.65,1.68)
  return {side,head,tail}
 })
 this.wear(rig)
 const b=this.beacon=new T.SpotLight(0xffe8a9,0,40,.248,.91,1.18)
 b.position.set(-11.15,4.92,-4.249);scene.add(b,b.target)
 this.tower=glow(scene,-11.15,4.91,-3.56,4.61,0xffb64a)
 this.mode='auto'
 }
 // Lamps, targets and lenses share the sprung body's frame. Their pitch
 // follows braking and the grade, even when the chase camera looks sideways.
 wear({body,extras,layout:{head:h,tail:q}}){
 this.lenses=extras
 for(const {side,head,tail} of this.projectors){
  head.position.set(h[0],h[1],side*h[2])
  head.target.position.set(h[0]+16,h[1]-2.034,side*h[2]*2)
  tail.position.set(q[0],q[1],side*q[2])
  body.add(head,head.target,tail)
 }
 this.drop=h[1]
 }
 // Studio light for the home screen: soft panels in the paint, and one gentle lamp borrowed from the lighthouse.
 flatter(car,eye,across){
 const b=this.beacon,away=V(eye.x-car.x,0,eye.z-car.z).normalize()
 b.position.set(car.x+away.x*5.2-away.z*4.4,car.y+4.6,car.z+away.z*5.2+away.x*4.4);b.target.position.set(car.x,car.y-.1,car.z);b.distance=17;b.angle=.62;b.color.set(0xfff6ec);b.intensity=75-22*this.moon
 studio.value.set(across.x,across.z,.9+2.8*Math.max(this.moon,this.dusk*.6))
 for(const {head} of this.projectors)head.intensity*=.55
 }
 // Lamps turned low indoors.
 indoors(){
 for(const {head,tail} of this.projectors){head.intensity=2.4;tail.intensity=.25}
 this.lenses.mud.material.opacity=0
 }
 step(t,follow,brake,car){
 const {dir,warm,night,altitude}=skyState(t,this.mode)
 this.moon=night;this.dusk=warm
 const on=smooth(night+warm*.54,.21,.76)
 const sun=this.sun
 // Stabilize the shadow projection on a texel grid while driving.
 const right=V(dir.z,0,-dir.x).normalize(),up=V().crossVectors(dir,right)
 const anchor=sun.target.position.copy(follow),size=64/sun.shadow.mapSize.x
 // Counted from a fixed point close by: from far away, the slightest turn of the sun would shift the whole grid.
 const base=V(Math.round(follow.x/64)*64,0,Math.round(follow.z/64)*64)
 for(const axis of [right,up]){
  const v=anchor.dot(axis)-base.dot(axis)
  anchor.addScaledVector(axis,Math.round(v/size)*size-v)
 }
 sun.position.copy(anchor).addScaledVector(dir,72)
 const town=metroShore(follow.x,follow.z)>-120,half=town?345:215,far=this.far,grid=60
 const cx=Math.round(follow.x/grid)*grid,cz=Math.round(follow.z/grid)*grid
 if(half!==this.farHalf||cx!==far.target.position.x||cz!==far.target.position.z||this.farDir.dot(dir)<.99998){
  this.farHalf=half;this.farDir.copy(dir)
  far.target.position.set(cx,town?20:follow.y,cz);far.position.copy(far.target.position).addScaledVector(dir,450)
  Object.assign(far.shadow.camera,{left:-half,right:half,top:half,bottom:-half});far.shadow.camera.updateProjectionMatrix()
  far.shadow.needsUpdate=true;this.farDue=true
 }
 sun.intensity=5.35*smooth(altitude,-.04,.29)+night*.68
 sun.color.copy(air.radiance.value)
 this.sky.color.set(0xb4d3ff).lerp(color(0xffddbe),warm*.42).lerp(color(0x739bd8),night)
 this.sky.groundColor.set(0xc79b77).lerp(color(0x464568),night)
 this.sky.intensity=1.40-.18*warm-.60*night
 air.sunPower.value=sun.intensity;air.skyPower.value=this.sky.intensity
 this.fill.color.set(0xffe6c6).lerp(color(0xffc798),warm).lerp(color(0x99aaff),night)
 this.fill.intensity=.26-.10*night
 this.fill.position.set(6,4,9)
 scene.fog.color.copy(air.mist.value)
 scene.background.copy(scene.fog.color);setFocus(car)
 // Only the daytime lamps, dipped beams that come on with the dark, or full beams at any hour.
 const high=this.beam==='high',power=this.beam==='drl'?0:high?Math.max(.8,on):on
 this.lenses.drivingLights.color.set(0xfff2de).multiplyScalar(2.7+on*1.1)
 this.lenses.beamLights?.color.set(0xfff4e4).multiplyScalar(power>.06?3+(high?3:1.6)*power:.32)
 for(const o of this.lenses.beam||[])o.visible=power>.06
 this.lenses.rearLights.color.set(0xff1606).multiplyScalar(.91+on*1.19+(brake?1.7:0))
 for(const {head,tail} of this.projectors){
  head.intensity=power*(high?210:91)
  head.distance=high?95:37
  head.target.position.y=this.drop-(high?.75:2.034)
  tail.intensity=brake?.75:.32*on
 }
 this.tower.material.opacity=.31+on*.65
 const lighting=color(0x274756).lerp(color(0xffbd66),on).multiplyScalar(1+on*.82)
 for(let pane of windows)pane.material.color.copy(lighting)
 const tower=beacons.reduce((a,b)=>a.distanceToSquared(follow)<=b.distanceToSquared(follow)?a:b)
 this.beacon.angle=.248;this.beacon.color.set(0xffe8a9)
 const tall=tower!==beacons[0],radius=tall?41:18
 this.beacon.position.copy(tower)
 this.beacon.distance=tall?63:40
 this.beacon.intensity=(tall?491:172)*on
 this.beacon.target.position.set(tower.x+cos(t*.716)*radius,0,tower.z+sin(t*.716)*radius)
 // Street lamps share three materials. Only those within reach hang in the scene.
 if(!this.lamps||this.lampsAt.distanceToSquared(follow)>36){
  this.lampsAt=follow.clone();this.lamps=[]
  for(const l of lights){
   const near=l.pos.distanceToSquared(follow)<190*190;if(near)this.lamps.push(l)
   if(near===l.lit)continue
   if(l.lit===undefined)for(const k of ['halo','bulb','pool']){l[k].material=lights[0][k].material;l[k].updateMatrix();l[k].matrixAutoUpdate=false}
   l.lit=near;for(const k of ['halo','bulb','pool'])if(near)scene.add(l[k]);else l[k].removeFromParent()
  }
 }
 const lamp=lights[0]
 lamp.halo.material.opacity=.42*on;lamp.bulb.material.color.set(0x8d8c86).lerp(color(0xffeccb),on).multiplyScalar(1+on*3.4);lamp.pool.material.opacity=on*.223
 for(const l of this.lamps)l.dist=l.pos.distanceToSquared(follow)
 this.lamps.sort((a,b)=>a.dist-b.dist)
 for(let i=0;i<this.local.length;i++){
 let b=this.local[i],l=this.lamps[i];if(l)b.position.copy(l.pos);b.intensity=l?(1-smooth(l.dist,500,1700))*on*88:0
 }
 }
}
// Read interpolated wheel transforms only after the stock motor has drawn
// its suspension. Contact patches never take part in tyre ray casts.
export function contactShadows({car,shade,wheels,extras,layout}){
 for(const [i,w] of wheels.entries()){
  const patch=extras.footprints[i]
  const c=patch.position.set(w.position.x*layout.size,w.position.y*layout.size+layout.seat,w.position.z*layout.gauge).applyQuaternion(car.quaternion).add(car.position)
  const base=groundBelow(c.x,c.z,c.y)
  patch.material.opacity=.93*(1-smooth(c.y-base,.65,1.2))
  patch.visible=base>WATER&&patch.material.opacity>.01
  if(patch.visible){
   c.y=base+.014
   patch.quaternion.copy(shade.quaternion)
  }
 }
}
const speedOf=m=>abs(m.speed)
export function effects(car,shaderWater=false){
 const pool=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),210)
 scene.add(pool);pool.frustumCulled=false;pool.count=0;pool.setColorAt(0,color(cream))
 const haze=new Haze()
 let a=[],o=new T.Object3D(),col=new T.Color(),ripples=[],marks=[],last=[null,null],when=0,stir=0
 // One tyre mark waits out of sight from the start, so that its surface is prepared behind the loading screen.
 const mark=()=>{const q=mesh(scene,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x39251a,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));overlay(q.material);q.castShadow=q.receiveShadow=q.visible=false;return q}
 marks.push(mark())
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
 let piped=true
 let tails=[-1,1].map(s=>{
 let base=group(car)
 let m=mesh(base,new T.CylinderGeometry(.075,.011,1,8),basic(0xffb37f),-.5,0,0)
 m.rotation.z=-PI/2;glow(base,-.15,0,0,1.36,0xff1837);return base
 })
 let winds=Array.from({length:4},(_,j)=>{
 let g=new T.BufferGeometry(),a=new T.BufferAttribute(new Float32Array(24*3),3)
 g.setAttribute('position',a)
 let obj=new T.Line(g,new T.LineBasicMaterial({transparent:true,opacity:.43,depthWrite:false,color:0xfff9d6}))
 obj.frustumCulled=false;scene.add(obj);return {a,obj,age:-j*2.38,x:0,z:0}
 })
 function update(m,dt,t,hits,state,camera){
 const paved=m.surface==='asphalt',smoking=m.ground&&m.skid>1.45&&(speedOf(m)>1.5||m.sliding>.1)
 let p=car.position,speed=abs(m.speed),trail=m.ground&&(speed>1.3||m.burnt>.15||m.silt>.26&&m.sliding>.24),sliding=state.brake&&speed>1||abs(m.slip)>2.35||m.skid>1.45
 wake.step(p,t,speed,m.water)
 for(let q of winds){
 q.age+=dt
 if(q.age>1.92){q.age=-rand(4.1,10.2);q.obj.visible=false;continue}
 // Streaks of wind belong over open country, not between the houses.
 if(q.age<0||p.z>1000){q.obj.visible=false;continue}
 if(!q.obj.visible||q.x===0){q.x=p.x+rand(-14,6);q.z=p.z+rand(-10,10);q.obj.visible=true}
 let v=q.age/1.92
 for(let j=0;j<24;j++){
 let f=v*10-j*.175*sin(v*PI),x=q.x+f,z=q.z+f*.42+.52*sin(f*.861)
 let y=max(WATER,height(x,z))+1.126+.21*sin(f*.84)
 q.a.setXYZ(j,x,y,z)
 }
 q.a.needsUpdate=true;q.obj.material.opacity=sin(v*PI)*.57
 }
 // In sport mode a flame flickers from the exhaust on each upshift.
 for(let q of tails){q.visible=piped&&state.boost&&state.gas>.6&&m.drive.shifting>0;q.scale.x=.54+speed*.058+.18*sin(42*t)}
 if(trail){
 for(let s of [-1,1]){
 let r=V(-m.spec.base/2,-.68,s*m.spec.track/2).applyQuaternion(car.quaternion).add(p),i=s<0?0:1
 const kind=m.contacts.find(c=>c.i===i*2)?.kind
 const slush=kind==='slush',wet=slush||kind==='mud'
 r.y=groundBelow(r.x,r.z,r.y)+.065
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
 }else if(!m.water&&t>when){
 if(wet||!paved&&(kind==='gravel'||kind==='rocks')&&speed>3&&Math.random()<.4){
 const f=V(1,0,0).applyQuaternion(car.quaternion)
 const scatter=wet?(slush?[0xcbac83,0x8e7155,0xa48a71]:[0x5a321f,0x763a24,0x9a5634]):[0x776259,0xa08069,0xb69168]
 for(let j=0;j<(wet?5:1)&&a.length<208;j++){
 puff(r.x,r.y,r.z,pick(scatter),'clay',wet?1.38:.74)
 const b=a[a.length-1];b.s*=wet?.6:.42
 const yaw=rand(.72,2.4)*s
 const fling=m.speed+(slush?m.sliding*state.gas*9:0)
 b.dx+=-f.x*fling*.38-f.z*yaw;b.dz+=-f.z*fling*.38+f.x*yaw
 if(wet)b.s*=1.33
 }
 }
 if(hits&&!wet&&Math.random()<.5){puff(r.x,r.y,r.z,pick([0xb4e356,0x73ad28,0xffd865]),'grass');a[a.length-1].s*=.6}
 // Sliding rubber smokes on tarmac. Loose ground is thrown up as dust, more with speed.
 const push=V(1,0,0).applyQuaternion(car.quaternion)
 if(paved){
  // Enough puffs to close the gaps between two frames at any speed.
  const v=m.body.linvel(),gap=min(.07,t-when+.03),n=smoking?Math.ceil(clamp(speed*gap/.42,1,4)):0
  // Tyres that spin on the spot throw their smoke out behind and to the side in ragged wisps that stay see-through.
  if(m.burnt>.15){
   for(let k=0;k<2;k++){const back=rand(.4,3.6),out=s*rand(-.6,1.9),thick=Math.random();haze.add(r.x+rand(-.3,.3),r.y+.08,r.z+rand(-.3,.3),{color:pick([0xe2e4e8,0xcfd2d8,0xb9bdc4]),size:rand(.35,.9),grow:rand(1.3,3),rise:rand(.35,1.3),life:rand(1.1,2.7),density:(.06+.26*thick*thick)*clamp(m.burnt/1.2,.3,1),vx:-push.x*back-push.z*out,vz:-push.z*back+push.x*out})}
  }else for(let k=0;k<n;k++)haze.add(r.x-v.x*gap*k/n,r.y+.05,r.z-v.z*gap*k/n,{color:0xe6e8ec,size:.75,grow:2.4,rise:.7,life:1.8,density:clamp((m.skid-1.2)*.12,.05,.24),vx:push.x*m.speed*.22,vz:push.z*m.speed*.22})
 }
 else if(!wet){
  const [tone,thick]=dusty[kind||m.surface]||dusty.dirt,amount=clamp((speed-3)/16,0,1)+(sliding?.35:0)+m.sliding*.5
  if(amount>.03&&Math.random()<.35+amount)haze.add(r.x,r.y+.05,r.z,{color:tone,size:.5+.3*amount,grow:1.5+1.6*amount,rise:.45+.7*amount,life:1.1+1.1*min(1,amount),density:thick*min(1.15,amount),vx:push.x*m.speed*.22,vz:push.z*m.speed*.22})
 }
 if(s===1)when=t+.03
 }
 if(!m.water&&!onBridge(r.x,r.z,.12)&&(sliding||!paved||m.dirt>.2)){
 let prev=last[i],len=prev?r.distanceTo(prev):0
 if(len>.255&&len<2){
 let q=marks.find(q=>!q.visible)
 if(!q){
 if(marks.length>=138)q=marks.shift()
 else q=mark()
 marks.push(q)
 }
 q.position.lerpVectors(prev,r,.5)
 const dx=(r.x-prev.x)/len,dz=(r.z-prev.z)/len
 const vertices=q.geometry.attributes.position
 const width=wet?.246:.178
 for(let k=0;k<4;k++){
 const u=(k%2?1:-1)*(.5*len+.018),v=(k<2?1:-1)*width
 const x=dx*u-dz*v,z=dz*u+dx*v
 vertices.setXYZ(k,x,groundBelow(x+q.position.x,z+q.position.z,p.y)-q.position.y+(paved?.075:.03),z)
 }
 vertices.needsUpdate=true
 q.visible=true;q.life=1;q.density=wet?.54:sliding?paved?.5:.41:m.dirt>.2?.33:.167;q.material.color.setHex(paved&&m.dirt<.2?0x101014:0x39251a)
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
 if(camera)haze.update(dt,camera)
 pool.count=count;pool.instanceMatrix.needsUpdate=true;pool.instanceColor.needsUpdate=true
 a=a.filter(v=>v.life>0)
 }
 // Move the exhausts to the current body.
 const wear=({layout:{pipes,flame},extras})=>(piped=pipes.length>0,extras.flames=tails).forEach((q,i)=>{if(piped)q.position.set(...pipes[i]);q.scale.setScalar(flame)})
 return {update,splash,wear,clear:()=>{wake.clear();haze.clear();stir=when=0;a=[];last=[null,null];[...marks,...ripples].forEach(q=>q.visible=false)}}
}
