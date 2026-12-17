import {detailLayer} from './detail.js'
import * as T from 'three'
import {green,height,distance,shore} from './land.js'
import {scene} from './art.js'
import {air} from './sky.js'

// Keep the world seed (and every obstacle) independent of visual density.
let seed=1219
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const patches=new Map(),batches=[]
export function plant(x,y,z,h,c){
 // Keep the text strip below the harbour lettering clear.
 if(Math.abs(x)<7.3&&z> -3.4&&z<.4)h*=.22
 const key=Math.floor(x/20)+','+Math.floor(z/20)
 if(!patches.has(key))patches.set(key,[])
 patches.get(key).push({x,y,z,h,c})
}
export function localFlowers(p){
 for(const m of batches){
  const q=m.boundingSphere.center
  m.visible=(q.x-p.x)**2+(q.z-p.z)**2<65*65
 }
}
function spray(){
 // Two thin stem faces, two swept leaves and a tilted blossom. A negative
 // texture coordinate selects the greenery instead of the petal cutout.
 const geo=new T.BufferGeometry()
 const verts=[
  -.016,-.05,0, .016,-.05,0, .091,1,0, .061,1,0,
  0,-.05,-.015, 0,-.05,.015, .078,1,0,
  .021,.26,0, -.17,.35,.085, -.25,.55,.09,
  .04,.49,0, .211,.61,-.12, .29,.81,-.14,
  -.093,.88,.12, .247,.88,.12, .247,1.12,-.12, -.093,1.12,-.12
 ]
 const uv=new Array(26).fill(-1).concat([0,0,1,0,1,1,0,1])
 const normals=[]
 for(let i=0;i<17;i++)normals.push(0,.96,.28)
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex([0,1,2,2,3,0,4,5,6,7,8,9,10,11,12,13,14,15,15,16,13])
 return geo
}
export function growFlowers(focus){
 const palette=[0xfff8d9,0xfffcf4,0xffcc37,0xf77456,0xbe94ef,0xfff8d9]
 for(let i=0;i<17800;i++){
  const x=random()*351-78,z=random()*159-4,d=distance(x,z)
  if(d>6.85||green(x,z,d)<.45||shore(x,z)<.62)continue
  const c=palette[Math.floor(random()*palette.length)],n=3+random()*11
  const h=.52+random()*.42
  for(let j=0;j<n;j++){
   const a=x+(random()-.5)*2.65,b=z+(random()-.5)*1.69
   const g=green(a,b)
   if(g<.28)continue
   plant(a,height(a,b),b,h*(.45+.53*g)*(.79+.51*random()),c)
  }
 }
 const geo=spray(),mat=new T.MeshLambertMaterial({side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{clockTime:air.clockTime,moonlight:air.moonlight,focus})
  s.vertexShader='uniform float clockTime;uniform vec3 focus;varying vec2 bud;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   bud=uv;
   vec3 base=instanceMatrix[3].xyz;
   float fade=1.-smoothstep(31.,48.,distance(base.xz,focus.xz));
   float swing=.105*sin(base.x*.55+base.z*.41-clockTime*1.91)+.043*sin(base.x*3.1-clockTime*3.2+base.z);
   vec3 transformed=(position+vec3(swing,.0,.057)*position.y*position.y)*fade;
  `)
  s.fragmentShader='uniform float moonlight;varying vec2 bud;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   if(bud.x<0.)diffuseColor.rgb=vec3(.11,.237,.035);
   else{
    vec2 p=bud*2.-1.;
    float r=length(p);
    float shape=.82+.175*cos(9.*atan(p.y,p.x+.00001));
    if(r>shape)discard;
    diffuseColor.rgb=mix(vec3(.91,.42,.021),diffuseColor.rgb*(.82+.24*r),smoothstep(.26,.34,r));
   }
  `).replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   if(!gl_FrontFacing)normal=-normal;
  `).replace('#include <opaque_fragment>',`
   if(bud.x>=0.)outgoingLight+=diffuseColor.rgb*.21*(1.-moonlight);
   #include <opaque_fragment>
  `)
 }
 const o=new T.Object3D(),color=new T.Color()
 for(const plants of patches.values()){
  const m=new T.InstancedMesh(geo,mat,plants.length)
  for(const [i,{x,y,z,h,c}] of plants.entries()){
   o.position.set(x,y,z)
   o.rotation.y=random()*Math.PI*2
   o.scale.setScalar(h)
   o.updateMatrix()
   m.setMatrixAt(i,o.matrix)
   m.setColorAt(i,color.set(c).multiplyScalar(.79+.36*random()))
  }
  m.layers.set(detailLayer)
  m.receiveShadow=true
  m.computeBoundingSphere()
  m.boundingSphere.radius+=.35
  scene.add(m)
  batches.push(m)
 }
 patches.clear()
}
