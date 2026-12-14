// Green marker stakes whose caps and halos light up at night. One instanced mesh each, so any number of
// stakes costs two draw calls.
import * as T from 'three'
import {scene,animations} from './art.js'
import {nightValue,warmValue} from './nature.js'
const spots=[]
export const addGlowStake=(x,y,z)=>spots.push([x,y,z])
export function buildGlowStakes(){
 if(!spots.length)return
 const N=spots.length,day=new T.Color(0x2f7a2a),lit=new T.Color(0xb8ff6a),o=new T.Object3D()
 const cap=new T.InstancedMesh(new T.BoxGeometry(.2,.3,.2),new T.MeshBasicMaterial({color:day}),N)
 const halo=new T.InstancedMesh(new T.IcosahedronGeometry(.2,1),new T.MeshBasicMaterial({color:0x9bff5a,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false}),N)
 spots.forEach(([x,y,z],i)=>{o.position.set(x,y,z);o.updateMatrix();cap.setMatrixAt(i,o.matrix);halo.setMatrixAt(i,o.matrix)})
 for(const m of [cap,halo]){m.frustumCulled=false;m.castShadow=false;scene.add(m)}
 halo.renderOrder=3
 animations.push(()=>{
 const on=T.MathUtils.smoothstep(nightValue()+warmValue()*.39,.14,.86)
 cap.material.color.copy(day).lerp(lit,on);halo.material.opacity=on*.1;halo.visible=on>.01
 })
}
