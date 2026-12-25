import {metro} from './metromap.js'
import {pavement,lanePrelude,laneSurface} from './pavement.js'
import {bounds as extent} from './land.js'
import {Branches,bole} from './branches.js'
import {crownDetail,groundTile,wetTile,seaTile} from './detail.js'
import {plantFar,VALLEY} from './forest.js'
import {growFlowers,plant,localFlowers} from './wildflowers.js'
import {foliage,LEAF,coverGLSL} from './foliage.js'
import {dressShore} from './coast.js'
import {pine,growPines} from './pines.js'
import {finish,shelter} from './materials.js'
import {climate,climateGLSL,surveyFeet} from './climate.js'
import {scans,scanGLSL,outcropGLSL} from './scans.js'
import {ground as country,biomeAt} from './biomes.js'
import {air,skyGLSL} from './sky.js'
import {seaMaterial} from './water.js'
import {stance} from './motor.js'
import * as T from 'three'
import {sampleLand,V,PI,TAU,rand,cos,sin,pick,abs,max,min,height,solid,groundGeometry,approach,stops,green,shore,clamp,distance,WATER,smooth,room,settle} from './land.js'
import {scene,batch,box,cyl,mesh,rock,beam,group,wood,ink,cream,red,animations,mat,blob} from './art.js'
import {crisp} from './temporal.js'
const time=air.clockTime,night=air.moonlight,focus={value:V()}
export function setFocus(car){focus.value.copy(car);localFlowers(car)}
export function ground(){
 const bed=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,shadowSide:T.BackSide})
 bed.userData.last=true // the dearest surface, and mostly hidden: drawn after what stands on it
 // A mipmapped noise field sampled at four scales keeps the fine grit stable
 // when the camera moves. The wheel bands follow the actual road network.
 bed.onBeforeCompile=s=>{
 Object.assign(s.uniforms,air,pavement,climate,scans,{time,focus,shelter})
 s.vertexShader='attribute vec4 surface; varying vec3 soilPos; varying vec4 lane;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 soilPos=position;lane=surface;`)
 s.fragmentShader=skyGLSL+lanePrelude+climateGLSL+scanGLSL+outcropGLSL+'uniform sampler2D shelter;uniform float time;uniform vec3 focus;varying vec3 soilPos;varying vec4 lane;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 p=soilPos.xz;
 vec4 cloud=texture2D(noiseMap,p*.00163);
 vec4 clod=texture2D(noiseMap,p*.0069);
 vec4 grit=texture2D(noiseMap,p*.038);
 vec4 sand=texture2D(noiseMap,p*.157);
 float grain=.53*cloud.x+.28*clod.y+.13*grit.y+.06*sand.w;
 float dist=lane.x+.36*(cloud.y-.5)+.19*(clod.y-.5)+.12*(grit.w-.5);
 // Two pairs of wheel tracks on a wide trail, one on a narrow one.
 float track=min(abs(dist+.35),abs(dist-1.25));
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
 float shelterA=texture2D(shelter,(p-roadSize.xy)/(roadSize.zw*10.)).r;
 vec3 base=diffuseColor.rgb*(.94+tint*.85);
 base*=mix(vec3(1.),vec3(.65,1.04,.89),smoothstep(-.06,.08,soilPos.y));
 float edge=clamp(lane.z+(grit.r+clod.z-1.)*lane.z*(1.-lane.z)*1.37,0.,1.);
 vec3 soil=mix(base,dirt,edge);
 soil*=mix(vec3(.79,.85,.85),vec3(.43,.48,.51),waterline);
 soil*=1.+.17*(cloud.w-.5)+.23*(clod.r-.5)+.28*(grit.g-.5)+.32*(sand.w-.5)-.12*stone;
 vec3 slopeN=inverseTransformDirection(normalize(vNormal),viewMatrix),stepX=dFdx(soilPos),stepY=dFdy(soilPos);
 vec4 bioSoil,bioRock,lies=liesAt(p);climateAt(p,bioSoil,bioRock);
 // The snow line follows altitude on the high summit, away from the desert.
 float snow=clamp(max(bioRock.a*1.12-.06*clod.x,smoothstep(47.,58.,soilPos.y+9.*(cloud.x-.5)+4.*(clod.y-.5))*step(.7,bioSoil.a)),0.,1.);
 float cliff,stoneOpen,stoneRough,groundOpen=1.;vec3 stoneTone,stoneGrade,groundGrade=vec3(0.);
 outcrop(soilPos,slopeN,stepX,stepY,range,bioSoil,bioRock,lies,snow,cliff,stoneTone,stoneGrade,stoneOpen,stoneRough);
 cliff*=smoothstep(3.,5.4,dist);
 ${laneSurface}
 // Waves gather the sunlight into a moving web on the bed: sharp in the shallows, soft and dim deeper down.
 float under=(${WATER.toFixed(2)})-soilPos.y;
 if(under>.02&&under<7.&&range<90.&&moonlight<.9){vec3 web=caustics(p*.85+solar.xz*under*.9,time*.62);soil*=1.+(web*9.-.30)*smoothstep(.02,.35,under)*exp(-under*.34)*(1.-moonlight)*(1.-smoothstep(45.,90.,range));}
 diffuseColor.rgb=soil;
 float bump=lane.z*(.33*clod.x+.19*grit.z+.16*sand.r-.21*rut+.28*stone+.64*gritFade*grainCap+.49*peb);
 groundGrade+=vec3(crust.tilt.x,0.,-crust.tilt.y)*drift*fine*.8;
 `).replace('#include <roughnessmap_fragment>',`
 #include <roughnessmap_fragment>
 roughnessFactor=mix(mix(mix(.89-.1*stone,stoneRough,cliff),.112+.065*cloud.r,wet),tarRoughness,tar);
 `).replace('#include <normal_fragment_maps>',`
 #include <normal_fragment_maps>
 vec3 facets=mat3(viewMatrix)*vec3(aggregateNormal.x,0.,-aggregateNormal.y);
 normal=normalize(normal+facets*(1.-wet)-vec3(dFdx(bump),dFdy(bump),0.)*mix(.61,.062,wet)*(1.-tar));
 vec3 relief=mix(groundGrade*.85,stoneGrade,cliff)*(1.-wet)*(1.-tar);
 if(dot(relief,relief)>.000001)normal=normalize(mat3(viewMatrix)*bend(inverseTransformDirection(normal,viewMatrix),relief));
 `).replace('#include <aomap_fragment>',`
 // Cracks and hollows see less of the sky, and part of them lies out of the sun.
 float openAll=mix(mix(groundOpen,.16+.84*stoneOpen,cliff),1.,tar);
 reflectedLight.indirectDiffuse*=openAll;reflectedLight.indirectSpecular*=openAll;// Where the sun only grazes a slope, its bumps must not flare up.
 float graze=mix(1.,smoothstep(-.03,.24,dot(slopeN,solar)),cliff);
 reflectedLight.directDiffuse*=mix(1.,openAll,.6)*graze;reflectedLight.directSpecular*=openAll*graze;
 `).replace('#include <opaque_fragment>',`
 vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
 vec3 ray=reflect(normalize(soilPos-cameraPosition),nWorld);
 float gloss=pow(1.-clamp(dot(nWorld,ray),0.,1.),4.);
 outgoingLight+=atmosphere(ray)*wet*(.057+.49*gloss);
 outgoingLight*=mix(.45,1.,shelterA)*sunCover(soilPos);
 #include <opaque_fragment>
 `)
 }
 const sea=seaMaterial(focus),cells=groundGeometry()
 if(detailed)surveyFeet(sampleLand)
 for(let {geo,sea:surface,a,b} of cells){
 if(geo){let land=mesh(scene,geo,bed);land.castShadow=detailed;if(detailed)groundTile(land)}
 if(!surface)continue
 if(detailed)wetTile(surface)
 let water=mesh(scene,surface,sea);water.matrixAutoUpdate=false;water.castShadow=false;water.renderOrder=1
 if(detailed)seaTile(water,a,b)
 }
 const width=extent.maxX-extent.minX,depth=extent.maxZ-extent.minZ
 for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)if(x||z){
 let g=new T.PlaneGeometry(width,depth,32,24);g.rotateX(-PI/2);g.translate(extent.minX+(.5+x)*width,WATER,extent.minZ+(.5+z)*depth);g.setAttribute('depthToBed',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(5),1))
 let m=mesh(scene,g,sea);m.castShadow=false;m.renderOrder=1;m.userData.horizon=true
 }
}
export let detailed=true
import {urban} from './plots.js'
import {onBlock} from './circuitmap.js'
import {bounds as grassBounds} from './land.js'
export function setDetail(enabled){detailed=enabled}
const crowns=[],occupied=[],cherries=[]
const terrace=(x,z)=>abs(x+32.6)<11.5&&abs(z-61)<5.4
export function tree(x,z,size=1,kind=1,base){
 // Keep the grandstand and its view of the start line open.
 if(terrace(x,z))z-=9;
 [x,z]=settle(x,z,.35*size,.35*size,0,.95+1.55*size)
 // Full-grown: cherries reach 7 m and the broadleaves and pines 10 m.
 const y=base??height(x,z),s=size*1.25
 const sakura=kind===2||kind===6||kind===7
 if(sakura)cherries.push({x,y,z,s})
 occupied.push([x,z])
 plantFar(kind?[0,0,2,3,4,0,2,2][kind]:5,x,y,z,s*(kind?1:.86),1,VALLEY)
 const limbs=detailed&&kind?new Branches(x,y,z,s):null
 if(!limbs&&!detailed)finish(cyl(batch,0x73523c,x,y+1.34*s,z,.17*s,2.83*s,9,.087*s),4)
 solid(x,y,z,.35*size,3.55*s,.35*size)
 if(!kind){
 if(detailed){
 pine(x,y,z,s)
 const leader=(6.1+.84*sin(x*5+z*13))*s
 bole(batch,x,y,z,.16*s,leader)
 }else for(let j=0;j<3;j++)cyl(batch,[0x105042,0x207452,0x4c943e][j],x,y+s*(2.08+j*1.11),z,s*(1.56-.25*j),s*(2.76-.12*j),9,.022)
 return
 }
 for(let i=0;i<5;i++){
 let a=i*2.4,r=i===4?0:rand(.72,1.26)*s*(sakura?1.14:1)
 let p=V(x+cos(a)*r,y+s*(i===4?4.1:rand(2.05,3.7))*(sakura?1.03:1.26),z+sin(a)*r)
 if(limbs)limbs.fork(p,i)
 else beam(batch,0x8e472d,V(x,y+1.37*s,z),p,.084*s)
 crown(...p,s*(i===4?.98:rand(.72,1.06))*(sakura?1.14:1),kind,[x,y+3.5*s,z,(sakura?2.75:2.5)*s,2.35*s,.62])
 }
 limbs?.bake()
}
function crown(x,y,z,r,kind,whole){
 const c=[0x56733e,0x466132,0xc69390,0x6c763b,0x4c6334,0x647837,0xba8d95,0xe0b8b2][kind%8]
 const radius=r*(detailed?.32:.66)
 finish(rock(batch,c,x,y,z,radius,radius*.92,radius),3)
 const sakura=kind===2||kind>5
 crowns.push([x,y,z,r,c,sakura,false,sakura?LEAF.blossom:[,LEAF.birch,,LEAF.lime,LEAF.oak,LEAF.round][kind],whole])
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
 let mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaToCoverage:true})
 mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,air,{time,leafFocus:focus,canopy:foliage.leaves})
 s.fragmentShader='varying float town;varying vec2 petal; uniform sampler2D canopy; uniform vec3 solar; uniform float moonlight;\n'+coverGLSL+s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 vec4 spray=texture2D(canopy,petal);
 spray.a=leafCover(spray.a,petal*2048.);
 if(spray.a<.24)discard;
 diffuseColor.a=clamp((spray.a-.44)/max(fwidth(spray.a),.0001)+.5,0.,1.);
 diffuseColor.rgb=leafTone(diffuseColor.rgb)*spray.rgb*3.8;
 `).replace('#include <opaque_fragment>',`
 float back=pow(max(0.,dot(normalize(vViewPosition),-(mat3(viewMatrix)*solar))),3.);
 float transmission=.46*(.05+.90*back)*(1.-moonlight);
 outgoingLight+=diffuseColor.rgb*vec3(.99,1.,.65)*transmission;
 // Street lamps and shop windows light the trees of the city after dark, strongest from below.
 if(town>.01){float up=.5-.5*normalize(inverseTransformDirection(normal,viewMatrix)).y;outgoingLight+=diffuseColor.rgb*vec3(1.,.80,.56)*town*(.05+.20*up);}
 #include <opaque_fragment>
 `)
 s.vertexShader='uniform float moonlight,dusk;varying float town;uniform vec3 leafFocus;varying vec2 petal;uniform float time;attribute vec2 offset;attribute float cell;\n'+s.vertexShader.replace('#include <defaultnormal_vertex>',`
 #include <defaultnormal_vertex>
 // Each spray is lit as a small rounded body, not as one flat card.
 transformedNormal=normalize(transformedNormal)+vec3(offset*inversesqrt(dot(offset,offset)+.0001)*.62,.12);
 `).replace('#include <begin_vertex>',`
 vec3 transformed=position;
 int card=gl_VertexID/4;
 vec2 quad=vec2((gl_VertexID%4==0||gl_VertexID%4==3)?0.:1.,gl_VertexID%4<2?0.:1.);
 // Four by four cells, counted from the top left. Every other card is mirrored.
 vec2 inside=vec2(card%2==0?quad.x:1.-quad.x,quad.y)*.992+.004;
 petal=.25*(vec2(mod(cell,4.),3.-floor(cell*.25))+inside);
 vec3 centre=position;
 #ifdef USE_INSTANCING
 centre=(instanceMatrix*vec4(position,1.)).xyz;
 #endif
 {vec2 off=max(abs(centre.xz-vec2(${metro.x.toFixed(1)},${(metro.z+metro.cv).toFixed(1)}))-vec2(${metro.halfU.toFixed(1)},${metro.halfV.toFixed(1)}),0.);town=smoothstep(.12,.62,moonlight+dusk*.62)*(1.-smoothstep(0.,30.,off.x+off.y))*(1.-.6*smoothstep(4.,13.,centre.y-${metro.level.toFixed(1)}));}
 float gust=sin(time*1.56+centre.z*.69+centre.x*.57);
 float flutter=sin(time*3.1+centre.z*3.7-centre.x*2.9);
 transformed.x+=.069*gust+.021*flutter;
 transformed.y+=.018*flutter;
 float spread=inversesqrt(1.-.67*smoothstep(30.,78.,length(centre-cameraPosition)));
 #ifdef USE_INSTANCING
 spread=1.;
 #endif
 vec3 shift=spread*(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*offset.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*offset.y);
 #ifdef USE_INSTANCING
 // One in four quads keeps the full silhouette beyond the detailed ring.
 float farLeaf=smoothstep(29.,53.,length(centre.xz-leafFocus.xz));
 spread=mix(1.,1.93,farLeaf);
 if(card%4!=0)spread*=1.-farLeaf;
 shift=transpose(mat3(instanceMatrix))*shift/length(instanceMatrix[0].xyz)*spread;
 #endif
 transformed+=shift;` )
  crisp(s)
 }
 return mat
}
export function leafCloud(items,count){
 const sprays=([x,,z,,,blossom,bush])=>count||(bush?24:blossom?158:x<70&&z<56?128:92)
 const cards=items.reduce((sum,item)=>sum+sprays(item),0)
 // Batches of roadside trees and hedge leaves share this layout. Normal
 // and colour bytes keep the complete set of canopy templates resident.
 const p=new Float32Array(cards*12),u=new Float32Array(cards*8),cells=new Uint8Array(cards*4)
 const col=detailed?new Uint8ClampedArray(cards*12):new Float32Array(cards*12)
 const nor=detailed?new Int8Array(cards*12):new Float32Array(cards*12)
 const ix=cards*4>65535?new Uint32Array(cards*6):new Uint16Array(cards*6)
 const tone=new T.Color(),tone2=new T.Color(),evergreen=new T.Color(0x243825),sakuraShade=new T.Color(0x8f6a6e),petal=new T.Color(0xffe6da)
 const channel=detailed?255:1
 let base=0
 for(let [x,y,z,r,c,sakura,bush,leaf=LEAF.round,whole] of items){
 const n=sprays([x,y,z,r,c,sakura,bush])
 const phase=rand(0,TAU)
 let branchAngle=0,branchHeight=0,reach=1
 for(let j=0;j<n;j++){
 // The first spray remains at long range. Cluster the other three along
 // its twig rather than suspending isolated cards outside the crown.
 const level=(base/4)%4
 if(!level||!j){
  branchAngle=phase+Math.floor(j/4)*2.39996+rand(-.14,.14)
  branchHeight=clamp(-1+2*(j+1.6)/n,-1,1)
  reach=.79+.118*sin(branchAngle*5+branchHeight*5+x)+.095*cos(branchAngle*3+branchHeight*11+z)
 }
 const a=branchAngle+(level===2?1.26:level?rand(-.32,.32):0),v=clamp(branchHeight+(level?rand(-.21,.21):0),-1,1)
 const k=Math.sqrt(1-v*v),dx=cos(a)*k,dz=sin(a)*k
 // Ragged edges: some twigs reach far out of their cluster, others sit deep inside it.
 const stray=(sin(j*78.23+x*12.99+z*4.1)*43758.5)%1
 const l=r*(reach+(level===1?.201:level===2?-.25:0)+(whole&&!bush?.62*Math.abs(stray)*(level===2?.3:1):.30*stray))
 // Three sizes: big sprays inside, middling ones between, fine twigs along the outline.
 const size=rand(.284,.491)*Math.sqrt(r)*(bush?1.28:n<14?1.75:n<100?1.1:1)*(whole?[1.02,.66,1.16,.84][level]:1),b=PI*1.25+(rand(0,PI)-PI/2)*(.62-.34*v)
 // Neighbouring twigs differ a little; the big differences come from their place in the crown.
 const own=rand(.69,1.39),color=tone.set(c).multiplyScalar(whole?(.72+.30*own)*(1.02+.06*v):own*(.94+.47*v))
 color.lerp(sakura?sakuraShade:evergreen,max(0,-v)*(whole?.10:.51))
 if(leaf[2])color.set(0x3f4d33).lerp(tone2.set(0xdfe6ec),T.MathUtils.smoothstep(v+.35*sin(j*7.3+x*9),-.25,.75))
 if(sakura)color.lerp(petal,rand(.09,.54)*(whole?.62+.12*v:max(.23,.66+v*.54))+(whole?.22:0))
 let nx=dx,ny=v+.18,nz=dz,px=x+l*dx,py=y+l*v*(whole?.[5]??.82)-.163*r*k*k,pz=z+l*dz
 if(whole){
  // Light the crown as one body rather than as a pile of balls, and keep its heart dark.
  let qx=(px-whole[0])/whole[3],qy=(py-whole[1])/whole[4],qz=(pz-whole[2])/whole[3],q=Math.sqrt(qx*qx+qy*qy+qz*qz)
  if(!bush){
   // One ragged outline for the whole crown: bays let the sky in, and nothing hangs loose outside it.
   const turn=Math.atan2(qz,qx),edge=1+.13*sin(turn*3+qy*4+x)+.10*sin(turn*7-qy*6+z)+.10*stray
   if(q>edge){const pull=(edge+.18*(q-edge))/q;px=whole[0]+qx*whole[3]*pull;py=whole[1]+qy*whole[4]*pull;pz=whole[2]+qz*whole[3]*pull;qx*=pull;qy*=pull;qz*=pull;q*=pull}
  }
  // Every twig also leans its own way, which breaks up the smooth shading.
  const lean=sin(j*41.3+z*9.1)
  nx=.26*nx+.85*qx+.30*lean;ny=.26*ny+.85*qy+.14+.22*sin(j*23.9+x);nz=.26*nz+.85*qz-.30*lean*stray
  color.multiplyScalar((.46+.62*T.MathUtils.smoothstep(q,.42,1.12))*(1+.16*clamp(qy,-1,1)))
 }
 const normalScale=(detailed?127:1)/Math.max(.01,Math.hypot(nx,ny,nz))
 const ax=size*cos(b),az=size*sin(b)
 for(let i=base;i<base+4;i++){
  const q=3*i
  p[q]=px;p[q+1]=py;p[q+2]=pz
  nor[q]=normalScale*nx;nor[q+1]=normalScale*ny;nor[q+2]=normalScale*nz
  col[q]=color.r*channel;col[q+1]=color.g*channel;col[q+2]=color.b*channel
 }
 cells.fill(leaf[0]+(base>>3)%leaf[1],base,base+4)
 const off=base*2
 u[off]=ax;u[off+1]=az;u[off+2]=-az;u[off+3]=ax
 u[off+4]=-ax;u[off+5]=-az;u[off+6]=az;u[off+7]=-ax
 const index=base*1.5
 ix[index]=base;ix[index+1]=base+1;ix[index+2]=base+2
 ix[index+3]=base+2;ix[index+4]=base+3;ix[index+5]=base
 base+=4
 }
 }
 const geo=new T.BufferGeometry()
 for(const [name,data,size] of [['position',p,3],['normal',nor,3],['offset',u,2],['cell',cells,1],['color',detailed?new Uint8Array(col.buffer):col,3]])geo.setAttribute(name,new T.BufferAttribute(data,size,data.BYTES_PER_ELEMENT===1&&name!=='cell'))
 geo.setIndex(new T.BufferAttribute(ix,1))
 return geo
}
export function flora(){
 for(let [x,z,r,k] of [[-8.97,-4,.79,7],[-13.65,-2,1.1,1],[-7.24,-5.35,.49,0],[9.46,-4.75,.91,2],[11.3,-1.62,.76,1],[14.5,-3,1,3],[-13,.5,.75,0],[11.53,10,.83,1],[9.69,12,.87,0],[-12.2,9.3,.96,2],[14,7,.92,0],[37,83,.92,2],[55,80,.92,1],[33,85,.8,4],[77,117,.96,1],[87,119,.85,3]])tree(x,z,r,k)
 for(let [x,z,r,k] of [[14,40.5,1.12,2],[26.5,43,1.23,6],[24.3,50.5,1.02,2],[11.3,49.5,.87,7],[15.4,34,.84,7],[13.2,57,.83,6],[31.6,39.6,.86,7],[36,36,1.12,2],[28,56,1.1,2],[-16,34.4,1.14,2],[-26,37.8,1,6],[-31,27,1.17,7],[-12.6,23.5,.97,2],[9,25,.86,6],[38,6,1,2],[49,12,1.08,6],[65,34,1,7],[75.4,48,1.13,2],[87,43.5,.88,6],[101,68,.93,2],[100,81,.98,2],[126,113,1.12,6],[148,37,1.2,2],[161,38,1.03,6],[213,45,1.03,7],[186,111,.84,2],[203,143,1.24,2],[218,143,.93,6],[262,66,1.03,7],[247,127,.97,2],[23,132,.9,6],[35,134,.94,2],[78,112,1.06,2],[86,109,.84,6],[52.4,82.1,.84,7],[-19.8,5.3,.87,2]])tree(x,z,r,k)
 for(let j=0;j<1600;j++){
 let x=rand(-93,279),z=rand(-4,165)
 if((x>10&&x<31&&z>33&&z<54)||approach(x,z)||shore(x,z)<1.9||distance(x,z)<5.98||green(x,z)<.8||stops.some(q=>Math.hypot(x-q.x,z-q.z)<10)||abs(x)<17&&z<16||occupied.some(([a,b])=>(a-x)**2+(b-z)**2<12))continue
 if(rand()<.18){[x,z]=settle(x,z,3.2,3.2);let y=height(x,z);rock(batch,pick([0x826b63,0x615262,0x8d716a]),x,y,z,1.54,rand(.7,1.89),1.49);solid(x,y,z,1.94,1.3,1.83)}
 else tree(x,z,rand(.64,1.38),rand()<(x>130?.63:.36)?0:pick([1,1,3,4,5,6,5]))
 }
 for(let j=0;j<1200;j++){
 let x=rand(-60,154),z=rand(-5,160)
 if((x>10&&x<31&&z>33&&z<54)||approach(x,z)||shore(x,z)<.3||green(x,z)<.66||abs(x+49)<10&&abs(z-61)<4||abs(x)<7&&z<0)continue
 let y=height(x,z)
 for(let k=0;k<3;k++){
  const bush=rock(batch,pick([0x728a47,0x427036,0x67763e,0x789550]),x+rand(-.61,.61),y+.21,z+rand(-.43,.43),rand(.27,.69))
  if(terrace(x,z)||room(bush.position.x,bush.position.z)<bush.scale.x+.45){bush.removeFromParent();continue}
  if(detailed){
   const radius=bush.scale.x
   bush.scale.multiplyScalar(.53)
   finish(bush,3)
   crowns.push([...bush.position,radius,bush.material.color.getHex(),false,true,k?LEAF.round:LEAF.nettle,[bush.position.x,bush.position.y-.1,bush.position.z,radius*1.15,radius*1.05]])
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
 if(room(a,b)<.45)continue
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
// Grass fills the visible circle immediately at spawn or after fast travel.
// During a drive, build the next row while it is still outside the fade.
const grassEnd=39,preload=grassEnd+9,side=7,sz=33,count=sz*sz
const grassKey=(x,z)=>x*1024+z
const grassFrame={value:new T.Vector4(grassBounds.minX,grassBounds.minZ,
 1/(grassBounds.maxX-grassBounds.minX),1/(grassBounds.maxZ-grassBounds.minZ))}
export class Meadow{
 constructor(){
 this.chunks=new Map();this.pressed=new Set()
 this.mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 // One reusable staging buffer per attribute. The WebGL path stores colour
 // and normals as normalized bytes. Software reads raw floating-point data.
 this.points=new Float32Array(count*18)
 this.colors=detailed?new Uint8Array(count*18):new Float32Array(count*18)
 this.normals=detailed?new Int8Array(count*18):new Float32Array(count*18)
 this.data=new Float32Array(count*12)
 this.colorScale=detailed?255:1
 for(let k=0;k<count*2;k++){
  this.normals.set(detailed?[0,118,44,0,118,44,0,127,6]:[0,.93,.35,0,.93,.35,0,1,.05],k*9)
  this.data.set([0,1,0,1,0,1],k*6)
 }
 this.rings=[]
 for(let a=-7;a<=7;a++)for(let b=-7;b<=7;b++){
  // Minimum separation of the two squares, including diagonal travel.
  const gap=side*Math.hypot(max(0,abs(a)-1),max(0,abs(b)-1))
  if(gap<=preload)this.rings.push([a,b,gap])
 }
 this.rings.sort((a,b)=>a[2]-b[2])
 this.mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,{time,focus,night,shelter,grassFrame,solar:air.solar,tuft:foliage.grass})
 s.fragmentShader='uniform float night;uniform vec3 solar;uniform sampler2D tuft;varying vec2 strand;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>',`
 vec4 bladeTex=texture2D(tuft,strand);
 if(bladeTex.a<.35)discard;
 bladeTex.rgb/=max(.59,bladeTex.a);
 diffuseColor.rgb*=.27+1.01*bladeTex.r;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.46,.206),.8*smoothstep(.57,.84,bladeTex.g));
 #include <normal_fragment_begin>
 if(!gl_FrontFacing)normal=-normal;
 `).replace('#include <opaque_fragment>',`
 float backLight=pow(max(0.,dot(normalize(vViewPosition),-mat3(viewMatrix)*solar)),4.);
 outgoingLight+=diffuseColor.rgb*vec3(1.,.96,.61)*(.073+.53*backLight*bladeTex.b)*(1.-night*.9);
 #include <opaque_fragment>`)
 s.vertexShader='uniform sampler2D shelter;uniform vec4 grassFrame;uniform float time;uniform vec3 focus;attribute vec2 blade;varying vec2 strand;\n'+s.vertexShader.replace('#include <begin_vertex>',`
 vec3 transformed=position;
 int edge=gl_VertexID%3;
 strand=edge==2?vec2(.5,1.):vec2(float(edge),0.);
 int tuftID=gl_VertexID/3;
 int variant=(tuftID+tuftID/5)%4;
 if(tuftID%2==1)strand.x=1.-strand.x;
 strand=.5*(vec2(float(variant%2),float(variant/2))+strand);
 vColor.rgb*=mix(.36,1.,texture2D(shelter,(position.xz-grassFrame.xy)*grassFrame.zw).r);
 float gust=sin(position.x*.55+position.z*.41-time*1.91+.67*sin(time*.89+position.z*.31))*.5+.5;
 float breeze=gust*gust+.19*sin(position.x*3.1-time*3.2+position.z);
 float f=1.-smoothstep(24.,${grassEnd}.,length(position.xz-focus.xz));
 transformed.y-=.057*(1.-f);
 transformed.y+=blade.x*f*blade.y;
 transformed.x+=blade.x*f*blade.y*(.026+breeze*.32);
 transformed.z+=blade.x*f*blade.y*(.047+breeze*.17);
 vColor.rgb*=.91+blade.x*gust*.22+.108*sin(position.x*.83+position.z*.53);
 transformed.x+=.18*f*blade.x*blade.y*sin(position.x*16.49+position.z*17.14);
 transformed.z+=.16*f*blade.x*blade.y*cos(position.z*14.19-position.x*6.37);`)
 }
 }
 add(i,j,key=grassKey(i,j)){
 const x0=i*side,z0=j*side,{points,colors,normals,data,colorScale}=this
 let seed=(i*73856093^j*19349663^21327)>>>0
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const tip=new T.Color(),root=new T.Color(),gold=new T.Color(0xb9a959),lime=new T.Color(0x72954f),rust=new T.Color(0x424027),olive=new T.Color(0x253d22)
 let size=0
 for(let k=0;k<count;k++){
 const x=x0+(k%sz+rng())*side/sz,z=z0+(Math.floor(k/sz)+rng())*side/sz,g=sampleLand(x,z,1)
 if(g<.16||abs(x+32.6)<10&&abs(z-61)<4)continue
 const verge=sampleLand(x,z,2)
 if(verge<4.3||urban(x,z)||z>1180&&onBlock(x,z,1.2))continue
 const h=sampleLand(x,z)
 // Mown verges blend into tussocks and taller, open meadow. Keep the
 // transport shoulder clear even when the wind blows towards the road.
 const rise=smooth(verge,4.3,5.94)
 const drift=.5+.3*sin(.37*x+.19*z+.52*sin(.65*z))+.2*cos(.78*x-z)
 let b=g*(.17+rng()**1.34*.49)*(.58+.92*drift)*(.29+.71*rise)
 const w=(.113+rng()*.124)*(.62+.38*rise),r=rng()*1.57-.785
 if(abs(x)<7.3&&z> -3.4&&z<.4)b*=.29
 // Both crossed roots already need these four samples. Their perpendicular
 // height differences give the actual slope, even on a switchback cut.
 const dx=cos(r)*w,dz=sin(r)*w
 const left=sampleLand(x-dx,z-dz),right=sampleLand(x+dx,z+dz)
 const rear=sampleLand(x+dz,z-dx),front=sampleLand(x-dz,z+dx)
 const slope=((right-left)**2+(front-rear)**2)/(.000001+4*w*w)
 const tint=rng(),soil=rng()
 if(slope>=.96||max(left,right,rear,front)-min(left,right,rear,front)>2*w)continue
 b*=1-smooth(slope,.32,.96)
 const l=size*18
 points[l]=x-dx;points[l+1]=left-.02;points[l+2]=z-dz
 points[l+3]=x+dx;points[l+4]=right-.02;points[l+5]=z+dz
 points[l+9]=x+dz;points[l+10]=rear-.02;points[l+11]=z-dx
 points[l+12]=x-dz;points[l+13]=front-.02;points[l+14]=z+dx
 points[l+6]=points[l+15]=x;points[l+7]=points[l+16]=h-.018;points[l+8]=points[l+17]=z
 tip.copy(gold).lerp(lime,.58+.21*drift+.204*cos(.55*x+.26*z+.62*sin(z))).multiplyScalar((.71+tint*.57)*colorScale)
 root.copy(rust).lerp(olive,.43+.57*soil).multiplyScalar(colorScale)
 for(let n=l;n<l+18;n+=9){root.toArray(colors,n);root.toArray(colors,n+3);tip.toArray(colors,n+6)}
 data[size*12+4]=data[size*12+10]=b
 size++
 }
 const q={i,j,size,key,cuts:new Map()}
 this.chunks.set(key,q)
 if(!size)return q
 const geo=new T.BufferGeometry()
 for(const [name,v,stride] of [['position',points,3],['normal',normals,3],['color',colors,3],['blade',data,2]]){
  geo.setAttribute(name,new T.BufferAttribute(v.slice(0,size*6*stride),stride,v.BYTES_PER_ELEMENT===1))
 }
 q.m=mesh(scene,geo,this.mat);q.m.castShadow=false;q.m.matrixAutoUpdate=false
 geo.computeBoundingSphere();geo.boundingSphere.radius+=1
 q.attr=geo.attributes.blade
 q.attr.setUsage(T.DynamicDrawUsage)
 return q
 }
 set(b,v){const a=b.chunk.attr;a.setY(b.index+2,v);a.setY(b.index+5,v);a.needsUpdate=true}
 restore(){for(const b of this.pressed){this.set(b,1);b.chunk.cuts.clear()}this.pressed.clear()}
 load(i,j){
 if(i!==this.i||j!==this.j){
  this.i=i;this.j=j;this.pending=[]
  for(const [key,q] of this.chunks){
   const dx=max(0,abs(q.i-i)-1),dz=max(0,abs(q.j-j)-1)
   const gap2=(dx*dx+dz*dz)*side*side
   if(q.m)q.m.visible=gap2<=grassEnd*grassEnd
   if(gap2<=(preload+side)**2)continue
   for(const blade of q.cuts.values())this.pressed.delete(blade)
   if(q.m){q.m.removeFromParent();q.m.geometry.dispose()}
   this.chunks.delete(key)
  }
  for(const [a,b,gap] of this.rings){
   const x=i+a,z=j+b,key=grassKey(x,z)
   if(this.chunks.has(key))continue
   if(gap<=grassEnd)this.add(x,z,key)
   else this.pending.push([x,z,key])
  }
 }
 for(let n=0;n<3&&this.pending.length;n++){
  const q=this.add(...this.pending.shift())
  if(q.m)q.m.visible=false
 }
 }
 tick(car,ground,t){
 const p=car.position,f=V(1,0,0).applyQuaternion(car.quaternion),i=Math.floor(p.x/side),j=Math.floor(p.z/side)
 let hits=0
 this.load(i,j)
 // Contacts are sparse. Allocate bookkeeping only for bent tufts, rather
 // than one JS object per blade in the entire streaming window.
 if(ground)for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
  if(abs((a+.5)*side-p.x)>5.89||abs((b+.5)*side-p.z)>5.89)continue
  const q=this.chunks.get(grassKey(a,b))
  if(!q.size)continue
  const pts=q.m.geometry.attributes.position.array
  for(let k=0;k<q.size;k++){
   const x=pts[k*18+6],z=pts[k*18+8],dx=x-p.x,dz=z-p.z
   if(abs(dx*f.x+dz*f.z)>stance.reach+.25||abs(abs(dx*f.z-dz*f.x)-stance.track)>.31)continue
   let blade=q.cuts.get(k)
   if(!blade){
    blade={x,z,index:k*6,chunk:q,down:-Infinity}
    hits++;q.cuts.set(k,blade);this.pressed.add(blade)
   }
   if(t-blade.down>13)this.set(blade,.018)
   blade.down=t
  }
 }
 for(const b of this.pressed)if(t-b.down>13){
  this.set(b,min(1,.018+(t-b.down-13)*.178))
  if(t-b.down>19){this.pressed.delete(b);b.chunk.cuts.delete(b.index/6)}
 }
 return hits
 }
}
