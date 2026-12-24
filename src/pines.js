import {pineDetail} from './detail.js'
import * as T from 'three'
import {sin,cos} from './land.js'
import {mesh,scene} from './art.js'
import {air} from './sky.js'
import {needles,coverGLSL} from './foliage.js'
import {crisp} from './temporal.js'

// A conifer is a spiral of photographed boughs. Each one is folded along its stem, so its sides hang like a roof,
// sags under its own weight and lifts at the tip. The young ones at the top reach for the sky.
const trees=[]
export function pine(x,y,z,s){trees.push({x,y,z,s})}
export function growPines(sample,sparse=false,snow=0){
 const bins=new Map()
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:.34,alphaToCoverage:true,map:needles})
 mat.onBeforeCompile=s=>{
  s.uniforms.clockTime=air.clockTime;s.uniforms.snowLoad={value:snow}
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
  s.fragmentShader='uniform vec3 solar;uniform float moonlight,snowLoad;\n'+coverGLSL+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   diffuseColor.a=leafCover(diffuseColor.a,vMapUv*512.);
   vec3 face=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
   float open=dot(face,normalize(vViewPosition)),load=0.;
   // Snow lies in pillows where the needles are dense enough to carry it.
   if(snowLoad>0.){
    float mass=textureLod(map,vMapUv,2.6).a+.20*sin(vMapUv.x*31.+vColor.g*60.+3.*vMapUv.y)*sin(vMapUv.y*27.+vColor.r*90.);
    load=snowLoad*smoothstep(.26,.62,mass);
    diffuseColor.a=max(diffuseColor.a,.9*smoothstep(.60,.78,mass));
   }
   // Seen edge-on a flat bough would be a bright streak. It gives way to its neighbours instead.
   diffuseColor.a*=smoothstep(.04,.26,abs(open));
  `).replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   if(!gl_FrontFacing)normal=-normal;
   diffuseColor.rgb=leafTone(diffuseColor.rgb)*2.6;
   if(snowLoad>0.){
    float top=smoothstep(-.12,.30,dot(face*sign(open),mat3(viewMatrix)*vec3(0.,1.,0.)));
    load*=top;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.74,.82)*(.70+.75*min(.4,diffuseColor.g*2.)),load);
    normal=normalize(mix(normal,mat3(viewMatrix)*vec3(0.,1.,0.),load*.5));
   }
  `).replace('#include <opaque_fragment>',`
   float transmission=pow(max(0.,dot(normalize(vViewPosition),-mat3(viewMatrix)*solar)),4.);
   outgoingLight+=diffuseColor.rgb*vec3(.87,.86,.46)*(.11+.28*transmission)*(1.-moonlight)*(1.-load);
   #include <opaque_fragment>
  `)
  crisp(s)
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
   const count=sparse?34:84
   const baseTone=new T.Color(snow?0x2c4030:0x34502f),tipTone=new T.Color(snow?0x5d7050:0x8c9f5e),col=new T.Color()
   for(let i=0;i<count;i++){
    // Any whole share of the spiral covers the tree evenly, so the distant tree keeps the same outline.
    const u=(i+.5)/count,t=u**1.12,a=i*2.39996+x*8+z*14,w1=sin(a*8.6),w2=sin(a*4.21+1.3),w3=sin(a*2.7+4.1)
    const length=s*(1.98*(1-t)**.86+.20)*(.94+.17*w1)*(sparse?1.12:1)
    const dx=cos(a),dz=sin(a),half=length*(sparse?.56:.47)
    const level=y+h*(.150+.825*t+.014*w2),rise=-.30+.80*t+7.8*Math.max(0,t-.90)+.13*w3
    const rows=sparse||t>.5?2:3,fold=.70+.26*w2-.25*t,roll=.30*w3,base=points.length/3
    col.copy(baseTone).lerp(tipTone,.16+t*.34+.12*w1)
    for(let r=0;r<rows;r++)for(let side=-1;side<2;side++){
     const k=r/(rows-1),out=k*length,v=side*half,down=Math.abs(v)*sin(fold)*(.35+.65*k)
     points.push(x+dx*out-dz*v*cos(fold),level+rise*out+.24*(1-t)*length*k*k-down+v*sin(roll),z+dz*out+dx*v*cos(fold))
     const nx=dx*.50-dz*side*.42,nz=dz*.50+dx*side*.42,l=Math.hypot(nx,.72,nz)
     normals.push(nx/l,.72/l,nz/l)
     coords.push((side+1)*.5,k)
     // Little light reaches the trunk.
     const brightness=(.30+1.25*k)*(.86+.14*t)*(side?1:.92)
     colors.push(col.r*brightness,col.g*brightness,col.b*brightness)
    }
    for(let r=0;r<rows-1;r++)for(let c=0;c<2;c++){const n=base+r*3+c;indices.push(n,n+3,n+1,n+1,n+3,n+4)}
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
