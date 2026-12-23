import * as T from 'three'
import {air,skyGLSL} from './sky.js'
import {bounds,V,solids,clamp,sin,cos} from './land.js'

// Ground-level sky visibility from the footprints of the actual colliders.
// Bake once after world assembly. The contact skirt is independent of sun
// azimuth, so the ground stays anchored as shadows slide around and at night.
export const shelter={value:null}
export function bakeShelter(){
 const scale=1.5,w=(bounds.maxX-bounds.minX)*scale,h=(bounds.maxZ-bounds.minZ)*scale
 const data=new Uint8Array(w*h).fill(255)
 for(const shape of solids){
  const {x,z,r}=shape
  if(shape.h<.4)continue
  const trunk=shape.w<.65&&shape.d<.65&&shape.h>2
  const spread=trunk?1.85:clamp(shape.h*.6,.46,2.4)
  const rx=shape.w*.5,rz=shape.d*.5,range=(rx+rz+spread)*scale
  const cx=(x-bounds.minX)*scale,cz=(z-bounds.minZ)*scale,c=cos(r),s=sin(r)
  for(let j=Math.max(0,Math.floor(cz-range));j<Math.min(h,cz+range);j++){
   for(let i=Math.max(0,Math.floor(cx-range));i<Math.min(w,cx+range);i++){
    const dx=(i+.5-cx)/scale,dz=(j+.5-cz)/scale
    const a=Math.max(0,Math.abs(dx*c-dz*s)-rx),b=Math.max(0,Math.abs(dx*s+dz*c)-rz)
    const v=Math.max(0,1-Math.sqrt(a*a+b*b)/spread)
    const k=j*w+i
    data[k]=Math.min(data[k],255*(1-v*v*(trunk?.61:.75)))
   }
  }
 }
 const tex=new T.DataTexture(data,w,h,T.RedFormat)
 tex.magFilter=tex.minFilter=T.LinearFilter
 tex.needsUpdate=true
 shelter.value=tex
}

// Batching retains the local grain coordinates on timber, aggregate and
// masonry. These coordinates stay attached even to rotated bridges and logs.
export function finish(m,type,axis=0){
 m.userData.finish={type,axis}
 return m
}
export function addGrain(m,g){
 const p=g.attributes.position
 const f=m.userData.finish
 const a=new Float32Array(p.count*3)
 if(f){
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)*m.scale.x,y=p.getY(i)*m.scale.y,z=p.getZ(i)*m.scale.z
   const u=[x,y,z][f.axis],v=[z+y,x+z,x+y][f.axis]
   a[i*3]=u+m.position.x*1.73
   a[i*3+1]=v+m.position.z*.71+m.position.x*.593
   a[i*3+2]=f.type
  }
 }
 g.setAttribute('grain',new T.BufferAttribute(a,3))
}
export function sceneryMaterial(){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.83})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air)
  s.vertexShader='attribute vec3 grain; varying vec3 uvMaterial, surfaceP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   uvMaterial=grain;surfaceP=position;
   #ifdef USE_INSTANCING
    surfaceP=(instanceMatrix*vec4(position,1.)).xyz;
   #endif
  `)
  s.fragmentShader=skyGLSL+'varying vec3 uvMaterial,surfaceP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 world=surfaceP.xz+surfaceP.y*vec2(.31,.83);
   vec2 side=surfaceP.xy+surfaceP.z*vec2(-.77,.21);
   vec3 micro=texture2D(noiseMap,world*.107).rgb-.5;
   float relief=micro.g*.075;
   float polished=0.;
   if(uvMaterial.z>.5&&uvMaterial.z<1.5){
    vec2 board=uvMaterial.xy;
    float wave=noiseAt(board*vec2(.78,3.8));
    float knot=length(vec2(fract(board.x*.65)-.54,fract(board.y*1.67)-.46));
    float ring=exp(-knot*10.);
    board.y+=.028*wave+.046*ring;
    float fiber=texture2D(noiseMap,board*vec2(.007,.28)).g;
    float grain=sin(board.y*137.+wave*4.+ring*6.)*.45+.55;
    relief=.36*fiber+.23*grain+.39*wave-.47;
    diffuseColor.rgb*=vec3(.69,.78,.85)*(.96+relief*.97-.66*ring);
    polished=.22;
   }else if(uvMaterial.z>6.5){
    // A staggered run of individual weathered slates along each roof batten.
    vec2 tile=vec2(uvMaterial.x*2.64,surfaceP.y*6.99);
    tile.x+=.5*mod(floor(tile.y),2.);
    vec2 local=fract(tile);
    float joint=max(1.-smoothstep(.0,.055,local.x),1.-smoothstep(.0,.14,local.y));
    float tone=noiseAt(floor(tile)*3.13);
    relief=.41*tone-.27*joint+.13*micro.g;
    diffuseColor.rgb*=.72+relief-.33*joint;
    polished=.23;
   }else if(uvMaterial.z>5.5){
    float patina=noiseAt(side*vec2(2.7,.82))*.57+noiseAt(side*5.2)*.34+micro.g*.15;
    float soot=smoothstep(.56,.82,patina);
    vec2 brick=vec2((surfaceP.x+surfaceP.z)*1.32,surfaceP.y*3.6);
    brick.x+=.5*mod(floor(brick.y),2.);
    float seam=max(abs(fract(brick.x)-.5),abs(fract(brick.y)-.5));
    relief=.21*patina+.11*micro.r-.17*smoothstep(.433,.51,seam);
    diffuseColor.rgb*=(.89+relief)*(1.-.33*soot);
   }else if(uvMaterial.z>4.5){
    vec2 course=vec2((surfaceP.x+surfaceP.z)*1.09,surfaceP.y*3.1);
    course.x+=.5*mod(floor(course.y),2.);
    vec2 joint=abs(fract(course)-.5);
    float mortar=smoothstep(.43,.5,max(joint.x,joint.y));
    relief=.31*micro.r+.43*noiseAt(floor(course))-.27*mortar;
    diffuseColor.rgb*=.79+relief;
   }else if(uvMaterial.z>3.5){
    float crack=noiseAt(side*vec2(22.,2.8)+noiseAt(world*3.)*1.15);
    float grain=noiseAt(side*vec2(57.,6.1));
    relief=.54*crack+.39*grain-.47+micro.b*.36;
    diffuseColor.rgb*=.78+relief*.91;
   }else if(uvMaterial.z>2.5){
    // Keep the inner canopy dark and mottled between the moving leaves.
    relief=noiseAt(world*5.7)*.58+noiseAt(side*9.7)*.57+micro.r*.42-.54;
    diffuseColor.rgb*=.62+relief*.74;
   }else if(uvMaterial.z>1.5){
    float veins=noiseAt(world*1.91)+noiseAt(side*2.46)-1.;
    float band=sin(surfaceP.y*14.+surfaceP.z*2.8+veins*1.48);
    float seam=smoothstep(.89,1.,band)*smoothstep(-.4,.7,veins);
    float pits=texture2D(noiseMap,side*.045).b-.5;
    relief=.38*veins+.37*micro.b+.31*pits-.42*seam;
    diffuseColor.rgb*=.94+relief*.92;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.088,.12,.041),smoothstep(.29,.87,veins)*.58);
   }else{
    diffuseColor.rgb*=.97+micro.g*.095;
   }
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor-polished-relief*.29,.33,.96);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 bump=vec2(dFdx(relief),dFdy(relief));
   normal=normalize(normal-vec3(bump,0.)*.29);
  `).replace('#include <opaque_fragment>',`
   // Warm sand bounce on vertical shaded faces and cooler skylight on tops.
   vec3 wn=inverseTransformDirection(normal,viewMatrix);
   outgoingLight*=sunCover(surfaceP);
   outgoingLight+=diffuseColor.rgb*vec3(.14,.099,.062)*(1.-max(0.,wn.y))*(1.-moonlight*.9);
   #include <opaque_fragment>
  `)
 }
 return mat
}

export const probe={value:null},hasProbe={value:false}
export function vehicleFinish(color,kind){
 const clear=kind==='tint'||kind==='lens'||kind==='taillens',window=kind==='glass'||clear,paint=kind==='paint'
 const mat=new T.MeshPhysicalMaterial({
  color,metalness:window?.18:paint?.48:.77,roughness:window?.095:paint?.21:.31,
  clearcoat:window?.86:paint?1:.22,clearcoatRoughness:window?.055:.098
 })
 // See-through glass: the cabin shows at a steep angle, the sky at a shallow one.
 if(clear)Object.assign(mat,{transparent:true,opacity:kind==='lens'?.12:kind==='taillens'?.72:.5})
 // Paint can be polished, satin, matte, chrome or change colour with the angle.
 const look=paint?{gloss:{value:1},mirror:{value:0},flipping:{value:0},flip:{value:new T.Color(color)}}:null
 mat.userData.look=look
 mat.customProgramCacheKey=()=>kind
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,{probe,hasProbe},look)
  s.fragmentShader=skyGLSL+'uniform samplerCube probe; uniform bool hasProbe;'+(look?'uniform float gloss,mirror,flipping;uniform vec3 flip;':'')+'\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eye=normalize(vViewPosition);
   vec3 R=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
   vec3 env=atmosphere(R);
   env=mix(horizon*.25,env,smoothstep(-.18,.08,R.y));
   if(hasProbe)env=textureCube(probe,R,${window?'0.0':paint?'1.25':'2.2'}).rgb;
   float grazing=pow(1.-clamp(dot(eye,normal),0.,1.),4.);
   vec3 shine=${window?'vec3(.088,.115,.132)':paint?'vec3(.083,.068,.066)':'diffuseColor.rgb*.61'};
   ${paint?`outgoingLight=mix(outgoingLight,outgoingLight*flip/max(vec3(.06),diffuseColor.rgb),flipping*smoothstep(.2,.95,1.-clamp(dot(eye,normal),0.,1.)));
   shine=mix(shine*gloss,diffuseColor.rgb*.88,mirror);
   if(mirror>.5&&hasProbe)env=textureCube(probe,R,0.).rgb;
   outgoingLight+=env*mix(shine,vec3(.73)*gloss,grazing);`:'outgoingLight+=env*mix(shine,vec3(.73),grazing);'}
   ${paint?`// Thin metallic base coat under the clear lacquer.
   vec3 N=inverseTransformDirection(normal,viewMatrix);
   float rim=pow(1.-clamp(dot(eye,normal),0.,1.),2.);
   float glint=pow(max(0.,dot(R,solar)),44.);
   outgoingLight+=radiance*(glint*.34+rim*.018)*(1.-moonlight)*gloss;
   outgoingLight+=diffuseColor.rgb*(.12+.09*N.y)*(1.-moonlight*.78);`:''}
   ${window?`// Shade the glass at low viewing angles, keeping the probe reflection.
   float upper=dot(inverseTransformDirection(eye,viewMatrix),vec3(0.,1.,0.));
   outgoingLight*=mix(.67,1.,smoothstep(-.21,.38,upper));`:''}
   ${clear?`// Reflections stay at full strength where the glass itself is thin.
   float cover=clamp(max(diffuseColor.a+grazing*.6,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))*${kind==='lens'?'.55':'.3'}),0.,1.);
   outgoingLight*=${kind==='lens'?'1.':'1.15'};diffuseColor.a=cover;`:''}
   #include <opaque_fragment>
  `)
 }
 return mat
}

// Finishes for the paint in the garage.
export const coats={
 gloss:{name:'Gloss',metalness:.48,roughness:.21,clearcoat:1,gloss:1,mirror:0},metallic:{name:'Metallic',metalness:.72,roughness:.3,clearcoat:1,gloss:1.15,mirror:0},
 pearl:{name:'Pearl shift',metalness:.6,roughness:.26,clearcoat:1,gloss:1.1,mirror:0,flip:1},satin:{name:'Satin',metalness:.42,roughness:.46,clearcoat:.12,gloss:.42,mirror:0},
 matte:{name:'Matte',metalness:.12,roughness:.78,clearcoat:0,gloss:.1,mirror:0},chrome:{name:'Chrome',metalness:.9,roughness:.08,clearcoat:1,gloss:1,mirror:.92}
}
export function coat(mat,kind='gloss'){
 const c=coats[kind]||coats.gloss,l=mat.userData.look;if(!l)return
 mat.metalness=c.metalness;mat.roughness=c.roughness;mat.clearcoat=c.clearcoat;l.gloss.value=c.gloss;l.mirror.value=c.mirror;l.flipping.value=c.flip||0
 // The second colour of a pearl sits a third of the way round the colour wheel.
 const h={};mat.color.getHSL(h);l.flip.value.setHSL((h.h+.3)%1,Math.min(1,h.s+.25),Math.min(.6,h.l+.08))
}
// A small moving reflection probe for paint and glass. Update one face at a
// time while driving, then re-capture all six after a map jump or clock change.
export class VehicleProbe {
 constructor(type,car){
  this.car=car
  this.buffer=new T.WebGLCubeRenderTarget(96,{type,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  this.eye=new T.CubeCamera(.23,49,this.buffer)
  this.last=V(1e4,0,0)
  this.face=0
  this.time=-1
  this.night=-1
  this.warm=-1
 }
 capture(renderer,scene,full){
  if(!full){hasProbe.value=false;return}
  const {eye,car,buffer}=this,t=air.clockTime.value
  const night=air.moonlight.value,warm=air.dusk.value
  const reset=!hasProbe.value||this.last.distanceToSquared(car.position)>64||
   Math.abs(this.night-night)>.17||Math.abs(this.warm-warm)>.21
  if(!reset&&t-this.time<(this.last.distanceToSquared(car.position)>.025?.078:.35))return
  this.last.copy(car.position)
  this.time=t;this.night=night;this.warm=warm
  eye.position.copy(car.position);eye.position.y+=1.24
  const visible=car.visible,auto=renderer.shadowMap.autoUpdate
  car.visible=false
  renderer.shadowMap.autoUpdate=false
  try{
   if(reset)eye.update(renderer,scene)
   else{
    eye.updateMatrixWorld()
    renderer.setRenderTarget(buffer,this.face)
    renderer.render(scene,eye.children[this.face])
    this.face=(this.face+1)%6
   }
  }finally{
   renderer.setRenderTarget(null)
   car.visible=visible
   renderer.shadowMap.autoUpdate=auto
  }
  probe.value=buffer.texture
  hasProbe.value=true
 }
}

// A shallow recess behind the window frame. Framing stays on the wall as
// the viewer moves, while the curtain and reflected sky move independently.
export function cottageGlass(){
 const pane=new T.MeshBasicMaterial({color:0x274756})
 pane.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air)
  s.vertexShader='varying vec3 windowWorld,windowFacing;varying vec2 paneUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   windowWorld=(modelMatrix*vec4(position,1.)).xyz;
   windowFacing=normalize(mat3(modelMatrix)*normal);
   paneUV=uv;
  `)
  s.fragmentShader=skyGLSL+'varying vec3 windowWorld,windowFacing;varying vec2 paneUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eye=normalize(cameraPosition-windowWorld),n=normalize(windowFacing);
   vec3 R=reflect(-eye,n);
   float shade=clamp(dot(eye,n),.0,1.);
   vec2 recess=paneUV-.16*vec2(dot(eye,cross(vec3(0.,1.,0.),n)),eye.y)/max(.25,shade);
   float curtain=smoothstep(.22,.32,abs(recess.x-.5)+.043*sin(6.*recess.y));
   float fold=.77+.19*sin(61.*recess.x+recess.y*2.);
   float frame=smoothstep(.0,.119,min(min(paneUV.x,1.-paneUV.x),min(paneUV.y,1.-paneUV.y)));
   float on=smoothstep(.24,.71,moonlight+dusk*.54);
   float treeLine=noiseAt(R.xz*32.)*.35+noiseAt(R.xz*12.)*.66;
   vec3 sky=mix(vec3(.026,.046,.023),atmosphere(R),smoothstep(.19,.27,.54*treeLine+R.y));
   outgoingLight*=mix(.42,1.08,on)*mix(1.,fold*.62,curtain)*(.37+.63*frame);
   outgoingLight+=sky*(.216+.67*pow(1.-shade,3.))*(1.-on*.84);
   outgoingLight+=radiance*pow(clamp(dot(R,solar),.0,1.),720.)*(1.-moonlight);
   #include <opaque_fragment>
  `)
 }
 return pane
}
