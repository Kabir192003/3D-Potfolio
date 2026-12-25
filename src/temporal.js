// Temporal upscaling. The world is drawn with fewer pixels than the screen has, each picture shifted by a part of
// a pixel. This step puts every new picture on top of the last ones, moved to where things are now, so that a few
// pictures together show more detail than one drawn in full. Edges and leaves become calm without extra samples.
import * as T from 'three'

const vertexShader='varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
const resolve=`
 varying vec2 uv0;
 uniform sampler2D now,before,depthTex,motion;
 uniform vec2 size,full,shift;
 uniform mat4 back,last,car,carThen;
 uniform vec3 carLow,carHigh;
 uniform float fresh;
 vec3 ycc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),.5*(c.r-c.b),dot(c,vec3(-.25,.5,-.25)));}
 vec3 rgb(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
 // A sharp cubic look-up in five taps, so that the picture stays crisp however often it is moved.
 vec3 old(vec2 uv){
  vec2 p=uv*full,c=floor(p-.5)+.5,f=p-c,f2=f*f,f3=f2*f;
  vec2 a=f2-.5*(f3+f),b=1.5*f3-2.5*f2+1.,d=.5*(f3-f2),e=1.-a-b-d,m=b+e;
  vec2 t0=(c-1.)/full,t1=(c+e/m)/full,t3=(c+2.)/full;
  vec4 s=vec4(texture2D(before,vec2(t1.x,t0.y)).rgb,1.)*(m.x*a.y)+vec4(texture2D(before,vec2(t0.x,t1.y)).rgb,1.)*(a.x*m.y)
   +vec4(texture2D(before,t1).rgb,1.)*(m.x*m.y)+vec4(texture2D(before,vec2(t3.x,t1.y)).rgb,1.)*(d.x*m.y)+vec4(texture2D(before,vec2(t1.x,t3.y)).rgb,1.)*(m.x*d.y);
  return max(s.rgb/s.a,0.);
 }
 void main(){
  vec2 p=uv0*size+shift;ivec2 at=ivec2(floor(p)),top=ivec2(size)-1;
  vec3 sum=vec3(0.),m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.);float amount=0.,most=0.,z=1.;ivec2 front=clamp(at,ivec2(0),top);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   ivec2 q=clamp(at+ivec2(i,j),ivec2(0),top);vec3 c=ycc(texelFetch(now,q,0).rgb);
   vec2 d=vec2(at+ivec2(i,j))+.5-p;float w=exp(-2.4*dot(d,d));
   sum+=c*w;amount+=w;most=max(most,w);m1+=c;m2+=c*c;lo=min(lo,c);hi=max(hi,c);
   // The nearest thing around decides how the pixel moved, so that edges move with what is in front.
   float d_=texelFetch(depthTex,q,0).r;if(d_<z){z=d_;front=q;}
  }
  vec3 c=sum/amount;m1/=9.;vec3 dev=sqrt(max(m2/9.-m1*m1,0.));
  vec4 world=back*vec4(uv0*2.-1.,z*2.-1.,1.);float away=1./world.w;world/=world.w;
  // The car moves with the camera, not with the ground.
  vec3 own=(car*world).xyz;
  if(all(greaterThan(own,carLow))&&all(lessThan(own,carHigh)))world=carThen*vec4(own,1.);
  vec4 was=last*world;vec2 uv=was.xy/was.w*.5+.5;
  // Neither do the other cars: how far each has moved was written down beforehand.
  vec4 gone=texelFetch(motion,front,0);if(gone.z>.5)uv=uv0+gone.xy;
  if(fresh>.5||was.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){gl_FragColor=vec4(rgb(c),min(away,6e4));return;}
  vec3 h=ycc(old(uv)),a=max(lo,m1-1.25*dev),b=min(hi,m1+1.25*dev);
  // Pull a colour that no longer fits back to the edge of what is there now.
  vec3 mid=.5*(a+b),half_=.5*(b-a)+.0015,off=h-mid,k=abs(off/half_);float far=max(k.x,max(k.y,k.z));// Every pixel also remembers how far away it was. Where that still fits, it is the same window or the same lamp as
  // before, even when none of the few samples of this picture hit it: then the memory counts, or small lights blink.
  // Close by, reflections and rooms behind glass move differently from the wall, so there the present counts.
  float due=gone.z>.5?away:was.w,then_=texture2D(before,uv).a,same=1.-smoothstep(.02,.06,abs(then_-due)/due);
  same*=gone.z>.5?.75:.92*smoothstep(9.,40.,away);
  if(far>1.)h=mix(h,mid+off/far,1.-same);
  float speed=length((uv-uv0)*full),mixing=mix(.045,.115,most)*(1.+min(1.,speed*.035)*(1.-same));
  // Bright sparks count for less, or they would flicker.
  float wn=mixing/(1.+c.x),wh=(1.-mixing)/(1.+h.x);
  gl_FragColor=vec4(max(rgb((c*wn+h*wh)/(wn+wh)),0.),min(away,6e4));
 }
`
// Sharpens along the contrast that is there, and never past its neighbours.
const present=`
 varying vec2 uv0;uniform sampler2D now;uniform float sharp;
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),top=textureSize(now,0)-1;
  vec3 c=texelFetch(now,p,0).rgb,n=texelFetch(now,min(p+ivec2(0,1),top),0).rgb,s=texelFetch(now,max(p-ivec2(0,1),ivec2(0)),0).rgb,e=texelFetch(now,min(p+ivec2(1,0),top),0).rgb,w=texelFetch(now,max(p-ivec2(1,0),ivec2(0)),0).rgb;
  vec3 lo=min(min(n,s),min(e,w)),hi=max(max(n,s),max(e,w));
  vec3 room=sqrt(clamp(min(min(lo,c),1.-max(hi,c))/max(max(hi,c),.001),0.,1.));float k=-sharp*max(room.r,max(room.g,room.b));
  gl_FragColor=vec4((c+(n+s+e+w)*k)/(1.+4.*k),1.);
  gl_FragColor.rgb+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)/255.;
 }
`
// How far the other cars moved on the screen since the last picture. Each is a box; what the depth buffer shows inside
// it belongs to that car.
const carried={vertexShader:'attribute mat4 toNow,toOwn,toThen;attribute vec3 half_;varying mat4 own,then_;varying vec3 most;void main(){own=toOwn;then_=toThen;most=half_;gl_Position=toNow*vec4(position*2.*half_,1.);}',
 fragmentShader:`uniform sampler2D depthTex;uniform vec2 size;varying mat4 own,then_;varying vec3 most;
 void main(){vec2 uv=gl_FragCoord.xy/size;float z=texelFetch(depthTex,ivec2(gl_FragCoord.xy),0).r;vec4 p=own*vec4(vec3(uv,z)*2.-1.,1.);p/=p.w;
  if(any(greaterThan(abs(p.xyz),most)))discard;vec4 q=then_*p;if(q.w<=0.)discard;gl_FragColor=vec4(q.xy/q.w*.5+.5-uv,1.,1.);}`}
// The glow of a small lamp still changes a little with every shift of the picture: a few pictures together keep it calm.
const calm=`
 varying vec2 uv0;uniform sampler2D now,before,depthTex;uniform mat4 back,last;uniform float fresh;
 void main(){
  vec3 c=texture2D(now,uv0).rgb;vec4 w=back*vec4(vec3(uv0,texture2D(depthTex,uv0).r)*2.-1.,1.),q=last*(w/w.w);vec2 uv=q.xy/q.w*.5+.5;
  if(fresh>.5||q.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){gl_FragColor=vec4(c,1.);return;}
  // Some lights stand by the road, others travel with the camera: take whichever fits better.
  vec3 a=texture2D(before,uv).rgb,b=texture2D(before,uv0).rgb,h=dot(abs(a-c),vec3(1.))<=dot(abs(b-c),vec3(1.))?a:b;
  gl_FragColor=vec4(mix(h,c,.13),1.);
 }
`
const halton=(i,b)=>{let f=1,r=0;for(;i>0;i=Math.floor(i/b)){f/=b;r+=f*(i%b)}return r}
const PHASES=24,shifts=Array.from({length:PHASES},(_,i)=>[halton(i+1,2)-.5,halton(i+1,3)-.5])
// 1 while pictures are drawn with one sample per pixel. Leaves then cut their edges at half cover.
export const single={value:0}
// Cuts a leaf where multisampling is not there to soften it. The cut comes before the lamps, so nothing is lit in vain.
export const crisp=s=>{s.uniforms.single=single;s.fragmentShader='uniform float single;\n'+s.fragmentShader.replace('#include <lights_fragment_begin>','if(single>.5&&diffuseColor.a<.5)discard;\n#include <lights_fragment_begin>')}

const uniform=value=>({value}),M=()=>new T.Matrix4(),MOVERS=64,one_=M(),tint=new T.Color()
export class Temporal{
 constructor(renderer,ortho,screen){
  Object.assign(this,{renderer,ortho,screen});this.n=0;this.fresh=true;this.shift=new T.Vector2();this.eye=new T.Vector3();this.look=new T.Quaternion()
  this.then=M();this.vp=M();this.carThen=M();this.keep=M()
  const type=T.HalfFloatType,one=()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});this.past=[one(),one()]
  this.solve=new T.ShaderMaterial({vertexShader,fragmentShader:resolve,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{now:uniform(null),before:uniform(null),depthTex:uniform(null),motion:uniform(null),size:uniform(new T.Vector2()),full:uniform(new T.Vector2()),shift:uniform(this.shift),back:uniform(M()),last:uniform(M()),car:uniform(M()),carThen:uniform(M()),carLow:uniform(new T.Vector3()),carHigh:uniform(new T.Vector3()),fresh:uniform(1)}})
  this.show=new T.ShaderMaterial({vertexShader,fragmentShader:present,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{now:uniform(null),sharp:uniform(.19)}})
  this.glow=[one(),one()];this.quiet=new T.ShaderMaterial({vertexShader,fragmentShader:calm,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{now:uniform(null),before:uniform(null),depthTex:uniform(null),back:this.solve.uniforms.back,last:this.solve.uniforms.last,fresh:uniform(1)}})
  this.motion=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const g=new T.InstancedBufferGeometry(),box=new T.BoxGeometry(1,1,1);g.setIndex(box.index);g.setAttribute('position',box.attributes.position);g.instanceCount=0
  // A 4 x 4 matrix takes four attributes; three.js lays them out from one buffer.
  for(const k of ['toNow','toOwn','toThen'])g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(MOVERS*16),16).setUsage(T.DynamicDrawUsage));g.setAttribute('half_',new T.InstancedBufferAttribute(new Float32Array(MOVERS*3),3).setUsage(T.DynamicDrawUsage))
  this.boxes=new T.Mesh(g,new T.ShaderMaterial({...carried,side:T.BackSide,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{depthTex:uniform(null),size:uniform(new T.Vector2())}}));this.boxes.frustumCulled=false
 }
 resize(w,h){for(const t of this.past)t.setSize(w,h);this.solve.uniforms.full.value.set(w,h);this.fresh=true}
 // The glow, evened out over the last pictures. Uses the same way back in time as the picture itself.
 settle(camera,now,depth){
  this.aim(camera);const {renderer,quiet,screen,glow}=this,{width:w,height:h}=now.image,u=quiet.uniforms;if(glow[0].width!==w||glow[0].height!==h)for(const t of glow)t.setSize(w,h),this.blank=true
  u.now.value=now;u.before.value=glow[0].texture;u.depthTex.value=depth;u.fresh.value=+(this.fresh||!!this.blank);this.blank=false
  screen.material=quiet;renderer.setRenderTarget(glow[1]);renderer.render(screen,this.ortho);glow.reverse();return glow[0].texture
 }
 // Where things on the screen were in the picture before this one.
 aim(camera){
  const u=this.solve.uniforms,eye=camera.position,look=camera.quaternion
  if(this.eye.distanceToSquared(eye)>49||Math.abs(this.look.dot(look))<.97)this.fresh=true
  // Everything is counted from the camera, or far from the middle of the map the numbers get too coarse.
  const move=this.move=M().makeTranslation(eye.x,eye.y,eye.z)
  this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);u.back.value.multiplyMatrices(this.vp,move).invert();u.last.value.multiplyMatrices(this.then,move);u.fresh.value=+this.fresh
 }
 // cars: [{now, then, half}], where each one is and was.
 carry(cars,depth){
  const {renderer,motion,boxes,solve}=this,g=boxes.geometry,{x:w,y:h}=solve.uniforms.size.value,a=g.attributes,n=this.fresh?0:Math.min(MOVERS,cars?.length||0)
  if(motion.width!==w||motion.height!==h)motion.setSize(w,h)
  for(let i=0;i<n;i++){const c=cars[i];one_.multiplyMatrices(this.vp,c.now).toArray(a.toNow.array,i*16);one_.invert().toArray(a.toOwn.array,i*16);one_.multiplyMatrices(this.then,c.then).toArray(a.toThen.array,i*16);c.half.toArray(a.half_.array,i*3)}
  g.instanceCount=n;for(const k of ['toNow','toOwn','toThen','half_'])a[k].needsUpdate=true
  boxes.material.uniforms.depthTex.value=depth;boxes.material.uniforms.size.value.set(w,h)
  renderer.getClearColor(tint);const alpha=renderer.getClearAlpha();renderer.setClearColor(0,0);renderer.setRenderTarget(motion);renderer.clear(true,false,false);if(n)renderer.render(boxes,this.ortho);renderer.setClearColor(tint,alpha)
  return motion.texture
 }
 // Shift the view by part of a pixel of the small picture.
 lean(camera,w,h){
  const [x,y]=shifts[this.n=(this.n+1)%PHASES];this.shift.set(x,y);this.solve.uniforms.size.value.set(w,h)
  this.keep.copy(camera.projectionMatrix);const e=camera.projectionMatrix.elements;e[8]-=2*x/w;e[9]-=2*y/h;camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 }
 upright(camera){camera.projectionMatrix.copy(this.keep);camera.projectionMatrixInverse.copy(this.keep).invert()}
 // colour and depth of the small picture in, a full one on the screen out.
 finish(camera,colour,depth,car,cars){
  const {renderer,solve,show,screen}=this,u=solve.uniforms,eye=camera.position,look=camera.quaternion
  this.aim(camera);const {move}=this;u.motion.value=this.carry(cars,depth)
  u.car.value.copy(car.matrixWorld).invert().multiply(move);u.carThen.value.copy(move).invert().multiply(this.carThen)
  const b=renderer.carBox?.();if(b){u.carLow.value.set(-b.long/2-.15,.03-b.rest,-b.wide/2-.15);u.carHigh.value.set(b.long/2+.15,b.high-b.rest+.15,b.wide/2+.15)}
  u.now.value=colour;u.depthTex.value=depth;u.before.value=this.past[0].texture;u.fresh.value=+this.fresh
  screen.material=solve;renderer.setRenderTarget(this.past[1]);renderer.render(screen,this.ortho);this.past.reverse()
  show.uniforms.now.value=this.past[0].texture;screen.material=show;renderer.setRenderTarget(null);renderer.render(screen,this.ortho)
  this.then.copy(this.vp);this.carThen.copy(car.matrixWorld);this.eye.copy(eye);this.look.copy(look);this.fresh=false
 }
}
