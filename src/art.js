import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {FontLoader} from 'three/addons/loaders/FontLoader.js'
import {TextGeometry} from 'three/addons/geometries/TextGeometry.js'
import letters from 'three/examples/fonts/helvetiker_bold.typeface.json' with {type:'json'}
import {V,PI,TAU,rand,cos,sin,pick,abs,max,min,height,solid,props} from './land.js'
import {wheelPositions} from './motor.js'
export const scene=new T.Scene(),batch=new T.Group(),animations=[],lights=[],windows=[],ink=0x20343c,red=0xff4121,cream=0xfff3cf,wood=0xb65a31,teal=0x12514e
scene.background=new T.Color(0xffdfaa);scene.fog=new T.Fog(0xffdfaa,51,108)
const unit=new T.BoxGeometry(),stone=new T.DodecahedronGeometry(1,0),mats=new Map(),font=new FontLoader().parse(letters)
export function mat(c){if(c.isMaterial)return c;if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}));return mats.get(c)}
export function basic(c){return new T.MeshBasicMaterial({color:c})}
export function place(g,o,x,y,z){g.add(o);o.position.set(x,y,z);return o}
export function group(g,x=0,y=0,z=0){return place(g,new T.Group(),x,y,z)}
export function mesh(g,geo,c,x=0,y=0,z=0){let m=place(g,new T.Mesh(geo,mat(c)),x,y,z);m.castShadow=!m.material.isMeshBasicMaterial;m.receiveShadow=true;return m}
export function box(g,c,x,y,z,w,h,d,r=0){let m=mesh(g,unit,c,x,y,z);m.scale.set(w,h,d);m.rotation.y=r;return m}
export function rock(g,c,x,y,z,w,h=w,d=w){let m=mesh(g,stone,c,x,y,z);m.scale.set(w,h,d);m.rotation.set(rand(0,.35),rand(0,5),rand(0,.28));return m}
export function cyl(g,c,x,y,z,r,h,n=12,top=r){return mesh(g,new T.CylinderGeometry(top,r,h,n),c,x,y,z)}
export function beam(g,c,a,b,r=.075){let v=b.clone().sub(a),p=a.clone().lerp(b,.5),m=cyl(g,c,...p,r,v.length(),7);m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return m}
export function label(g,text,x,y,z,w,h,fg='#fff4d8',bg=null,fs=.79){
 let cv=document.createElement('canvas'),ctx=cv.getContext('2d');cv.width=Math.round(150*w/h);cv.height=150
 if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,cv.width,150)}
 ctx.font='800 '+(fs*150)+'px Coast, Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg;ctx.fillText(text,cv.width/2,80,cv.width*.98)
 let tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4
 const m=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,alphaTest:.3,side:T.DoubleSide}),x,y,z)
 return m
}
const radial=()=>{let c=document.createElement('canvas');c.width=c.height=128;let q=c.getContext('2d'),g=q.createRadialGradient(64,64,0,64,64,64);for(let [n,v] of [[0,1],[.32,.61],[.66,.19],[1,0]])g.addColorStop(n,'rgba(255,255,255,'+v+')');q.fillStyle=g;q.fillRect(0,0,128,128);return new T.CanvasTexture(c)}
let fade
export function glow(g,x,y,z,size,c){
 const m=place(g,new T.Sprite(new T.SpriteMaterial({map:fade??=radial(),color:c,opacity:.7,transparent:true,blending:T.AdditiveBlending,depthWrite:false})),x,y,z)
 m.scale.setScalar(size);return m
}
export function blob(g,x,y,z,w,d,o=.55,c=0x391639){
 let m=mesh(g,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:fade??=radial(),color:c,opacity:o,transparent:true,depthWrite:false}),x,y,z)
 m.rotation.x=-PI/2;return m
}
export function bake(root=batch,dest=scene){
 const chunks=new Map(),base=root===batch
 root.updateMatrixWorld(true)
 root.traverse(m=>{
 if(!m.isMesh)return
 if(!m.material.isMeshLambertMaterial)return
 let g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
 g.deleteAttribute('uv');g.applyMatrix4(m.matrixWorld)
 if(g.attributes.position.array.some(Number.isNaN))throw Error(JSON.stringify([m.position,m.scale,m.geometry.type,m.geometry.parameters,m.parent.position]))
 const c=m.material.color,n=g.attributes.position.count,arr=new Float32Array(n*3)
 for(let i=0;i<n;i++)c.toArray(arr,i*3)
 g.setAttribute('color',new T.BufferAttribute(arr,3))
 let p=m.getWorldPosition(V()),k=base?Math.floor(p.x/14)+','+Math.floor(p.z/14):0
 if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push(g)
 })
 const material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
 for(let list of chunks.values()){let m=mesh(dest,mergeGeometries(list),material);m.geometry.computeBoundingSphere()}
 if(base){let keep=[];root.traverse(m=>{if(m.isMesh&&!m.material.isMeshLambertMaterial)keep.push(m)});for(let m of keep)scene.attach(m);root.clear()}
}
export function sign(){
 let g=group(batch,0,0,-3.04)
 box(g,teal,0,.62,0,14.4,1.1,.84)
 box(g,wood,0,1.18,0,14.75,.12,1.04)
 for(let s of [-1,1])for(let i=0;i<3;i++)box(g,0xffb52b,s*(5.68+i*.35),.63,.43,.167,.45,.06).rotation.z=-.42
 label(g,'P R O D U C T   D E S I G N   E N G I N E E R',0,.64,.44,10.6,.89)
 let geo=new TextGeometry('KABIR SHARMA',{font,size:2,depth:.48,curveSegments:6,bevelEnabled:true,bevelSize:.026,bevelThickness:.03,bevelSegments:2})
 geo.computeBoundingBox();let size=geo.boundingBox.getSize(V())
 let title=mesh(scene,geo,[mat(0xfff3d9),mat(0xea642b)],-7.17,1.255,-3.26);title.scale.set(14.34/size.x,2.34/size.y,1)
 solid(0,0,-3.04,14.5,3.54,.9)
}
export function lamp(x,z,small=false){
 let y=height(x,z),g=group(batch,x,y,z),h=small?1.12:3.1
 cyl(g,ink,0,.24,0,.26,.48,8,.17);cyl(g,ink,0,h*.48,0,.096,h*.95,8,.065)
 box(g,ink,0,h-.3,0,.55,.09,.55);box(g,ink,0,h+.3,0,.62,.09,.62)
 for(let a of [-1,1])for(let b of [-1,1])box(g,ink,a*.22,h,b*.22,.05,.67,.05)
 cyl(g,ink,0,h+.47,0,.53,.27,4,.09).rotation.y=PI/4;cyl(g,0xf3973b,0,h+.64,0,.062,.13)
 let bulb=box(scene,basic(0xffda76),x,h+y,z,.405,.58,.405),halo=glow(scene,x,h+y,z+.16,3.8,0xff9439),pool=blob(scene,x,y+.075,z,6,6,.1,0xff8627)
 pool.material.blending=T.AdditiveBlending;lights.push({bulb,halo,pool,pos:bulb.position})
 solid(x,y,z,.32,h+.4,.32)
}
export function crate(x,z,n=1,cone=false){
 let y=height(x,z),w=cone?.58:1.04,h=cone?.92:1.04
 for(let i=0;i<n;i++){
 let g=group(scene,x,y+h*(i+.5)+.02,z)
 if(cone){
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
 compact(g);props.push([g,w,h,cone?1.05:6.7])
 }
}
// Combine rigid, opaque parts in object coordinates without merging steering,
// spinning wheels, lit glass, brake lights or indicators into the chassis.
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
const rigid=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
function coach(g,c,x,y,z,w,h,d,r=.055){
 return mesh(g,new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z)
}
export function buildCar(){
 const car=group(scene),body=group(car),wheels=[],lights=[],signals=[],black=0x211e2c,glass=new T.MeshPhongMaterial({color:0x173349,shininess:26,specular:0x847388,emissive:0x0c1421}),paint=0xfd3218
 let shade=blob(scene,0,.05,0,6.1,3.97)
 coach(body,black,0,0,0,4,.39,1.95,.11)
 coach(body,paint,0,.327,0,3.97,.59,1.91,.094)
 coach(body,paint,-.36,1.359,0,2.067,.14,1.876)
 box(body,glass,-.32,.945,0,1.995,.737,1.771)
 box(body,glass,.84,.986,0,.104,.909,1.78).rotation.z=.58
 box(body,glass,-1.536,.969,0,.103,.921,1.768).rotation.z=-.53
 box(body,black,-1.91,.833,0,.32,.053,2.059)
 box(body,red,-1.91,.885,0,.312,.061,2.06)
 coach(body,paint,1.46,.603,0,1.002,.102,1.788,.042)
 for(let s of [-1,1]){
 box(body,cream,-.36,1.431,s*.162,1.98,.015,.216)
 box(body,cream,1.485,.659,s*.162,.934,.017,.216)
 box(body,paint,-1.55,.976,s*.893,.159,.94,.096).rotation.z=-.55
 box(body,paint,.836,.982,s*.883,.105,.961,.115).rotation.z=.58
 box(body,paint,-.584,.958,s*.89,.093,.751,.094)
 // Side glass closes the quarter windows and catches a thin sky reflection.
 const pane=new T.Shape()
 pane.moveTo(-1.715,.635);pane.lineTo(-1.295,1.309);pane.lineTo(.583,1.309);pane.lineTo(1.034,.635);pane.closePath()
 let sidePane=mesh(body,new T.ShapeGeometry(pane),glass,0,0,s*.899)
 sidePane.material.side=T.DoubleSide
 box(body,black,-.17,.617,s*.96,2.234,.065,.044)
 box(body,0x405266,-.35,1.259,s*.904,1.827,.045,.009)
 box(body,0xc71b17,-.55,.314,s*.961,.022,.54,.016)
 box(body,0xc71b17,.68,.318,s*.961,.021,.54,.016)
 box(body,black,-.014,-.085,s*1.013,1.472,.142,.118)
 box(body,0xed8c48,-.012,-.051,s*1.077,1.411,.033,.016)
 for(let n=0;n<3;n++)box(body,0x771820,1.37+n*.116,.671,s*.599,.061,.029,.26)
 for(let k=0;k<2;k++)box(body,0xffcb87,-.894+k*.22,.452,s*.962,.155,.066,.028)
 for(let x of [-1.28,1.28]){
 box(body,0x271e27,x-.508,-.306,s*.911,.065,.48,.35)
 box(body,red,x-.512,-.505,s*.911,.075,.096,.36)
 }
 // A slim roof basket and four amber auxiliary rally lights.
 box(body,black,-.39,1.508,s*.77,1.82,.076,.098)
 for(let x of [-1.17,.379])box(body,0x3c3440,x,1.474,s*.77,.125,.129,.117)
 box(body,0xd73122,-.232,1.389,s*.93,1.744,.036,.038)
 for(let n of [.20,.60]){
 coach(body,black,.47,1.531,s*n,.218,.206,.344,.039)
 box(body,basic(0xffcc67),.586,1.542,s*n,.022,.112,.226)
 }
 box(body,0x40303a,-1.816,.939,s*.728,.087,.225,.079)
 if(s===1)coach(body,0x24212a,-1.90,1.057,0,.255,.091,2.06,.041)
 box(body,black,-1.98,.047,s*.81,.264,.098,.161)
 cyl(body,0x695555,-2.059,-.142,s*.688,.109,.191,10).rotation.z=PI/2
 cyl(body,black,-2.161,-.142,s*.688,.073,.021,10).rotation.z=PI/2
 box(body,cream,1.791,.35,s*.966,.275,.066,.024)
 box(body,black,1.967,-.11,s*.516,.28,.114,.211)
 box(body,0xffac29,2.132,-.099,s*.516,.082,.113,.108)

 box(body,black,-.475,.521,s*.977,.191,.051,.041)
 box(body,black,-1.87,.731,s*.693,.1,.221,.095)
 coach(body,paint,.648,.754,s*1.04,.174,.164,.25,.041)
 box(body,0x424255,.553,.763,s*1.055,.019,.099,.156)
 box(body,black,s*1.97,-.022,0,.231,.168,2.022)
 let disc=cyl(body,cream,-.015,.318,s*.967,.242,.027,24);disc.rotation.x=PI/2
 label(body,'19',-.015,.319,s*.984,.39,.33,'#202334').rotation.y=s<0?PI:0
 for(let x of [-1.28,1.28])for(let i=-3;i<=3;i++){
 let a=i*.426;box(body,black,x+.59*sin(a),-.176+.59*cos(a),s*1.027,.294,.136,.289).rotation.z=-a
 box(body,0x564350,x+.589*sin(a),-.176+.589*cos(a),s*1.173,.252,.069,.014).rotation.z=-a
 if(!(i%2))cyl(body,0xac9890,x+.589*sin(a),-.176+.589*cos(a),s*1.186,.019,.022,6).rotation.x=PI/2
 }
 for(let x of [-1,1]){
 let m=box(body,basic(0xffaf15),x*2.098,.524,s*.871,.094,.096,.139)
 signals.push({s,indicator:m})
 signals.push({s,indicator:glow(body,x*2.147,.536,s*.894,.85,0xff7310)})
 }
 for(let p of [.36,.674]){
 cyl(body,black,2.02,p>.4?.35:.115,s*p,p>.4?.22:.16,.126,16).rotation.z=PI/2
 cyl(body,basic(0xffedb5),2.101,p>.4?.35:.115,s*p,p>.4?.164:.113,.063,16).rotation.z=PI/2
 }
 box(body,black,-2.014,.35,s*.703,.062,.281,.391)
 for(let j=-1;j<=1;j++)box(body,basic(j===1?0xff8616:0xff3120),-2.057,.35,s*(.703+.109*j),.054,.191,.081)
 if(s===1)box(body,0x403046,-2.027,.581,0,.046,.071,1.765)
 lights.push(glow(body,-2.13,.345,s*.706,1.218,0xff1908))
 lights.push(box(body,basic(0xff8664),-2.094,.35,s*.703,.054,.214,.319))
 }
 for(let x of [-1.173,.39])box(body,black,x,1.501,0,.09,.067,1.67)
 beam(body,black,V(-1.18,1.513,-.69),V(-1.449,2.04,-.69),.019)
 box(body,0x492f3b,2.092,-.041,0,.115,.189,.72)
 for(let i=-2;i<=2;i++)box(body,0xaaa9ae,2.159,-.041,i*.119,.03,.106,.045)
 box(body,black,2.004,.34,0,.054,.292,1.152)
 for(let j=0;j<3;j++)box(body,0x616678,2.044,.25+.078*j,0,.022,.031,.91)
 label(body,'KS 19',-2.012,.36,0,.703,.244,'#241a25','#ffbf22').rotation.y=-PI/2
 compact(body)
 for(let [x,z] of wheelPositions){
 let w=group(car,x,-.16,z),s=Math.sign(z)
 cyl(w,black,0,0,0,.467,.366,24).rotation.x=PI/2
 for(let j=0;j<20;j++){let a=TAU*j/20;box(w,0x30293a,.461*cos(a),.461*sin(a),0,.047,.096,.383).rotation.z=a}
 for(let [d,c,r] of [[.188,cream,.329],[.207,black,.233],[.218,cream,.149],[.23,ink,.073]])cyl(w,c,0,0,s*d,r,.028,16).rotation.x=PI/2
 for(let i=0;i<6;i++)cyl(w,cream,.183*cos(i*PI/3),.183*sin(i*PI/3),s*.226,.031,.023,6).rotation.x=PI/2
 for(let i=0;i<8;i++){
 let b=i*PI/4
 box(w,0xffedc1,.226*cos(b),.226*sin(b),s*.224,.163,.05,.024).rotation.z=b
 }
 cyl(w,0xff5127,0,0,s*.248,.071,.028,8).rotation.x=PI/2
 compact(w);wheels.push(w)
 }
 return {car,shade,wheels,lights,signals}
}
