// Every road must be free to drive. Checks the footprint of each fixed collider and
// loose prop, plus every visible mesh and instance, against every driving lane.
import assert from 'node:assert/strict'
import {route} from './src/trail.js'
import {Box3,Matrix4,Vector3} from 'three'
global.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){},save(){},restore(){},translate(){},scale(){},strokeRect(){},strokeText(){}})})}
const {batch,scene}=await import('./src/art.js')
const seen=[],box=new Box3(),v=new Vector3()
const {solids,props,trailBodies,roomFor,room,height,roadHeight,onBridge,roadLines,laneHalf,obstacles,roadGap}=await import('./src/land.js')
const {highway,HIGHWAY}=await import('./src/mainland.js')
const {buildWorld}=await import('./src/world.js')
// The scenery is merged at the very end, so note each small part as it is added.
const add=batch.add
let parts=[]
batch.add=function(...a){parts.push(...a);return add.apply(this,a)}
const collect=()=>{
 for(const root of parts){
  if(root.parent!==batch)continue
  root.updateWorldMatrix(true,true)
  root.traverse(m=>{
   if(!m.isMesh)return
   m.geometry.boundingBox??m.geometry.computeBoundingBox()
   box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)
   seen.push([box.min.toArray(),box.max.toArray(),m.geometry.type])
  })
 }
 parts=[]
}
const clear=batch.clear
batch.clear=function(){return clear.call(this)}
const traverse=batch.traverse
let first=true
batch.traverse=function(f){if(first){first=false;collect()}return traverse.call(this,f)}
buildWorld()
const bad=[]
const over=(x,z,r=1.5)=>onBridge(x,z,r)
// Copper Ridge and the marked rock steps on the valley trails are off-road
// challenges. Their crags and logs are the course itself.
const course=(x,z)=>obstacles.some(o=>Math.hypot(o.x-x,o.z-z)<9)||
 route.some(p=>Math.hypot(p.x-x,p.z-z)<7)&&!roadLines.some(({a,n,paved})=>a!==route&&a.some(p=>Math.hypot(p.x-x,p.z-z)<laneHalf(n,paved)))
// The barrier between the carriageways of the highway belongs on its middle line, but
// must leave every crossing road open.
const median=o=>Math.min(o.w,o.d)<=1&&highway.some((p,i)=>{
 const q=highway[i+1];if(!q||p.half<HIGHWAY-.2||Math.abs(p.x-o.x)>4||Math.abs(p.z-o.z)>4)return false
 const x=q.x-p.x,z=q.z-p.z,t=Math.max(0,Math.min(1,((o.x-p.x)*x+(o.z-p.z)*z)/(x*x+z*z)))
 return Math.hypot(o.x-p.x-t*x,o.z-p.z-t*z)<.5
})
let barrier=0
for(const o of solids){
 // A bridge deck is itself the road surface.
 const y=Math.max(height(o.x,o.z),roadHeight(o.x,o.z))
 // Gate beams and trail arches span the lane well above the roof of the car.
 if(over(o.x,o.z)||o.y+o.h<y+.12||o.y>y+2.9)continue
 const gap=roomFor(o.x,o.z,o.w,o.d,o.r)
 if(gap<0&&median(o)){barrier++;if(roadGap(o.x,o.z,highway)<1)bad.push(['barrier on a crossing',o.x,o.z,roadGap(o.x,o.z,highway)])}
 else if(gap<0)bad.push(['collider',o.x,o.z,gap])
}
for(const [g,w,,,type] of props){
 const {x,z}=g.position,gap=roomFor(x,z,w,w)
 if(gap<0)bad.push([type,x,z,gap])
}
for(const [a,b,type] of seen){
 const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,w=b[0]-a[0],d=b[2]-a[2],y=height(x,z)
 // Paint, planks and petals lie flat on the surface. Beams pass overhead.
 if(b[1]<y+.17||a[1]>y+2.7||w>40||over(x,z,2))continue
 const gap=room(x,z)-Math.min(w,d)/2
 if(gap<0&&!course(x,z))bad.push(['mesh '+type,x,z,gap])
}
for(const {type,points} of trailBodies){
 let gap=9,at
 for(let i=0;i<points.length;i+=9){const g=room(points[i],points[i+2]);if(g<gap){gap=g;at=i}}
 // Rock steps and logs belong to the off-road course, never to a sealed road.
 const x=points[at],z=points[at+2]
 if(gap<0&&roadLines.some(({a,n,paved})=>paved&&a.some(p=>Math.hypot(p.x-x,p.z-z)<laneHalf(n,true))))bad.push([type+' on asphalt',x,z,gap])
}
const m=new Matrix4()
let instances=0
scene.traverse(o=>{
 if(!o.isInstancedMesh||!o.userData.lane)return
 for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);v.setFromMatrixPosition(m);instances++;if(!over(v.x,v.z)&&room(v.x,v.z)<0)bad.push(['instance',v.x,v.z,room(v.x,v.z)])}
})
console.log('checked',solids.length,'colliders,',props.length,'loose props,',seen.length,'meshes,',instances,'instances against',roadLines.length,'roads')
for(const [n,x,z,g] of bad.slice(0,60))console.log(n,'at',x.toFixed(1),z.toFixed(1),'overlaps the lane by',(-g).toFixed(2),'m')
assert(barrier>300,'the highway has its middle barrier: '+barrier)
assert.equal(bad.length,0,bad.length+' objects stand in a driving lane')
