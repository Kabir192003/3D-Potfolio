import {Vector3,Quaternion,MathUtils} from 'three'
const {cos,sin,atan2,exp}=Math
const {clamp,smoothstep}=MathUtils
const forward=new Vector3(),side=new Vector3(),turned=new Quaternion()
export const lens=aspect=>57+12*(1-smoothstep(aspect,.44,1.05))
export const alpha=(hz,dt)=>1-exp(-hz*Math.max(0,dt))

// Roll-free reference frame. Only the horizontal projection of the nose
// determines yaw, even when reversing. Filter road pitch separately from
// suspension travel. The camera has weight: the car pulls away from it under
// power, comes closer under braking and swings wide of it in a corner.
export class RearCamera {
 constructor(){
  this.angle=0;this.y=0;this.pitch=.108;this.arm=6.9;this.rise=1.02;this.push=this.sway=this.pull=0
  this.reset()
  try{
   const p=JSON.parse(localStorage.getItem('coastal.chase.v1'))
   if([p?.yaw,p?.pitch,p?.zoom].every(Number.isFinite))this.adjust(p.yaw,p.pitch,p.zoom)
  }catch{}
 }
 // Follow distance and eye level for a car of this size.
 fit([long,,tall]){this.arm=6.9+(long-4.8)*.9;this.rise=1.02+(tall-2)*.55}
 reset(){this.yaw=0;this.tilt=0;this.zoom=1}
 adjust(yaw,pitch,scale=1){
  this.yaw=(this.yaw+yaw)%(2*Math.PI)
  this.tilt=clamp(this.tilt+pitch,-.29,.74)
  this.zoom=clamp(this.zoom*scale,.55,1.8)
 }
 // Keeps the camera out of walls. It comes closer to the car in a narrow street and rises as it does, so that the
 // whole car stays in the picture from every side. room(from, dir, far): the free way in a direction.
 inside(camera,focus,room,dt,snap=false){
  const arm=camera.position.clone().sub(focus),full=arm.length();arm.divideScalar(full)
  const open=room(focus,arm,full),swing=a=>room(focus,side.set(arm.x*cos(a)+arm.z*sin(a),arm.y,arm.z*cos(a)-arm.x*sin(a)),full)
  // A corner a few degrees further round is met gradually, before the wall is there.
  let want=open;for(const [a,k] of [[.1,.75],[-.1,.75],[.22,.35],[-.22,.35]]){const u=swing(a);if(u<open)want=Math.min(want,open+(u-open)*k)}
  // Only what a wall takes away is remembered. The arm itself grows and shrinks with every push of the throttle; when
  // its length was remembered instead, the camera lagged behind it on an open road and jerked when it caught up.
  const need=full-want,was=this.pull;let pull=was+(need-was)*(snap?1:alpha(need>was?11:2.6,dt));pull=Math.max(pull,full-open);this.pull=pull=pull<.004?0:pull
  if(!pull)return
  // Towards the car along the line of sight: the view keeps its direction and its lean.
  const reach=full-pull,at=camera.position.copy(focus).addScaledVector(arm,reach),lift=clamp((4.7-reach)*.85,0,2.9)*Math.min(1,pull/1.5)
  if(lift>.02){
   const up=Math.min(lift,room(at,side.set(0,1,0),lift)),was=turned.copy(camera.quaternion);at.y+=up
   camera.lookAt(focus);camera.quaternion.slerp(was,1-Math.min(1,up/.6))
  }
 }
 save(){
  try{localStorage.setItem('coastal.chase.v1',JSON.stringify({yaw:this.yaw,pitch:this.tilt,zoom:this.zoom}))}catch{}
 }
 // ax and ay: acceleration forwards and to the left, in m/s².
 update(camera,focus,truck,ground,dt,snap=false,{ax=0,ay=0}={}){
  const pos=truck.position
  forward.set(1,0,0).applyQuaternion(truck.quaternion)
  const target=atan2(-forward.x,-forward.z)
  const turn=target-this.angle
  if(snap)this.angle=target
  else if(forward.x**2+forward.z**2>.08)this.angle+=atan2(sin(turn),cos(turn))*alpha(8.2,dt)
  const yaw=this.angle+this.yaw,x=sin(yaw),z=cos(yaw)
  const behind=ground(pos.x+12*x,pos.z+12*z)
  const road=ground(pos.x,pos.z)
  const near=v=>snap?0:v;this.push+=(near(clamp(ax*(ax>0?.085:.06),-.65,.95))-this.push)*alpha(4.2,dt);this.sway+=(near(clamp(ay,-14,14))-this.sway)*alpha(5,dt)
  const tilt=.108+clamp(atan2(behind-road,12),-.07,.203)
  this.pitch=snap?tilt:this.pitch+(tilt-this.pitch)*alpha(3.9,dt)
  this.y=snap?pos.y:this.y+(pos.y-this.y)*alpha(13,dt)
  // Eye level sits a little above the roof of a life-size car, close enough
  // that kerbs, doors and trees keep their real scale around it.
  const h=this.y+this.rise
  const arm=(this.arm+this.push)*this.zoom
  let pitch=clamp(this.pitch+this.tilt,.07,1.31)
  // A low user-set angle can look through a cut bank on the mountain.
  // Lift only enough to clear the terrain and retain the saved angle.
  for(let i=1;i<=7;i++){
   const r=arm*cos(pitch)*i/7
   const high=ground(pos.x+x*r,pos.z+z*r)+.65
   pitch=Math.min(1.38,Math.max(pitch,atan2(high-h,r)))
  }
  focus.set(pos.x,h,pos.z)
  camera.position.set(pos.x+x*arm*cos(pitch),h+arm*sin(pitch),pos.z+z*arm*cos(pitch))
  // Squat, dive and roll of the view, by a degree or two.
  focus.y+=this.push*.1;camera.lookAt(focus);if(this.sway)camera.rotateZ(this.sway*.0024)
  focus.y=h;return yaw
 }
}

// Cut away only fragments in the line of sight. A tree passing the camera
// no longer makes the camera jump over its crown or zoom into the truck.
export function clearView(scene,camera,truck){
 const eye={value:new Vector3()},focus={value:new Vector3()},active={value:0}
 const done=new WeakSet()
 // Never the car itself. Its body changes and it returns from the garage, so look at where a part hangs.
 const own=o=>{for(;o;o=o.parent)if(o===truck)return true;return false}
 function patch(obj){
  if(!obj.isMesh||obj.geometry?.attributes.depthToBed||obj.geometry?.attributes.surface||obj.userData?.unfaded||own(obj))return
  for(const mat of [obj.material].flat()){
   if(!mat||done.has(mat)||mat.isShaderMaterial||mat.transparent)continue
   done.add(mat)
   const old=mat.onBeforeCompile
   const key=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>key+'-rear'
   mat.onBeforeCompile=(s,r)=>{
    old.call(mat,s,r)
    Object.assign(s.uniforms,{rearEye:eye,rearFocus:focus,rearActive:active})
    s.vertexShader='varying vec3 rearPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    rearPoint=cameraPosition+mvPosition.xyz*mat3(viewMatrix);
    `)
    s.fragmentShader='varying vec3 rearPoint;uniform vec3 rearEye,rearFocus;uniform float rearActive;\n'+s.fragmentShader.replace('void main() {',`void main() {
     if(rearActive>.5&&distance(cameraPosition,rearEye)<.01){
      vec3 delta=rearEye-rearFocus;
      float u=dot(rearPoint-rearFocus,delta)/max(dot(delta,delta),.001);
      if(u>.093&&u<1.1){
       float edge=distance(rearPoint,rearFocus+delta*u);
       float fade=smoothstep(.78,1.,u)+1.-(rearActive>1.5?smoothstep(2.6,3.4,edge):smoothstep(1.35,2.3,edge));
       float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
       if(fade>noise)discard;
      }
     }
    `)
   }
   mat.needsUpdate=true
  }
 }
 scene.traverse(patch)
 scene.addEventListener('childadded',e=>e.child.traverse(patch))
 const cut=(on,wide)=>{active.value=on?wide?2:1:0;eye.value.copy(camera.position);focus.value.copy(truck.position);focus.value.y+=.3}
 // Groups that join the scene later can be patched ahead, so that they are not compiled a second time on the road.
 cut.prepare=o=>o.traverse(patch)
 return cut
}

export function preferences(){
 let view=1
 try{
  const state=JSON.parse(localStorage.getItem('coastal.pov.v2'))
  if([0,1,2].includes(state?.view))view=state.view
 }catch{}
 return {view,save(view){
  try{localStorage.setItem('coastal.pov.v2',JSON.stringify({view}))}catch{}
 }}
}
