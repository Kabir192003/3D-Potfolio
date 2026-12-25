// The painted-light guide on the road: arrows along the fastest line, blue where
// there is speed in hand, amber to lift, red to brake. Also gates and arches.
import {overlay} from './overlay.js'
import * as T from 'three'
import {scene,label} from './art.js'
import {groundBelow} from './land.js'
import {GAP} from './raceline.js'
const {sqrt,max,min,atan2,abs,sin,PI}=Math
function chevron(){
 const s=new T.Shape(),w=.78,l=.62,t=.52
 s.moveTo(l,0);s.lineTo(-t+.1,w);s.lineTo(-t-.42,w);s.lineTo(l-.56,0);s.lineTo(-t-.42,-w);s.lineTo(-t+.1,-w);s.closePath()
 return new T.ShapeGeometry(s).rotateX(-PI/2)
}
const COUNT=46,EVERY=3,m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),v=new T.Vector3(),one=new T.Vector3(),c=new T.Color(),blue=new T.Color(0x1fb6ff),amber=new T.Color(0xffa514),red=new T.Color(0xff2a24)
export class DriveLine{
 constructor(){
  const mat=new T.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,toneMapped:true})
  overlay(mat)
  const o=this.mesh=new T.InstancedMesh(chevron(),mat,COUNT);o.frustumCulled=false;o.userData.unfaded=true;o.renderOrder=3;o.visible=false
  // The far end fades out instead of stopping.
  o.geometry.setAttribute('fade',new T.InstancedBufferAttribute(new Float32Array(COUNT),1))
  mat.onBeforeCompile=s=>{s.vertexShader='attribute float fade;varying float vFade;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFade=fade;');s.fragmentShader='varying float vFade;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.a*=vFade;')}
  o.setColorAt(0,c);scene.add(o)
 }
 hide(){this.mesh.visible=false}
 // mode: 'full', 'braking' (only where to slow down) or 'off'.
 draw(track,pace,i,speed,mode='full',laps=true){
  const o=this.mesh;if(mode==='off'||!track){o.visible=false;return}
  o.visible=true;const fade=o.geometry.attributes.fade
  const first=Math.ceil((i+2)/EVERY)*EVERY;let n=0
  for(let k=0;k<COUNT;k++){
   const at=first+k*EVERY;if(!track.closed&&at>=track.count-1)break
   const j=track.wrap(at),p=track.line[j],r=track.line[track.wrap(at+2)],s=track.line[track.wrap(at-2)],d=max(1,(at-i)*track.step-speed*.12)
   // Speed the driver may carry here and still make every limit up to that point.
   const allowed=sqrt(pace.limit[j]**2+2*pace.brake[j]*d),over=speed/max(allowed,1)
   const x=min(1,max(0,(over-.86)/.1)),y=min(1,max(0,(over-.98)/.09))
   c.copy(blue).lerp(amber,x).lerp(red,y)
   const h=groundBelow(p.x,p.z,(track.mid[j].y??999)+1),h2=groundBelow(r.x,r.z,(track.mid[j].y??999)+1)
   e.set(0,atan2(-(r.z-s.z),r.x-s.x),atan2(h2-h,track.step*2));m.compose(v.set(p.x,h+.09,p.z),q.setFromEuler(e),one.setScalar(1))
   o.setMatrixAt(n,m);o.setColorAt(n,c.multiplyScalar(1.5));fade.setX(n,(mode==='braking'?max(x,y):1)*min(1,(at-i)/4)*min(1,(COUNT-k)/14));n++
  }
  o.count=n;o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true;fade.needsUpdate=true
 }
}
// Light columns on both sides of the next gate, and an arch over the start and finish.
export class Gates{
 constructor(){
  const beam=()=>{
   const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{tone:{value:new T.Color(0x27c4ff)},power:{value:1}},
    vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 at;uniform vec3 tone;uniform float power;void main(){float f=pow(1.-at.y,1.7);float ring=smoothstep(.93,.97,fract(at.y*7.))*.7;gl_FragColor=vec4(tone*(f*1.35+ring*f),f*.75)*power;}'})
   overlay(mat);return new T.Mesh(new T.CylinderGeometry(.34,.42,7,20,1,true).translate(0,3.5,0),mat)
  }
  this.pairs=[0,1].map(()=>{const g=new T.Group(),a=beam(),b=beam();g.add(a,b);g.visible=false;scene.add(g);return {g,a,b}})
  this.arches=new Map()
 }
 place({g,a,b},gate,tone,power){
  g.visible=!!gate;if(!gate)return
  const w=gate.half+1.1,s=sin(gate.yaw),k=Math.cos(gate.yaw)
  for(const [o,side] of [[a,-1],[b,1]]){const x=gate.x+side*w*s,z=gate.z+side*w*k;o.position.set(x,groundBelow(x,z,(gate.y??999)+1)-.2,z);o.material.uniforms.tone.value.setHex(tone);o.material.uniforms.power.value=power}
 }
 show(gate,next){this.place(this.pairs[0],gate,gate?.last?0xffc23c:0x27c4ff,1);this.place(this.pairs[1],next,0x27c4ff,.35)}
 arch(x,z,yaw,half,y,text='START  ·  FINISH'){
  const o=new T.Group(),dark=new T.MeshStandardMaterial({color:0x14181d,roughness:.55,metalness:.3}),hot=new T.MeshStandardMaterial({color:0xff5427,roughness:.5}),w=half+1.7
  const box=(m,a,b,c,l,h,d)=>{const q=new T.Mesh(new T.BoxGeometry(l,h,d),m);q.position.set(a,b,c);q.castShadow=true;o.add(q)}
  for(const s of [-1,1]){box(dark,0,2.8,s*w,.9,6.2,.9);box(hot,0,1.2,s*w,.96,.5,.96);box(hot,0,3.4,s*w,.96,.2,.96)}
  box(dark,0,6.35,0,.9,1.5,w*2+.9);box(hot,0,5.55,0,.96,.14,w*2+1);box(hot,0,7.13,0,.96,.1,w*2+1)
  for(const f of [-1,1]){const l=label(o,text,f*.47,6.36,0,Math.min(w*1.7,9.5),1.06,'#ffffff',null,.72);l.rotation.y=f*PI/2}
  // Chequers on the road.
  const cv=document.createElement('canvas');cv.width=128;cv.height=16;const g=cv.getContext('2d');for(let i=0;i<32;i++)for(let j=0;j<4;j++){g.fillStyle=(i+j)%2?'#f4f4f0':'#101214';g.fillRect(i*4,j*4,4,4)}
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.NearestFilter;tex.anisotropy=8
  const line=new T.Mesh(new T.PlaneGeometry(half*2+.4,1.3),new T.MeshStandardMaterial({map:tex,roughness:.85,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));line.rotation.set(-PI/2,0,PI/2);line.receiveShadow=true
  const level=(a,b)=>groundBelow(a,b,(y??999)+1);line.position.y=.08;o.add(line)
  const s=sin(yaw),k=Math.cos(yaw);o.position.set(x,min(level(x+w*s,z+w*k),level(x-w*s,z-w*k),level(x,z))+.0,z);line.position.y=level(x,z)-o.position.y+.085;o.rotation.y=yaw;scene.add(o);return o
 }
 // The arch belongs to one race at a time.
 setArch(track,finishOnly){
  if(this.on)scene.remove(this.on);if(this.off)scene.remove(this.off);this.on=this.off=null;if(!track)return
  const at=(i,text)=>{const p=track.mid[track.wrap(i)];return this.arch(p.x,p.z,atan2(-p.tz,p.tx),p.half,p.y,text)}
  if(track.closed)this.on=at(0,'START  ·  FINISH')
  else{this.off=at(Math.min(track.count-2,Math.round(track.finish/track.step)),'FINISH');if(track.finish<track.length)this.on=at(Math.round(40/track.step),'START')}
 }
}
