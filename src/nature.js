import {Branches} from './branches.js'
import {crownDetail,groundTile,wetTile} from './detail.js'
import {growFlowers,plant,localFlowers} from './wildflowers.js'
import {foliage} from './foliage.js'
import {dressShore} from './coast.js'
import {pine,growPines} from './pines.js'
import {finish,shelter} from './materials.js'
import {air,skyGLSL} from './sky.js'
import {seaMaterial} from './water.js'
import {axle} from './motor.js'
import * as T from 'three'
import {V,PI,TAU,rand,cos,sin,pick,abs,max,min,height,solid,groundGeometry,approach,stops,green,shore,clamp,distance,WATER,smooth} from './land.js'
import {scene,batch,box,cyl,mesh,rock,beam,group,wood,ink,cream,red,animations,mat,blob} from './art.js'
const time=air.clockTime,night=air.moonlight,focus={value:V()}
export function setFocus(car){focus.value.copy(car);localFlowers(car)}
export function ground(){
 const bed=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,shadowSide:T.BackSide})
 // A mipmapped noise field sampled at four scales keeps the fine grit stable
 // when the camera moves. The wheel bands follow the actual road network.
 bed.onBeforeCompile=s=>{
 Object.assign(s.uniforms,air,{time,focus,shelter})
 s.vertexShader='attribute vec4 surface; varying vec3 soilPos; varying vec4 lane;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 soilPos=position;lane=surface;`)
 s.fragmentShader=skyGLSL+'uniform sampler2D shelter;uniform float time;uniform vec3 focus;varying vec3 soilPos;varying vec4 lane;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 p=soilPos.xz;
 vec4 cloud=texture2D(noiseMap,p*.00163);
 vec4 clod=texture2D(noiseMap,p*.0069);
 vec4 grit=texture2D(noiseMap,p*.038);
 vec4 sand=texture2D(noiseMap,p*.157);
 float grain=.53*cloud.x+.28*clod.y+.13*grit.y+.06*sand.w;
 float dist=lane.x+.36*(cloud.y-.5)+.19*(clod.y-.5)+.12*(grit.w-.5);
 float track=abs(dist-1.08);
 float rut=1.-smoothstep(.07,.24+.53*clod.z,track);
 float lip=1.-smoothstep(.015,.23,abs(track-.43));
 float outer=smoothstep(1.7,3.8,dist);
 float tint=(grain-.5)*.49+(grit.x-.5)*.119+(sand.x-.5)*.132;
 float bits=smoothstep(.72,.93,grit.x)*(.45+.55*clod.z);
 float specks=smoothstep(.76,.95,sand.z);
 vec3 dirt=diffuseColor.rgb;
 dirt*=1.+tint-.31*rut*(.4+clod.x)+.093*lip-.09*outer-.31*bits+.23*specks;
 dirt*=mix(vec3(1.06,1.02,.93),vec3(.85,.89,.82),cloud.z);
 // Small flush grains have a lit cap, a sun-facing edge and a contact rim.
 vec2 cell=p*7.7;
 vec4 seed=texture2D(noiseMap,(floor(cell)+.5)/256.);
 vec2 pebble=(fract(cell)-.5+(seed.xy-.5)*.49)*vec2(1.,1.32);
 float range=length(soilPos-cameraPosition);
 float gritFade=(1.-smoothstep(8.,22.,range))*smoothstep(.55,.88,seed.w)*(1.-.67*rut);
 float rad=length(pebble)/(.085+.12*seed.z);
 float grainCap=1.-smoothstep(.64,1.08,rad);
 float rim=1.-smoothstep(.91,1.57,rad);
 float slope=dot(pebble,solar.xz);
 dirt*=1.+gritFade*((.17+seed.x*.47+slope*1.96)*grainCap-.48*rim);
 // Broken flint along the shoulders, with a shallower scattering
 // between the ruts. Keep the texture stable at grazing angles.
 vec2 chips=p*3.47+(clod.xy-.5)*.29;
 vec4 flint=texture2D(noiseMap,(floor(chips)+.5)/256.);
 vec2 r=(fract(chips)-.5+(flint.yz-.5)*.54)*vec2(1.,1.24);
 float bed=(1.-smoothstep(10.,27.,range))*smoothstep(.69,.98,flint.x+.32*outer)*(1.-rut*.71);
 float d=max(length(r)*.89,abs(r.x*.74+r.y*.67))-(.063+.094*flint.a);
 float peb=bed*(1.-smoothstep(-.024,.018,d));
 float penumbra=bed*(1.-smoothstep(-.031,.057,d-length(solar.xz)*.018));
 dirt*=1.-.48*penumbra;
 dirt=mix(dirt,vec3(.39,.283,.173)*max(.13,.35+flint.g+.86*dot(normalize(r+.0001),solar.xz)),peb);
 float mud=lane.y;
 float puddle=smoothstep(.46,.555,mud*(.45*cloud.y+.37*clod.w+.09*grit.x+.37*rut));
 dirt=mix(dirt,vec3(.12,.054,.03)+lane.w*vec3(.043,.061,.055),puddle*.85);
 float skid=length(focus.xz-p);
 float ripple=sin(skid*16.-time*9.)*(1.-smoothstep(1.,4.7,skid));
 float flash=smoothstep(.79,.92,clod.w*.61+grit.y*.29+.08*sin(p.y*18.+time*2.)+.13*ripple);
 dirt+=puddle*.027*(cloud.w*.58+flash);
 // The darkest, rippling patches are the deepest parts of the two silt beds.
 float basin=smoothstep(.35,.68,lane.w+.14*(clod.w-.5)+.08*(grit.w-.5));
 float streak=sin(p.x*3.+sin(p.y*1.33)+clod.x*3.+.45*time)+sin(p.y*17.+cloud.y*5.+ripple*1.6+clod.y*4.);
 float shine=smoothstep(1.69,1.96,streak)*(.3+.7*clod.z);
 vec3 silt=mix(vec3(.047,.024,.021),vec3(.132,.076,.056),cloud.z)+.045*clod.x;
 dirt=mix(dirt,silt+shine*vec3(.46,.341,.239)+.015*ripple,basin*.92);
 dirt+=vec3(.106,.066,.029)*4.*basin*(1.-basin)*smoothstep(.42,.9,clod.z);
 float waterline=1.-smoothstep(-.54,-.055,soilPos.y+.067*(clod.x-.5)+.042*(grit.w-.5));
 float wet=max(waterline,max(puddle,basin)*lane.z);
 float stone=clamp(bits*.76+specks*.47,0.,1.);
 float shelterA=texture2D(shelter,(p+vec2(610.,385.))*2.4/vec2(3360.,2520.)).r;
 vec3 base=diffuseColor.rgb*(.94+tint*.85);
 base*=mix(vec3(1.),vec3(.65,1.04,.89),smoothstep(-.06,.08,soilPos.y));
 float edge=clamp(lane.z+(grit.r+clod.z-1.)*lane.z*(1.-lane.z)*1.37,0.,1.);
 vec3 soil=mix(base,dirt,edge);
 soil*=mix(vec3(.79,.85,.85),vec3(.43,.48,.51),waterline);
 soil*=1.+.17*(cloud.w-.5)+.23*(clod.r-.5)+.28*(grit.g-.5)+.32*(sand.w-.5)-.12*stone;
 float cliff=1.-smoothstep(.42,.93,dot(normalize(vNormal),viewMatrix[1].xyz));
 soil=mix(soil,vec3(.182,.128,.09)*(.64+.82*grit.y),cliff*.57);
 // Two scrolling interference fields concentrate sunlight on the shallow bed.
 float ca=sin(9.*p.x+sin(7.*p.y+time)+time*.71)+sin(11.*p.y+sin(4.4*p.x-time*.71));
 soil*=1.+(1.-smoothstep(-.68,-.46,soilPos.y))*(1.-moonlight)*1.12*(1.-smoothstep(.01,.27,abs(ca)));
 diffuseColor.rgb=soil;
 float bump=(.33*clod.x+.19*grit.z+.16*sand.r-.21*rut*lane.z+.28*stone+.64*gritFade*grainCap*lane.z+.49*peb*lane.z);
 `).replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 roughnessFactor=mix(.89-.1*stone,.112+.065*cloud.r,wet);
 `).replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 normal=normalize(normal-vec3(dFdx(bump),dFdy(bump),0.)*mix(.61,.062,wet));
 `).replace('#include <opaque_fragment>',`
 vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
 vec3 ray=reflect(normalize(soilPos-cameraPosition),nWorld);
 float gloss=pow(1.-clamp(dot(nWorld,ray),0.,1.),4.);
 outgoingLight+=atmosphere(ray)*wet*(.057+.49*gloss);
 outgoingLight*=mix(.45,1.,shelterA)*sunCover(soilPos);
 #include <opaque_fragment>
 `)
 }
 const sea=seaMaterial(focus)
 for(let {geo,sea:surface} of groundGeometry()){
 if(geo){let land=mesh(scene,geo,bed);land.castShadow=detailed;if(detailed)groundTile(land)}
 if(!surface)continue
 if(detailed)wetTile(surface)
 let water=mesh(scene,surface,sea);water.castShadow=false;water.renderOrder=1
 }
 for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)if(x||z){
 let g=new T.PlaneGeometry(1400,1050,128,96);g.rotateX(-PI/2);g.translate(90+x*1400,WATER,140+z*1050);g.setAttribute('depthToBed',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(5),1))
 let m=mesh(scene,g,sea);m.castShadow=false;m.renderOrder=1
 }
}
export let detailed=true
export function setDetail(enabled){detailed=enabled}
const crowns=[],occupied=[],cherries=[]
export function tree(x,z,size=1,kind=1,base=height(x,z)){
 let y=base,s=size
 const sakura=kind===2||kind===6||kind===7
 if(sakura)cherries.push({x,y,z,s})
 occupied.push([x,z])
 const limbs=detailed&&kind?new Branches(x,y,z,s):null
 if(!limbs)finish(cyl(batch,0x73523c,x,y+1.34*s,z,.17*s,2.83*s,9,.087*s),4)
 solid(x,y,z,.35*s,3.55*s,.35*s)
 if(!kind){
 if(detailed){
 pine(x,y,z,s)
 cyl(batch,0x4d3827,x,y+3.68*s,z,.105*s,2.6*s,6,.02*s)
 }else for(let j=0;j<3;j++)cyl(batch,[0x105042,0x207452,0x4c943e][j],x,y+s*(2.08+j*1.11),z,s*(1.56-.25*j),s*(2.76-.12*j),9,.022)
 return
 }
 for(let i=0;i<5;i++){
 let a=i*2.4,r=i===4?0:rand(.58,1.09)*s*(sakura?1.38:1)
 let p=V(x+cos(a)*r,y+s*(i===4?4.1:rand(2.4,3.44)),z+sin(a)*r)
 if(limbs)limbs.fork(p,i)
 else beam(batch,0x8e472d,V(x,y+1.37*s,z),p,.084*s)
 crown(...p,s*(i===4?1.26:rand(.89,1.29))*(sakura?1.14:1),kind)
 }
 limbs?.bake()
}
function crown(x,y,z,r,kind){
 const c=[0x79932c,0xce5922,0xe18fa7,0xd79428,0xaf4741,0x829c42,0xc485ac,0xe9a9b5][kind%8]
 finish(rock(batch,c,x,y,z,r*.582,r*.587,r*.582),3)
 crowns.push([x,y,z,r,c,kind===2||kind>5])
}
export function leaves(){
 if(detailed){growPines();dressShore();growFlowers(focus)}
 // Billboards on the canopy shell with a shared gust field.
 let bins=new Map()
 for(let item of crowns){let k=Math.floor(item[0]/12)+','+Math.floor(item[2]/12);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(item)}
 const mat=leafMaterial()
 for(let items of bins.values()){
 const geo=leafCloud(items)
 let m=mesh(scene,geo,mat);m.castShadow=false;if(detailed)crownDetail(m)
 }
}
export function leafMaterial(){
 let mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,air,{time,canopy:foliage.leaves})
 s.fragmentShader='varying vec2 petal; uniform sampler2D canopy; uniform vec3 solar; uniform float moonlight;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec4 spray=texture2D(canopy,.5+petal*.5);
 if(spray.a<.30)discard;
 float midrib=smoothstep(.88,.99,spray.g);
 diffuseColor.rgb*=.119+1.17*spray.r+.13*midrib+.164*spray.b;
 if(diffuseColor.r>diffuseColor.g*1.1)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.076,.092,.032),.56*(1.-smoothstep(.15,.43,spray.r)));
 `).replace('#include <opaque_fragment>',`
 float back=pow(max(0.,dot(normalize(vViewPosition),-(mat3(viewMatrix)*solar))),3.);
 float transmission=(.23+.62*spray.b)*(.10+.78*back)*(1.-moonlight);
 outgoingLight+=diffuseColor.rgb*vec3(1.,.87,.62)*transmission;
 #include <opaque_fragment>
 `)
 s.vertexShader='varying vec2 petal;uniform float time;attribute vec2 offset;\n'+s.vertexShader.replace('#include <begin_vertex>',`
 vec3 transformed=position;
 petal=vec2((gl_VertexID%4==0||gl_VertexID%4==3)?-1.:1.,gl_VertexID%4<2?-1.:1.);
 vec3 centre=position;
 #ifdef USE_INSTANCING
 centre=(instanceMatrix*vec4(position,1.)).xyz;
 #endif
 transformed.x+=.069*sin(time*1.56+centre.z*.69+centre.x*.57);
 float spread=inversesqrt(1.-.67*smoothstep(30.,78.,length(centre-cameraPosition)));
 vec3 shift=spread*(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*offset.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*offset.y);
 #ifdef USE_INSTANCING
 shift=transpose(mat3(instanceMatrix))*shift/length(instanceMatrix[0].xyz);
 #endif
 transformed+=shift;` )
 }
 return mat
}
export function leafCloud(items,count){
 let p=[],u=[],col=[],nor=[],ix=[]
 for(let [x,y,z,r,c,sakura,bush] of items){
 let n=count|| (bush?24:sakura?245:x<70&&z<56?161:94)
 for(let j=0;j<n;j++){
 let a=rand(0,TAU),v=rand(-1,1),k=Math.sqrt(1-v*v),dx=cos(a)*k,dz=sin(a)*k
 let l=r*rand(.625,1.17)*(1+.18*sin(a*5+v*5+x)+.104*cos(a*3+v*11+z)),size=rand(.207,.365)*Math.sqrt(r)*(n<100?1.38:1),b=rand(0,PI),base=p.length/3
 let color=new T.Color(c).multiplyScalar(rand(.73,1.35)*(.83+.44*v))
 color.lerp(new T.Color(sakura?0x921466:0x70123e),max(0,-v)*.54)
 if(sakura)color.lerp(new T.Color(0xffddd8),rand(.02,.45)*max(.23,.66+v*.54))
 for(let i=0;i<4;i++){p.push(x+l*dx,y+l*v*.86-.17*r*k*k,z+l*dz);nor.push(dx,v+.18,dz);col.push(...color);u.push(size*cos(b+i*PI/2),size*sin(b+i*PI/2))}
 ix.push(base,base+1,base+2,base+2,base+3,base)
 }
 }
 let geo=new T.BufferGeometry();for(let [n,a,s] of [['position',p,3],['normal',nor,3],['offset',u,2],['color',col,3]])geo.setAttribute(n,new T.Float32BufferAttribute(a,s));geo.setIndex(ix)
 return geo
}
export function flora(){
 for(let [x,z,r,k] of [[-8.97,-4,.79,7],[-13.65,-2,1.1,1],[-7.24,-5.35,.49,0],[9.46,-4.75,.91,2],[11.3,-1.62,.76,1],[14.5,-3,1,3],[-13,.5,.75,0],[11.53,10,.83,1],[9.69,12,.87,0],[-12.2,9.3,.96,2],[14,7,.92,0],[37,83,.92,2],[55,80,.92,1],[33,85,.8,4],[77,117,.96,1],[87,119,.85,3]])tree(x,z,r,k)
 for(let [x,z,r,k] of [[14,40.5,1.12,2],[26.5,43,1.23,6],[24.3,50.5,1.02,2],[11.3,49.5,.87,7],[15.4,34,.84,7],[13.2,57,.83,6],[31.6,39.6,.86,7],[36,36,1.12,2],[28,56,1.1,2],[-16,34.4,1.14,2],[-26,37.8,1,6],[-31,27,1.17,7],[-12.6,23.5,.97,2],[9,25,.86,6],[38,6,1,2],[49,12,1.08,6],[65,34,1,7],[75.4,48,1.13,2],[87,43.5,.88,6],[101,68,.93,2],[100,81,.98,2],[126,113,1.12,6],[148,37,1.2,2],[161,38,1.03,6],[213,45,1.03,7],[186,111,.84,2],[203,143,1.24,2],[218,143,.93,6],[262,66,1.03,7],[247,127,.97,2],[23,132,.9,6],[35,134,.94,2],[78,112,1.06,2],[86,109,.84,6],[52.4,82.1,.84,7],[-19.8,5.3,.87,2]])tree(x,z,r,k)
 for(let j=0;j<1600;j++){
 let x=rand(-93,279),z=rand(-4,165)
 if((x>10&&x<31&&z>33&&z<54)||approach(x,z)||shore(x,z)<1.9||distance(x,z)<5.98||green(x,z)<.8||stops.some(q=>Math.hypot(x-q.x,z-q.z)<10)||abs(x)<17&&z<16||occupied.some(([a,b])=>(a-x)**2+(b-z)**2<12))continue
 if(rand()<.18){let y=height(x,z);rock(batch,pick([0x826b63,0x615262,0x8d716a]),x,y,z,1.54,rand(.7,1.89),1.49);solid(x,y,z,1.94,1.3,1.83)}
 else tree(x,z,rand(.64,1.38),rand()<(x>130?.63:.36)?0:pick([1,2,3,4,5,6,7]))
 }
 for(let j=0;j<1200;j++){
 let x=rand(-60,154),z=rand(-5,160)
 if((x>10&&x<31&&z>33&&z<54)||approach(x,z)||shore(x,z)<.3||green(x,z)<.66||abs(x+49)<10&&abs(z-61)<4||abs(x)<7&&z<0)continue
 let y=height(x,z)
 for(let k=0;k<3;k++){
  const bush=rock(batch,pick([0x839437,0x47702e,0x77832b,0x92a442]),x+rand(-.61,.61),y+.21,z+rand(-.43,.43),rand(.27,.69))
  if(detailed){
   const radius=bush.scale.x
   bush.scale.multiplyScalar(.71)
   finish(bush,3)
   crowns.push([...bush.position,radius,bush.material.color.getHex(),false,true])
  }
 }
 }
 for(let j=0;j<2600;j++){
 let x=rand(-49,99),z=rand(-7,60)
 if(approach(x,z)||shore(x,z)<.5||distance(x,z,0)<5.7)continue
 let y=height(x,z)
 if(abs(x)<7.8&&z<-.5&&z>-3.6)continue
 if(green(x,z)>.41){
 let c=pick([cream,0xffdf32,0xfb7b60,0xb78bff,cream])
 for(let i=0;i<3;i++){let a=x+rand(-.38,.38),b=z+rand(-.37,.37),h=rand(.46,.79)
 if(detailed){plant(a,height(a,b),b,h,c);continue}
 cyl(batch,0x618425,a,y+h*.5,b,.019,h,4)
 cyl(batch,c,a,y+h,b,.057,.105,6,.108)
 }
 }else box(batch,pick([0xdf9057,0xf5af65,0xffd68c,0xd58446]),x,y+.016,z,rand(.038,.152),.011,rand(.052,.15),rand(0,PI))
 }
}
// Curved petal silhouettes. Only the local grove is animated each frame.
export function blossomWind(){
 const geo=new T.OctahedronGeometry(1,0),m=new T.InstancedMesh(geo,new T.MeshLambertMaterial({emissive:0x5a1832}),520)
 m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m)
 const colors=[0xffd5ec,0xff95bc,0xffb3de,0xffd8d1,0xf0baf9].map(v=>new T.Color(v))
 const o=new T.Object3D()
 let clusters=[]
 for(let q of cherries){
 let particles=[]
 for(let i=0;i<34;i++){
 let a=rand(0,TAU),w=rand(.62,2.77)*q.s
 particles.push({x:q.x+cos(a)*w,z:q.z+sin(a)*w,phase:rand(),rate:rand(.106,.182),a,r:rand(.063,.116)})
 if(i<14){
 let x=q.x+cos(a)*w*1.72,z=q.z+sin(a)*w*1.71
 if(!approach(x,z)&&shore(x,z)>.4&&distance(x,z,0)>5.6)
 box(batch,pick([0xffaaa8,0xffb3ce,0xffd8d1]),x,height(x,z)+.024,z,.128,.018,.069,a)
 }
 }
 clusters.push({q,particles})
 }
 for(let i=0;i<520;i++)m.setColorAt(i,colors[i%5])
 let last=V(),lastT=0
 animations.push(t=>{
 let n=0,speed=min(1,last.distanceTo(focus.value)/max(.001,t-lastT)/8)
 last.copy(focus.value);lastT=t
 for(const {q,particles} of clusters){
 if((q.x-focus.value.x)**2+(q.z-focus.value.z)**2>420)continue
 for(let b of particles){
 if(n>=520)break
 const f=(t*b.rate+b.phase)%1,flutter=t*1.63+b.a
 let x=b.x+f*4.12+sin(flutter)*.87,z=b.z+sin(f*5+b.a)*.79+f*1.43,y=q.y+(1-f)*3.95*q.s+.128*cos(2*flutter)
 let dx=x-focus.value.x,dz=z-focus.value.z,k=max(0,1-(dx*dx+dz*dz)/12)*speed
 o.position.set(x+dx*k,max(height(x,z)+.046,y)+1.08*k,z+dz*k)
 o.rotation.set(flutter*1.85,f*10+b.a,t+b.a)
 o.scale.set(1,.286,.677).multiplyScalar(b.r*min(1,f*11,(1-f)*9))
 o.updateMatrix();m.setMatrixAt(n++,o.matrix)
 }
 }
 m.count=n;m.visible=n>0;if(n)m.instanceMatrix.needsUpdate=true
 })
}
export class Meadow{
 constructor(){
 this.chunks=new Map();this.pressed=new Set()
 this.mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 this.rings=[]
 for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++)if(a*a+b*b<=31)this.rings.push([a,b,a*a+b*b])
 this.rings.sort((a,b)=>a[2]-b[2])
 this.mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{time,focus,night,shelter,solar:air.solar,tuft:foliage.grass})
 s.fragmentShader='uniform float night;uniform vec3 solar;uniform sampler2D tuft;varying vec2 strand;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>',`
 vec4 bladeTex=texture2D(tuft,strand);
 if(bladeTex.a<.29)discard;
 diffuseColor.rgb*=.32+.91*bladeTex.r+.12*bladeTex.g;
 #include <normal_fragment_begin>
 if(!gl_FrontFacing)normal=-normal;
 `).replace('#include <opaque_fragment>',`
 float backLight=pow(max(0.,dot(normalize(vViewPosition),-mat3(viewMatrix)*solar)),4.);
 outgoingLight+=diffuseColor.rgb*vec3(.97,.82,.43)*(.062+.39*backLight*bladeTex.b)*(1.-night*.9);
 #include <opaque_fragment>`)
 s.vertexShader='uniform sampler2D shelter;uniform float time;uniform vec3 focus;attribute vec2 blade;varying vec2 strand;\n'+s.vertexShader.replace('#include <begin_vertex>',`
 vec3 transformed=position;
 int edge=gl_VertexID%3;
 strand=edge==2?vec2(.5,1.):vec2(float(edge),0.);
 if((gl_VertexID/3)%2==1)strand.x=1.-strand.x;
 vColor.rgb*=mix(.38,1.,texture2D(shelter,(position.xz+vec2(610.,385.))*2.4/vec2(3360.,2520.)).r);
 float gust=sin(position.x*.55+position.z*.41-time*1.91+.67*sin(time*.89+position.z*.31))*.5+.5;
 float breeze=gust*gust+.19*sin(position.x*3.1-time*3.2+position.z);
 float f=1.-smoothstep(25.,34.,length(position.xz-focus.xz));
 transformed.y+=blade.x*f*blade.y;
 transformed.x+=blade.x*f*blade.y*(.026+breeze*.49);
 transformed.z+=blade.x*f*blade.y*(.097+breeze*.22);
 vColor.rgb*=.83+blade.x*gust*.44+.22*sin(position.x*.83+position.z*.53);
 transformed.x+=.22*blade.x*blade.y*sin(position.x*16.49+position.z*17.14);
 transformed.z+=.24*blade.x*blade.y*cos(position.z*14.19-position.x*6.37);`)
 }
 }
 add(i,j){
 // Stable stratified placement and direct buffer writes avoid tile-boundary
 // garbage collection and prevent grass from changing after a return visit.
 const blades=[],x0=i*7,z0=j*7,sz=33,count=sz*sz
 let seed=(i*73856093^j*19349663^21327)>>>0
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 let points=new Float32Array(count*18),colors=new Float32Array(count*18),data=new Float32Array(count*12),normals=new Float32Array(count*18)
 const tip=new T.Color(),root=new T.Color(),gold=new T.Color(0xc8b154),lime=new T.Color(0x88af50),rust=new T.Color(0x48351b),olive=new T.Color(0x253d1a)
 for(let k=0;k<count;k++){
 const x=x0+(k%sz+rng())*7/sz,z=z0+(Math.floor(k/sz)+rng())*7/sz,g=green(x,z)
 if(g<.16||abs(x+49)<10&&abs(z-61)<4)continue
 let h=height(x,z)-.018,b=g*(.19+rng()**1.3*.62)*(.89+.21*sin(.7*x+.37*z)+.115*cos(1.71*x-z)),w=.095+rng()*.106,r=rng()*1.57-.785
 if(abs(x)<7.3&&z> -3.4&&z<.4)b*=.29
 let index=blades.length*6
 blades.push({x,z,index})
 tip.copy(gold).lerp(lime,.68+.3*cos(.55*x+.26*z+.62*sin(z))).multiplyScalar(.78+rng()*.47)
 root.copy(rust).lerp(olive,rng())
 for(let n=0;n<2;n++){
 const dx=cos(r)*w,dz=sin(r)*w,l=(index+n*3)*3
 const down=x>129||z>170?height(x-dx,z-dz)-.02:h,up=x>129||z>170?height(x+dx,z+dz)-.02:h
 points.set([x-dx,down,z-dz,x+dx,up,z+dz,x,h,z],l)
 root.toArray(colors,l);root.toArray(colors,l+3);tip.toArray(colors,l+6)
 normals.set([0,.93,.35,0,.93,.35,0,1,.05],l)
 data.set([0,1,0,1,b,1],(index+n*3)*2)
 r+=1.571
 }
 }
 let geo=new T.BufferGeometry()
 for(let [n,v,s] of [['position',points,3],['normal',normals,3],['color',colors,3],['blade',data,2]])geo.setAttribute(n,new T.BufferAttribute(v.slice(0,blades.length*6*s),s))
  let m=mesh(scene,geo,this.mat);m.castShadow=false;m.visible=!!blades.length;geo.computeBoundingSphere();geo.boundingSphere.radius+=1
 let q={i,j,m,blades,attr:geo.attributes.blade}
 this.chunks.set(i+','+j,q);return q
 }
 set(b,v){let a=b.chunk.attr;a.setY(b.index+2,v);a.setY(b.index+5,v);a.needsUpdate=true}
 restore(){for(let b of this.pressed)this.set(b,1);this.pressed.clear()}
 tick(car,ground,t){
 let p=car.position,f=V(1,0,0).applyQuaternion(car.quaternion),i=Math.floor(p.x/7),j=Math.floor(p.z/7),hits=0
 let budget=2
 for(let [di,dj,r] of this.rings){
 let a=i+di,b=j+dj,key=a+','+b,q=this.chunks.get(key)
 if(!q){
 if(r>9&&budget--<=0)continue
 q=this.add(a,b)
 }
 if(!ground||abs((a+.5)*7-p.x)>5.89||abs((b+.5)*7-p.z)>5.89)continue
 for(let blade of q.blades){
 let dx=blade.x-p.x,dz=blade.z-p.z
 if(abs(dx*f.x+dz*f.z)>axle+.3||abs(abs(dx*f.z-dz*f.x)-.94)>.415)continue
 if(!this.pressed.has(blade))hits++
 if(!this.pressed.has(blade)||t-blade.down>13)this.set({...blade,chunk:q},.018)
 blade.chunk=q;blade.down=t;this.pressed.add(blade)
 }
 }
 for(let b of this.pressed){if(t-b.down>13){this.set(b,min(1,.018+(t-b.down-13)*.178));if(t-b.down>19)this.pressed.delete(b)}}
 if(this.chunks.size>182)for(let [key,q] of this.chunks)if((abs(q.i-i)>6||abs(q.j-j)>6)&&!q.blades.some(b=>this.pressed.has(b))){q.m.removeFromParent();q.m.geometry.dispose();this.chunks.delete(key)}
 return hits
 }
}
