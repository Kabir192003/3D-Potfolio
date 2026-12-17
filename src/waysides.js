import * as T from 'three'
import {roads,districts,outside,region} from './mainland.js'
import {group,batch,box,cyl,mesh,rock,scene,beam,animations,ink,cream,wood,teal,compact} from './art.js'
import {V,PI,WATER,cos,sin,abs,distance,height,shore,solid,rand,pick} from './land.js'
import {air} from './sky.js'
import {finish} from './materials.js'
import {plant} from './wildflowers.js'

const boatMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.7,side:T.DoubleSide})
const red=0xb33629,oak=0x875132,ochre=0xffac2d
function plank(...args){return finish(box(...args),1)}
function provisions(g){
 for(let side of [-1,1]){
  plank(g,oak,side*1.72,1.14,0,.148,2.52,.146)
  plank(g,oak,side*1.72,.44,.69,.14,1.24,.15)
 }
 for(let j=0;j<11;j++){
  const c=j%2?cream:red,x=(j-5)*.352
  box(g,c,x,2.38,.21,.353,.078,2.21).rotation.x=.17
  box(g,c,x,2.03,1.29,.35,.37,.075)
 }
 for(let k=0;k<6;k++)plank(g,k%2?wood:oak,0,.14+k*.136,.71,3.54,.126,.094)
 for(let k=0;k<4;k++){
  const x=(k-1.5)*.81
  plank(g,wood,x,.94,.33,.79,.221,.92)
  const c=[0xb83c21,0x82a523,ochre,0xf5c361][k]
  for(let n=0;n<8;n++)rock(g,c,x+.155*(n%4-1.5),1.08+rand(0,.15),.17+.28*(n%2),.136)
 }
}
function shelter(g){
 for(let i=0;i<8;i++){
  const a=i/7*PI*2
  rock(g,0x79645a,.72*cos(a),.154,.72*sin(a),.246,.214,.239)
 }
 for(let s of [-1,1]){
  const tent=group(g,2.49,.86,-1)
  box(tent,0xc1894e,s*.64,0,0,.083,2.18,2.81).rotation.z=s*.62
  beam(g,oak,V(2.49,1.78,.44),V(2.49+s*1.46,0,.44),.068)
  for(const z of [-1.34,1.34])plank(g,oak,-1.84,.249,z,.159,.59,.17)
 }
 plank(g,wood,-1.84,.545,0,.67,.127,2.99)
}
function picnic(g){
 for(const i of [-1,1]){
  for(const j of [-1,1])plank(g,oak,i*1.01,.44,j*.45,.174,1.22,.169).rotation.x=j*.48
  plank(g,wood,i*1.01,.39,0,.148,.154,2.26)
  plank(g,wood,0,.52,i*.927,2.79,.139,.44)
 }
 for(let j=-2;j<=2;j++)plank(g,wood,0,1.01,j*.241,2.78,.124,.23)
 cyl(g,red,.44,1.283,.11,.13,.43)
 for(const x of [-.65,-.13])cyl(g,cream,x,1.19,.04,.109,.21)
 for(const s of [-1,1]){
  plank(g,oak,s*1.86,1.39,-1.48,.14,3.31,.15)
  plank(g,wood,s*1.86,2.88,-.27,.152,.19,3.29)
 }
 for(let i=0;i<12;i++)plank(g,wood,(i-5.5)*.384,3.09,-.25,.25,.167,3.36)
}
function woodpile(g){
 for(let row=0;row<3;row++)for(let n=0;n<5-row;n++){
  const x=(n-2+row*.5)*.61,y=.24+row*.532
  finish(cyl(g,oak,x,y,0,.31,2.71,10),4).rotation.x=PI/2
  for(const i of [-1,1])cyl(g,0xc29969,x,y,1.36*i,.257,.016,10).rotation.x=PI/2
 }
 for(const i of [-1,1])plank(g,ink,1.54*i,.56,.47,.13,1.71,.135)
}
function cutter(x,z,k){
 const g=new T.Group()
 for(let j=0;j<4;j++){
  const hull=cyl(g,[ink,k%2?red:teal,cream,oak][j],0,.037+.153*j,0,1.91+j*.12,.164,14,2.03+j*.12)
  hull.scale.z=.397
 }
 cyl(g,oak,0,3.1,0,.061,5.29,8,.029)
 beam(g,oak,V(-.05,1,0),V(-2.01,1,0),.052)
 for(const s of [-1,1]){
  const vertices=[],ix=[]
  for(let j=0;j<=12;j++){
   const h=j/12
   for(let i=0;i<=6;i++){
    const u=i/6,r=.083+1.84*(1-h)*u
    vertices.push(s*r,.99+h*(s===1?3.62:4.62),.44*sin(u*PI)*(1-h))
    if(i<6&&j<12){const n=j*7+i;ix.push(n,n+1,n+7,n+7,n+1,n+8)}
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(ix);geo.computeVertexNormals()
  mesh(g,geo,new T.MeshLambertMaterial({color:s===1?(k%3?ochre:red):cream,side:T.DoubleSide}))
 }
 compact(g)
 for(const m of g.children)m.material=boatMaterial
 g.position.set(x,WATER,z)
 scene.add(g)
 animations.push(t=>{
  g.position.y=WATER+.057*cos(t*1.9+k)
  g.rotation.set(.053*sin(t*1.71+k),k+.067*cos(t*.81),.043*cos(t*1.72+x))
 })
}

export function waysides(clear,reserve,stats,full){
 stats.rests=stats.boats=0
 for(const [k,path] of roads.entries()){
  if(full&&[0,2,5,6,7,10,15,18,23].includes(k))gulls(path[Math.floor(path.length*.64)],k)
  for(let j=17;j<path.length-1;j+=27){
   const p=path[j],next=path[j+1]
   if(!outside(p.x,p.z))continue
   const district=region(p.x,p.z)
   if(!district)continue
   const id=district.id,t=Math.atan2(p.z-next.z,next.x-p.x)
   for(const side of [1,-1]){
    const a=side===1?t:t+PI
    const x=p.x-8.6*sin(a),z=p.z-8.6*cos(a)
    if(!outside(x,z)||!clear(x,z)||distance(x,z)<6.31||shore(x,z)<4)continue
    const y=height(x,z)
    if(abs(y-height(x+sin(a)*2,z+cos(a)*2))>.86)continue
    const g=group(batch,x,y,z)
    g.rotation.y=a
    const kind=(k+j)%4
    ;[provisions,picnic,woodpile,shelter][kind](g)
    solid(x,y-.22,z,3.41,kind===0?2.54:1.39,2.26,a)
    reserve(x,z,4.7);stats.rests++
    if(full)for(let f=0;f<126;f++){
     const x0=x+rand(-9,9),z0=z+rand(-8,8)
     if(distance(x0,z0)<4.4||shore(x0,z0)<1.17||!clear(x0,z0))continue
     const c=[0xff943e,0xffcb24,0xb496fc,0xffb6c3,0xe9f0ff,0xfb5e31,0xecdfba,0xffcf53][id]
     plant(x0,height(x0,z0),z0,rand(.57,1.04),f%4?c:cream)
     stats.flowers++
    }
    break
   }
  }
 }
 for(const land of districts){
  const {x,z,id}=land
  let count=0
  for(let k=0;k<96;k++){
   const a=k*2.399963
   const u=x+cos(a)*(204),v=z+sin(a)*(162)
   if(!outside(u,v)||height(u,v)>-1.39||distance(u,v)<11)continue
   if(++count%5===1){
    cutter(u,v,id+k);stats.boats++
   }else{
    for(let i=0;i<4;i++){
     const r=rand(.43,2.65)
     rock(batch,pick([0x6a645f,0x827667,0x574f53]),u+rand(-3,3),WATER-.33,v+rand(-3,3),r*1.14,r*.89,r)
    }
   }
  }
 }
}

// One small flock at each crossing. The flexible outer feathers lead into
// a glide, then the wrists fold and the wing sweeps back for the upstroke.
function gulls(p,seed){
 const positions=[],colors=[],flight=[],geometry=new T.BufferGeometry()
 for(let n=0;n<6;n++){
  function vertex(x,y,z,c){
   positions.push(x,y,z)
   colors.push(...new T.Color(c))
   flight.push(n,seed)
  }
  for(const s of [-1,1]){
   const wing=[[.04,0,-.076,.13],[.38,.14,-.12,.109],[.62,.054,.03,.19],[.94,-.039,.26,.26]]
   for(let j=0;j<3;j++){
    const c=j===2?ink:j===1?0xa9b8c5:cream
    for(const i of [0,2,1,1,2,3]){
     const v=wing[j+(i>>1)]
     vertex(v[0]*s,v[1],v[2+i%2],c)
    }
   }
   for(const [x,y,z] of [[0,.078,-.27],[.101,-.032,0],[.12,.011,.384],[0,.078,-.27],[0,-.08,.14],[.101,-.032,0]])vertex(x*s,y,z,cream)
  }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('flight',new T.Float32BufferAttribute(flight,2))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.boundingSphere=new T.Sphere(V(),53)
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
 mat.onBeforeCompile=s=>{
  s.uniforms.clockTime=air.clockTime
  s.uniforms.moonlight=air.moonlight
  s.vertexShader='attribute vec2 flight;uniform float clockTime,moonlight;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;
   float t=clockTime,n=flight.x,a=.163*t+.19*n+flight.y;
   float w=abs(position.x),beat=9.*t+n*17.;
   float flap=smoothstep(.0,.59,sin(t*.92-n*.61));
   float hinge=flap*.67*sin(beat-.87*w)+.16*sin(t+n);
   float roll=.18+.13*cos(a*3.);
   transformed.y+=hinge*w+position.x*roll;
   transformed.z+=flap*w*w*.15*cos(beat);
   transformed.x*=1.-.39*hinge*hinge;
   transformed.xz=mat2(-cos(a),-sin(a),sin(a),-cos(a))*transformed.xz;
   transformed+=vec3(cos(a)*(33.+n),10.+n*.88+1.6*sin(a*3.+n),sin(a)*(33.+n));
   vColor.rgb*=1.24-.97*moonlight;
  `)
 }
 const flock=mesh(scene,geometry,mat,p.x,0,p.z)
 flock.castShadow=false
 animations.push(()=>flock.visible=air.moonlight.value<.86)
}
