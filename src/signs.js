// What marks the festival in the world: posts for every stunt, and a ring of
// light with a floating emblem where each race starts.
import {overlay} from './overlay.js'
import * as T from 'three'
import {scene} from './art.js'
import {groundBelow} from './land.js'
import {kinds,races,startOf,track} from './series.js'
import {types,stunts,prepareStunts,posts} from './stunts.js'
const {sin,cos,PI,hypot}=Math
const m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),v=new T.Vector3(),one=new T.Vector3(1,1,1),c=new T.Color()
function emblem(path,colour){
 const cv=document.createElement('canvas');cv.width=cv.height=128;const g=cv.getContext('2d')
 g.translate(64,64);g.rotate(PI/4);g.fillStyle='#0d1418e6';g.beginPath();g.roundRect(-42,-42,84,84,12);g.fill();g.lineWidth=5;g.strokeStyle=colour;g.stroke();g.rotate(-PI/4)
 g.translate(-30,-30);g.scale(2.5,2.5);g.lineWidth=2;g.lineCap=g.lineJoin='round';g.strokeStyle='#ffffff';g.stroke(new Path2D(path))
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
const icons={trap:'M12 4a9 9 0 0 0-8 13h16a9 9 0 0 0-8-13zM12 14l4-5',zone:'M4 18h16M5 14l4-8m2 8l4-8m2 8l3-6',drift:'M4 19c8 0 3-9 9-9 4 0 3 5 7 5M14 6l-3-2M18 9l2-3'}
export class Signs{
 constructor(){
  prepareStunts()
  this.starts=races.map(r=>({race:r,...startOf(r.id),half:track(r.id).mid[0].half,y:track(r.id).mid[0].y}))
  // Two posts at each end of a stunt, in its own colour.
  const ends=stunts.flatMap(s=>[s,...(s.end?[{...s,...s.end}]:[])]),n=ends.length*2
  const post=new T.InstancedMesh(new T.CylinderGeometry(.09,.11,2.5,10).translate(0,1.25,0),new T.MeshStandardMaterial({color:0x1b2126,roughness:.5,metalness:.4}),n)
  const band=new T.InstancedMesh(new T.CylinderGeometry(.13,.13,.62,10).translate(0,1.95,0),new T.MeshBasicMaterial(),n);band.setColorAt(0,c)
  let k=0
  for(const s of ends)for(const [x,z] of posts(s)){
   m.compose(v.set(x,groundBelow(x,z,(s.y??999)+1)-.1,z),q.setFromEuler(e.set(0,s.yaw,0)),one);post.setMatrixAt(k,m);band.setMatrixAt(k,m);band.setColorAt(k++,c.setHex(types[s.type].hex).multiplyScalar(1.6))
  }
  post.count=band.count=k
  for(const o of [post,band]){o.castShadow=o===post;o.frustumCulled=false;o.userData.unfaded=true;scene.add(o)}
  // Rings on the road and emblems above, only for the closest few. Every emblem starts with
  // a picture, so its shader is prepared for one and never shows a blank square.
  this.maps={}
  const first=Object.keys(kinds)[0],blank={map:this.map(first,kinds[first].icon,kinds[first].colour),transparent:true,depthWrite:false,fog:false}
  const ringMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{tone:{value:new T.Color()},time:{value:0}},
   vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 at;uniform vec3 tone;uniform float time;void main(){float f=pow(max(0.,1.-at.y),2.2),w=smoothstep(.7,1.,fract(at.y*2.-time*.35))*.35;gl_FragColor=vec4(tone*(f+w*f)*1.1,f*.6);}'})
  overlay(ringMat)
  this.near=Array.from({length:3},()=>{
   const g=new T.Group(),ring=new T.Mesh(new T.CylinderGeometry(3.3,3.3,1.7,48,1,true).translate(0,.85,0),ringMat.clone()),sign=new T.Sprite(new T.SpriteMaterial(blank))
   sign.scale.setScalar(2.1);sign.position.y=4.3;g.add(ring,sign);g.visible=false;scene.add(g);return {g,ring,sign}
  })
  this.stuntSigns=Array.from({length:3},()=>{const s=new T.Sprite(new T.SpriteMaterial(blank));s.scale.setScalar(1.35);s.visible=false;scene.add(s);return s})
  this.posts=[post,band]
 }
 map(k,path,colour){return this.maps[k]??=emblem(path,colour)}
 // Returns the race whose ring the car stands in.
 draw(pos,t,busy){
  for(const o of this.posts)o.visible=!busy
  let here=null
  const list=busy?[]:this.starts.map(s=>({s,d:hypot(s.x-pos.x,s.z-pos.z)})).filter(a=>a.d<260).sort((a,b)=>a.d-b.d)
  this.near.forEach(({g,ring,sign},i)=>{
   const a=list[i];g.visible=!!a;if(!a)return
   const {s,d}=a,k=kinds[s.race.kind];g.position.set(s.x,groundBelow(s.x,s.z,(s.y??999)+1),s.z)
   ring.material.uniforms.tone.value.set(k.colour);ring.material.uniforms.time.value=t;sign.material.map=this.map(s.race.kind,k.icon,k.colour);sign.position.y=4.3+sin(t*1.7)*.12;if(d<5.5)here=s.race
   sign.scale.setScalar(2.1*Math.min(1.9,Math.max(1,d/60)))
  })
  const near=busy?[]:stunts.map(s=>({s,d:hypot(s.x-pos.x,s.z-pos.z)})).filter(a=>a.d<200&&a.d>7).sort((a,b)=>a.d-b.d)
  this.stuntSigns.forEach((o,i)=>{const a=near[i];o.visible=!!a;if(!a)return;const {s,d}=a;o.position.set(s.x,groundBelow(s.x,s.z,(s.y??999)+1)+4.1,s.z);o.material.map=this.map(s.type,icons[s.type],types[s.type].colour);o.scale.setScalar(1.35*Math.min(1.8,Math.max(1,d/60)))})
  return here
 }
}
export {icons}
