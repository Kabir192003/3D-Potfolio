import {overlay} from './overlay.js'
import {sceneryDetail,textDetail} from './detail.js'
import {addGrain,bakeShelter,finish,sceneryMaterial,vehicleFinish} from './materials.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {FontLoader} from 'three/addons/loaders/FontLoader.js'
import {TextGeometry} from 'three/addons/geometries/TextGeometry.js'
import letters from 'three/examples/fonts/helvetiker_bold.typeface.json' with {type:'json'}
import {plate} from './plates.js'
import {V,PI,TAU,rand,cos,sin,pick,abs,max,min,height,distance,solid,props,settle} from './land.js'
import {wheelPositions,axle,extension,size,gauge,tread,seat,radius} from './motor.js'
export const scene=new T.Scene(),batch=new T.Group(),animations=[],lights=[],windows=[],beacons=[V(-11.15,4.92,-4.249)],ink=0x20343c,red=0xff4121,cream=0xe9e0c9,wood=0x8a6647,teal=0x12514e
scene.background=new T.Color(0xffdfaa);scene.fog=new T.Fog(0xffdfaa,51,108)
const unit=new T.BoxGeometry(),stone=new T.DodecahedronGeometry(1,0),mats=new Map(),font=new FontLoader().parse(letters)
export function mat(c){if(Array.isArray(c)||c.isMaterial)return c;if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}));return mats.get(c)}
export function basic(c){return new T.MeshBasicMaterial({color:c})}
export function place(g,o,x,y,z){g.add(o);o.position.set(x,y,z);return o}
export function group(g,x=0,y=0,z=0){return place(g,new T.Group(),x,y,z)}
export function mesh(g,geo,c,x=0,y=0,z=0){let m=place(g,new T.Mesh(geo,mat(c)),x,y,z);m.castShadow=!m.material.isMeshBasicMaterial;m.receiveShadow=true;return m}
export function box(g,c,x,y,z,w,h,d,r=0){let m=mesh(g,unit,c,x,y,z);m.scale.set(w,h,d);m.rotation.y=r;return m}
export function rock(g,c,x,y,z,w,h=w,d=w){let m=finish(mesh(g,stone,c,x,y,z),2);m.scale.set(w,h,d);m.rotation.set(rand(0,.35),rand(0,5),rand(0,.28));return m}
export function cyl(g,c,x,y,z,r,h,n=12,top=r){return mesh(g,new T.CylinderGeometry(top,r,h,n),c,x,y,z)}
export function beam(g,c,a,b,r=.075){let v=b.clone().sub(a),p=a.clone().lerp(b,.5),m=cyl(g,c,...p,r,v.length(),7);m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return m}
export function label(g,text,x,y,z,w,h,fg='#fff4d8',bg=null,fs=.79){
 let cv=document.createElement('canvas'),ctx=cv.getContext('2d');cv.width=Math.round(150*w/h);cv.height=150
 if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,cv.width,150)}
 ctx.font='800 '+(fs*150)+'px Coast, Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;ctx.fillText(text,cv.width/2,80,cv.width*.98)
 let tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4
 const m=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,alphaTest:.3,side:T.DoubleSide}),x,y,z)
 m.userData.reach=h*(bg?1100:560)
 return m
}
const radial=()=>{let c=document.createElement('canvas');c.width=c.height=128;let q=c.getContext('2d'),g=q.createRadialGradient(64,64,0,64,64,64);for(let [n,v] of [[0,1],[.32,.61],[.66,.19],[1,0]])g.addColorStop(n,'rgba(255,255,255,'+v+')');q.fillStyle=g;q.fillRect(0,0,128,128);return new T.CanvasTexture(c)}
let fade
export function glow(g,x,y,z,size,c){
 const m=place(g,new T.Sprite(new T.SpriteMaterial({map:fade??=radial(),color:c,opacity:.7,transparent:true,blending:T.AdditiveBlending,depthWrite:false})),x,y,z)
 // Avoid a full-screen flash when the chase camera passes through a halo.
 m.material.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('vec2 alignedPosition =',`
   scale*=smoothstep(.72,4.4,-mvPosition.z);
   vec2 alignedPosition =`)
 }
 m.scale.setScalar(size);return m
}
export function blob(g,x,y,z,w,d,o=.55,c=0x391639){
 let m=mesh(g,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:fade??=radial(),color:c,opacity:o,transparent:true,depthWrite:false}),x,y,z)
 overlay(m.material);m.rotation.x=-PI/2;return m
}
// A shared, weathered silhouette for the large roadside formations. Small
// rocks on the driving line keep their original contact geometry.
function boulder(){
 const geo=new T.IcosahedronGeometry(1,2)
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  const r=.97+.08*sin(x*6.7+y*4.1)+.053*sin(z*7.8-y*9.4)
  const flatten=t=>Math.sign(t)*Math.pow(abs(t),.79)
  pos.setXYZ(i,flatten(x)*r,flatten(y)*r,flatten(z)*r)
 }
 geo.computeVertexNormals()
 // Blend facet normals towards the worn edges of the outcrop.
 const normal=geo.attributes.normal
 for(let i=0;i<pos.count;i++){
  const v=V().fromBufferAttribute(normal,i).lerp(V().fromBufferAttribute(pos,i),.46).normalize()
  normal.setXYZ(i,v.x,v.y,v.z)
 }
 return geo
}
const outcrop=boulder(),canopy=new T.IcosahedronGeometry(1,1)
export function bake(root=batch,dest=scene){
 const chunks=new Map(),base=root===batch
 root.updateMatrixWorld(true)
 root.traverse(m=>{
 if(!m.isMesh)return
 if(!m.material.isMeshLambertMaterial)return
 const type=m.userData.finish?.type
 const geo=type===3?canopy:type===2&&m.scale.y>1.04?outcrop:m.geometry
 let g=geo.index?geo.toNonIndexed():geo.clone()
 addGrain(m,g);g.deleteAttribute('uv');g.applyMatrix4(m.matrixWorld)
 if(g.attributes.position.array.some(Number.isNaN))throw Error(JSON.stringify([m.position,m.scale,m.geometry.type,m.geometry.parameters,m.parent.position]))
 const c=m.material.color,n=g.attributes.position.count,arr=new Float32Array(n*3)
 for(let i=0;i<n;i++)c.toArray(arr,i*3)
 g.setAttribute('color',new T.BufferAttribute(arr,3))
 let p=m.getWorldPosition(V()),k=base?Math.floor(p.x/14)+','+Math.floor(p.z/14):0
 if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push(g)
 })
 if(base)bakeShelter()
 const material=sceneryMaterial()
 for(let list of chunks.values()){let m=mesh(dest,mergeGeometries(list),material);m.geometry.computeBoundingSphere();if(base)sceneryDetail(m)}
 if(base){let keep=[];root.traverse(m=>{if(m.isMesh&&!m.material.isMeshLambertMaterial)keep.push(m)});for(let m of keep){scene.attach(m);if(m.userData.reach)textDetail(m)}root.clear()}
}
export function sign(){
 const front=-4.62,g=group(batch,0,0,front)
 box(g,teal,0,.62,0,14.4,1.1,.84)
 box(g,wood,0,1.18,0,14.75,.12,1.04)
 for(let s of [-1,1])for(let i=0;i<3;i++)box(g,0xffb52b,s*(5.68+i*.35),.63,.43,.167,.45,.06).rotation.z=-.42
 label(g,'H I G H L A N D   E X P E D I T I O N',0,.64,.44,10.6,.89)
 let geo=new TextGeometry('DOWNTOWN DRIVE',{font,size:2,depth:.48,curveSegments:6,bevelEnabled:true,bevelSize:.026,bevelThickness:.03,bevelSegments:2})
 geo.computeBoundingBox();let size=geo.boundingBox.getSize(V())
 let title=mesh(scene,geo,[new T.MeshStandardMaterial({color:0xfff3d9,roughness:.48,emissive:0x493d2d}),mat(0xe46535)],-7.17,1.255,front-.22);title.scale.set(14.34/size.x,2.34/size.y,1)
 solid(0,0,front,14.5,3.54,.9)
}
// A tall steel column that bends out over the road, with a flat head. Only the lens under the head is bright.
export function lamp(x,z,small=false){
 [x,z]=settle(x,z,.32,.32,0,.62)
 const y=height(x,z),h=small?5.3:4.7,g=group(batch,x,y,z),steel=0x6d706f,dark=0x4b4e4e,dx=distance(x-.6,z)-distance(x+.6,z),dz=distance(x,z-.6)-distance(x,z+.6),l=Math.hypot(dx,dz)||1,u=dx/l,v=dz/l
 cyl(g,dark,0,.16,0,.15,.62,12,.13);cyl(g,steel,0,.45+h/2,0,.088,h,12,.056);box(g,dark,u*.075,1.05,v*.075,.13,.40,.13).rotation.y=-Math.atan2(v,u)
 // The bend is a quarter of an ellipse.
 const at=i=>{const a=i/8*PI/2,o=1.65*(1-cos(a));return V(u*o,h+.42+1.05*sin(a),v*o)}
 for(let i=0;i<8;i++)beam(g,steel,at(i),at(i+1),.052-.002*i)
 const tip=at(8),turn=-Math.atan2(v,u),head=group(g,tip.x+u*.26,tip.y,tip.z+v*.26);head.rotation.y=turn
 box(head,dark,0,.01,0,.72,.075,.24);box(head,dark,-.06,.065,0,.42,.05,.15)
 const X=x+tip.x+u*.30,Z=z+tip.z+v*.30,Y=y+tip.y
 const bulb=box(scene,basic(0xfff0d0),X,Y-.037,Z,.46,.018,.17),halo=glow(scene,X,Y-.10,Z,.9,0xffe2ba),ground=height(X,Z),pool=blob(scene,X,ground+.11,Z,11,11,.1,0xffd9a6)
 bulb.rotation.y=turn
 // The patch of light lies along the slope of the ground.
 pool.quaternion.setFromUnitVectors(V(0,0,1),V(height(X-2,Z)-height(X+2,Z),4,height(X,Z-2)-height(X,Z+2)).normalize())
 pool.material.blending=T.AdditiveBlending;overlay(pool.material);Object.assign(pool.material,{polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8});lights.push({bulb,halo,pool,pos:bulb.position})
 solid(x,y,z,.26,h,.26)
}
export function crate(x,z,n=1,cone=false){
 const w=cone?.47:1.04,h=cone?.74:1.04
 ;[x,z]=settle(x,z,w,w,0,.5)
 const y=height(x,z)
 for(let i=0;i<n;i++){
 let outer=group(scene,x,y+h*(i+.5)+.02,z),g=cone?group(outer):outer
 if(cone){
 g.scale.setScalar(.8)
 box(g,ink,0,-.415,0,.59,.09,.59)
 for(let j=0;j<4;j++)cyl(g,j===2?cream:red,0,-.27+j*.2,0,.256-j*.05,.2,9,.206-j*.05)
 }else{
 box(g,0x964325,0,0,0,.98,.98,.98)
 for(let j=0;j<4;j++){let v=group(g);v.rotation.y=j*PI/2
 for(let a of [-1,1]){box(v,0xf8a346,a*.431,0,.485,.127,1,.08);box(v,0xf8a346,0,a*.431,.485,1,.127,.08)}
 box(v,0xe88936,0,0,.5,.122,1.07,.062).rotation.z=.785
 for(let a of [-1,1])for(let b of [-1,1])box(v,0x75463b,a*.427,b*.427,.539,.068,.068,.018)
 }for(let j=-2;j<3;j++)box(g,0xc96b31,j*.195,.506,0,.18,.04,.94)
 }
 compact(outer);props.push([outer,w,h,cone?1.05:6.7,cone?'cone':'crate'])
 }
}
// Combine rigid, opaque parts in object coordinates without merging steering,
// spinning wheels, lit glass, brake lights or indicators into the chassis.
function joinFinish(root,material){
 root.updateWorldMatrix(true,true)
 const inverse=root.matrixWorld.clone().invert(),parts=[],old=[]
 root.traverse(m=>{
  if(m.material!==material||m.userData.joined)return
  const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
  g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld))
  parts.push(g);old.push(m)
 })
 if(!parts.length)return
 old.forEach(m=>m.removeFromParent())
 mesh(root,mergeGeometries(parts),material).userData.joined=true
}
export function compact(root){
 root.updateWorldMatrix(true,true)
 const inverse=root.matrixWorld.clone().invert(),keep=[],list=[]
 root.traverse(m=>{
 if(!m.isMesh||!m.material.isMeshLambertMaterial||m.material.vertexColors)return
 const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
 g.deleteAttribute('uv');g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld))
 const c=m.material.color,n=g.attributes.position.count,arr=new Float32Array(n*3)
 for(let i=0;i<n;i++)c.toArray(arr,i*3)
 g.setAttribute('color',new T.BufferAttribute(arr,3))
 list.push(g);keep.push(m)
 })
 if(!list.length)return
 for(let m of keep)m.removeFromParent()
 mesh(root,mergeGeometries(list),rigid)
}
const rigid=new T.MeshStandardMaterial({vertexColors:true,roughness:.7,flatShading:false})
function coach(g,c,x,y,z,w,h,d,r=.055){
 return mesh(g,new RoundedBoxGeometry(w,h,d,3,r),c,x,y,z)
}
const rubber=0x1c1e22,trim=0x323336,alloy=vehicleFinish(0x939698,'steel'),brass=0xe59a43
function tyre(w,s){
 // Rounded tyre carcass, staggered shoulder lugs and a turned bead.
 const profile=[[0,-.238],[.384,-.252],[.489,-.264],[.554,-.231],[.582,-.165],
  [.582,.165],[.554,.231],[.489,.264],[.384,.252],[0,.238]].map(p=>new T.Vector2(...p))
 mesh(w,new T.LatheGeometry(profile,44),rubber).rotation.x=PI/2
 for(let j=0;j<24;j++){
  const t=TAU*j/24
  const g=group(w);g.rotation.z=t
  for(const a of [-1,1]){
   const offset=.026*a*(j%2?1:-1)
   box(g,trim,.595,offset,.12*a,.05,.096,.237).rotation.x=.34*a
   box(g,0x292a2b,.556,offset,.225*a,.085,.089,.073).rotation.y=.52*a
   box(g,0x232429,.511,offset,.255*a,j%2?.055:.082,.069,.023).rotation.z=.21
  }
  box(g,0x262724,.597,0,0,.053,.105,.061).rotation.x=.42
 }
 for(const [z,c,r] of [[.263,rubber,.47],[.276,alloy,.392],[.292,brass,.352],[.31,trim,.304],[.321,rubber,.258],[.346,alloy,.147],[.362,red,.091]])
  cyl(w,c,0,0,s*z,r,.035,40).rotation.x=PI/2
 for(const [r,z,c] of [[.471,.277,trim],[.439,.278,trim],[.375,.307,alloy],[.306,.326,alloy],[.094,.38,trim]])
  mesh(w,new T.TorusGeometry(r,.0085,5,44),c,0,0,s*z)
 for(let i=0;i<12;i++){
  const a=i*PI/6
  cyl(w,cream,.335*cos(a),.335*sin(a),s*.321,.013,.022,6).rotation.x=PI/2
  if(i%2)continue
  for(const sign of [-1,1]){
   const t=a+sign*.118
   box(w,alloy,.207*cos(t),.207*sin(t),s*.335,.194,.034,.024).rotation.z=t+.147*sign
  }
  cyl(w,rubber,.115*cos(a),.115*sin(a),s*.363,.025,.02,8).rotation.x=PI/2
  cyl(w,cream,.115*cos(a),.115*sin(a),s*.379,.016,.024,6).rotation.x=PI/2
 }
 compact(w);joinFinish(w,alloy)
}
export function buildCar(){
 const car=group(scene),chassis=group(car,0,seat,0),body=group(chassis),wheels=[],lights=[],signals=[]
 const paint=vehicleFinish(0xe43415,'paint'),shadow=0x85151a,glass=vehicleFinish(0x0e2131,'glass')
 const shade=blob(scene,0,.05,0,7.6+2*extension,5.15,.85,0x151219),reverse=[],struts=[],splatter=group(chassis)
 chassis.scale.set(size,size,gauge);shade.scale.set(size,gauge,1)
 const footprints=wheelPositions.map(()=>{
  const patch=blob(scene,0,0,0,1.88,1.49,.9,0x08070b)
  patch.scale.set(size,gauge,1)
  return patch
 })
 // Both lie flat on the road, so they never cover the foot of a tyre. The offset keeps them clear of its surface.
 for(const {material:m} of [shade,...footprints]){m.polygonOffset=true;m.polygonOffsetFactor=-4;m.polygonOffsetUnits=-24}
 const auxLens=basic(0xffcc66),drivingLights=basic(0xffefd7),rearLights=basic(0xff3514)
 // Add a centre section between the wheel arches. Keep the tyres, fenders,
 // overhangs, number roundels and bolt-on gear at their original sizes.
 const nose=group(body,extension,0,0),rear=group(body,-extension,0,0),stretch=2*extension
 // High sills, a boxed frame, short overhangs and a stepped bonnet.
 coach(body,rubber,0,-.076,0,4.11+stretch,.369,1.93,.12)
 coach(body,shadow,0,.186,0,4.154+stretch,.438,2.088,.105)
 coach(body,paint,-.014,.487,0,4.21+stretch,.684,2.15,.122)
 coach(nose,paint,1.487,.793,0,1.295,.173,2.015,.084)
 coach(nose,trim,1.49,.882,0,.816,.09,.797,.04)
 coach(nose,paint,1.41,.934,0,.59,.056,.644,.036)
 box(nose,rubber,1.767,.937,0,.147,.05,.611)
 // An upright glasshouse with a raked windscreen and visible pillars.
 coach(body,rubber,-.449,1.535,0,2.625+stretch,.197,2.084,.092)
 coach(body,paint,-.449,1.625,0,2.572+stretch,.083,2.067)
 // Laminated windscreen seal, wipers, demister traces and a high stop lamp.
 box(nose,rubber,.894,1.126,0,.049,.808,2.016).rotation.z=.34
 for(const side of [-1,1]){
  const offset=.43*side
  beam(nose,rubber,V(1.081,.827,offset-.28),V(1.049,.928,offset+.09),.018)
  beam(nose,trim,V(1.072,.877,offset-.31),V(1.05,.938,offset+.33),.021)
 }
 for(let i=0;i<8;i++){
  const y=.86+i*.073
  box(rear,0x493733,-1.848+(y-1.119)*.127,y,0,.005,.006,1.946)
 }
 // Recessed rear screen, rubber gasket, tailgate latch and two hinges.
 for(const side of [-1,1]){
  coach(rear,rubber,-1.838,1.134,.953*side,.093,.735,.111,.032).rotation.z=-.127
  coach(rear,paint,-1.819,1.134,1.013*side,.107,.764,.072,.022).rotation.z=-.127
  box(rear,shadow,-2.116,.544,side*.632,.016,.526,.025)
 }
 for(const y of [.365,.69]){
  box(rear,trim,-2.135,y,-.624,.058,.076,.155)
  cyl(rear,rubber,-2.162,y,-.632,.041,.117,10)
  for(const z of [-.68,-.567])cyl(rear,alloy,-2.17,y,z,.014,.017,6).rotation.z=PI/2
 }
 box(rear,trim,-2.138,.551,.618,.061,.16,.057)
 coach(rear,rubber,-1.917,.815,0,.147,.079,2.038,.029)
 coach(rear,rubber,-1.81,1.461,0,.116,.093,1.978,.032)
 box(rear,rubber,-1.873,1.467,0,.116,.071,.84)
 lights.push(box(rear,basic(0xff2211),-1.939,1.468,0,.02,.038,.74))
 box(body,glass,-.466,1.136,0,2.462+stretch,.724,1.959)
 box(nose,glass,.888,1.123,0,.112,.778,1.962).rotation.z=.34
 box(rear,glass,-1.795,1.119,0,.1,.757,1.994).rotation.z=-.127
 for(let s of [-1,1]){
 const pane=new T.Shape()
 pane.moveTo(-1.84-extension,.792);pane.lineTo(-1.741-extension,1.481);pane.lineTo(.77+extension,1.481);pane.lineTo(1.02+extension,.792);pane.closePath()
 mesh(body,new T.ShapeGeometry(pane),glass,0,0,s*.996).material.side=T.DoubleSide
 for(let [x,a] of [[-1.773-extension,-.14],[-1.147-extension,0],[-.26,0],[.9+extension,.34]])
 box(body,x===-.26?rubber:paint,x,1.145,s*1.005,.111,.805,.104).rotation.z=a
 box(body,0x445667,-.463,1.397,s*1.003,2.277+stretch,.044,.014)
 box(body,rubber,-.359,.786,s*1.078,2.786+stretch,.068,.049)
 coach(nose,paint,.711,.995,s*1.154,.241,.179,.269,.048)
 box(nose,alloy,.576,.994,s*1.17,.029,.121,.18)
 for(let x of [-.97-extension,-.103]){
 box(body,rubber,x,.671,s*1.085,.211,.062,.047)
 box(body,shadow,x-.134,.476,s*1.079,.024,.551,.015)
 }
 for(let y of [.309,.58])box(nose,trim,.541,y,s*1.079,.094,.069,.024)
 box(body,rubber,-.006,.014,s*1.126,1.27+stretch,.152,.26)
 for(let j=0;j<7;j++)box(body,alloy,(j-3)*.194,.093,s*1.176,.059,.029,.146)
 const disk=cyl(body,cream,.095,.417,s*1.089,.244,.034,24);disk.rotation.x=PI/2
 label(body,'19',.095,.421,s*1.113,.396,.314,'#252537').rotation.y=s<0?PI:0
 for(let x of [-axle,axle]){
 for(let i=-3;i<=3;i++){
 const a=i*.415,r=.762
 const edge=group(body,x+r*sin(a),-.122+r*cos(a),s*1.169);edge.rotation.z=-a
 box(edge,rubber,0,0,0,.355,.195,.417)
 box(edge,alloy,0,.025,s*.214,.318,.08,.019)
 cyl(edge,cream,0,.028,s*.226,.018,.02,6).rotation.x=PI/2
 }
 box(body,rubber,x-.683,-.218,s*1.086,.075,.437,.472)
 box(body,red,x-.683,-.416,s*1.091,.084,.084,.479)
 }
 // Painted flanks pick up clay progressively and wash clean in the water.
 for(let i=0;i<54;i++){
 const u=Math.sin(i*17.892)*(.59+extension),y=.113+Math.pow(Math.cos(i*31.21),6)*.412
 box(splatter,i%3?0x643a25:0x925332,u,y,s*1.116,.047+.061*abs(sin(i)),.052+.05*abs(cos(i)),.015).rotation.z=u*1.88
 }
 box(body,cream,-.45,1.672,s*.182,2.42+stretch,.022,.21)
 box(nose,cream,1.515,.886,s*.452,1.046,.026,.097)
 for(let j=0;j<5;j++)box(nose,trim,1.265+.116*j,.892,s*.754,.06,.027,.29)
 // Roof rack, sealed spotlights and rolled canvas.
 for(let x of [-1.41-extension,.53+extension])box(body,rubber,x,1.711,s*.81,.162,.13,.134)
 box(body,trim,-.406,1.812,s*.808,2.301+stretch,.102,.127)
 for(let z of [.206,.625]){
 coach(nose,rubber,.726,1.809,s*z,.255,.214,.392,.04)
 box(nose,auxLens,.862,1.818,s*z,.017,.108,.263)
 }
 box(rear,trim,-1.23,1.951,s*.478,.626,.071,.089)
 // Flush DRLs, separate hazards, brake and reversing lamps.
 // Individual projector bowls, a slim light guide and a gloss-black surround.
 coach(nose,rubber,2.093,.568,s*.768,.179,.376,.586,.047)
 coach(nose,drivingLights,2.194,.69,s*.769,.035,.038,.484,.015)
 coach(nose,drivingLights,2.194,.588,s*.994,.034,.23,.041,.013)
 coach(nose,alloy,2.19,.456,s*.769,.026,.018,.455,.008)
 for(const dz of [-.082,.082]){
  const z=s*(.761+dz)
  cyl(nose,alloy,2.19,.564,z,.084,.032,20).rotation.z=Math.PI/2
  cyl(nose,rubber,2.212,.564,z,.069,.023,20).rotation.z=Math.PI/2
  cyl(nose,drivingLights,2.23,.564,z,.052,.016,24).rotation.z=Math.PI/2
 }
 coach(rear,rubber,-2.085,.566,s*.842,.127,.529,.34,.047)
 for(const dz of [-.138,.138])for(const y of [.353,.775])
  cyl(rear,alloy,-2.156,y,s*(.842+dz),.015,.022,6).rotation.z=PI/2
 coach(rear,trim,-2.215,.214,s*.877,.154,.052,.401,.015)
 for(let i=0;i<4;i++)box(rear,rubber,-2.279,.044,s*(.767+i*.076),.014,.042,.044)
 // Stepped red perimeter, segmented stop lamps and a narrow reversing strip.
 for(const y of [.438,.634])coach(rear,rearLights,-2.161,y,s*.843,.046,.035,.249,.011)
 for(const dz of [-.107,.107])box(rear,rearLights,-2.161,.534,s*(.843+dz),.045,.186,.033)
 for(let j=0;j<3;j++)box(rear,rearLights,-2.16,.486+j*.05,s*.843,.046,.017,.127)
 lights.push(glow(rear,-2.293,.534,s*.881,1.12,0xff1700),box(rear,basic(0xff3924),-2.202,.536,s*.842,.054,.202,.285))
 reverse.push(box(rear,basic(0xf6ffff),-2.184,.352,s*.841,.046,.086,.237))
 for(let a of [-1,1]){
 const x=a===1?2.206+extension:-2.193-extension,y=a===1?.434:.729
 for(const indicator of [box(body,basic(0xffb000),x,y,s*.805,.061,.084,.256),glow(body,x+.05*a,y,s*.902,.95,0xff8a02)])
 signals.push({s,indicator})
 }
 signals.push({s,indicator:box(nose,basic(0xffbb27),.748,.999,s*1.296,.204,.058,.031)})

 for(let a of [-1,1]){
 const eye=mesh(body,new T.TorusGeometry(.102,.034,6,9),brass,(2.293+extension)*a,.012,s*.64);eye.rotation.y=PI/2
 }
 }
 for(let x of [-2.073-extension,2.073+extension])coach(body,trim,x,.076,0,.371,.342,2.21,.087)
 for(let j=0;j<9;j++){
  const x=-1.42+j*.251
  box(body,trim,x,1.741,0,.061,.036,1.532)
 }
 // Spare wheel, bed rack, intake, winch, tow line and flexible radio whip.
 const spare=group(rear,-2.286,.882,0);spare.rotation.y=-PI/2
 tyre(spare,1);spare.scale.setScalar(.86)
 for(let x of [-1.484-extension,-.893-extension,.54+extension])box(body,trim,x,1.796,0,.085,.081,1.66)
 cyl(rear,0xba7c41,-1.211,1.84,0,.155,1.42,24).rotation.x=PI/2
 for(let s of [-1,1]){
  for(let i=0;i<3;i++)mesh(rear,new T.TorusGeometry(.046+i*.048,.008,5,24),0x6a462b,-1.211,1.84,s*.708)
  box(rear,alloy,-1.377,1.862,s*.5,.014,.073,.113)
  box(rear,rubber,-1.385,1.862,s*.5,.014,.037,.081)
 }
 for(let s of [-1,1])cyl(rear,rubber,-1.21,1.84,s*.5,.165,.099).rotation.x=PI/2
 beam(nose,trim,V(1.232,.814,-1.08),V(.797,1.604,-1.08),.091)
 box(nose,rubber,.859,1.669,-1.078,.298,.174,.196)
 box(nose,alloy,1.013,1.666,-1.079,.029,.089,.147)
 box(nose,rubber,2.119,.528,0,.146,.409,1.25)
 for(let j=-3;j<=3;j++)box(nose,alloy,2.201,.469,.146*j,.034,.164,.044)
 box(nose,basic(0xffefc8),2.207,.647,0,.017,.064,1.141)
 coach(nose,alloy,2.211,.107,0,.212,.242,.976,.048)
 box(nose,rubber,2.32,.109,0,.024,.155,.699)
 for(let i=-4;i<=4;i++)box(nose,0xac9f8c,2.338,.109,.068*i,.026,.116,.039)
 {const p=plate(rear,'highland',.608,.16,true);p.position.set(-2.281,.119,0);p.rotation.y=-PI/2}
 const whip=group(chassis,-1.556-extension,1.831,-.8)
 cyl(whip,rubber,0,.395,0,.018,.79,6)
 cyl(whip,brass,0,.82,0,.028,.091,6)
 compact(body)
 for(const material of [paint,alloy,auxLens,drivingLights,rearLights])joinFinish(body,material)
 compact(splatter)
 const mud=splatter.children[0]
 mud.material=mud.material.clone();mud.material.transparent=true;mud.castShadow=false
 // The rims have a finish of their own, so they can be painted in the garage.
 const rim=vehicleFinish(0x939698,'steel')
 for(let [x,z] of wheelPositions){
 const w=group(chassis,x,-.16,z);w.scale.setScalar(tread)
 tyre(w,Math.sign(z));w.traverse(o=>{if(o.material===alloy)o.material=rim});wheels.push(w)
 struts.push(cyl(chassis,brass,x,0,z*.755,.088,1,7))
 }
 // Where the lamps, exhausts and tyres sit, for the light beams and effects.
 const layout={size,seat,gauge,tyre:radius*tread,top:.12,
  head:[2.245+extension,.564,.761],tail:[-2.28-extension,.49,.842],aux:[.89+extension,1.818,.415],
  pipes:[-1,1].map(s=>[(-2-extension)*size,.11*size+seat,s*.72*gauge]),flame:size,shade:[size,gauge],patch:[size,gauge]}
 return {car,chassis,body,shade,wheels,lights,signals,layout,aux:{lens:auxLens},skin:{paint,rim,glass},extras:{paint,whip,struts,reverse,mud,footprints,drivingLights,rearLights}}
}
