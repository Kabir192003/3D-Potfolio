// Soft clouds of dust and tyre smoke: lit, camera-facing puffs that swell and thin out.
import {overlay} from './overlay.js'
import * as T from 'three'
import {scene} from './art.js'
const MAX=340
const {min,max,exp,random}=Math
function puffTexture(){
 const n=128,c=document.createElement('canvas');c.width=c.height=n
 const q=c.getContext('2d')
 // Several overlapping soft balls give an uneven outline instead of a perfect disc.
 for(let i=0;i<26;i++){
  const a=i*2.4,r=(i?.5+.5*((i*37)%11)/11:0)*n*.23,x=n/2+r*Math.cos(a),y=n/2+r*Math.sin(a),s=n*(.13+.12*((i*53)%7)/7)
  const g=q.createRadialGradient(x,y,0,x,y,s);g.addColorStop(0,'rgba(255,255,255,.2)');g.addColorStop(1,'rgba(255,255,255,0)')
  q.fillStyle=g;q.fillRect(0,0,n,n)
 }
 return new T.CanvasTexture(c)
}
export class Haze{
 constructor(){
  const g=new T.PlaneGeometry(1,1),up=g.attributes.normal
  for(let i=0;i<4;i++)up.setXYZ(i,0,1,0)
  this.fade=new T.InstancedBufferAttribute(new Float32Array(MAX),1).setUsage(T.DynamicDrawUsage);g.setAttribute('fade',this.fade)
  const material=new T.MeshLambertMaterial({map:puffTexture(),transparent:true,depthWrite:false,side:T.DoubleSide})
  overlay(material)
  material.onBeforeCompile=s=>{
   s.vertexShader='attribute float fade;varying float vFade;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFade=fade;')
    // Every puff is lit from above, whichever way it faces.
    .replace('#include <defaultnormal_vertex>','vec3 transformedNormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);')
   s.fragmentShader='varying float vFade;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.a*=vFade;')
    .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
  }
  this.mesh=new T.InstancedMesh(g,material,MAX);this.mesh.frustumCulled=false;this.mesh.count=0;this.mesh.renderOrder=4
  this.mesh.castShadow=this.mesh.receiveShadow=false;this.mesh.userData.unfaded=true
  this.mesh.setColorAt(0,new T.Color(1,1,1));scene.add(this.mesh);this.list=[]
 }
 // size: metres when new. grow: metres per second. rise: speed upwards.
 add(x,y,z,{color,size=.5,grow=1.6,rise=.5,life=1.4,density=.3,vx=0,vz=0}){
  if(this.list.length>=MAX)this.list.shift()
  this.list.push({x,y,z,vx:vx+(random()-.5)*.9,vz:vz+(random()-.5)*.9,vy:rise*(.6+.8*random()),size:size*(.8+.4*random()),grow,life,age:0,density,spin:random()*6.28,turn:(random()-.5)*.9,color:new T.Color(color).multiplyScalar(.92+.16*random())})
 }
 clear(){this.list.length=0;this.mesh.count=0}
 update(dt,camera){
  const eye=camera.position;let n=0
  this.list=this.list.filter(p=>(p.age+=dt)<p.life)
  for(const p of this.list){
   const slow=exp(-1.7*dt);p.vx*=slow;p.vz*=slow;p.vy*=exp(-.9*dt)
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.size+=p.grow*dt;p.grow*=exp(-.8*dt)
   const u=p.age/p.life,near=Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z)
   // Thin out close to the camera so a cloud never blanks the picture.
   const fade=p.density*min(1,u*9)*(1-u)**1.5*max(0,min(1,(near-1.6)/5))
   if(fade<.004)continue
   turn.setFromAxisAngle(axis,p.spin+p.turn*p.age);face.copy(camera.quaternion).multiply(turn)
   this.mesh.setMatrixAt(n,frame.compose(spot.set(p.x,p.y+p.size*.32,p.z),face,size.setScalar(p.size)))
   this.mesh.setColorAt(n,p.color);this.fade.array[n++]=fade
  }
  this.mesh.count=n;this.mesh.visible=n>0
  if(n){this.fade.needsUpdate=true;this.mesh.instanceMatrix.needsUpdate=true;this.mesh.instanceColor.needsUpdate=true}
 }
}
const frame=new T.Matrix4(),spot=new T.Vector3(),size=new T.Vector3(),face=new T.Quaternion(),turn=new T.Quaternion(),axis=new T.Vector3(0,0,1)
// Dust colour and thickness of each kind of ground.
export const dusty={dirt:[0xbd9468,.3],gravel:[0xb3a28b,.3],clay:[0xc0693f,.3],sand:[0xe2c794,.36],ash:[0x77706b,.36],snow:[0xf4f8ff,.4],scrub:[0xb79b6d,.2],rocks:[0xa89c8b,.2],grass:[0xa99a69,.09]}
