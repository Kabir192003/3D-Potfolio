import {axle} from './motor.js'
import * as T from 'three'
import {V,PI,TAU,rand,cos,sin,pick,abs,max,min,height,solid,groundGeometry,approach,stops,green,shore,clamp,distance,tide,WATER,smooth,clear} from './land.js'
import {scene,batch,box,cyl,mesh,rock,beam,group,wood,ink,cream,red,animations,mat,blob} from './art.js'
const time={value:0},night={value:0},warm={value:0},focus={value:V()}
export function weather(t,dusk,moon,car){time.value=t;night.value=moon;warm.value=dusk;focus.value.copy(car)}
export function ground(){
 const bed=new T.MeshLambertMaterial({vertexColors:true})
 // A mipmapped noise field sampled at four scales keeps the fine grit stable
 // when the camera moves. The wheel bands follow the actual road network.
 const pixels=new Uint8Array(256*256*4)
 let seed=4741
 for(let i=0;i<pixels.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;pixels[i]=seed>>>24}
 const noise=new T.DataTexture(pixels,256,256,T.RGBAFormat)
 noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipMapLinearFilter
 noise.generateMipmaps=true;noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true
 bed.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{soilNoise:{value:noise},time,focus})
 s.vertexShader='attribute vec4 surface; varying vec2 soilPos; varying vec4 lane;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 soilPos=position.xz;lane=surface;`)
 s.fragmentShader='uniform sampler2D soilNoise;uniform float time;uniform vec3 focus;varying vec2 soilPos;varying vec4 lane;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 p=soilPos;
 vec4 cloud=texture2D(soilNoise,p*.00163);
 vec4 clod=texture2D(soilNoise,p*.0069);
 vec4 grit=texture2D(soilNoise,p*.038);
 vec4 sand=texture2D(soilNoise,p*.157);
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
 dirt*=1.+tint-.205*rut*(.54+clod.x)+.067*lip-.09*outer-.31*bits+.23*specks;
 dirt*=mix(vec3(1.06,1.02,.93),vec3(.85,.89,.82),cloud.z);
 float mud=lane.y;
 float puddle=smoothstep(.46,.555,mud*(.45*cloud.y+.37*clod.w+.09*grit.x+.37*rut));
 dirt=mix(dirt,vec3(.12,.054,.03)+lane.w*vec3(.043,.061,.055),puddle*.85);
 float skid=length(focus.xz-p);
 float ripple=sin(skid*16.-time*9.)*(1.-smoothstep(1.,4.7,skid));
 float flash=smoothstep(.79,.92,clod.w*.61+grit.y*.29+.08*sin(p.y*18.+time*2.)+.13*ripple);
 dirt+=puddle*(.15+.09*lane.w)*(cloud.w*.58+flash);
 // The darkest, rippling patches are the deepest parts of the two silt beds.
 float basin=smoothstep(.35,.68,lane.w+.14*(clod.w-.5)+.08*(grit.w-.5));
 float streak=sin(p.x*3.+sin(p.y*1.33)+clod.x*3.+.45*time)+sin(p.y*17.+cloud.y*5.+ripple*1.6+clod.y*4.);
 float shine=smoothstep(1.69,1.96,streak)*(.3+.7*clod.z);
 vec3 silt=mix(vec3(.047,.024,.021),vec3(.132,.076,.056),cloud.z)+.045*clod.x;
 dirt=mix(dirt,silt+shine*vec3(.46,.341,.239)+.015*ripple,basin*.92);
 dirt+=vec3(.106,.066,.029)*4.*basin*(1.-basin)*smoothstep(.42,.9,clod.z);
 diffuseColor.rgb=mix(diffuseColor.rgb*(.96+tint*.43),dirt,lane.z);
 `)
 }
 const sea=new T.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:.91,depthWrite:false})
 sea.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{time,night,warm,focus})
 s.vertexShader='uniform float time; attribute float depthToBed; varying float wet; varying vec2 uvSea;\n'+s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position;
 uvSea=position.xz;
 float wave=.045*sin(position.x*.93+position.z*.37+time*1.6)+.018*sin(position.z*1.4-time*1.81);
 transformed.y+=wave;wet=depthToBed+wave;`)
 s.fragmentShader='uniform vec3 focus;uniform float time;uniform float night;uniform float warm;varying float wet; varying vec2 uvSea;\n'+s.fragmentShader.replace('#include <color_fragment>',`
 vec2 p=uvSea;
 float a=sin(p.x*1.1+p.y*.47+time*1.18)+sin(p.y*1.49-time*.82);
 vec3 shallow=mix(vec3(.123,.77,.57),vec3(.16,.18,1.),night);
 vec3 deep=mix(vec3(.012,.085,.202),vec3(.068,.044,.51),night);
 vec3 col=mix(shallow,deep,smoothstep(.04,1.9,wet+.06*a));
 col=mix(vec3(.62,.85,.58),col,smoothstep(.0,.32,wet));col+=vec3(.003,.01,.017)*a;
 float line1=1.-smoothstep(.007,.027,abs(wet-.088-.033*a));
 float line2=1.-smoothstep(.006,.016,abs(wet-.28-.067*a));
 float glint=sin(p.x*1.84+p.y*1.15+time)+sin(p.y*13.+time*2.35+.63*sin(p.x*2.12))+sin(p.y*4.9-p.x*.75-time);
 float crest=smoothstep(2.74,2.95,glint);
 float radial=length(p-focus.xz);
 float disturbance=(1.-smoothstep(.2,.8,focus.y))*(1.-smoothstep(1.3,4.,radial));
 float wake=1.-smoothstep(.03,.13,abs(sin(radial*5.2-time*4.8+a*.86)));
 float foam=max(crest,max(line1*smoothstep(-1.35,.04,a),line2*smoothstep(-.4,.75,-a)));
 foam=max(foam,wake*disturbance*.61);
 float glitter=smoothstep(1.84,2.91,glint)*(.5+.5*sin(p.x*1.39+p.y*.54+time*.69));
 col+=vec3(.11,.18,.23)*glitter;
 col=mix(col,vec3(.017,.041,.14),.36*disturbance);
 diffuseColor.rgb=mix(col,vec3(1.,1.,.98),foam);
 diffuseColor.a=mix(.53,.963,smoothstep(.0,.87,wet));`).replace('#include <opaque_fragment>',`outgoingLight+=vec3(.043,.029,.177)*night+foam*.47+vec3(.15,.077,.034)*glitter*warm;
 #include <opaque_fragment>`)
 }
 for(let {geo,sea:surface} of groundGeometry()){
 let land=mesh(scene,geo,bed);land.castShadow=false
 if(!surface)continue
 let water=mesh(scene,surface,sea);water.castShadow=false;water.renderOrder=1
 }
 for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)if(x||z){
 let g=new T.PlaneGeometry(420,350,90,52);g.rotateX(-PI/2);g.translate(90+x*420,WATER,140+z*350);g.setAttribute('depthToBed',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(5),1))
 let m=mesh(scene,g,sea);m.castShadow=false;m.renderOrder=1
 }
}
const crowns=[],occupied=[],cherries=[]
export const treeLog=[],nightValue=()=>night.value,warmValue=()=>warm.value
export function tree(x,z,size=1,kind=1,base=height(x,z)){
 treeLog.push([x,z,kind])
 let y=base,s=size
 const sakura=kind===2||kind===6||kind===7
 if(sakura)cherries.push({x,y,z,s})
 occupied.push([x,z])
 cyl(batch,0x96472f,x,y+1.34*s,z,.17*s,2.83*s,7,.087*s);solid(x,y,z,.35*s,3.55*s,.35*s)
 if(!kind){
 for(let j=0;j<3;j++)cyl(batch,[0x105042,0x207452,0x4c943e][j],x,y+s*(2.08+j*1.11),z,s*(1.56-.25*j),s*(2.76-.12*j),9,.022)
 return
 }
 for(let i=0;i<5;i++){
 let a=i*2.4,r=i===4?0:rand(.58,1.09)*s*(sakura?1.38:1)
 let p=V(x+cos(a)*r,y+s*(i===4?4.1:rand(2.4,3.44)),z+sin(a)*r)
 beam(batch,0x8e472d,V(x,y+1.37*s,z),p,.084*s)
 crown(...p,s*(i===4?1.26:rand(.89,1.29))*(sakura?1.14:1),kind)
 }
}
let crownDensity=1
export const setCrownDensity=v=>{crownDensity=v}
function crown(x,y,z,r,kind){
 const c=[0x88af23,0xff6824,0xff88b7,0xffac20,0xff4362,0xaecb34,0xd18cfa,0xffb7d1][kind%8]
 rock(batch,c,x,y,z,r*.884,r*.93,r*.884)
 crowns.push([x,y,z,r,c,kind===2||kind>5,crownDensity])
}
export function leaves(){
 // Billboards on the canopy shell with a shared gust field.
 let bins=new Map()
 for(let item of crowns){let k=Math.floor(item[0]/12)+','+Math.floor(item[2]/12);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(item)}
 let mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
 s.uniforms.time=time
 s.vertexShader='uniform float time;attribute vec2 offset;\n'+s.vertexShader.replace('#include <begin_vertex>',`
 vec3 transformed=position;
 transformed.x+=.069*sin(time*1.56+position.z*.69+position.x*.57);
 transformed+=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*offset.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*offset.y;`)
 }
 for(let items of bins.values()){
 let p=[],u=[],col=[],nor=[],ix=[]
 for(let [x,y,z,r,c,sakura,density=1] of items){
 let n=Math.round((sakura?245:x<70&&z<56?161:94)*density)
 for(let j=0;j<n;j++){
 let a=rand(0,TAU),v=rand(-1,1),k=Math.sqrt(1-v*v),dx=cos(a)*k,dz=sin(a)*k
 let l=r*rand(.807,1.064),size=rand(.091,.157)*Math.sqrt(r)*(n<100?1.33:1),b=rand(0,PI),base=p.length/3
 let color=new T.Color(c).multiplyScalar(rand(.73,1.35)*(.89+.41*v))
 color.lerp(new T.Color(sakura?0x921466:0x70123e),max(0,-v)*.54)
 if(sakura)color.lerp(new T.Color(0xffddd8),rand(.02,.45)*max(.23,.66+v*.54))
 for(let i=0;i<4;i++){p.push(x+l*dx,y+l*v*1.04,z+l*dz);nor.push(dx,v,dz);col.push(...color);u.push(size*cos(b+i*PI/2),size*sin(b+i*PI/2))}
 ix.push(base,base+1,base+2,base+2,base+3,base)
 }
 }
 let geo=new T.BufferGeometry();for(let [n,a,s] of [['position',p,3],['normal',nor,3],['offset',u,2],['color',col,3]])geo.setAttribute(n,new T.Float32BufferAttribute(a,s));geo.setIndex(ix)
 let m=mesh(scene,geo,mat);m.castShadow=false
 }
}
export function flora(){
 for(let [x,z,r,k] of [[-8.97,-4,.79,7],[-13.65,-2,1.1,1],[-7.24,-5.35,.49,0],[9.46,-4.75,.91,2],[11.3,-1.62,.76,1],[14.5,-3,1,3],[-13,.5,.75,0],[11.53,10,.83,1],[9.69,12,.87,0],[-12.2,9.3,.96,2],[14,7,.92,0],[37,83,.92,2],[55,80,.92,1],[33,85,.8,4],[77,117,.96,1],[87,119,.85,3]]){[x,z]=clear(x,z,3.8);tree(x,z,r,k)}
 for(let [x,z,r,k] of [[14,40.5,1.12,2],[26.5,43,1.23,6],[24.3,50.5,1.02,2],[11.3,49.5,.87,7],[15.4,34,.84,7],[13.2,57,.83,6],[31.6,39.6,.86,7],[36,36,1.12,2],[28,56,1.1,2],[-16,34.4,1.14,2],[-26,37.8,1,6],[-31,27,1.17,7],[-12.6,23.5,.97,2],[9,25,.86,6],[38,6,1,2],[49,12,1.08,6],[65,34,1,7],[75.4,48,1.13,2],[87,43.5,.88,6],[101,68,.93,2],[100,81,.98,2],[126,113,1.12,6],[148,37,1.2,2],[161,38,1.03,6],[213,45,1.03,7],[186,111,.84,2],[203,143,1.24,2],[218,143,.93,6],[262,66,1.03,7],[247,127,.97,2],[23,132,.9,6],[35,134,.94,2],[78,112,1.06,2],[86,109,.84,6],[52.4,82.1,.84,7],[-19.8,5.3,.87,2]]){[x,z]=clear(x,z,3.8);tree(x,z,r,k)}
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
 for(let k=0;k<3;k++)rock(batch,pick([0x94bd25,0x4e8b34,0x83a427,0xb7c22e]),x+rand(-.61,.61),y+.21,z+rand(-.43,.43),rand(.27,.69))
 }
 for(let j=0;j<2600;j++){
 let x=rand(-49,99),z=rand(-7,60)
 if(approach(x,z)||shore(x,z)<.5||distance(x,z,0)<5.7)continue
 let y=height(x,z)
 if(abs(x)<7.8&&z<-.5&&z>-3.6)continue
 if(green(x,z)>.41){
 let c=pick([cream,0xffdf32,0xfb7b60,0xb78bff,cream])
 for(let i=0;i<3;i++){let a=x+rand(-.38,.38),b=z+rand(-.37,.37),h=rand(.46,.79)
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
 let n=0,speed=min(1,last.distanceTo(focus)/max(.001,t-lastT)/8)
 last.copy(focus);lastT=t
 for(const {q,particles} of clusters){
 if((q.x-focus.x)**2+(q.z-focus.z)**2>420)continue
 for(let b of particles){
 if(n>=520)break
 const f=(t*b.rate+b.phase)%1,flutter=t*1.63+b.a
 let x=b.x+f*4.12+sin(flutter)*.87,z=b.z+sin(f*5+b.a)*.79+f*1.43,y=q.y+(1-f)*3.95*q.s+.128*cos(2*flutter)
 let dx=x-focus.x,dz=z-focus.z,k=max(0,1-(dx*dx+dz*dz)/12)*speed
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
 Object.assign(s.uniforms,{time,focus,night})
 s.fragmentShader='uniform float night;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
 if(!gl_FrontFacing)normal=-normal;
 `).replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*vec3(.073,.051,.056)*(1.-night*.7);
 #include <opaque_fragment>`)
 s.vertexShader='uniform float time;uniform vec3 focus;attribute vec2 blade;\n'+s.vertexShader.replace('#include <begin_vertex>',`
 vec3 transformed=position;
 float gust=sin(position.x*.55+position.z*.41-time*1.91+.67*sin(time*.89+position.z*.31))*.5+.5;
 float breeze=gust*gust+.19*sin(position.x*3.1-time*3.2+position.z);
 float f=1.-smoothstep(25.,34.,length(position.xz-focus.xz));
 transformed.y+=blade.x*f*blade.y;
 transformed.x+=blade.x*f*blade.y*(.026+breeze*.39);
 transformed.z+=blade.x*f*blade.y*(.097+breeze*.15);
 vColor.rgb*=1.+blade.x*gust*.32;`)
 }
 }
 add(i,j){
 // Stable stratified placement and direct buffer writes avoid tile-boundary
 // garbage collection and prevent grass from changing after a return visit.
 const blades=[],x0=i*7,z0=j*7,sz=33,count=sz*sz
 let seed=(i*73856093^j*19349663^21327)>>>0
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 let points=new Float32Array(count*18),colors=new Float32Array(count*18),data=new Float32Array(count*12),normals=new Float32Array(count*18)
 const tip=new T.Color(),root=new T.Color(),gold=new T.Color(0xffcb38),lime=new T.Color(0xa6c535),rust=new T.Color(0x734227),olive=new T.Color(0x585922)
 for(let k=0;k<count;k++){
 const x=x0+(k%sz+rng())*7/sz,z=z0+(Math.floor(k/sz)+rng())*7/sz,g=green(x,z)
 if(g<.16||abs(x+49)<10&&abs(z-61)<4)continue
 let h=height(x,z)-.018,b=g*(.418+rng()*.382)*(.91+.14*sin(.7*x+.37*z)),w=.081+rng()*.078,r=rng()*1.57-.785
 let index=blades.length*6
 blades.push({x,z,index})
 tip.copy(gold).lerp(lime,.46+.32*cos(.55*x+.26*z)).multiplyScalar(.78+rng()*.47)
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

// Subtle petals that lie on the ground and are blown along it by a shared wind, with a few drifting through
// the air. The wind swings slowly around the compass and gusts; gusts lift the petals and roll them on.
export const wind={x:0,z:0,gust:0}
export function windfall(){
 const N=440,R=26,geo=new T.OctahedronGeometry(1,0)
 const m=new T.InstancedMesh(geo,new T.MeshLambertMaterial({emissive:0x4a2a2a}),N)
 m.frustumCulled=false;m.castShadow=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m)
 const pale=[0xffe3ee,0xffd0e2,0xfff2f4,0xffc4da].map(c=>new T.Color(c)),warm=[0xf2b36b,0xe9946a].map(c=>new T.Color(c))
 const ps=[],o=new T.Object3D()
 for(let i=0;i<N;i++){
 const air=i%8===0,leaf=i%11===0
 ps.push({x:0,y:-999,z:0,air,drag:rand(.5,1.1),fall:rand(.5,1.2),ph:rand(0,TAU),spin:rand(.8,2.6),hop:rand(.5,1.4),s:leaf?rand(.1,.15):rand(.05,.09)})
 m.setColorAt(i,leaf?warm[i%2]:pale[i%4])
 }
 let seeded=false
 animations.push((t,dt)=>{
 dt=min(dt||.016,.05)
 const ang=.33+.55*sin(t*.043)+.25*sin(t*.117+1.3),str=max(.7,2.3+1.5*sin(t*.29)+.9*sin(t*.071+2))
 wind.x=cos(ang)*str;wind.z=sin(ang)*str;wind.gust=str
 const fx=focus.value.x,fz=focus.value.z
 for(let i=0;i<N;i++){
 const p=ps[i]
 if(!seeded||p.y<-900){p.x=fx+rand(-R,R);p.z=fz+rand(-R,R);p.y=height(p.x,p.z)+(p.air?rand(2,8):.05)}
 const local=1+.4*sin(p.x*.05+t*.4)*cos(p.z*.04-t*.23),gust=max(0,local-1.12)
 if(p.air){
 // A few petals still drift down through the air.
 p.x+=(wind.x*p.drag*local+sin(t*1.7+p.ph)*.7)*dt
 p.z+=(wind.z*p.drag*local+cos(t*1.45+p.ph*1.3)*.7)*dt
 p.y+=(-.5*p.fall+sin(t*2.3+p.ph)*.3+gust)*dt
 if(p.y<height(p.x,p.z)+.06){p.x=fx-wind.x/str*R*rand(.2,1)+rand(-R,R)*.6;p.z=fz-wind.z/str*R*rand(.2,1)+rand(-R,R)*.6;p.y=height(p.x,p.z)+rand(5,9);continue}
 }else{
 // Most petals skim along the ground, hopping and rolling downwind, faster in gusts.
 const push=.28+gust*1.6
 p.x+=(wind.x*p.drag*push+sin(t*1.1+p.ph)*.12)*dt
 p.z+=(wind.z*p.drag*push+cos(t*.9+p.ph)*.12)*dt
 const lift=gust>.05?abs(sin(t*4*p.hop+p.ph))*(.12+gust*.9):0
 p.y=height(p.x,p.z)+.035+lift
 }
 let dx=p.x-fx,dz=p.z-fz
 if(dx>R)p.x-=2*R;else if(dx<-R)p.x+=2*R
 if(dz>R)p.z-=2*R;else if(dz<-R)p.z+=2*R
 dx=p.x-fx;dz=p.z-fz
 const d2=dx*dx+dz*dz
 if(d2<9){p.x+=dx*.06;p.z+=dz*.06}
 const edge=clamp(1-(Math.sqrt(d2)-R*.72)/(R*.28),0,1)
 o.position.set(p.x,p.y,p.z)
 if(p.air)o.rotation.set(p.ph+t*p.spin,t*p.spin*.7,p.ph*2+t*.9)
 else o.rotation.set(gust>.05?t*p.spin*2:.2*sin(p.ph),Math.atan2(wind.x,wind.z)+p.ph,gust>.05?p.ph+t*p.spin:.15*cos(p.ph))
 o.scale.set(1,.26,.7).multiplyScalar(p.s*edge)
 o.updateMatrix();m.setMatrixAt(i,o.matrix)
 }
 seeded=true
 m.instanceMatrix.needsUpdate=true
 })
}
