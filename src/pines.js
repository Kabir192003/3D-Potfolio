import {pineDetail} from './detail.js'
import * as T from 'three'
import {sin,cos} from './land.js'
import {mesh,scene} from './art.js'
import {air} from './sky.js'

// Split the canopy into overlapping fans, with a different spiral, skirt
// height and droop per tree. A shared cutout texture breaks up the silhouette.
function spray(){
 const size=256,pixels=new Uint8Array(size*size*4)
 let seed=82915
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function line(x,y,u,v,r,brightness){
  const n=Math.ceil(Math.hypot(u-x,v-y))
  for(let i=0;i<n;i++){
   const k=i/n,px=Math.round(x+(u-x)*k),py=Math.round(y+(v-y)*k)
   for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){
    if(px+a<0||py+b<0||px+a>=size||py+b>=size)continue
    const j=4*((py+b)*size+px+a)
    pixels[j]=pixels[j+1]=pixels[j+2]=brightness
    pixels[j+3]=255
   }
  }
 }
 line(128,0,128,247,2,68)
 for(let s of [-1,1])for(let i=0;i<32;i++){
  const y=4+i*7.4,x=128+s*(116-y*.44)*(.61+.42*rnd()),top=y+18+(.27+rnd()*.36)*Math.abs(x-128)
  line(128,y,x,top,1,108)
  for(let j=0;j<20;j++){
   const k=j/20,u=128+(x-128)*k,v=y+(top-y)*k
   line(u,v,u+s*(rnd()-.55)*26,v+8+15*rnd(),rnd()>.64?1:0,100+155*rnd())
  }
 }
 const tex=new T.DataTexture(pixels,size,size)
 tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

const trees=[]
export function pine(x,y,z,s){trees.push({x,y,z,s})}
export function growPines(sample,sparse=false){
 const bins=new Map()
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:.225,map:spray()})
 mat.onBeforeCompile=s=>{
  s.uniforms.clockTime=air.clockTime
  s.vertexShader='uniform float clockTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   transformed.x+=.052*uv.y*sin(clockTime*1.48+position.x*.83+position.z);
  `)
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   if(!gl_FrontFacing)normal=-normal;
  `)
 }
 for(const tree of sample?[sample]:trees){
  const key=Math.floor(tree.x/17)+','+Math.floor(tree.z/17)
  if(!bins.has(key))bins.set(key,[])
  bins.get(key).push(tree)
 }
 for(const bin of bins.values()){
  const points=[],colors=[],normals=[],coords=[],indices=[]
  for(const {x,y,z,s} of bin){
   const h=s*(5.3+.64*sin(x*5+z*13))
   const count=sparse?36:81
   for(let i=0;i<count;i++){
    const t=i/count,a=i*2.39996+x*8+z*14
    const length=s*(1.63-1.42*t)*(.95+.22*sin(a*8.6))
    const dx=cos(a),dz=sin(a),width=length*(sparse?.994:.81)
    const base=points.length/3,level=y+h*(.246+.739*t)
    const col=new T.Color(0x214837).lerp(new T.Color(0x88aa64),t*.72+.11*sin(a))
    for(let j=0;j<6;j++){
     const side=j%2?1:-1,k=Math.floor(j/2)*.5
     const u=k*length,v=side*width*(1.1-.42*k)
     const py=level+(.36*t-.39+.22*cos(a*3.46))*u+.095*s*k*k*k-Math.abs(v)*(.34+.23*sin(a))+.19*s*side*k*sin(a*7.)
     points.push(x+dx*u-dz*v,py,z+dz*u+dx*v)
     normals.push(dx*.58,.815,dz*.58)
     coords.push((side+1)*.5,k)
     colors.push(...col.clone().multiplyScalar(.52+k*.92))
    }
    for(let j=0;j<4;j+=2){
     const n=base+j
     indices.push(n,n+2,n+1,n+1,n+2,n+3)
    }
   }
  }
  const geo=new T.BufferGeometry()
  for(const [name,data,size] of [['position',points,3],['normal',normals,3],['color',colors,3],['uv',coords,2]])
   geo.setAttribute(name,new T.Float32BufferAttribute(data,size))
  geo.setIndex(indices)
  if(sample)return {geometry:geo,material:mat}
  const m=mesh(scene,geo,mat)
  pineDetail(m)
  m.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:mat.map,alphaTest:.225,side:T.DoubleSide})
 }
}
