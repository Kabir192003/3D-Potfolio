// Every car that is not the player's: rivals, traffic and parked cars. Each model is one merged mesh for
// close by and a lighter one for further away, drawn as instances that share one material.
import * as T from 'three'
import {overlay} from './overlay.js'
import {scene} from './art.js'
import {everyday,stuff} from './materials.js'
import {fitWheels,unpack} from './bodies.js'
import {cars} from './cars.js'
import {sight} from './detail.js'
import {units,parted,slender} from './lamps.js'
import {Plates} from './plates.js'
import {groundBelow} from './land.js'

const REST=.8,CLOSE=78,REACH=430,{hypot,max,min,PI}=Math
// Colours that these cars are really sold in: whites, blacks and greys first, as on any road.
const white=0xdfe0dd,pearl=0xe9e6dd,black=0x0a0b0d,silver=0x9a9fa3,grey=0x4a4f54,blue=0x15305c,red=0x7e1015,bronze=0x5b4a36,green=0x26352b,sand=0xa8997c
const common=[white,pearl,black,black,silver,grey,grey]
// What drives around: length, width and height, how common it is and where.
export const kinds=[
 {id:'hondae',L:3.9,W:1.75,H:1.51,city:1.7,country:1,colours:[...common,blue,0xb7a51c]},
 {id:'fortuner',L:4.8,W:1.86,H:1.84,city:1.5,country:1.6,colours:[...common,bronze,white]},
 {id:'everest',L:4.94,W:1.92,H:1.85,city:1.4,country:1.5,colours:[...common,blue,bronze]},
 {id:'ranger',L:5.37,W:1.92,H:1.88,city:.7,country:1.7,colours:[...common,blue,red,0xb5500f]},
 {id:'hilux',L:5.33,W:1.86,H:1.82,city:.6,country:1.7,colours:[...common,white,red,sand]},
 {id:'g63',L:4.87,W:1.98,H:1.97,city:.5,country:.35,colours:[black,black,grey,silver,white,green]},
 {id:'gls',L:5.21,W:1.96,H:1.82,city:.6,country:.5,colours:[black,black,white,pearl,silver,grey,blue]},
 {id:'s65',L:5.29,W:1.91,H:1.49,city:.7,country:.45,colours:[black,black,black,silver,grey,white,blue]},
 {id:'defender',L:5.02,W:2,H:1.97,city:.9,country:1.2,colours:[...common,green,sand,bronze]},
 {id:'wrangler',L:4.79,W:1.89,H:1.84,city:.7,country:1.2,colours:[black,grey,white,sand,red,green,0xb5500f]},
 {id:'m4',L:4.8,W:1.89,H:1.4,city:.9,country:.8,colours:[black,grey,white,blue,red,0xb9c21c]},
 {id:'csl',L:4.8,W:1.92,H:1.39,city:.5,country:.5,colours:[grey,white,black,grey]},
 {id:'rs7',L:5.01,W:1.95,H:1.42,city:.9,country:.7,colours:[black,grey,grey,white,red,blue,green]},
 {id:'gt3rs',L:4.57,W:1.9,H:1.32,city:.45,country:.5,colours:[white,grey,0x5a8f3c,0x9fc2d6,black,red]},
 {id:'mclaren',L:4.6,W:1.93,H:1.16,city:.35,country:.35,colours:[0xe0530a,grey,black,0x2f6fb5,white]},
 {id:'sp3',L:4.69,W:2.05,H:1.14,city:.3,country:.3,colours:[0x9c0d10,0x9c0d10,black,0xc9a514,silver]}
]
export const kindOf=new Map(kinds.map(k=>[k.id,k]))

// What each part of a converted body is made of: [colour, metalness, roughness, kind, lamp strength, owner's paint].
const finish=(name,look)=>({
 paint:[0xffffff,.22,.42,stuff.paint,0,1],roof:[look.roof??0xffffff,.22,.42,stuff.paint,0,look.roof===undefined?1:0],gloss:[0x0b0c0e,.22,.42,stuff.paint],
 chrome:[look.chrome??0xa6aaad,.86,.15,stuff.metal],satin:[look.satin??0x3c3f43,.86,.42,stuff.metal],glass:[look.glass??0x0a1013,0,.06,stuff.glass],
 matte:[null,0,.78,stuff.plain],grille:[0x141517,.35,.5,stuff.plain],taillens:[0x7c0508,0,.1,stuff.tail,.22],lamp:[0xc9ced2,0,.12,stuff.head,1],
 carbon:[0x1b1d20,.22,.42,stuff.paint],red:[0x8a0a08,0,.14,stuff.tail,1],amber:[0xc4560a,0,.2,stuff.amber,1],whip:[0x17181a,0,.6,stuff.plain],
 turn:[0xd4d8da,.86,.1,stuff.turn],lampTurn:[0xc9ced2,0,.12,stuff.headTurn,1],redTurn:[0x8a0a08,0,.14,stuff.tailTurn,1],
 'wheel.tyre':[0x101113,0,.9,stuff.plain],'wheel.rim':[look.rim??0xb9bdc1,.74,.42,stuff.paint],'wheel.dark':[0x1b1c1e,.86,.58,stuff.metal],
 'wheel.bright':[0xd4d8da,.86,.12,stuff.metal],'wheel.disc':[0x7d8084,.86,.36,stuff.metal],'wheel.caliper':[look.caliper??0xb01218,.3,.4,stuff.paint]
})[name]
const hue=new T.Color()
// Joins parts into one mesh. at: where to put copies of it, each as [x, y, z, mirrored].
function join(list,look){
 let v=0,t=0;for(const {geo,at} of list){v+=geo.attributes.position.count*at.length;t+=geo.index.count*at.length}
 const pos=new Float32Array(v*3),nor=new Int8Array(v*4),tone=new Uint8Array(v*4),trim=new Uint8Array(v*4),fine=new Int8Array(v*4),ix=new (v>65535?Uint32Array:Uint16Array)(t);let n=0,k=0
 const top=k=>k===stuff.tail||k===stuff.tailTurn
 for(const {name,geo,at} of list){
  const [c,metal,rough,kind,lamp=0,own=0]=finish(name,look),p=geo.attributes.position,q=geo.attributes.normal,col=c===null&&geo.attributes.color;hue.set(c??0x1a1b1d)
  if(top(kind)&&!geo.attributes.thin)slender(geo);const thin=top(kind)&&geo.attributes.thin?.array
  for(const [x,y,z,flip] of at){
   const s=flip?-1:1
   if(thin)fine.set(thin,n*4)
   for(let i=0;i<p.count;i++){
    const j=n+i;pos[j*3]=p.getX(i)+x;pos[j*3+1]=p.getY(i)+y;pos[j*3+2]=p.getZ(i)*s+z
    nor[j*4]=q.getX(i)*127;nor[j*4+1]=q.getY(i)*127;nor[j*4+2]=q.getZ(i)*127*s
    tone[j*4]=255*Math.sqrt(col?col.getX(i):hue.r);tone[j*4+1]=255*Math.sqrt(col?col.getY(i):hue.g);tone[j*4+2]=255*Math.sqrt(col?col.getZ(i):hue.b);tone[j*4+3]=255*own
    trim[j*4]=255*metal;trim[j*4+1]=255*rough;trim[j*4+2]=255*kind/16;trim[j*4+3]=255*lamp
   }
   // A mirrored copy runs the other way round.
   const a=geo.index.array;for(let i=0;i<a.length;i+=3){ix[k++]=n+a[i];ix[k++]=n+a[i+(flip?2:1)];ix[k++]=n+a[i+(flip?1:2)]}
   n+=p.count
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,4,true));g.setAttribute('tone',new T.BufferAttribute(tone,4,true));g.setAttribute('trim',new T.BufferAttribute(trim,4,true));g.setAttribute('thin',new T.BufferAttribute(fine,4,true))
 g.setIndex(new T.BufferAttribute(ix,1));g.computeBoundingSphere();return g
}
let surface
function instances(geo,n){
 const g=new T.BufferGeometry();Object.assign(g.attributes,geo.attributes);g.setIndex(geo.index);g.boundingSphere=geo.boundingSphere
 g.setAttribute('signal',new T.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage))
 const m=new T.InstancedMesh(g,surface??=everyday(),n);m.setColorAt(0,hue.set(0xffffff));m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.instanceColor.setUsage(T.DynamicDrawUsage)
 m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.userData.unfaded=true;m.count=0;m.visible=false;scene.add(m);return m
}
const fetched=async f=>{const r=await fetch('cars/'+f+'.car?'+__BUILD__);if(!r.ok)throw Error('No body at '+f+': '+r.status);return unpack(await r.arrayBuffer())}
// Lamps, shadows and the light on the road are flat cards that all cars share.
const card=(w,h)=>{const g=new T.PlaneGeometry(w,h);g.rotateX(-PI/2);return g}
function lights(n,geo,vertex,fragment,options,more=''){
 const m=new T.InstancedMesh(geo,new T.ShaderMaterial({vertexShader:`${more}varying vec2 at;varying vec3 tint;void main(){at=uv*2.-1.;tint=instanceColor;${vertex}}`,fragmentShader:`${more}varying vec2 at;varying vec3 tint;void main(){${fragment}}`,transparent:true,depthWrite:false,...options}),n);overlay(m.material)
 m.setColorAt(0,hue.set(0xffffff));m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.instanceColor.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.userData.unfaded=true;m.count=0;m.visible=false;scene.add(m);return m
}
const mx=new T.Matrix4(),part=new T.Matrix4(),turnm=new T.Matrix4(),spot=new T.Vector3(),one=new T.Vector3(1,1,1),up=new T.Vector3(),e=new T.Euler(0,0,0,'YXZ'),view=new T.Matrix4(),cone=new T.Frustum(),ball=new T.Sphere(),flat=new T.Quaternion(),lamp=new T.Vector3()

// The body dives and leans on its springs, the tyres stay on the road: how far the middle of a wheel has to move up or
// down, as far as the arch allows. at: the middle of the wheel. tyre: its radius.
export const footing=(at,tyre)=>max(-.09,min(.17,groundBelow(at.x,at.z,at.y+.3)+tyre+.004-at.y))
export class Crowd{
 constructor(){this.models=new Map();this.n=0}
 async load(ids=kinds.map(k=>k.id)){
  this.halo??=lights(360,new T.PlaneGeometry(1,1),`
   vec4 p=viewMatrix*modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
   // Lamps shine one way: the haze fades as they turn away. Close by it hugs the outline of the unit; far off, where
   // the unit is smaller than a pixel, it grows into a point of light.
   float aim=dot(normalize((viewMatrix*modelMatrix*instanceMatrix*vec4(1.,0.,0.,0.)).xyz),normalize(-p.xyz)),far=-p.z;
   edge=.07+far*.0062;box=vec2(length(instanceMatrix[2].xyz)*max(.25,aim),length(instanceMatrix[1].xyz));at=position.xy*2.*(box+edge);
   away=smoothstep(22.,90.,far);tint*=smoothstep(.05,.7,aim)*smoothstep(1.,4.,far)*away;p.xy+=at;p.z+=.12;gl_Position=projectionMatrix*p;`,
   `float d=max(0.,1.-length(max(abs(at)-box,0.))/edge),c=max(0.,1.-length(at)/(edge+box.y));gl_FragColor=vec4(tint*(d*d*d*.4+pow(c,9.)*2.2*away),1.);`,{blending:T.AdditiveBlending},'varying vec2 box;varying float edge,away;')
  this.pool??=lights(120,card(1,1),'gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);',
   `float u=at.x*.5+.5,side=abs(at.y),two=exp(-pow((side-.30*(1.-u*.35))/(.2+.34*u),2.)*1.6);gl_FragColor=vec4(tint*two*smoothstep(0.,.13,u)*pow(1.-u,1.7)*smoothstep(1.,.72,side),1.);`,{blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-60})
  this.shade??=lights(240,card(1,1),'gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);',
   `vec2 q=abs(at);float d=length(max(vec2(0.),q-vec2(.58,.4))/vec2(.42,.6));gl_FragColor=vec4(.008,.008,.012,.78*(1.-smoothstep(0.,1.,d)));`,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  this.plates??=new Plates(scene)
  await Promise.all(ids.map(async id=>{
   if(this.models.has(id))return;this.models.set(id,null)
   try{
    const [mid,far]=await Promise.all([fetched('mid/'+id),fetched('far/'+id)]),c=cars[id]||kindOf.get(id),look=c.body||{},x=c.base/2,y=-REST+c.tyre,z=c.track/2-(look.inset?.[1]||0);fitWheels(id,mid.parts);fitWheels(id,far.parts)
    const blinks=units[id]?.turn||[],bodyOf=d=>Object.entries(d.parts).filter(([n])=>!n.startsWith('wheel.')).flatMap(([name,geo])=>{
     // The pieces that blink are a material of their own.
     const own=blinks.filter(b=>b[0]===name),[on,rest]=own.length?parted(geo,own):[null,geo]
     return [on&&{name:{lamp:'lampTurn',red:'redTurn'}[name]||'turn',geo:on,at:[[0,0,0]]},rest&&name!=='lens'&&{name,geo:rest,at:[[0,0,0]]}].filter(Boolean)
    })
    const wheelOf=(d,at)=>Object.entries(d.parts).filter(([n])=>n.startsWith('wheel.')).map(([name,geo])=>({name,geo,at}))
    const corner=[[x,y,z],[-x,y,z],[x,y,-z,true],[-x,y,-z,true]],box=new T.Box3();for(const {geo} of bodyOf(mid))box.union(geo.boundingBox)
    const lampAt=(name,front)=>{const g=mid.parts[name];if(!g)return null;const b=new T.Box3(),p=g.attributes.position;for(let i=0;i<p.count;i++){spot.fromBufferAttribute(p,i);if(spot.x>0===front&&spot.z>box.max.z*.42&&(front||spot.y>-.3))b.expandByPoint(spot)}return b.isEmpty()?null:Object.assign(b.getCenter(new T.Vector3()),{half:[(b.max.y-b.min.y)/2,(b.max.z-b.min.z)/2]})}
    this.models.set(id,{id,c,x,y,z,box,plates:(look.plates||mid.plates||[]).map(([px,py,w,h,tilt,face])=>[face<0,new T.Matrix4().makeRotationY(face*PI/2).setPosition(px,py,0).multiply(new T.Matrix4().makeRotationX(tilt)).scale(new T.Vector3(w,h,1))]),long:box.max.x-box.min.x,wide:box.max.z-box.min.z,mid:instances(join(bodyOf(mid),look),40),far:instances(join([...bodyOf(far),...wheelOf(far,corner)],look),120),
     right:instances(join(wheelOf(mid,[[0,0,0]]),look),80),left:instances(join(wheelOf(mid,[[0,0,0,true]]),look),80),
     head:lampAt('lamp',true)||new T.Vector3(box.max.x-.12,-.05,box.max.z*.72),tail:lampAt('red',false)||new T.Vector3(box.min.x+.05,.05,box.max.z*.8)})
   }catch(err){console.error(err);this.models.delete(id)}
  }))
 }
 get all(){const l=[this.halo,this.pool,this.shade].filter(Boolean);for(const m of this.models.values())if(m)l.push(m.mid,m.far,m.right,m.left);return l}
 begin(eye,camera,night){
  [this.moved,this.were]=[this.were||[],this.moved||[]];this.moved.length=0;this.eye=eye;this.night=night;this.plates?.begin();for(const m of this.all)m.count=0
  this.camera=camera;if(camera){camera.updateMatrixWorld();view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);cone.setFromProjectionMatrix(view)}
 }
 write(m,matrix,colour,brake,lit,blink){
  const n=m.count;if(n>=m.instanceMatrix.count)return
  m.setMatrixAt(n,matrix);m.setColorAt(n,hue.set(colour));const a=m.geometry.attributes.signal;if(a)a.setXYZ(n,brake,lit,blink);m.count++
 }
 // x, y, z: where the middle of the car touches the road. q: how it is turned.
 // state: spin, steer, brake, lit, blink (-1 left, 1 right), floor (height of the ground below), bare: only shadow and lamps.
 put(id,x,y,z,q,colour,state=still){
  const d=hypot(x-this.eye.x,z-this.eye.z);if(d>REACH*sight.k)return
  const m=this.models.get(id)||this.models.get('hondae');if(!m)return
  // Close ones are always kept, because their shadows can fall into the picture.
  if(this.camera&&d>45&&!cone.intersectsSphere(ball.set(spot.set(x,y+1,z),4)))return
  const lit=state.lit??this.night,{brake=0,blink=0}=state
  up.set(0,1,0).applyQuaternion(q);mx.compose(spot.set(x,y,z).addScaledVector(up,REST),q,one)
  if(d<240){const mid=m.box.getCenter(new T.Vector3()),half=m.box.getSize(new T.Vector3()).multiplyScalar(.5),low=.03-REST,grow=(m.box.min.y-low)/2;mid.y-=grow;half.y+=grow;half.addScalar(.07);this.moved.push({m,d,now:mx.clone().multiply(turnm.makeTranslation(mid.x,mid.y,mid.z)),half})}
  if(!state.bare){
   if(d>CLOSE*sight.k)this.write(m.far,mx,colour,brake,lit,blink)
   else{
    this.write(m.mid,mx,colour,brake,lit,blink)
    for(let i=0;i<4;i++){const s=i<2?1:-1,front=i%2===0;const hub=lamp.set(front?m.x:-m.x,m.y,s*m.z).applyMatrix4(mx),go=up.y>.5?footing(hub,m.c.tyre):0;part.multiplyMatrices(mx,turnm.makeRotationFromEuler(e.set(0,front?state.steer||0:0,-(state.spin||0),'YXZ')).setPosition(front?m.x:-m.x,m.y+go,s*m.z));this.write(s>0?m.right:m.left,part,0xffffff,0,0,0)}
   }
  }
  if(d<75)for(const [rear,at] of m.plates)this.plates.put(rear,part.multiplyMatrices(mx,at),state.plate??Math.abs(x*7+z*31)|0,m.id==='hondae')
  if(d<170){
   if(state.floor===undefined)spot.set(x,y,z).addScaledVector(up,.045);else spot.set(x,state.floor+.06,z)
   part.compose(spot,q,lamp.set(m.long+.75,1,m.wide+.8));this.write(this.shade,part,0)
  }
  if(lit>.12)for(const s of [1,-1]){
   part.copy(mx).setPosition(lamp.set(m.head.x+.05,m.head.y,s*m.head.z).applyMatrix4(mx));part.scale(spot.set(1,...(m.head.half||[.06,.12])));this.write(this.halo,part,hue.setRGB(1,.9,.74).multiplyScalar(1.5*lit))
  }
  if(lit>.12||brake)for(const s of [1,-1]){
   part.makeRotationY(PI).premultiply(mx).setPosition(lamp.set(m.tail.x-.05,m.tail.y,s*m.tail.z).applyMatrix4(mx));part.scale(spot.set(1,...(m.tail.half||[.05,.12])));this.write(this.halo,part,hue.setRGB(1,.05,.01).multiplyScalar(brake?1.5:.7*lit))
  }
  if(lit>.12&&d<200){part.copy(mx).setPosition(lamp.set(m.head.x+8.2,.05-REST,0).applyMatrix4(mx));part.scale(spot.set(17,1,8));this.write(this.pool,part,hue.setRGB(1,.88,.7).multiplyScalar(.13*lit))}
 }
 // Where the nearest cars stand in this picture and stood in the last one, for temporal.js.
 movers(){
  const list=this.moved||[];for(const c of list){const a=c.now.elements;let best=9;c.then=null;for(const p of this.were){if(p.m!==c.m)continue;const b=p.now.elements,s=(a[12]-b[12])**2+(a[13]-b[13])**2+(a[14]-b[14])**2;if(s<best){best=s;c.then=p.now}}}
  return list.filter(c=>c.then).sort((a,b)=>a.d-b.d)
 }
 end(){
  this.plates?.end()
  for(const m of this.all){m.visible=m.count>0;if(!m.count)continue
   for(const a of [m.instanceMatrix,m.instanceColor,m.geometry.attributes.signal])if(a){a.clearUpdateRanges();a.addUpdateRange(0,m.count*a.itemSize);a.needsUpdate=true}}
 }
}
const still={}
