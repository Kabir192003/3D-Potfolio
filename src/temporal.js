// Temporal upscaling. The world is drawn with fewer pixels than the screen has, each picture shifted by a part of
// a pixel. This step puts every new picture on top of the last ones, moved to where things are now, so that a few
// pictures together show more detail than one drawn in full. Edges and leaves become calm without extra samples.
import * as T from 'three'

const vertexShader='varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
const resolve=`
 varying vec2 uv0;
 uniform sampler2D now,before,depthTex;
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
  vec3 sum=vec3(0.),m1=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(-9.);float amount=0.,most=0.,z=1.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   ivec2 q=clamp(at+ivec2(i,j),ivec2(0),top);vec3 c=ycc(texelFetch(now,q,0).rgb);
   vec2 d=vec2(at+ivec2(i,j))+.5-p;float w=exp(-2.4*dot(d,d));
   sum+=c*w;amount+=w;most=max(most,w);m1+=c;m2+=c*c;lo=min(lo,c);hi=max(hi,c);
   // The nearest thing around decides how the pixel moved, so that edges move with what is in front.
   z=min(z,texelFetch(depthTex,q,0).r);
  }
  vec3 c=sum/amount;m1/=9.;vec3 dev=sqrt(max(m2/9.-m1*m1,0.));
  vec4 world=back*vec4(uv0*2.-1.,z*2.-1.,1.);world/=world.w;
  // The car moves with the camera, not with the ground.
  vec3 own=(car*world).xyz;
  if(all(greaterThan(own,carLow))&&all(lessThan(own,carHigh)))world=carThen*vec4(own,1.);
  vec4 was=last*world;vec2 uv=was.xy/was.w*.5+.5;
  if(fresh>.5||was.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){gl_FragColor=vec4(rgb(c),1.);return;}
  vec3 h=ycc(old(uv)),a=max(lo,m1-1.25*dev),b=min(hi,m1+1.25*dev);
  // Pull a colour that no longer fits back to the edge of what is there now.
  vec3 mid=.5*(a+b),half_=.5*(b-a)+.0015,off=h-mid,k=abs(off/half_);float far=max(k.x,max(k.y,k.z));if(far>1.)h=mid+off/far;
  float speed=length((uv-uv0)*full),mixing=mix(.045,.115,most)*(1.+min(1.,speed*.035));
  // Bright sparks count for less, or they would flicker.
  float wn=mixing/(1.+c.x),wh=(1.-mixing)/(1.+h.x);
  gl_FragColor=vec4(max(rgb((c*wn+h*wh)/(wn+wh)),0.),1.);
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
const halton=(i,b)=>{let f=1,r=0;for(;i>0;i=Math.floor(i/b)){f/=b;r+=f*(i%b)}return r}
const PHASES=24,shifts=Array.from({length:PHASES},(_,i)=>[halton(i+1,2)-.5,halton(i+1,3)-.5])
// 1 while pictures are drawn with one sample per pixel. Leaves then cut their edges at half cover.
export const single={value:0}
// Cuts a leaf where multisampling is not there to soften it.
export const crisp=s=>{s.uniforms.single=single;s.fragmentShader='uniform float single;\n'+s.fragmentShader.replace('#include <opaque_fragment>','if(single>.5&&diffuseColor.a<.5)discard;\n#include <opaque_fragment>')}

const uniform=value=>({value}),M=()=>new T.Matrix4()
export class Temporal{
 constructor(renderer,ortho,screen){
  Object.assign(this,{renderer,ortho,screen});this.n=0;this.fresh=true;this.shift=new T.Vector2();this.eye=new T.Vector3();this.look=new T.Quaternion()
  this.then=M();this.vp=M();this.carThen=M();this.keep=M()
  const type=T.HalfFloatType,one=()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});this.past=[one(),one()]
  this.solve=new T.ShaderMaterial({vertexShader,fragmentShader:resolve,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{now:uniform(null),before:uniform(null),depthTex:uniform(null),size:uniform(new T.Vector2()),full:uniform(new T.Vector2()),shift:uniform(this.shift),back:uniform(M()),last:uniform(M()),car:uniform(M()),carThen:uniform(M()),carLow:uniform(new T.Vector3()),carHigh:uniform(new T.Vector3()),fresh:uniform(1)}})
  this.show=new T.ShaderMaterial({vertexShader,fragmentShader:present,depthTest:false,depthWrite:false,toneMapped:false,uniforms:{now:uniform(null),sharp:uniform(.13)}})
 }
 resize(w,h){for(const t of this.past)t.setSize(w,h);this.solve.uniforms.full.value.set(w,h);this.fresh=true}
 // Shift the view by part of a pixel of the small picture.
 lean(camera,w,h){
  const [x,y]=shifts[this.n=(this.n+1)%PHASES];this.shift.set(x,y);this.solve.uniforms.size.value.set(w,h)
  this.keep.copy(camera.projectionMatrix);const e=camera.projectionMatrix.elements;e[8]-=2*x/w;e[9]-=2*y/h;camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 }
 upright(camera){camera.projectionMatrix.copy(this.keep);camera.projectionMatrixInverse.copy(this.keep).invert()}
 // colour and depth of the small picture in, a full one on the screen out.
 finish(camera,colour,depth,car){
  const {renderer,solve,show,screen}=this,u=solve.uniforms,eye=camera.position,look=camera.quaternion
  if(this.eye.distanceToSquared(eye)>49||Math.abs(this.look.dot(look))<.97)this.fresh=true
  // Everything is counted from the camera, or far from the middle of the map the numbers get too coarse.
  const move=M().makeTranslation(eye.x,eye.y,eye.z)
  this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);u.back.value.multiplyMatrices(this.vp,move).invert();u.last.value.multiplyMatrices(this.then,move)
  u.car.value.copy(car.matrixWorld).invert().multiply(move);u.carThen.value.copy(move).invert().multiply(this.carThen)
  const b=renderer.carBox?.();if(b){u.carLow.value.set(-b.long/2-.15,.03-b.rest,-b.wide/2-.15);u.carHigh.value.set(b.long/2+.15,b.high-b.rest+.15,b.wide/2+.15)}
  u.now.value=colour;u.depthTex.value=depth;u.before.value=this.past[0].texture;u.fresh.value=+this.fresh
  screen.material=solve;renderer.setRenderTarget(this.past[1]);renderer.render(screen,this.ortho);this.past.reverse()
  show.uniforms.now.value=this.past[0].texture;screen.material=show;renderer.setRenderTarget(null);renderer.render(screen,this.ortho)
  this.then.copy(this.vp);this.carThen.copy(car.matrixWorld);this.eye.copy(eye);this.look.copy(look);this.fresh=false
 }
}
