// Which pieces of each model are its indicators, reversing lamps and headlamp projectors; the other front lamps
// are for the day. The makers did not mark them, so they are
// found by the box round them on the right-hand side: [finish, x from, to, y from, to, z from, to] in metres.
// A pair at the end makes it a sweeping indicator: it fills from the first distance from the middle to the second.
import * as T from 'three'
export const units={
 fortuner:{beam:[['chrome',1.94,1.98,.215,.29,.68,.765]],reverse:[['chrome',-2.21,-2.08,.305,.365,.70,.83]],turn:[['chrome',-2.33,-2.19,.398,.434,.44,.70,[.45,.86]],['chrome',-2.24,-1.9,.40,.434,.70,.87,[.45,.86]],['lens',2.02,2.28,-.245,-.195,.51,.81]]},
 everest:{beam:[['chrome',1.88,2.02,.14,.332,.665,.80]],reverse:[['chrome',-2.47,-2.38,.30,.37,.50,.67]],turn:[['chrome',-2.42,-2.30,.28,.37,.69,.745],['chrome',1.94,2.20,.09,.155,.58,.785]]},
 ranger:{beam:[['chrome',2.08,2.20,.112,.312,.648,.777]],reverse:[['chrome',-2.78,-2.73,.19,.285,.72,.77]],turn:[['chrome',-2.78,-2.69,.29,.37,.72,.80],['chrome',2.19,2.37,.065,.13,.57,.765]]},
 hilux:{beam:[['lamp',2.11,2.14,.22,.30,.65,.74]],reverse:[['chrome',-2.72,-2.66,.285,.37,.70,.80]],turn:[['chrome',-2.72,-2.62,.09,.20,.70,.81],['chrome',1.82,2.09,.21,.325,.765,.81]]},
 g63:{beam:[['lamp',2.03,2.08,.10,.167,.58,.65]],reverse:[['taillens',-2.22,-2.17,-.045,-.011,.585,.68]],turn:[['taillens',-2.22,-2.17,-.045,-.011,.69,.785]]},
 hondae:{beam:[['lens',1.76,1.795,-.12,-.056,.52,.61]],reverse:[['chrome',-1.78,-1.75,-.016,.020,.515,.615]],turn:[['chrome',-1.78,-1.75,.023,.06,.515,.615],['lamp',1.5,2,-.2,.1,.4,.7]]},
 mclaren:{beam:[['lamp',1.68,1.85,-.235,-.15,.64,.87]],reverse:[['taillens',-2.19,-2.06,-.455,-.425,.38,.59]],turn:[['red',-1.93,-1.72,-.094,-.039,.61,.80],['lamp',1.84,2.15,-.326,-.27,.60,.86]]},
 gls:{beam:[['lamp',2.07,2.12,.075,.165,.72,.81],['lamp',2.15,2.28,.075,.135,.62,.722]],reverse:[['chrome',-2.60,-2.51,.30,.356,.455,.65]],turn:[['chrome',-2.52,-2.35,.30,.353,.715,.812],['lamp',1.98,2.32,.16,.205,.56,.79]]},
 s65:{beam:[['lamp',2.11,2.16,-.15,-.055,.66,.757],['lamp',2,2.11,-.12,-.03,.773,.825]],reverse:[['chrome',-2.66,-2.50,-.08,-.03,.55,.79]],turn:[['red',-2.55,-2.28,.10,.146,.69,.81],['lamp',2,2.11,-.12,-.03,.773,.825]]}
}
const v=new T.Vector3(),lo=new T.Vector3(),hi=new T.Vector3(),mid=new T.Vector3()
const piece=(geo,ix)=>{const g=new T.BufferGeometry();g.attributes=geo.attributes;g.setIndex(ix);g.boundingSphere=geo.boundingSphere;g.boundingBox=geo.boundingBox;return g}
// The triangles that reach into a box on one side of the car, or null. The material cuts them off at its edge.
export function reaching(geo,[,x0,x1,y0,y1,z0,z1],side){
 const p=geo.attributes.position,ix=geo.index.array,out=[]
 for(let i=0;i<ix.length;i+=3){
  lo.setScalar(9);hi.setScalar(-9);for(let k=0;k<3;k++){v.fromBufferAttribute(p,ix[i+k]);v.z*=side;lo.min(v);hi.max(v)}
  if(lo.x<x1&&hi.x>x0&&lo.y<y1&&hi.y>y0&&lo.z<z1&&hi.z>z0)out.push(ix[i],ix[i+1],ix[i+2])
 }
 return out.length?piece(geo,out):null
}
// Parts a mesh in two: what lies in any of the boxes, and the rest. For cars that are drawn as one piece.
export function parted(geo,boxes,slack=.02){
 const p=geo.attributes.position,ix=geo.index.array,inside=[],rest=[]
 for(let i=0;i<ix.length;i+=3){
  mid.set(0,0,0);for(let k=0;k<3;k++)mid.add(v.fromBufferAttribute(p,ix[i+k]));mid.divideScalar(3)
  const z=Math.abs(mid.z);(boxes.some(([,x0,x1,y0,y1,z0,z1])=>mid.x>x0-slack&&mid.x<x1+slack&&mid.y>y0-.008&&mid.y<y1+.008&&z>z0-.01&&z<z1+.01)?inside:rest).push(ix[i],ix[i+1],ix[i+2])
 }
 return [inside.length?piece(geo,inside):null,rest.length?piece(geo,rest):null]
}
// A lamp that is on: the model's own reflector, bright where it faces you, and nothing outside the box.
export function lit(colour,[,x0,x1,y0,y1,z0,z1,sweep]){
 const mat=new T.ShaderMaterial({uniforms:{colour:{value:colour},run:{value:9},lo:{value:new T.Vector3(x0,y0,z0)},hi:{value:new T.Vector3(x1,y1,z1)}},side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  vertexShader:'varying vec3 at,n,eye;void main(){at=vec3(position.xy,abs(position.z));n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;gl_Position=projectionMatrix*p;}',
  fragmentShader:`uniform vec3 colour,lo,hi;uniform float run;varying vec3 at,n,eye;
   void main(){if(any(lessThan(at,lo))||any(greaterThan(at,hi))||at.z>run)discard;float f=abs(dot(normalize(n),normalize(eye)));gl_FragColor=vec4(colour*(.45+.75*f*f),1.);}`})
 if(sweep)mat.userData.sweep=k=>{mat.uniforms.run.value=sweep[0]+(sweep[1]-sweep[0])*Math.min(1,k)}
 return mat
}
