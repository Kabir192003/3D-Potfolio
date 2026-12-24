import {detailLayer} from './detail.js'
import * as T from 'three'
import {green,sampleLand,distance,shore,smooth} from './land.js'
import {scene} from './art.js'
import {air} from './sky.js'
import {lowPlants} from './foliage.js'
import {biomeAt,SNOW,DUNES,CANYON} from './biomes.js'

// Keep the world seed (and every obstacle) independent of visual density.
let seed=1219
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const patches=new Map(),batches=new Map(),patchSize=20,fadeEnd=55
const cell=v=>Math.floor(v/patchSize),key=(i,j)=>i*1024+j
export function plant(x,y,z,h,c){
 // Seat roots on the rendered triangle plane and taper into exposed rock.
 // The random stream used by vehicle obstacles is untouched by this filter.
 const dx=sampleLand(x+.24,z)-sampleLand(x-.24,z)
 const dz=sampleLand(x,z+.24)-sampleLand(x,z-.24)
 const slope=(dx*dx+dz*dz)/(.48*.48)
 if(slope>=.88)return
 const w=biomeAt(x,z)
 if(w[SNOW]+w[DUNES]>.35||w[CANYON]>.5&&(x*7.3+z*3.1)%1<.7)return
 y=sampleLand(x,z)
 if(y<-.5)return
 h*=.60*(1-smooth(slope,.31,.88))
 if(Math.abs(x)<7.3&&z> -3.4&&z<.4)h*=.22
 const id=key(cell(x),cell(z))
 if(!patches.has(id))patches.set(id,[])
 patches.get(id).push({x,y,z,h,c})
}
let active=[],lastX,lastZ
// Patches hang in the scene only while the car is close.
export const flowerPatches=()=>[...batches.values()]
export function localFlowers(p){
 const x=cell(p.x),z=cell(p.z)
 if(x===lastX&&z===lastZ)return
 lastX=x;lastZ=z
 const was=active;active=[]
 // Cover the complete shader fade for every point in the current cell.
 // A patch near a corner can reach a full cell closer than its centre.
 const reach=Math.ceil(fadeEnd/patchSize)
 for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++){
  const m=batches.get(key(x+i,z+j))
  if(m){if(!m.parent)scene.add(m);active.push(m)}
 }
 for(const m of was)if(!active.includes(m))m.removeFromParent()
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
   plant(a,0,b,h*(.45+.53*g)*(.79+.51*random()),c)
  }
 }
 const geo=spray(),mat=new T.MeshLambertMaterial({side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{clockTime:air.clockTime,moonlight:air.moonlight,focus,heads:{value:lowPlants}})
  s.vertexShader='uniform float clockTime;uniform vec3 focus;varying vec2 bud;flat varying vec2 head;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   bud=uv;
   // The colour of the patch decides the flower: daisy, buttercup or dandelion, poppy, aster or cornflower.
   vec3 tone=instanceColor/max(instanceColor.r,max(instanceColor.g,instanceColor.b));
   float odd=step(.5,fract(instanceMatrix[3].x*7.3+instanceMatrix[3].z*3.1));
   head=tone.b>tone.g*1.4?(odd>.5?vec2(0.,1.):vec2(2.,1.)):tone.g<.4?vec2(3.,0.):tone.b<.4?(odd>.5?vec2(1.,1.):vec2(0.,0.)):vec2(2.,0.);
   vec3 base=instanceMatrix[3].xyz;
   float fade=1.-smoothstep(34.,${fadeEnd}.,distance(base.xz,focus.xz));
   float swing=.105*sin(base.x*.55+base.z*.41-clockTime*1.91)+.043*sin(base.x*3.1-clockTime*3.2+base.z);
   vec3 transformed=(position+vec3(swing,.0,.057)*position.y*position.y)*fade;
  `)
  s.fragmentShader='uniform float moonlight;uniform sampler2D heads;varying vec2 bud;flat varying vec2 head;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   if(bud.x<0.)diffuseColor.rgb=vec3(.062,.092,.024)*(.8+.4*fract(head.x*.37+vColor.r*9.));
   else{
    vec2 at=vec2(.5+(head.x+bud.x)*.125,1.-(head.y+1.-bud.y)*.25);
    vec4 flower=texture2D(heads,at,-.7);
    if(flower.a<.42)discard;
    diffuseColor.rgb=flower.rgb*(.75+.3*fract(vColor.g*13.));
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
 for(const [id,plants] of patches){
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
  m.matrixAutoUpdate=false
  batches.set(id,m)
 }
 patches.clear()
}
