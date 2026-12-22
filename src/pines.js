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
 for(let s of [-1,1])for(let i=0;i<12;i++){
  const y=7+i*19+rnd()*10,x=128+s*(97-y*.29)*(.41+.58*rnd()),top=y+11+(.21+rnd()*.34)*Math.abs(x-128)
  line(128,y,x,top,1,108)
  for(let j=0;j<31;j++){
   const k=j/31,u=128+(x-128)*k,v=y+(top-y)*k
   line(u,v,u+s*(rnd()-.32)*27,v+(j%2?1:-1)*(2+10*rnd()),rnd()>.67?1:0,72+82*rnd()+96*k)
  }
 }
 const tex=new T.DataTexture(pixels,size,size)
 tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

const trees=[]
const needles=spray()
export function pine(x,y,z,s){trees.push({x,y,z,s})}
export function growPines(sample,sparse=false){
 const bins=new Map()
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:.34,alphaToCoverage:true,map:needles})
 mat.onBeforeCompile=s=>{
  s.uniforms.clockTime=air.clockTime
  s.uniforms.solar=air.solar;s.uniforms.moonlight=air.moonlight
  s.vertexShader='uniform float clockTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec3 anchor=position;
   #ifdef USE_INSTANCING
    anchor=(instanceMatrix*vec4(position,1.)).xyz;
   #endif
   transformed.x+=.059*uv.y*sin(clockTime*1.48+anchor.x*.83+anchor.z);
   transformed.y+=.038*uv.y*sin(clockTime*1.73+anchor.x*.47-anchor.z*.37);
  `)
  s.fragmentShader='uniform vec3 solar;uniform float moonlight;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   if(!gl_FrontFacing)normal=-normal;
   diffuseColor.rgb/=max(.52,diffuseColor.a);
  `).replace('#include <opaque_fragment>',`
   float transmission=pow(max(0.,dot(normalize(vViewPosition),-mat3(viewMatrix)*solar)),4.);
   outgoingLight+=diffuseColor.rgb*vec3(.87,.86,.46)*(.11+.28*transmission)*(1.-moonlight);
   #include <opaque_fragment>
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
   const h=s*(sample?7.53:6.16+.84*sin(x*5+z*13))
   const count=sparse?36:85
   const baseTone=new T.Color(0x28503d),tipTone=new T.Color(0x95ab6b),col=new T.Color()
   for(let i=0;i<count;i++){
    const t=i/count,a=i*2.39996+x*8+z*14
    const length=s*(1.93-1.66*t*t)*(.92+.23*sin(a*8.6))
    const dx=cos(a),dz=sin(a),width=length*(sparse?.86:.68)
    const base=points.length/3,level=y+h*(.285+.702*t+.012*sin(a*4.21))
    const roll=.82*sin(1.034*a+1.4),cant=.44*t-.39+.207*cos(a*3.46)
    col.copy(baseTone).lerp(tipTone,t*.68+.105*sin(a))
    for(let j=0;j<6;j++){
     const side=j%2?1:-1,k=Math.floor(j/2)*.5
     const u=k*length,v=side*width*(k===0?.51:k===.5?1:.86)
     const py=level+cant*u+.12*s*k*k*k+v*sin(roll)
     points.push(x+dx*u-dz*v*cos(roll),py,z+dz*u+dx*v*cos(roll))
     normals.push(dx*.59-dz*side*.17,.76+.14*side*roll,dz*.59+dx*side*.17)
     coords.push((side+1)*.5,k)
     const brightness=.54+k*1.18
     colors.push(col.r*brightness,col.g*brightness,col.b*brightness)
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
  m.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:mat.map,alphaTest:mat.alphaTest,side:T.DoubleSide})
 }
}
