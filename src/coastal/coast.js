import * as T from 'three'
import {coastCloud,coastSea} from './maps.mjs'
import {skyCode,oceanCode} from './light.mjs'
import {WATER} from '../land.js'

const sun={value:new T.Vector3()},shade={value:new T.Color()},sunset={value:0},dark={value:0},seconds={value:0}
const planar={value:null},reflector={value:new T.Matrix4()},enabled={value:0}
const uniforms={sun,shade,sunset,dark,seconds,coastCloud}
const prefix='uniform vec3 sun,shade; uniform float sunset,dark,seconds;\n'
export function seaMaterial(focus){
 return new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{...uniforms,focus,coastSea,planar,reflector,enabled},
  vertexShader:`
   attribute float depthToBed;
   varying float depth;
   varying vec3 worldPos;
   varying vec4 projected;
   uniform mat4 reflector;
   uniform float seconds;
   void main(){
    vec3 p=position;
    float wave=.045*sin(p.x*.93+p.z*.37+seconds*1.6)+.018*sin(p.z*1.4-seconds*1.81);
    depth=depthToBed+wave;
    projected=reflector*vec4(p,1.);
    p.y+=wave;worldPos=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:prefix+oceanCode+`
   uniform sampler2D planar;
   uniform float enabled;
   uniform vec3 focus;
   varying float depth;
   varying vec3 worldPos;
   varying vec4 projected;
   void main(){
    vec2 p=worldPos.xz;
    float d=distance(cameraPosition,worldPos);
    vec3 V=normalize(cameraPosition-worldPos);
    SeaDetail detail=oceanDetail(p,seconds,d,max(depth,0.));
    vec2 delta=p-focus.xz;
    float r=length(delta);
    float wake=(1.-smoothstep(.2,.82,focus.y))*(1.-smoothstep(1.,5.,r));
    float orbit=sin(r*6.-seconds*5.);
    vec2 slope=detail.slope+delta/max(r,.01)*.097*wake*orbit;
    vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
    float facing=clamp(dot(N,V),0.,1.);
    float F=.127+.863*pow(1.-facing,3.8);
    vec2 uv=projected.xy/max(.01,projected.w)*.5+.5;
    uv+=(mat3(viewMatrix)*vec3(slope.x,0.,slope.y)).xy*.072;
    float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    vec3 refl=mix(shade,texture2D(planar,clamp(uv,.001,.999)).rgb,enabled*smoothstep(.002,.055,edge));
    vec3 body=seaBody(max(0.,depth),facing,detail.crest);
    body*=mix(mix(vec3(1.09,1.,.91),vec3(.87,.64,.53),sunset),vec3(.065,.097,.18),dark);
    vec3 colour=mix(body,refl,F);
    float sparkle=seaGlitter(V,sun,N,.035);
    colour+=mix(mix(vec3(1.,.93,.77),vec3(1.,.51,.19),sunset),vec3(.13,.21,.33),dark)*sparkle;
    float surf=1.-smoothstep(.035,.38,abs(depth-.12-.11*sin(seconds*1.7+p.x+p.y)));
    float foam=clamp(surf*(.22+.83*detail.breaking)+.57*wake*smoothstep(.78,.97,orbit)+detail.breaking*.27,0.,1.);
    colour=mix(colour,mix(vec3(.86,.95,.9),vec3(.06,.12,.17),dark),foam);
    gl_FragColor=vec4(mix(colour,shade,smoothstep(56.,213.,d)),.58+.42*smoothstep(0.,.78,depth));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
}
export function createCoast(scene,renderer,light){
 const sky=new T.Mesh(new T.SphereGeometry(1,36,22),new T.ShaderMaterial({
  uniforms,depthWrite:false,side:T.BackSide,
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
  fragmentShader:prefix+skyCode+`
  varying vec3 ray;
  void main(){
   vec3 v=normalize(ray);
   vec3 rgb=skyRadiance(v,sun,sunset,dark,seconds,.001);
   gl_FragColor=vec4(headlands(rgb,v,sun,sunset,dark),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 sky.frustumCulled=false;sky.renderOrder=20;scene.add(sky)
 const target=new T.WebGLRenderTarget(768,432,{type:T.HalfFloatType})
 planar.value=target.texture
 const mirror=new T.PerspectiveCamera(),clip=new T.Plane(),q=new T.Vector4(),c=new T.Vector4(),dir=new T.Vector3()
 const waters=[],frustum=new T.Frustum(),pv=new T.Matrix4()
 scene.traverse(m=>{if(m.geometry?.attributes.depthToBed){m.layers.set(1);waters.push(m)}})
 return {update(cam,car,t,high){
  cam.layers.enable(1);cam.updateMatrixWorld()
  seconds.value=t;sunset.value=light.dusk;dark.value=light.moon
  sun.value.copy(light.sun.position).sub(light.sun.target.position).normalize()
  shade.value.copy(scene.fog.color);enabled.value=0
  if(!high||cam.position.y<=WATER)return
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  if(!waters.some(m=>{
   const g=m.geometry
   if(!g.boundingSphere)g.computeBoundingSphere()
   return g.boundingSphere.distanceToPoint(car)<95&&frustum.intersectsObject(m)
  }))return
  // Reflect the entire viewing frame, then push the near plane up to
  // the mean waterline to exclude the submerged terrain from the image.
  mirror.copy(cam,false);mirror.layers.set(0)
  mirror.position.y=2*WATER-cam.position.y
  cam.getWorldDirection(dir);dir.y*=-1
  mirror.up.set(0,1,0).applyQuaternion(cam.quaternion);mirror.up.y*=-1
  mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld()
  const M=mirror.projectionMatrix
  reflector.value.multiplyMatrices(M,mirror.matrixWorldInverse)
  clip.setComponents(0,1,0,-WATER+.06).applyMatrix4(mirror.matrixWorldInverse)
  c.set(...clip.normal,clip.constant)
  q.set(Math.sign(c.x),Math.sign(c.y),1,1).applyMatrix4(cam.projectionMatrixInverse)
  c.multiplyScalar(2/c.dot(q))
  M.elements[2]=c.x;M.elements[6]=c.y;M.elements[10]=c.z+1;M.elements[14]=c.w
  const prev=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
  try{
   renderer.shadowMap.autoUpdate=false
   renderer.setRenderTarget(target);renderer.render(scene,mirror);enabled.value=1
  }finally{renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=shadows}
 }}
}
