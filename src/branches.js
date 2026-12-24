import * as T from 'three'
import {V,cos,sin,TAU} from './land.js'
import {finish} from './materials.js'
import {batch,mesh} from './art.js'
import {BROWN,PINE} from './bark.js'

// The bole, buttress roots and forks share a single geometry. The original
// trunk centre, scale and branch endpoints still come from the world builder.
// Derive curvature from position so these details consume no world randomness.
export class Branches {
 constructor(x,y,z,s,phase=0){
  this.points=[]
  this.indices=[]
  this.origin=V(x,y,z)
  this.scale=s
  this.phase=x*17.84+z*5.61+phase
  const p=this.phase
  this.split=V(.093*sin(p),1.43,.094*cos(p)).multiplyScalar(s)
  this.stem([V(0,-.29*s,0),V(.014*s,.26*s,0),this.split,V(.05*s,2.12*s,.06*s)],[.286,.177,.146,.093],9)
  for(let i=0;i<5;i++){
   const a=p+i*2.39996,u=cos(a),v=sin(a)
   const tip=.59+.19*sin(p*3.+i)
   this.stem([V(.047*u,.348,.047*v),V(.244*u,.046,.244*v),V(tip*u,-.091,tip*v)].map(q=>q.multiplyScalar(s)),[.097,.084,.013],4)
  }
 }
 stem(line,radii,n){
  const first=this.points.length/3,aux=V(1,0,0)
  let right
  for(let i=0;i<line.length;i++){
   const axis=line[Math.min(i+1,line.length-1)].clone().sub(line[Math.max(i-1,0)]).normalize()
   if(!right)right=Math.abs(axis.x)>.92?V(0,0,1):aux.clone()
   const front=V().crossVectors(axis,right).normalize()
   right.crossVectors(front,axis).normalize()
   for(let j=0;j<n;j++){
    const a=TAU*j/n,r=this.scale*radii[i]*(1+.107*sin(a*3+this.phase))
    const point=line[i].clone().addScaledVector(right,cos(a)*r).addScaledVector(front,sin(a)*r)
    this.points.push(...point)
    if(i===0)continue
    const a0=first+i*n+j,b0=first+i*n+(j+1)%n
    this.indices.push(a0-n,b0-n,a0,a0,b0-n,b0)
   }
  }
 }
 fork(end,i){
  const p=end.clone().sub(this.origin),a=this.phase+2.4*i,s=this.scale
  // Stagger the forks vertically, with a second crook for the taller leaders.
  const start=this.split.clone().lerp(V(.05*s,2.12*s,.06*s),i*.155)
  const elbow=start.clone().lerp(p,.51).addScaledVector(V(sin(a),-.56,cos(a)),.25*s)
  const crook=start.clone().lerp(elbow,.51).addScaledVector(V(cos(a),.21,-sin(a)),.13*s)
  this.stem([start,crook,elbow,p],[.099,.088,.061,.018],5)
  for(let k=0;k<3;k++){
   const t=a+k*2.4
   const v=p.clone().addScaledVector(V(cos(t),sin(t*3.)*.45+.19,sin(t)),s*.78)
   const base=elbow.clone().lerp(p,.33*k)
   this.stem([base,v.clone().lerp(base,.56).addScaledVector(V(0,-1,0),s*.13),v],[.042,.024,.004],3)
  }
 }
 bake(parent=batch,type=BROWN,color=0x6b5b4b){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
  g.setIndex(this.indices)
  g.computeVertexNormals()
  finish(mesh(parent,g,color,...this.origin),type)
 }
}
// The straight bole of a conifer: it flares into the ground and tapers to a thin leader.
export function bole(parent,x,y,z,r,h,sides=9,color=0x66503f){
 const rings=sides>6?[[-.3,2.1],[.02,1.55],[.3,1.17],[1.1,1],[h*.45,.66],[h,.10]]:[[-.3,1.7],[.35,1.1],[h,.10]],points=[],ix=[]
 for(const [i,[up,wide]] of rings.entries())for(let j=0;j<sides;j++){
  const a=TAU*j/sides,k=r*wide*(1+(i<3?.16:.05)*sin(a*3+x+z+i*.4)*(i<2?1:.6))
  points.push(cos(a)*k,up,sin(a)*k)
  if(!i)continue
  const p=i*sides+j,q=i*sides+(j+1)%sides
  ix.push(p-sides,p,q-sides,p,q,q-sides)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(ix);g.computeVertexNormals()
 return finish(mesh(parent,g,color,x,y,z),PINE)
}
