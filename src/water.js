import {wake,windRipples} from './waves.js'
import * as T from 'three'
import {V,WATER} from './land.js'
import {air,skyGLSL} from './sky.js'

const reflection={value:null},mirrorVP={value:new T.Matrix4()},reflecting={value:false}
// The part of the picture that shows water, as left, bottom, width and height, and the share of the buffer it fills.
const pane={value:new T.Vector4(0,0,1,1)},paneFill={value:new T.Vector2(1,1)}
const waterLayer=1

// One plane for the entire connected sea, all estuaries and the ford. As in
// Three's Water addon, reflect the eye and clip the near plane to sea level.
// A small overlap prevents a gap between the reflection and displaced crests.
export function reflectCamera(camera,out){
 camera.updateMatrixWorld()
 out.position.copy(camera.position)
 out.position.y=2*WATER-out.position.y
 const aim=camera.getWorldDirection(V())
 aim.y=-aim.y
 out.up.set(0,1,0).applyQuaternion(camera.quaternion)
 out.up.y=-out.up.y
 out.lookAt(aim.add(out.position))
 out.updateMatrixWorld()
 out.projectionMatrix.copy(camera.projectionMatrix)
 const m=out.projectionMatrix.elements
 const plane=new T.Plane(V(0,1,0),-WATER+.065).applyMatrix4(out.matrixWorldInverse)
 const clip=new T.Vector4(...plane.normal,plane.constant)
 const farCorner=new T.Vector4((Math.sign(clip.x)+m[8])/m[0],
  (Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14])
 clip.multiplyScalar(2/clip.dot(farCorner))
 m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w
 out.projectionMatrixInverse.copy(out.projectionMatrix).invert()
 return out
}

// Where the water inside these boxes appears in a view: [left, bottom, right, top] from 0 to 1, or null.
// The margin leaves room for ripples, for the soft edge and for a camera that has moved on a little.
export function seaPane(boxes,vp,out=[0,0,0,0]){
 let l=1,b=1,r=0,t=0;const corner=new T.Vector4()
 for(const {min,max} of boxes){
  const q=[[min.x,min.z],[max.x,min.z],[max.x,max.z],[min.x,max.z]].map(([x,z])=>corner.set(x,WATER,z,1).applyMatrix4(vp).toArray())
  for(let i=0;i<4;i++){
   const a=q[i],c=q[(i+1)%4],see=([x,y,,w])=>{const u=x/w*.5+.5,v=y/w*.5+.5;l=Math.min(l,u);r=Math.max(r,u);b=Math.min(b,v);t=Math.max(t,v)}
   if(a[3]>.05)see(a)
   if(a[3]>.05!==c[3]>.05){const k=(.05-a[3])/(c[3]-a[3]);see(a.map((v,j)=>v+(c[j]-v)*k))}
  }
 }
 out[0]=Math.max(0,l-.1);out[1]=Math.max(0,b-.14);out[2]=Math.min(1,r+.1);out[3]=Math.min(1,t+.14)
 return r<0||l>1||t<0||b>1||r<l?null:out
}

export class SeaMirror {
 constructor(type,scene,camera){
  this.buffer=new T.WebGLRenderTarget(1,1,{type})
  this.eye=new T.PerspectiveCamera()
  camera.layers.enable(waterLayer)
  this.bounds=[]
  this.lastEye=V(1e4,0,0)
  this.lastRotation=new T.Quaternion()
  this.lastTime=-5
  this.vp=new T.Matrix4()
  this.lastLight=-5
  this.pane=[0,0,1,1]
  scene.traverse(m=>{
   if(!m.geometry?.attributes.depthToBed)return
   m.layers.set(waterLayer)
   if(m.userData.horizon)return
   const {position,depthToBed}=m.geometry.attributes
   // Tile bounds clipped to the actual wet area avoid an inland reflection pass.
   const box=new T.Box3(),point=V()
   for(let i=0;i<position.count;i++)if(depthToBed.getX(i)>-.073)
    box.expandByPoint(point.fromBufferAttribute(position,i))
   if(!box.isEmpty())this.bounds.push(box.expandByScalar(.95))
  })
  this.frustum=new T.Frustum()
 }
 resize(w,h,tier=0){
  const k=Math.min([.59,.48,.36][tier],[1024,768,512][tier]/Math.max(w,h))
  this.lastTime=-5
  this.buffer.setSize(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)))
 }
 capture(renderer,scene,camera,enabled){
  reflecting.value=false
  if(!enabled||camera.position.y<=WATER+.07)return false
  camera.updateMatrixWorld()
  this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const eyePos=camera.position
  if(!this.bounds.some(b=>b.distanceToPoint(eyePos)<150&&this.frustum.intersectsBox(b)))return false
  // Project against the last capture matrix. Small camera motion can reuse
  // that texture while the normal field keeps rippling at the display rate.
  const t=air.clockTime.value,light=air.moonlight.value+air.dusk.value*.45
  const travel=this.lastEye.distanceToSquared(eyePos)
  const turn=1-Math.abs(this.lastRotation.dot(camera.quaternion))
  if(t-this.lastTime<(travel<.001?.095:.043)&&travel<1.6&&turn<.00017&&Math.abs(light-this.lastLight)<.035){
   reflecting.value=true;return false
  }
  this.lastTime=t;this.lastEye.copy(eyePos);this.lastRotation.copy(camera.quaternion);this.lastLight=light
  const eye=reflectCamera(camera,this.eye)
  mirrorVP.value.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  // Only the part of the picture with water in it is drawn, at the same sharpness.
  const seen=seaPane(this.bounds.filter(b=>this.frustum.intersectsBox(b)),mirrorVP.value,this.pane)
  if(!seen){this.lastTime=-5;return false}
  const [l,b,r,u]=seen,{width:W,height:H}=this.buffer,w=Math.max(2,Math.ceil(W*(r-l))),h=Math.max(2,Math.ceil(H*(u-b))),m=eye.projectionMatrix.elements
  for(let i=0;i<16;i+=4){m[i]=(m[i]-(l+r-1)*m[i+3])/(r-l);m[i+1]=(m[i+1]-(b+u-1)*m[i+3])/(u-b)}
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
  pane.value.set(l,b,r-l,u-b);paneFill.value.set(w/W,h/H);this.buffer.viewport.set(0,0,w,h);this.buffer.scissor.set(0,0,w,h);this.buffer.scissorTest=true
  // Layer zero contains the shore, car, lights and sky, never water.
  renderer.setRenderTarget(this.buffer)
  renderer.render(scene,eye)
  reflection.value=this.buffer.texture
  reflecting.value=true
  return true
 }
}

export function seaMaterial(focus,far=null){
 const slope={value:windRipples()},trail={value:wake.points}
 const mat=new T.MeshLambertMaterial({transparent:true,depthWrite:true})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,{slope,trail,focus,reflection,mirrorVP,reflecting,pane,paneFill})
  if(far)Object.assign(s.uniforms,{tileMask:far.mask,maskFrame:{value:far.frame}})
  s.vertexShader=`
   uniform float clockTime;
   attribute float depthToBed;
   varying float wet;
   varying vec3 seaPosition;
  `+s.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;
   float wave=.045*sin(position.x*.93+position.z*.37+clockTime*1.6)+.018*sin(position.z*1.4-clockTime*1.81);
   transformed.y+=wave;
   wet=depthToBed+wave;
   seaPosition=transformed;
  `)
  s.fragmentShader=skyGLSL+`
   uniform vec3 focus;
   uniform sampler2D reflection,slope;
   uniform vec4 trail[12];
   uniform mat4 mirrorVP;
   uniform vec4 pane;
   uniform vec2 paneFill;
   uniform bool reflecting;
   ${far?'uniform sampler2D tileMask;uniform vec4 maskFrame;':''}
   varying vec3 seaPosition;
   varying float wet;
  `+s.fragmentShader.replace('void main() {',`
   #include <shadowmask_pars_fragment>
   void main() {
  `).replace('#include <color_fragment>',`
   vec2 p=seaPosition.xz;
   ${far?'if(texture2D(tileMask,(p-maskFrame.xy)*maskFrame.zw).r>.5)discard;':''}
   vec3 viewDir=normalize(cameraPosition-seaPosition);
   float range=length(cameraPosition-seaPosition);
   vec2 wind=vec2(.34,.18)*clockTime;
   vec4 swell=texture2D(noiseMap,(p-wind)*vec2(.0028,.006));
   vec4 ripple=texture2D(noiseMap,(p+wind*.68)*vec2(.0091,.028));
   vec4 cap=texture2D(noiseMap,(p-wind*.57)*vec2(.035,.098));
   float nearWave=1.-smoothstep(20.,88.,range);
   float a=dot(p,vec2(.93,.37))+clockTime*1.6;
   float b=p.y*1.4-clockTime*1.81;
   vec2 grade=vec2(.04185,.01665)*cos(a)+vec2(0.,.0252)*cos(b);
   grade+=.06*(swell.rg-.5)+nearWave*(.054*(ripple.rg-.5)+.043*(cap.rg-.5));
   float waveTime=clockTime*.29;
   vec2 drift=vec2(waveTime*.45,waveTime);
   vec4 surfaceWave=texture2D(slope,(p+drift)*.055)-.5;
   vec3 swellA=surfaceWave.xyz;
   vec3 swellB=texture2D(slope,(mat2(.8,.6,-.6,.8)*p-drift*.67)*.183).xyz-.5;
   float sea=smoothstep(.22,1.52,wet);
   float chop=mix(.079,.193,sea);
   grade+=chop*(swellA.xy+mat2(.8,-.6,.6,.8)*swellB.xy*nearWave*.73);
   vec2 fines=texture2D(slope,mat2(.6,.8,-.8,.6)*(p+drift*.41)*.32).rg-.5;
   grade+=.059*mat2(.6,-.8,.8,.6)*fines*nearWave;
   grade*=1.-.82*smoothstep(16.,89.,range);
   grade*=1.-.93*smoothstep(.12,1.3,length(fwidth(p)));
   vec2 wakeVec=p-focus.xz;
   float radius=length(wakeVec);
   float churn=(1.-smoothstep(.2,.8,focus.y))*(1.-smoothstep(1.3,4.,radius));
   float ring=sin(radius*8.-clockTime*6.+swell.g*2.);
   grade+=churn*ring*.14*wakeVec/max(.01,radius);
   float spray=0.;
   if(radius<38.&&wet>0.){
    for(int j=0;j<12;j++){
     vec4 trace=trail[j];
     float age=clockTime-trace.z;
     if(age<0.||age>1.45)continue;
     vec2 offset=p-trace.xy;
     float dist=length(offset);
     float waveFront=dist-(1.14+age*2.35)+.31*swellA.z+.35*(ripple.r-.5)+.19*(cap.g-.5);
     float power=trace.w*(1.-smoothstep(.15,1.45,age));
     float envelope=power*(1.-smoothstep(.0,.62,abs(waveFront)));
     grade+=offset/max(.05,dist)*.146*envelope*sin(waveFront*7.5);
     spray=max(spray,envelope+.26*power*(1.-smoothstep(.32,1.47,dist)));
    }
   }
   vec3 N=normalize(vec3(-grade.x,1.,-grade.y));
   vec3 R=reflect(-viewDir,N);
   float facing=max(0.,dot(N,viewDir));
   float fresnel=.035+.965*pow(1.-facing,5.);
   vec3 env=atmosphere(R);
   if(reflecting){
    vec4 projected=mirrorVP*vec4(p.x,${WATER},p.y,1.);
    vec2 uv=projected.xy/projected.w*.5+.5;
    vec2 warp=(mat3(viewMatrix)*vec3(grade.x,0.,grade.y)).xy;
    uv+=vec2(-warp.x,warp.y)*vec2(.067,.115)*(1.+nearWave)+vec2(0.,grade.y*.066);
    uv-=pane.xy;
    vec2 edge=min(uv,pane.zw-uv);
    float valid=smoothstep(.001,.043,min(edge.x,edge.y));
    env=mix(env,texture2D(reflection,clamp(uv/pane.zw,.001,.999)*paneFill).rgb,valid);
   }
   float depth=max(.0,wet+(swell.a-.5)*.045);
   float ashore=1.-smoothstep(.02,.52,depth);
   float wash=depth+.12*swellA.z+.068*swellB.z+.033*(ripple.r-.5);
   float breakers=sin(wash*31.+clockTime*2.45+swell.g*2.);
   float lace=.38*ripple.b+.33*cap.r+.14*swell.a+.15*(swellB.z+.5);
   float fringe=1.-smoothstep(.015,.13,abs(wash-.06));
   float foam=smoothstep(.62,1.,lace+.53*fringe+.31*ashore*breakers)*ashore;
   foam=max(foam,churn*smoothstep(.45,.99,ring)*lace);
   foam=max(foam,smoothstep(.53,1.12,lace+.53*spray)*min(1.,spray*2.));
   float crest=smoothstep(.38,.67,swellA.z+swellB.z*.49+.11*cap.r+.27*surfaceWave.a);
   foam=max(foam,sea*crest*smoothstep(.45,.83,lace)*.62);
   float path=depth/max(.46,facing);
   vec3 lagoon=vec3(.013,.578,.511),deep=vec3(.003,.051,.095);
   vec3 body=deep+(lagoon-deep)*exp(-vec3(1.33,.717,.453)*path);
   float cloudLight=sunCover(seaPosition);
   body*=cloudLight*(.78+.23*swell.r+.14*ripple.a+.28*swellA.z+.13*swellB.z);
   body+=vec3(.004,.084,.085)*sea*crest;
   diffuseColor.rgb=mix(body,vec3(.81,.94,.96),foam);
   // Clear at the edge, so the bed and the light that plays on it can be seen.
   diffuseColor.a=mix(.10,.998,1.-exp(-path*.92));
   diffuseColor.a=mix(diffuseColor.a,1.,max(foam,fresnel));
  `).replace('#include <opaque_fragment>',`
   // Preserve the diffuse shadow, the reflected scene and the small solar
   // highlights separately, so a bridge also occludes the glitter beneath it.
   float visibility=getShadowMask();
   float mu=max(0.,dot(R,solar));
   float spread=clamp(.023+.27*length(fwidth(R)),.017,.09);
   float variance=spread*spread;
   float lobe=variance/(2.*(1.-mu)+variance);
   float sparkle=min(36.,lobe*lobe*.024/variance+1.56*pow(mu,333.)+.16*pow(mu,51.));
   // Broader facets on open water catch the sky outside the direct sun path.
   float facet=smoothstep(.06,.172,dot(grade,normalize(solar.xz+vec2(.001))));
   float glint=sea*facet*(.22+2.6*pow(max(0.,mu),8.))*smoothstep(.3,.72,lace);
   vec3 sunGlint=visibility*cloudLight*radiance*(sparkle+glint)*(1.-moonlight*.9);
   float weight=clamp(fresnel+.086+.134*(1.-facing)-.042*sea,0.,1.);
   outgoingLight+=body*vec3(.014,.081,.099)*(1.-moonlight);
   outgoingLight=mix(outgoingLight,env,weight*(1.-foam)) +sunGlint;
   #include <opaque_fragment>
  `)
 }
 if(far)mat.customProgramCacheKey=()=>'far sea'
 return mat
}
