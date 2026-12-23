import {crownShadows} from './backcountry.js'
import {detailLayer,updateDetail} from './detail.js'
import {VehicleProbe} from './materials.js'
import * as T from 'three'
import {makeSky,air} from './sky.js'
import {SeaMirror} from './water.js'
import {near} from './horizon.js'

// HDR until the final fullscreen triangle. UI and navigational aids remain
// native elements, and a saved photo uses this identical rendering path.
const vertexShader=`
 varying vec2 uv0;
 void main(){
  uv0=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
 }
`
const bloom=`
 varying vec2 uv0;
 uniform sampler2D source;
 uniform vec2 stepUV;
 uniform bool extract;
 vec3 sampleLight(vec2 uv){
  vec3 c=texture2D(source,uv).rgb;
  float b=max(c.r,max(c.g,c.b));
  // One broken pixel must never spread through the blur.
  if(isnan(c.r+c.g+c.b)||isinf(b))return vec3(0.);
  return extract?c*smoothstep(.78,1.9,b)*min(1.,6./max(b,.01)):c;
 }
 void main(){
  vec3 sum=sampleLight(uv0)*.227027;
  for(int i=0;i<2;i++){
   vec2 d=stepUV*(float(i)*2.-1.);
   sum+=sampleLight(uv0+d*1.384615)*.316216;
   sum+=sampleLight(uv0+d*3.230769)*.070270;
  }
  gl_FragColor=vec4(sum,1.);
 }
`
const composite=`
 varying vec2 uv0;
 uniform sampler2D frame,depthTex,glowTex;
 uniform vec2 pixel,frustum,planes;
 uniform float shutter;uniform mat4 toLast,toCar;uniform vec3 carBox;
 uniform vec3 lightUV,radiance;
 uniform float moonlight,dusk;
 uniform mat4 view;
 uniform vec3 eye,mist,solar;

 // Aerial perspective. Blue light scatters out of the view first, so distant
 // ridges turn blue before they fade, with a warm glow around the sun. The
 // haze thins with altitude: summits stand clear above it.
 vec3 aerial(vec3 col,vec2 uv,float z){
  vec3 v=mat3(view)*vec3((uv*2.-1.)*frustum,-1.);
  float len=length(v)*z,rise=v.y*z;
  float low=max(0.,eye.y),high=max(0.,eye.y+rise);
  float layer=abs(high-low)<.5?exp(-low/115.):115.*(exp(-low/115.)-exp(-high/115.))/(high-low);
  float path=len*(.00033*layer+.000085)*(1.+.55*dusk+.5*moonlight)+4.*smoothstep(2700.,4800.,len);
  vec3 through=exp(-path*vec3(.62,.93,1.34));
  float mu=max(0.,dot(normalize(v),solar));
  vec3 glow=mist*vec3(.94,1.,1.07)+radiance*(.05+.30*dusk)*pow(mu,7.)*(1.-.9*moonlight);
  return col*through+glow*(1.-through);
 }
 float linearDepth(vec2 uv){
  float z=texture2D(depthTex,uv).r;
  return planes.x*planes.y/(planes.y-z*(planes.y-planes.x));
 }
 vec3 positionAt(vec2 uv){
  return vec3((uv*2.-1.)*frustum,-1.)*linearDepth(uv);
 }
 // Reconstruct a view-space hemisphere from the depth buffer. Take the
 // shorter gradient on each axis so silhouettes don't shadow the sky.
 float contact(vec2 uv){
  vec3 p=positionAt(uv);
  if(p.z < -74.)return 1.;
  vec3 l=p-positionAt(uv-vec2(pixel.x,0.)),r=positionAt(uv+vec2(pixel.x,0.))-p;
  vec3 b=p-positionAt(uv-vec2(0.,pixel.y)),t=positionAt(uv+vec2(0.,pixel.y))-p;
  vec3 normal=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
  float occ=0.;
  float phase=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*1.27;
  vec2 dir=vec2(cos(phase),sin(phase));
  for(int i=0;i<12;i++){
   float rad=(float(i)+1.)/12.;
   vec2 offset=dir*(.045+.76*rad*rad)/(-2.*p.z*frustum);
   vec3 delta=positionAt(uv+offset)-p;
   float len=length(delta);
   occ+=max(0.,dot(normal,delta)/max(len,.001)-.14)*(1.-smoothstep(.12,1.18,len));
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  return 1.-min(.56,occ*.122)*(1.-smoothstep(42.,74.,-p.z));
 }
 float luma(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
 vec3 filterEdge(vec2 uv){
  vec3 mid=texture2D(frame,uv).rgb;
  float a=luma(texture2D(frame,uv+pixel*vec2(-1.,1.)).rgb);
  float b=luma(texture2D(frame,uv+pixel).rgb);
  float c=luma(texture2D(frame,uv-pixel).rgb);
  float d=luma(texture2D(frame,uv+pixel*vec2(1.,-1.)).rgb);
  float lo=min(luma(mid),min(min(a,b),min(c,d)));
  float hi=max(luma(mid),max(max(a,b),max(c,d)));
  if(hi-lo<max(.028,hi*.15))return mid;
  vec2 dir=vec2(c+d-a-b,a+c-b-d);
  dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.03125*(a+b+c+d)+.008),-4.,4.)*pixel;
  vec3 edge=.5*(texture2D(frame,uv+dir*.21).rgb+texture2D(frame,uv-dir*.21).rgb);
  return mix(mid,edge,.76);
 }
 // The box around the player's car moves with the camera and stays sharp.
 bool onCar(vec3 p){vec3 q=(toCar*vec4(p,1.)).xyz;return all(lessThan(abs(q-vec3(0.,.5,0.)),carBox));}
 // Motion blur along the path each point took since the last frame.
 vec3 streak(vec2 uv){
  vec3 p=positionAt(uv);if(onCar(p))return filterEdge(uv);
  vec4 was=toLast*vec4(p,1.);if(was.w<.1)return filterEdge(uv);
  vec2 path=(uv-(was.xy/was.w*.5+.5))*shutter;float len=length(path/pixel);
  if(len<1.6)return filterEdge(uv);
  path*=min(1.,.045/length(path));
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  vec3 sum=texture2D(frame,uv).rgb;float n=1.;
  for(int i=0;i<8;i++){
   vec2 at=uv+path*((float(i)+.5+jitter)/8.-.5);
   if(at.x<0.||at.y<0.||at.x>1.||at.y>1.||onCar(positionAt(at)))continue;
   sum+=min(texture2D(frame,at).rgb,vec3(9.));n+=1.;
  }
  return sum/n;
 }
 void main(){
  vec3 col=(shutter>0.?streak(uv0):filterEdge(uv0))*contact(uv0);
  float sceneZ=texture2D(depthTex,uv0).r;
  if(sceneZ<.9999999)col=aerial(col,uv0,linearDepth(uv0));
  col+=texture2D(glowTex,uv0).rgb*(.128+.11*moonlight);
  vec2 toSun=lightUV.xy-uv0;
  float fade=lightUV.z*(1.-smoothstep(.12,.79,length(toSun)));
  if(fade>.001){
   float lit=0.;
   for(int i=1;i<=12;i++){
    vec2 sampleUV=uv0+toSun*(float(i)*.08);
    lit+=step(.9999999,texture2D(depthTex,sampleUV).r);
   }
   // Sky visibility along the ray makes shafts fan past leaves and roofs.
   col+=radiance*lit*fade*.013;
   vec2 offset=toSun*vec2(pixel.y/pixel.x,1.);
   float radius=length(offset);
   if(radius<.27){
    vec2 spread=vec2(.004*pixel.x/pixel.y,.004);
    float openSky=0.;
    for(int i=0;i<4;i++){
     vec2 q=vec2((i%2==0)?1.:-1.,i<2?1.:-1.);
     openSky+=.25*step(.9999999,texture2D(depthTex,lightUV.xy+q*spread).r);
    }
    float a=atan(offset.y,offset.x+.00001);
    float aperture=pow(abs(cos(a*5.+.14)),55.)*.84+pow(abs(cos(a*3.)),94.)*.56;
    float flare=aperture*exp(-radius*19.)*(1.-smoothstep(.16,.27,radius));
    col+=radiance*flare*openSky*fade*.83;
   }
  }
  vec2 p=uv0*2.-1.;
  col*=1.-.145*smoothstep(.26,1.9,dot(p,p));
  // Retain warm highlights and cool ambient fill in the shadows.
  float shade=1.-smoothstep(.03,.44,luma(col));
  col*=mix(vec3(1.),vec3(.93,1.004,1.069),shade*(1.-.56*moonlight));
  col=mix(vec3(luma(col)),col,1.09);
  gl_FragColor=vec4(max(col,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
 }
`
const uniform=value=>({value})
export class CoastalRenderer {
 constructor(renderer,scene,camera){
  this.renderer=renderer
  this.scene=scene
  this.camera=camera
  camera.layers.enable(detailLayer)
  this.smear=true;this.lastView=new T.Matrix4();this.lastEye=new T.Vector3(1e6,0,0)
  this.shadowTime=-1;this.shadowLight=-5;this.shadowCar=new T.Vector3()
  // All passes share the same simulation pose. Update it once per display frame.
  scene.matrixAutoUpdate=false
  scene.matrixWorldAutoUpdate=false
  scene.add(makeSky())
  this.hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const type=this.hdr?T.HalfFloatType:T.UnsignedByteType
  this.probe=new VehicleProbe(type,renderer.car)
  this.mirror=new SeaMirror(type,scene,camera)
  this.frame=new T.WebGLRenderTarget(1,1,{type,samples:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  this.horizontal=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
  this.vertical=this.horizontal.clone()
  this.lightUV=new T.Vector3()
  this.blur=new T.ShaderMaterial({vertexShader,fragmentShader:bloom,depthTest:false,depthWrite:false,
   uniforms:{source:uniform(null),stepUV:uniform(new T.Vector2()),extract:uniform(true)}})
  this.combine=new T.ShaderMaterial({vertexShader,fragmentShader:composite,depthTest:false,depthWrite:false,
   uniforms:{frame:uniform(this.frame.texture),glowTex:uniform(this.vertical.texture),
    depthTex:uniform(this.frame.depthTexture),pixel:uniform(new T.Vector2()),frustum:uniform(new T.Vector2()),
    shutter:uniform(0),toLast:uniform(new T.Matrix4()),toCar:uniform(new T.Matrix4()),carBox:uniform(new T.Vector3(2.7,1.4,1.3)),
    planes:uniform(new T.Vector2(camera.near,camera.far)),moonlight:air.moonlight,
    lightUV:uniform(this.lightUV),radiance:air.radiance,dusk:air.dusk,mist:air.mist,solar:air.solar,
    view:uniform(camera.matrixWorld),eye:uniform(camera.position)}})
  const triangle=new T.BufferGeometry()
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  this.screen=new T.Mesh(triangle,this.combine)
  this.screen.frustumCulled=false
  this.ortho=new T.OrthographicCamera()
  renderer.toneMapping=T.ACESFilmicToneMapping
 }
 resize(full,tier=0){
  this.shadowTime=-1
  this.tier=tier
  this.full=full
  const {x:w,y:h}=this.renderer.getDrawingBufferSize(new T.Vector2())
  this.frame.setSize(full?w:1,full?h:1)
  this.mirror.resize(full?w:1,full?h:1,tier)
  for(const buffer of [this.horizontal,this.vertical])
   buffer.setSize(full?Math.ceil(w/4):1,full?Math.ceil(h/4):1)
  this.combine.uniforms.pixel.value.set(1/w,1/h)
 }
 // An indoor scene with its own camera: reflections in the floor, then the same
 // bloom, contact shading and tone mapping as outdoors.
 drawRoom(room,camera){
  const {renderer}=this,{x:w,y:h}=renderer.getDrawingBufferSize(new T.Vector2()),auto=renderer.shadowMap.autoUpdate
  renderer.toneMappingExposure=1.02
  room.reflect(renderer,camera,w,h)
  if(!this.full){renderer.setRenderTarget(null);renderer.render(room.scene,camera);return}
  renderer.shadowMap.autoUpdate=true
  renderer.setRenderTarget(this.frame);renderer.render(room.scene,camera);renderer.shadowMap.autoUpdate=auto
  this.shadowTime=-1;this.lightUV.z=0;this.combine.uniforms.shutter.value=0
  const view=this.combine.uniforms.view.value,eye=this.combine.uniforms.eye.value,planes=this.combine.uniforms.planes.value,old=[planes.x,planes.y]
  this.combine.uniforms.view.value=camera.matrixWorld;this.combine.uniforms.eye.value=camera.position;planes.set(camera.near,camera.far)
  this.finish(camera)
  this.combine.uniforms.view.value=view;this.combine.uniforms.eye.value=eye;planes.set(...old)
 }
 draw(){
  const {renderer,scene,camera}=this
  const night=air.moonlight.value
  renderer.toneMappingExposure=.92+.38*night
  updateDetail(camera,renderer.car.position,this.tier)
  near.value.copy(renderer.car.position)
  // The composite adds the haze. Reflections and the plain path use a simple fog.
  const fog=scene.fog
  fog.near=60;fog.far=2600
  scene.updateMatrixWorld()
  camera.updateMatrixWorld()
  this.turf?.update(camera,this.full?this.tier:2)
  const t=air.clockTime.value,light=night+air.dusk.value*.5
  const moved=this.shadowCar.distanceToSquared(renderer.car.position)
  const shadowDue=t-this.shadowTime>=(moved>.001?.032:.081)||moved>.42||Math.abs(this.shadowLight-light)>.026||renderer.light.farDue
  this.probe.capture(renderer,scene,this.full)
  const auto=renderer.shadowMap.autoUpdate
  renderer.shadowMap.autoUpdate=auto&&shadowDue
  if(shadowDue){
   this.shadowTime=t;this.shadowCar.copy(renderer.car.position);this.shadowLight=light
  }
  // Tree crowns join the wide map while it is being drawn.
  const wide=renderer.light.farDue;if(wide){renderer.light.farDue=false;crownShadows(true)}
  const reflected=this.mirror.capture(renderer,scene,camera,this.full)
  // The key's projection is independent of the view. Render its map once.
  if(reflected)renderer.shadowMap.autoUpdate=false
  if(this.full){fog.near=1e6;fog.far=2e6}
  renderer.setRenderTarget(this.full?this.frame:null)
  renderer.render(scene,camera)
  renderer.shadowMap.autoUpdate=auto
  if(wide)crownShadows(false)
  if(!this.full)return
  const p=this.lightUV.copy(air.solar.value).transformDirection(camera.matrixWorldInverse)
  if(p.z<-.1){
   p.applyMatrix4(camera.projectionMatrix).multiplyScalar(.5).addScalar(.5)
   p.z=(1-night)*T.MathUtils.clamp((.59-Math.max(Math.abs(p.x-.5),Math.abs(p.y-.5)))*10,0,1)
  }else p.z=0
  // Shutter open for a third of a 60 Hz frame, whatever the frame rate.
  const c=this.combine.uniforms,now=performance.now(),gap=now-(this.lastTime||0),move=this.lastEye.distanceTo(camera.position)
  c.shutter.value=this.smear&&this.tier<2&&gap<120&&move<9&&move>.02?Math.min(1,9/Math.max(gap,4)):0
  c.toLast.value.multiplyMatrices(this.lastView,camera.matrixWorld)
  c.toCar.value.copy(renderer.car.matrixWorld).invert().multiply(camera.matrixWorld)
  this.finish(camera)
  this.lastView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);this.lastEye.copy(camera.position);this.lastTime=now
 }
 // Bloom, then everything on one triangle.
 finish(camera){
  const {renderer,horizontal,vertical,screen}=this,u=this.blur.uniforms
  screen.material=this.blur
  u.extract.value=true
  u.stepUV.value.set(1/horizontal.width,0)
  u.source.value=this.frame.texture
  renderer.setRenderTarget(horizontal)
  renderer.render(screen,this.ortho)
  u.extract.value=false
  u.stepUV.value.set(0,1/vertical.height)
  u.source.value=horizontal.texture
  renderer.setRenderTarget(vertical)
  renderer.render(screen,this.ortho)
  const m=camera.projectionMatrix.elements
  this.combine.uniforms.frustum.value.set(1/m[0],1/m[5])
  screen.material=this.combine
  renderer.setRenderTarget(null)
  renderer.render(screen,this.ortho)
 }
}
