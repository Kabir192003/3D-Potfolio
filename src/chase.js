import {Vector3,MathUtils} from 'three'
const {cos,sin,atan2,exp}=Math
const {clamp,smoothstep}=MathUtils
const forward=new Vector3()
export const lens=aspect=>36+24*(1-smoothstep(aspect,.44,1.05))
export const alpha=(hz,dt)=>1-exp(-hz*Math.max(0,dt))

// Roll-free reference frame. Only the horizontal projection of the nose
// determines yaw, even when reversing. Filter road pitch separately from
// suspension travel. There are no speed-dependent FOV or boom changes.
export class RearCamera {
 constructor(){
  this.angle=0;this.y=0;this.pitch=.42
 }
 update(camera,focus,truck,ground,dt,snap=false){
  const pos=truck.position
  forward.set(1,0,0).applyQuaternion(truck.quaternion)
  const target=atan2(-forward.x,-forward.z)
  const turn=target-this.angle
  if(snap)this.angle=target
  else if(forward.x**2+forward.z**2>.08)this.angle+=atan2(sin(turn),cos(turn))*alpha(11.9,dt)
  const x=sin(this.angle),z=cos(this.angle)
  const behind=ground(pos.x+12*x,pos.z+12*z)
  const road=ground(pos.x,pos.z)
  const tilt=.439+clamp(atan2(behind-road,12),-.096,.203)
  this.pitch=snap?tilt:this.pitch+(tilt-this.pitch)*alpha(3.9,dt)
  this.y=snap?pos.y:this.y+(pos.y-this.y)*alpha(13,dt)
  const h=this.y+.57
  const arm=19.65
  focus.set(pos.x,h,pos.z)
  camera.position.set(pos.x+x*arm*cos(this.pitch),h+arm*sin(this.pitch),pos.z+z*arm*cos(this.pitch))
  camera.lookAt(focus)
  return this.angle
 }
}

// Cut away only fragments in the line of sight. A tree passing the camera
// no longer makes the camera jump over its crown or zoom into the truck.
export function clearView(scene,camera,truck){
 const eye={value:new Vector3()},focus={value:new Vector3()},active={value:0}
 const skip=new Set(),done=new WeakSet()
 truck.traverse(m=>{if(m.material)for(const mat of [m.material].flat())skip.add(mat)})
 function patch(obj){
  if(!obj.isMesh||obj.geometry?.attributes.depthToBed||obj.geometry?.attributes.surface||obj.userData?.unfaded)return
  for(const mat of [obj.material].flat()){
   if(!mat||done.has(mat)||skip.has(mat)||mat.isShaderMaterial||mat.transparent)continue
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
       float fade=smoothstep(.78,1.,u)+1.-smoothstep(1.62,2.77,edge);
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
 scene.addEventListener('childadded',e=>patch(e.child))
 return on=>{active.value=on?1:0;eye.value.copy(camera.position);focus.value.copy(truck.position);focus.value.y+=.46}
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
