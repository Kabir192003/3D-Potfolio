import {buildWorld} from './src/world.js'
import {Motor,dt,ready} from './src/motor.js'
import {V,height,stops,track,hypot,PI,clamp,tide,bridges,green,solids,roadHeight} from './src/land.js'
import {Quaternion,PerspectiveCamera,Matrix4,Vector3,Vector4,Box3} from 'three'
import {reflectCamera,seaPane} from './src/water.js'
import assert from 'node:assert/strict'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
await ready
buildWorld()
let m=new Motor(),b=m.body
for(let [x,z,r] of bridges)for(let d of [-1,1]){
 let a=r+(d>0?0:PI),dx=Math.cos(a),dz=-Math.sin(a)
 m.reset();b.setTranslation(V(x-dx*13,.72,z-dz*13),true);b.setRotation(new Quaternion().setFromAxisAngle(V(0,1,0),a),true)
 let n=0,floor=10,wet=false,travel=0,peak=-10
 for(let j=0;j<390;j++){
 m.step({gas:j>30?1:0,boost:d===1})
 let p=b.translation()
 travel=(p.x-x)*dx+(p.z-z)*dz
 if(Math.abs(travel)<8){floor=Math.min(floor,p.y);peak=Math.max(peak,p.y);wet||=m.water;n++;assert(green(p.x,p.z)===0)}
 if(travel>=11)break
 }
 console.log('bridge',x,z,d,n,floor,peak,wet,travel)
 assert(n>35&&floor>.655&&peak<1.01&&!wet&&travel>=11)
}
for(let boost of [false,true]){
 m.reset(6);let deepest=0,wet=0,cleared=false
 for(let j=0;j<940;j++){
 m.step({gas:1,boost,jump:j===75&&boost})
 let p=b.translation(),depth=tide(p.x,p.z,m.clock)+.66-p.y
 deepest=Math.max(deepest,depth);if(m.water)wet++
 if(p.z>126&&p.y>.54){cleared=true;break}
 }
 console.log('ford',boost,deepest,wet,cleared,b.translation())
 assert(deepest<=.696&&wet>60&&cleared)
}
// The reflection is drawn only where there is water in the picture: every wet point in view lies inside that part.
{
 let x=7;const rand=()=>(x=x*48271%2147483647)/2147483647,cam=new PerspectiveCamera(58,1.6,.1,4000),eye=new PerspectiveCamera(),vp=new Matrix4(),v=new Vector4(),level=1e-6;let shown=0,share=0,views=0
 const sea=(await import('./src/land.js')).WATER
 for(let i=0;i<400;i++){
  cam.position.set(rand()*200-100,sea+.5+rand()*rand()*40,rand()*200-100);cam.lookAt(cam.position.clone().add(new Vector3(rand()-.5,(rand()-.75)*.5,rand()-.5)));cam.updateMatrixWorld()
  reflectCamera(cam,eye);vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  const boxes=Array.from({length:4},()=>{const p=new Vector3(rand()*500-250,sea,rand()*500-250);return new Box3(p.clone().addScalar(-1),p.clone().add(new Vector3(5+rand()*90,1,5+rand()*90)))}),pane=seaPane(boxes,vp)
  if(pane){views++;share+=(pane[2]-pane[0])*(pane[3]-pane[1])}
  for(const b of boxes)for(let k=0;k<60;k++){
   v.set(b.min.x+rand()*(b.max.x-b.min.x),sea,b.min.z+rand()*(b.max.z-b.min.z),1).applyMatrix4(vp);if(v.w<.06)continue
   const s=v.x/v.w*.5+.5,t=v.y/v.w*.5+.5;if(s<0||s>1||t<0||t>1)continue
   shown++;assert(pane&&s>=pane[0]-level&&s<=pane[2]+level&&t>=pane[1]-level&&t<=pane[3]+level,'water outside the drawn reflection')
  }
 }
 console.log('reflection covers every wet point in view:',shown,'points, on average',(share/views*100).toFixed(0)+'% of the picture');assert(shown>2000)
}
