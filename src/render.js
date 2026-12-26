import {crownShadows} from './backcountry.js'
import {detailLayer,updateDetail} from './detail.js'
import {VehicleProbe,carLayer} from './materials.js'
import * as T from 'three'
import {makeSky,air} from './sky.js'
import {SeaMirror} from './water.js'
import {near} from './horizon.js'
import {metro} from './metromap.js'
import {Temporal,single} from './temporal.js'
import {pictureHeight} from './lamps.js'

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
 vec3 sampleLight(vec2 uv){return texture2D(source,uv).rgb;}
 vec3 bright(ivec2 p){
  vec3 c=texelFetch(source,min(p,textureSize(source,0)-1),0).rgb;
  float b=max(c.r,max(c.g,c.b));
  // One broken pixel must never spread through the blur.
  if(isnan(c.r+c.g+c.b)||isinf(b))return vec3(0.);
  return c*smoothstep(.78,1.9,b)*min(1.,6./max(b,.01));
 }
 void main(){
  // Every pixel of the picture counts once. Skipping some makes the glow of small lamps blink.
  if(extract){
   ivec2 p=ivec2(gl_FragCoord.xy)*4;vec3 all=vec3(0.);
   for(int j=0;j<4;j++)for(int i=0;i<4;i++)all+=bright(p+ivec2(i,j));
   gl_FragColor=vec4(all/16.,1.);return;
  }
  vec3 sum=sampleLight(uv0)*.227027;
  for(int i=0;i<2;i++){
   vec2 d=stepUV*(float(i)*2.-1.);
   sum+=sampleLight(uv0+d*1.384615)*.316216;
   sum+=sampleLight(uv0+d*3.230769)*.070270;
  }
  gl_FragColor=vec4(sum,1.);
 }
`
// Contact shading and sun shafts change slowly across the picture, so they are worked out for every
// second pixel each way. The final pass blends them back along the edges in the depth buffer.
const soften=`
 varying vec2 uv0;
 uniform sampler2D depthTex;
 uniform vec2 pixel,frustum,planes;
 uniform vec3 lightUV;
 float linearDepth(vec2 uv){
  float z=texture2D(depthTex,uv).r;
  return planes.x*planes.y/(planes.y-z*(planes.y-planes.x));
 }
 // Always from the middle of a pixel, where its depth was measured. Anything else shades flat ground in stripes.
 vec3 positionAt(vec2 uv){
  uv=(floor(uv/pixel)+.5)*pixel;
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
 void main(){
  float lit=0.;
  vec2 at=(floor(gl_FragCoord.xy)*2.+.5)*pixel,toSun=lightUV.xy-at;
  // Sky visibility along the ray makes shafts fan past leaves and roofs.
  if(lightUV.z*(1.-smoothstep(.12,.79,length(toSun)))>.001)for(int i=1;i<=12;i++)lit+=step(.9999999,texture2D(depthTex,at+toSun*(float(i)*.08)).r);
  gl_FragColor=vec4(contact(at),lit/12.,min(linearDepth(at),6000.),1.);
 }
`
// The street mirrored in its own wet surface. City roads tell how wet they are in the alpha of the picture. Every
// second pixel each way follows the mirrored line of sight through the depth buffer: sharp in standing water,
// drawn out into soft streaks on damp tarmac. What the picture does not hold cannot be mirrored and stays dark.
const mirrored=`
 varying vec2 uv0;
 uniform sampler2D frame,depthTex;
 uniform vec2 pixel,frustum,planes;
 uniform mat4 view;
 uniform vec3 eye;
 uniform vec4 town;
 uniform float ground,clockTime;
 float linearDepth(vec2 uv){float z=textureLod(depthTex,uv,0.).r;return planes.x*planes.y/(planes.y-z*(planes.y-planes.x));}
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 vec3 picture(vec2 uv){vec3 c=textureLod(frame,clamp(uv,pixel,1.-pixel),0.).rgb;float b=max(c.r,max(c.g,c.b));return b<1e4?c*min(1.,7./max(b,.01)):vec3(0.);}
 void main(){
  gl_FragColor=vec4(0.);
  vec2 at=(floor(gl_FragCoord.xy)*2.+.5)*pixel;
  float wet=(1.-textureLod(frame,at,0.).a)/.9;if(wet<.03||wet>1.2)return;
  float z=linearDepth(at);if(z>260.)return;
  vec3 p=vec3((at*2.-1.)*frustum,-1.)*z,world=(view*vec4(p,1.)).xyz;
  if(abs(world.y-ground-.08)>.22||abs(world.x-town.x)>town.z||abs(world.z-town.y)>town.w)return;
  vec3 V=normalize(world-eye);float pool=smoothstep(.48,.95,wet),near_=1.-smoothstep(12.,60.,z);
  // Barely a breath of wind on the water; the grain of the stones on damp tarmac.
  vec2 q=world.xz*1.3+clockTime*.35,g=vec2(soft(q)-soft(q+vec2(.35,0.)),soft(q)-soft(q+vec2(0.,.35)));
  vec3 n=normalize(vec3(g.x*.022*near_,1.,g.y*.022*near_)),R=reflect(V,n);R.y=max(R.y,.004);
  float F=.028+.972*pow(1.-clamp(-dot(V,n),0.,1.),5.);
  vec3 r=transpose(mat3(view))*R;
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),t=.12+z*.004,last=t,hit=-1.;vec2 uv=at;bool sky=false;
  for(int i=0;i<30;i++){
   last=t;t=t*1.24+.10+(i==0?noise*.05:0.);
   vec3 s=p+r*t;if(s.z>-planes.x)break;
   uv=s.xy/(-s.z*frustum)*.5+.5;if(uv.x<0.||uv.x>1.||uv.y>1.||uv.y<0.)break;
   float d=textureLod(depthTex,uv,0.).r;sky=d>.9999999;
   float behind=-s.z-planes.x*planes.y/(planes.y-d*(planes.y-planes.x));
   if(!sky&&behind>0.&&behind<(t-last)*1.6+.35){hit=t;break;}
   if(t>240.)break;
  }
  float seen=0.;
  if(hit>0.){
   float a=last,b=t;for(int i=0;i<5;i++){float m=(a+b)*.5;vec3 s=p+r*m;uv=s.xy/(-s.z*frustum)*.5+.5;if(-s.z>linearDepth(uv))b=m;else a=m;}
   hit=b;vec3 s=p+r*b;uv=s.xy/(-s.z*frustum)*.5+.5;seen=1.;
  }else if(sky&&uv.y<1.){seen=1.;hit=200.;}
  if(seen<.5)return;
  // Damp ground spreads the picture, mostly upright, the more the further away the mirrored thing stands.
  float rough=mix(.30,.004,pool),spread=rough*hit/(hit+z)*.55/frustum.y*.5;vec3 c=vec3(0.);float all=0.;
  for(int i=0;i<17;i++){float k=(float(i)-8.+(noise-.5)*.9*(1.-pool))/8.,w=exp(-k*k*1.6);c+=w*picture(uv+vec2(sin(float(i)*2.4)*spread*.16,k*spread));all+=w;}
  vec2 edge=min(uv,1.-uv);float rim=smoothstep(0.,.10,edge.x)*smoothstep(0.,.14,edge.y);
  float share=F*rim*mix(.62*smoothstep(.03,.4,wet),1.,pool)*(1.-smoothstep(170.,255.,z));
  gl_FragColor=vec4(c/all*share,share);
 }
`
const composite=`
 varying vec2 uv0;
 uniform sampler2D frame,depthTex,glowTex,softTex,gleamTex;
 uniform bool gleams;
 uniform vec2 softSize;
 uniform vec2 pixel,frustum,planes;
 uniform vec3 lightUV,radiance;
 uniform float moonlight,dusk;
 uniform mat4 view;
 uniform vec3 eye,mist,solar;
 uniform float plain;
 uniform vec4 rush;uniform mat4 toCar;uniform vec3 carLow,carHigh;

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
 // The four nearest half-size pixels, each counted by how well its distance matches.
 vec4 gleam;
 vec2 softAt(vec2 uv,float z){
  vec2 q=(uv/pixel-.5)*.5,f=fract(q);ivec2 at=ivec2(floor(q)),top=ivec2(softSize)-1;
  vec2 sum=vec2(0.);float all=0.;gleam=vec4(0.);
  for(int i=0;i<4;i++){
   ivec2 o=ivec2(i&1,i>>1);
   vec3 s=texelFetch(softTex,clamp(at+o,ivec2(0),top),0).rgb;
   vec2 k=mix(1.-f,f,vec2(o));
   float w=(k.x*k.y+.03)/(.004+abs(s.b-z)/max(z,.2));
   sum+=s.rg*w;all+=w;if(gleams)gleam+=texelFetch(gleamTex,clamp(at+o,ivec2(0),top),0)*w;
  }
  vec2 softened=sum/all;
  // The streaks are found with a scattered start; eight more neighbours smooth that out where something is mirrored.
  if(gleams&&gleam.a>0.)for(int i=0;i<8;i++){
   ivec2 o=ivec2(i%4<2?-1:2,i%2==0?-1:2)+(i<4?ivec2(0):ivec2(i%2,i/2%2)*2-1),c=clamp(at+o,ivec2(0),top);
   float w=.10/(.004+abs(texelFetch(softTex,c,0).b-z)/max(z,.2));gleam+=texelFetch(gleamTex,c,0)*w;all+=w;
  }
  gleam/=all;return softened;
 }
 bool ours(vec2 uv,float z){vec3 p=(toCar*vec4((uv*2.-1.)*frustum*z,-z,1.)).xyz;return all(greaterThan(p,carLow))&&all(lessThan(p,carHigh));}
 // Speed. What a camera sees while its shutter is open: everything streams out from the point the car heads for, the
 // roadside most, the far hills hardly at all. The car travels with the camera and stays sharp.
 vec3 streaked(vec3 col,vec2 uv,float z){
  if(z<4.5||ours(uv,z))return col;
  vec3 p=vec3((uv*2.-1.)*frustum*z,-z)-rush.xyz;vec2 go=p.xy/max(-p.z,1.)/frustum*.5+.5-uv;
  float l=length(go*vec2(pixel.y/pixel.x,1.));go*=min(1.,.045/max(l,1e-5));if(l<.0012)return col;
  float at=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),n=1.;vec3 sum=col;
  for(int i=0;i<8;i++){
   vec2 q=uv+go*((float(i)+at)/8.-.5);if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))continue;
   float d=linearDepth(q);if(d<z*.6&&ours(q,d))continue;
   sum+=min(texture2D(frame,q).rgb,vec3(12.));n++;
  }
  // Fades in ahead of the lens, so no edge runs across the road.
  return mix(col,sum/n,smoothstep(.0012,.004,l)*smoothstep(4.5,10.,z));
 }
 void main(){
  float sceneZ=texture2D(depthTex,uv0).r,away=linearDepth(uv0);
  vec2 soft=softAt(uv0,away);
  vec3 col=(plain>.5?texture2D(frame,uv0).rgb:filterEdge(uv0))*(sceneZ<.9999999?soft.r:1.);
  if(rush.w>.5&&sceneZ<.9999999)col=streaked(col/max(soft.r,.05),uv0,away)*soft.r;
  if(gleams&&sceneZ<.9999999)col=col*(1.-gleam.a)+gleam.rgb;
  if(sceneZ<.9999999)col=aerial(col,uv0,away);
  col+=texture2D(glowTex,uv0).rgb*(.128+.11*moonlight);
  vec2 toSun=lightUV.xy-uv0;
  float fade=lightUV.z*(1.-smoothstep(.12,.79,length(toSun)));
  if(fade>.001){
   col+=radiance*soft.g*fade*.156;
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
  camera.layers.enable(detailLayer);camera.layers.enable(carLayer)
  // All passes share the same simulation pose. Update it once per display frame.
  scene.matrixAutoUpdate=false
  scene.matrixWorldAutoUpdate=false
  scene.add(makeSky())
  this.hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const type=this.hdr?T.HalfFloatType:T.UnsignedByteType
  this.probe=new VehicleProbe(type,renderer.car)
  this.mirror=new SeaMirror(type,scene,camera);this.mirror.eye.layers.enable(carLayer)
  this.frame=new T.WebGLRenderTarget(1,1,{type,samples:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  this.horizontal=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
  this.vertical=this.horizontal.clone()
  this.soft=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  this.gleam=this.soft.clone()
  this.lightUV=new T.Vector3()
  this.blur=new T.ShaderMaterial({vertexShader,fragmentShader:bloom,depthTest:false,depthWrite:false,
   uniforms:{source:uniform(null),stepUV:uniform(new T.Vector2()),extract:uniform(true)}})
  this.combine=new T.ShaderMaterial({vertexShader,fragmentShader:composite,depthTest:false,depthWrite:false,
   uniforms:{frame:uniform(this.frame.texture),glowTex:uniform(this.vertical.texture),softTex:uniform(this.soft.texture),gleamTex:uniform(this.gleam.texture),gleams:uniform(false),softSize:uniform(new T.Vector2()),
    depthTex:uniform(this.frame.depthTexture),pixel:uniform(new T.Vector2()),frustum:uniform(new T.Vector2()),
    planes:uniform(new T.Vector2(camera.near,camera.far)),moonlight:air.moonlight,
    lightUV:uniform(this.lightUV),radiance:air.radiance,dusk:air.dusk,mist:air.mist,solar:air.solar,
    view:uniform(camera.matrixWorld),eye:uniform(camera.position),plain:uniform(0),rush:uniform(new T.Vector4()),toCar:uniform(new T.Matrix4()),carLow:uniform(new T.Vector3()),carHigh:uniform(new T.Vector3())}})
  this.rush=new T.Vector3()
  const {depthTex,pixel,frustum,planes,lightUV}=this.combine.uniforms
  this.softener=new T.ShaderMaterial({vertexShader,fragmentShader:soften,depthTest:false,depthWrite:false,uniforms:{depthTex,pixel,frustum,planes,lightUV}})
  {const {frame,view,eye}=this.combine.uniforms;this.shiner=new T.ShaderMaterial({vertexShader,fragmentShader:mirrored,depthTest:false,depthWrite:false,uniforms:{frame,depthTex,pixel,frustum,planes,view,eye,clockTime:air.clockTime,ground:uniform(metro.level),town:uniform(new T.Vector4(metro.x,metro.z+metro.cv,metro.halfU+30,metro.halfV+30))}})}
  const triangle=new T.BufferGeometry()
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  this.screen=new T.Mesh(triangle,this.combine)
  this.screen.frustumCulled=false
  this.ortho=new T.OrthographicCamera()
  renderer.toneMapping=T.ACESFilmicToneMapping
  // Nearest first and the ground last, so that hidden pixels cost nothing.
  renderer.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||!!a.material.userData.last-!!b.material.userData.last||a.z-b.z||a.id-b.id)
  // Buffers of one size of picture. The usual ones serve the garage and everything that is not upscaled.
  const {frame,horizontal,vertical,soft,gleam}=this;this.own=this.set={frame,horizontal,vertical,soft,gleam};this.sets=[]
  this.temporal=this.hdr?new Temporal(renderer,this.ortho,this.screen):null
 }
 // Upscaled pictures: one set of buffers for every share of the screen, made in advance. Changing over is free.
 shares(list){
  for(const s of this.sets)for(const t of [s.frame,s.horizontal,s.vertical,s.soft,s.gleam,s.out])t.dispose()
  this.sets=[];this.wanted=list;if(!list||!this.temporal)return
  const {x:W,y:H}=this.renderer.getDrawingBufferSize(new T.Vector2()),type=T.HalfFloatType,plain=(w,h,o={})=>new T.WebGLRenderTarget(Math.ceil(w),Math.ceil(h),{type,depthBuffer:false,...o}),sharp={minFilter:T.NearestFilter,magFilter:T.NearestFilter}
  this.sets=list.map(k=>{
   const w=Math.round(W*k),h=Math.round(H*k),out=plain(w,h,sharp);out.isXRRenderTarget=true;out.texture.colorSpace=T.SRGBColorSpace // tone mapped like the screen
   return {w,h,out,frame:new T.WebGLRenderTarget(w,h,{type,samples:0,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)}),horizontal:plain(w/4,h/4),vertical:plain(w/4,h/4),soft:plain(w/2,h/2,sharp),gleam:plain(w/2,h/2,sharp)}
  })
  this.temporal.resize(W,H)
 }
 use(set){
  if(this.set===set)return
  this.set=set;const {frame,horizontal,vertical,soft,gleam}=set,u=this.combine.uniforms;Object.assign(this,{frame,horizontal,vertical,soft,gleam});u.gleamTex.value=gleam.texture
  u.frame.value=frame.texture;u.depthTex.value=this.softener.uniforms.depthTex.value=frame.depthTexture;u.glowTex.value=vertical.texture;u.softTex.value=soft.texture;u.softSize.value.set(soft.width,soft.height);u.pixel.value.set(1/frame.width,1/frame.height);u.plain.value=+(set!==this.own)
 }
 resize(full,tier=0){
  this.use(this.own)
  this.tier=tier
  this.full=full
  const {x:w,y:h}=this.renderer.getDrawingBufferSize(new T.Vector2())
  if(this.sets.length)this.shares(this.wanted)
  this.frame.setSize(full?w:1,full?h:1)
  this.mirror.resize(full?w:1,full?h:1,tier)
  for(const buffer of [this.horizontal,this.vertical])
   buffer.setSize(full?Math.ceil(w/4):1,full?Math.ceil(h/4):1)
  this.combine.uniforms.pixel.value.set(1/w,1/h)
  for(const t of [this.soft,this.gleam])t.setSize(full?Math.ceil(w/2):1,full?Math.ceil(h/2):1);this.share??=0;this.combine.uniforms.softSize.value.set(this.soft.width,this.soft.height)
 }
 // An indoor scene with its own camera: reflections in the floor, then the same
 // bloom, contact shading and tone mapping as outdoors.
 drawRoom(room,camera){
  const {renderer}=this,{x:w,y:h}=renderer.getDrawingBufferSize(new T.Vector2()),auto=renderer.shadowMap.autoUpdate
  this.use(this.own);single.value=0
  renderer.toneMappingExposure=1.02
  room.reflect(renderer,camera,w,h)
  if(!this.full){renderer.setRenderTarget(null);renderer.render(room.scene,camera);return}
  renderer.shadowMap.autoUpdate=true
  renderer.setRenderTarget(this.frame);renderer.render(room.scene,camera);renderer.shadowMap.autoUpdate=auto
  this.lightUV.z=0;this.damp=false
  const view=this.combine.uniforms.view.value,eye=this.combine.uniforms.eye.value,planes=this.combine.uniforms.planes.value,old=[planes.x,planes.y]
  this.combine.uniforms.view.value=camera.matrixWorld;this.combine.uniforms.eye.value=camera.position;planes.set(camera.near,camera.far)
  this.finish(camera)
  this.combine.uniforms.view.value=view;this.combine.uniforms.eye.value=eye;planes.set(...old)
 }
 draw(){this.meter?.begin();this.picture();this.meter?.end()}
 picture(){
  const {renderer,scene,camera}=this,set=this.full&&this.sets[Math.min(this.share,this.sets.length-1)]||this.own
  this.use(set);single.value=+(set!==this.own);pictureHeight(this.full?set.frame.height:renderer.getDrawingBufferSize(new T.Vector2()).y)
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
  this.probe.capture(renderer,scene,this.full)
  const auto=renderer.shadowMap.autoUpdate
  // Shadows are drawn anew for every picture, in every mode, so they never trail behind a car.
  // Tree crowns join the wide map while it is being drawn.
  const wide=renderer.light.farDue;if(wide){renderer.light.farDue=false;crownShadows(true)}
  const reflected=this.mirror.capture(renderer,scene,camera,this.full)
  // The key's projection is independent of the view. Render its map once.
  if(reflected)renderer.shadowMap.autoUpdate=false
  if(this.full){fog.near=1e6;fog.far=2e6}
  renderer.setRenderTarget(this.full?this.frame:null)
  if(set.out)this.temporal.lean(camera,set.w,set.h)
  renderer.render(scene,camera)
  if(set.out)this.temporal.upright(camera)
  renderer.shadowMap.autoUpdate=auto
  if(wide)crownShadows(false)
  if(!this.full)return
  // Only after dark in the city, and only with wet roads switched on.
  {const {x,y,z}=camera.position;this.damp=air.wetRoads.value>0&&air.moonlight.value+air.dusk.value*.62>.13&&Math.abs(x-metro.x)<metro.halfU+200&&Math.abs(z-metro.z-metro.cv)<metro.halfV+200&&y<90}
  const p=this.lightUV.copy(air.solar.value).transformDirection(camera.matrixWorldInverse)
  if(p.z<-.1){
   p.applyMatrix4(camera.projectionMatrix).multiplyScalar(.5).addScalar(.5)
   p.z=(1-night)*T.MathUtils.clamp((.59-Math.max(Math.abs(p.x-.5),Math.abs(p.y-.5)))*10,0,1)
  }else p.z=0
  // How far the camera travels while the shutter is open, as the camera sees it.
  {const u=this.combine.uniforms,r=this.rush,b=renderer.carBox?.();u.rush.value.set(r.x,r.y,r.z,0).applyMatrix4(camera.matrixWorldInverse).setW(+(r.lengthSq()>1e-4&&!!b))
   if(b){u.toCar.value.copy(renderer.car.matrixWorld).invert().multiply(camera.matrixWorld);u.carLow.value.set(-b.long/2-.2,-9,-b.wide/2-.2);u.carLow.value.y=.05-b.rest;u.carHigh.value.set(b.long/2+.2,b.high-b.rest+.2,b.wide/2+.2)}}
  this.finish(camera);this.combine.uniforms.rush.value.w=0
 }
 // Bloom, then everything on one triangle.
 finish(camera){
  const {renderer,horizontal,vertical,screen}=this;let u=this.blur.uniforms
  screen.material=this.blur
  u.extract.value=true
  u.source.value=this.frame.texture
  renderer.setRenderTarget(vertical)
  renderer.render(screen,this.ortho)
  u.extract.value=false
  u.stepUV.value.set(1/horizontal.width,0)
  u.source.value=vertical.texture
  renderer.setRenderTarget(horizontal)
  renderer.render(screen,this.ortho)
  u.stepUV.value.set(0,1/vertical.height)
  u.source.value=horizontal.texture
  renderer.setRenderTarget(vertical)
  renderer.render(screen,this.ortho)
  u=this.combine.uniforms;if(this.set.out)u.glowTex.value=this.temporal.settle(camera,vertical.texture,this.frame.depthTexture)
  const m=camera.projectionMatrix.elements
  this.combine.uniforms.frustum.value.set(1/m[0],1/m[5])
  screen.material=this.softener
  renderer.setRenderTarget(this.soft)
  renderer.render(screen,this.ortho)
  this.combine.uniforms.gleams.value=!!this.damp
  if(this.damp){screen.material=this.shiner;renderer.setRenderTarget(this.gleam);renderer.render(screen,this.ortho)}
  screen.material=this.combine
  renderer.setRenderTarget(this.set.out||null)
  renderer.render(screen,this.ortho)
  if(this.set.out)this.temporal.finish(camera,this.set.out.texture,this.frame.depthTexture,renderer.car,renderer.movers?.())
 }
}
