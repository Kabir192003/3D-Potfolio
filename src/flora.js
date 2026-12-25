import * as T from 'three'
import {V,sin,cos,PI,TAU,abs} from './land.js'
import {finish} from './materials.js'
import {mesh,cyl,beam} from './art.js'
import {leafCloud,leafMaterial} from './nature.js'
import {Branches,bole} from './branches.js'
import {growPines} from './pines.js'
import {atlas,LEAF,lowPlants,coverGLSL} from './foliage.js'
import {BROWN,PINE,WHITE} from './bark.js'
import {air} from './sky.js'
import {growPalm} from './palms.js'
import {crisp} from './temporal.js'

// Plants of the nine landscapes. Kinds 0-10 are the original countryside set.
export const PALM=11,FANPALM=12,SAGUARO=13,AGAVE=14,ACACIA=15,MAPLE=16,BIRCH=17,SNOWPINE=18,GIANT=19,
 BANANA=20,FERN=21,REDROCK=22,DRYBUSH=23,CYPRESS=24,SNOWBUSH=25,SNOWROCK=26,LAVENDER=27,MARIGOLD=28,ROSE=29,SCREE=30,ZELKOVA=31,HEDGE=32,lastKind=32
const tall=new Set([0,1,2,3,4,5,PALM,FANPALM,SAGUARO,ACACIA,MAPLE,BIRCH,SNOWPINE,GIANT,CYPRESS,ZELKOVA])
export const isTree=kind=>tall.has(kind)
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)

// Four long leaves: a feathered palm frond, a fan, a torn banana leaf and a
// plain fleshy blade. R is relief, G the rib, B the light that shines through.
function fronds(dab,rng,kind){
 const {round,max,min}=Math
 function taper(x,y,a,length,width,tone,gain){
  const c=cos(a),s=sin(a)
  for(let i=0;i<length;i+=.7){
   const t=i/length,w=width*(1-t*t)*min(1,.35+t*5)
   for(let k=-w;k<=w;k+=.7)dab(x+c*i-s*k,y+s*i+c*k,tone+gain*t+(k<0?17:-15)+(abs(k)<.8?22:0),abs(k)<.8?120:0,60+175*t)
  }
 }
 if(kind===0){
  for(const s of [-1,1])for(let j=0;j<45;j++){
   const t=j/45,y=12+t*222
   const l=(26+92*sin(PI*min(1,.14+t*.86))**.7)*(.9+.2*rng())
   taper(128,y,PI/2-s*(1.12-.52*t+.09*(rng()-.5)),l,2.5+1.1*rng(),84+44*rng(),62)
  }
  for(let y=4;y<246;y++)for(let k=-3*(1-y/280);k<=3*(1-y/280);k++)dab(128+k,y,150,255,40)
 }else if(kind===1){
  for(let j=0;j<33;j++){
   const f=j/32*2-1,a=PI/2-f*1.92,l=(112-14*abs(f))*(.93+.1*rng())
   taper(128,112,a,l,4.4*(1-.25*abs(f)),88+48*rng(),52)
  }
  for(let y=4;y<116;y++)for(let k=-2;k<=2;k++)dab(128+k,y,120,255,20)
 }else if(kind===2){
  const cuts=Array.from({length:18},()=>[rng(),rng()<.5?-1:1,.3+.7*rng()])
  for(let y=5;y<250;y++){
   const t=y/250,w=62*sin(PI*min(1,.05+t*.96))**.62
   for(let x=-w;x<=w;x++){
    const u=abs(x)/max(1,w),v=t-u*.075
    if(cuts.some(([a,s,d])=>s*x>0&&u>1-d&&abs(v-a)<.0045+.007*(u-1+d)))continue
    dab(128+x,y,112+26*sin(v*290)+22*u+(x<0?14:-12),abs(x)<3?230:0,90+90*u)
   }
  }
 }else for(let y=4;y<251;y++){
  const t=y/251,w=45*min(1,.62+t*2)*(1-t)**.72
  for(let x=-w;x<=w;x++){const u=abs(x)/max(1,w);dab(128+x,y,128+34*(1-u)+(u>.88?55:0)+10*sin(x*.9),u>.93?170:0,34)}
 }
}
let sheet
const leafTexture=()=>sheet??={value:atlas(fronds)}
function frondMaterial(){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaToCoverage:true})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,{frondMap:leafTexture()})
  s.vertexShader='attribute vec3 leafAt;varying vec2 frondUV;uniform float clockTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;frondUV=leafAt.xy;
   vec3 anchor=position;
   #ifdef USE_INSTANCING
    anchor=(instanceMatrix*vec4(position,1.)).xyz;
   #endif
   float sway=leafAt.z*leafAt.z,gust=.6+.4*sin(clockTime*.47+anchor.x*.031+anchor.z*.027);
   transformed.x+=sway*gust*.17*sin(clockTime*1.32+anchor.z*.61+anchor.x*.23);
   transformed.y+=sway*gust*.10*sin(clockTime*2.07+anchor.x*.93);
   transformed.z+=sway*gust*.12*sin(clockTime*1.11+anchor.x*.57);`)
  s.fragmentShader='uniform sampler2D frondMap;uniform vec3 solar;uniform float moonlight;varying vec2 frondUV;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec4 leaf=texture2D(frondMap,frondUV);
    if(leaf.a<.22)discard;
    leaf.rgb/=max(.45,leaf.a);
    diffuseColor.a=clamp((leaf.a-.42)/max(fwidth(leaf.a),.0001)+.5,0.,1.);
    diffuseColor.rgb*=.18+1.42*leaf.r;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.27,.13),leaf.g*.42);`)
   .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n if(!gl_FrontFacing)normal=-normal;')
   .replace('#include <opaque_fragment>',`
    float through=pow(max(0.,dot(normalize(vViewPosition),-mat3(viewMatrix)*solar)),3.);
    outgoingLight+=diffuseColor.rgb*vec3(1.1,1.05,.42)*leaf.b*(.10+.95*through)*(1.-moonlight);
    vec3 halfway=normalize(normalize(vViewPosition)+mat3(viewMatrix)*solar);
    outgoingLight+=vec3(.9,.95,1.)*pow(max(0.,dot(normal,halfway)),26.)*.11*(1.-moonlight);
    #include <opaque_fragment>`)
  crisp(s)
 }
 return mat
}
// Photographed fern fronds and flower heads, with plain stems and pointed leaves for the crops: the same bent
// strips, all from one sheet. The first number of leafAt tells them apart.
function fernMaterial(){
 const mat=frondMaterial(),old=mat.onBeforeCompile
 mat.customProgramCacheKey=()=>'fern'
 mat.onBeforeCompile=s=>{
  old(s);s.uniforms.frondMap={value:lowPlants}
  const from=s.fragmentShader.indexOf('vec4 leaf='),last='leaf.g*.42);',to=s.fragmentShader.indexOf(last)+last.length
  s.fragmentShader=coverGLSL+s.fragmentShader.slice(0,from)+`vec4 leaf=texture2D(frondMap,frondUV);
    leaf.a=leafCover(leaf.a,frondUV*vec2(1024.,512.));
    float across=abs(frondUV.x*2.-5.),inLeaf=pow(max(0.,sin(3.1416*(frondUV.y*.9+.1))),.7)-across;
    float leafEdge=clamp(inLeaf/max(fwidth(inLeaf),.001)+.5,0.,1.);
    diffuseColor.a=clamp((leaf.a-.42)/max(fwidth(leaf.a),.0001)+.5,0.,1.);
    if(frondUV.x>3.5)leaf=vec4(vec3(.263),1.),diffuseColor.a=1.;
    else if(frondUV.x>1.5)leaf=vec4(vec3(.263)*(.90+.10*sin(frondUV.y*46.-across*11.)+.34*(1.-smoothstep(.03,.12,across))),leafEdge),diffuseColor.a=leafEdge;
    if(leaf.a<.24)discard;
    if(frondUV.x>.5&&frondUV.x<1.5){
     diffuseColor.rgb*=leaf.rgb;
     // The back of a sunflower is a green cup.
     vec2 from=(frondUV-vec2(.9375,.625))*vec2(8.,4.);
     if(dot(from,from)<.09&&!gl_FrontFacing)diffuseColor.rgb=vec3(.085,.125,.035);
    }else diffuseColor.rgb=leafTone(diffuseColor.rgb)*leaf.rgb*3.8;
    leaf.b=.42;`+s.fragmentShader.slice(to)
 }
 return mat
}
// Kinds of strip in the photo sheet: 0 and 1 are fern fronds, HEAD+n the flower heads.
const STEM=-3,BLADE=-2,HEAD=2
class Fronds{
 constructor(coarse){this.p=[];this.n=[];this.c=[];this.l=[];this.ix=[];this.coarse=coarse}
 add([x,y,z],a,{length,width,rise,droop,cell,from,to,fold=.2,segs=7,curl=0,shut=1,photo=-1,sway=.6}){
  if(this.coarse){segs=Math.max(2,segs>>1);width*=1.15}
  const c1=new T.Color(from),c2=new T.Color(to),dx=cos(a),dz=sin(a),first=this.p.length/3
  for(let i=0;i<=segs;i++){
   const t=i/segs,r=length*(t-.13*t*t),h=rise*t-droop*t*t+curl*t*t*t
   const slope=(rise-2*droop*t+3*curl*t*t)/(length*(1-.26*t)),q=1/Math.hypot(1,slope)
   for(const s of [-1,0,1]){
    const w=s*width*.5,down=-abs(s)*fold*width*.5
    this.p.push(x+dx*r-dz*w,y+h+down*q,z+dz*r+dx*w)
    // Soft normals: the crown shades as one volume, not as single cards.
    const nx=-slope*q*dx*.7-dz*s*fold*1.6+dx*.25,nz=-slope*q*dz*.7+dx*s*fold*1.6+dz*.25,ny=q+.25,m=Math.hypot(nx,ny,nz)
    this.n.push(nx/m,ny/m,nz/m)
    const col=c1.clone().lerp(c2,t);this.c.push(col.r,col.g,col.b)
    if(photo===-1)this.l.push(((s+1)*.5*.984+.008+cell%2)*.5,(t*.984*shut+.008+(cell>>1))*.5,t)
    else if(photo<-1)this.l.push(photo===STEM?4:2.5+.5*s,t,t*sway)
    else if(photo<2)this.l.push(((s+1)*.49+.01+photo)*.25,t*.99+.005,t)
    // A flower head moves with the tip of its stem.
    else this.l.push(.5+((photo-2)%4+(s+1)*.49+.01)*.125,1-((photo-2>>2)+.99-t*.98)*.25,sway)
   }
   if(i)for(let k=0;k<2;k++){const b=first+i*3+k,d=b-3;this.ix.push(d,d+1,b,b,d+1,b+1)}
  }
 }
 part(material){
  const g=new T.BufferGeometry()
  for(const [name,a] of [['position',this.p],['normal',this.n],['color',this.c],['leafAt',this.l]])g.setAttribute(name,new T.Float32BufferAttribute(a,3))
  g.setIndex(this.ix)
  return {geometry:g,material}
 }
}
// A tube along a bent line, used for palm stems, lianas and cactus ribs.
function tube(points,radii,n=9,rib=0){
 const p=[],ix=[],up=V(0,0,1)
 for(const [i,at] of points.entries()){
  const axis=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize()
  const right=V().crossVectors(axis,up).normalize(),front=V().crossVectors(right,axis)
  for(let j=0;j<=n;j++){
   const a=TAU*j/n,r=radii[i]*(rib?1-rib*(j%2):1)
   const q=at.clone().addScaledVector(right,cos(a)*r).addScaledVector(front,sin(a)*r);p.push(q.x,q.y,q.z)
   if(i&&j){const b=i*(n+1)+j,d=b-n-1;ix.push(d-1,b-1,d,b-1,b,d)}
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals()
 return g
}
// Weathered boulders: a fine sphere cut by a few planes, then worn and pitted.
export function boulder(seed,detail=5){
 const rnd=random(seed),cuts=Array.from({length:11},()=>{
  const a=rnd()*TAU,y=rnd()*1.7-.75,k=Math.sqrt(Math.max(0,1-y*y));return [V(cos(a)*k,y,sin(a)*k).normalize(),.56+.32*rnd()]
 })
 const g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position,v=V(),map=new Map(),index=[]
 const points=[]
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);const key=v.toArray().map(x=>Math.round(x*4e3)).join()
  if(!map.has(key)){
   for(const [n,d] of cuts){const o=v.dot(n)-d;if(o>0)v.addScaledVector(n,-o*.93)}
   const f=sin(v.x*7.1+seed)*sin(v.y*6.3+2.1*v.z)*.035+sin(v.z*15+v.x*9)*sin(v.y*17+seed)*.017
   v.multiplyScalar(1+f);map.set(key,points.length/3);points.push(v.x,v.y,v.z)
  }
  index.push(map.get(key))
 }
 const out=new T.BufferGeometry()
 out.setAttribute('position',new T.Float32BufferAttribute(points,3));out.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(points.length/3*2),2))
 out.setIndex(index);out.computeVertexNormals()
 return out.toNonIndexed()
}
const stones=new Map()
function stone(g,color,x,y,z,w,h,d,turn,seed,far){
 const id=seed+(far?100:0)
 if(!stones.has(id))stones.set(id,boulder(seed*71+5,far?1:5))
 const m=finish(mesh(g,stones.get(id),color,x,y,z),2);m.scale.set(w,h,d);m.rotation.y=turn
 return m
}
// The way a tree grows in the open: separate boughs, each with its own shelf of leaves, and sky between them.
// low and high are the ends of the crown, wide its reach, full the height of its widest part (0 to 1).
function boughs({n,low,high,wide,full=.36,size,color,seed=1,blossom=false,leaf=LEAF.round,shelf=.62}){
 const rnd=random(seed*977+31),tips=[],inner=[],tone=new T.Color(),mid=low+(high-low)*.46
 for(let i=0;i<n;i++){
  const t=(i+.25+.5*rnd())/n,k=t<full?(full-t)/(full+.55):(t-full)/(1.06-full),reach=wide*Math.sqrt(Math.max(.03,1-k*k))*(.70+.42*rnd()),a=i*2.39996+seed+.7*(rnd()-.5),y=low+(high-low)*t,r=size*(.86+.36*rnd())*(1.1-.28*t)
  const leafy=(d,up,turn,grow)=>{tone.set(color).multiplyScalar(.90+.22*rnd());tone.offsetHSL((rnd()-.5)*.022,0,0);return [cos(a+turn)*reach*d,y+up,sin(a+turn)*reach*d,r*grow,tone.getHex(),blossom,false,leaf,[0,mid-.1*(high-low),0,wide*1.12+size*.5,(high-low)*.62+size*.4,shelf]]}
  const side=rnd()<.5?-1:1;tips.push(leafy(1,0,0,1));inner.push(leafy(.80,-.10*r-.02*reach,.42*side,.80),leafy(.60,.16-.10*reach,-.38*side,.72))
 }
 return [...tips,...inner]
}
function broadleaf(g,spec,far,full,merged,cards){
 const list=boughs(spec),limbs=!far&&full?new Branches(0,0,0,spec.trunk??1,spec.seed*5.3):null,top=spec.high-.35
 if(limbs){limbs.leader(top);for(let i=0;i<spec.n;i++){const c=list[i];limbs.bough(V(c[0],c[1]-c[3]*.12,c[2]),i)}}
 else{
  finish(cyl(g,spec.wood??0x6b5b4b,0,top*.47,0,.17*(spec.trunk??1),top*1.04,7,.04*(spec.trunk??1)),spec.bark??BROWN)
  for(let i=0;i<spec.n;i+=far?2:1){const c=list[i];beam(g,spec.wood??0x6b5b4b,V(0,Math.max(1.5,c[1]-.62*Math.hypot(c[0],c[2])),0),V(c[0],c[1],c[2]),.04)}
 }
 limbs?.bake(g,spec.bark,spec.wood)
 const parts=[merged(g)]
 if(full)parts.push({geometry:leafCloud(list,cards),material:leafMaterial(),leaves:true})
 return parts
}
// Returns the parts of one plant: a merged wooden part and its foliage.
export function flora(kind,far,full,merged){
 const g=new T.Group(),rnd=random(kind*3571+17),leaves=new Fronds(far)
 const done=(cell=true)=>[merged(g),...(full&&cell&&leaves.ix.length?[leaves.part(kind===LAVENDER||kind===ROSE?flora.low??=fernMaterial():kind===MARIGOLD?flora.ferns??=fernMaterial():flora.fronds??=frondMaterial())]:[])]
 if(full&&(kind===PALM||kind===FANPALM||kind===BANANA))return growPalm(kind===PALM?'palm':kind===FANPALM?'fan':'banana',far)
 if(kind===PALM){
  const line=[V(0,-.4,0),V(.10,.7,0),V(.34,2.5,.05),V(.72,4.6,.10),V(1.02,6.35,.12)]
  finish(mesh(g,tube(line,[.33,.225,.165,.14,.125],far?6:10),0x83735f),4)
  if(!far)for(let j=0;j<17;j++){const t=.5+j*.205,k=Math.min(3.99,t),i=Math.floor(k),q=line[i].clone().lerp(line[i+1]??line[i],k-i);const m=finish(mesh(g,new T.TorusGeometry(.215-.022*k,.018,4,10),0x6b5c4b,...q),4);m.rotation.x=PI/2}
  if(!far)for(let j=0;j<6;j++)mesh(g,new T.IcosahedronGeometry(.135,1),j%2?0x6d5a2c:0x5b6b2c,1.02+.21*cos(j*1.05),6.14-.05*(j%3),.12+.21*sin(j*1.05))
  const n=19
  for(let j=0;j<n;j++){
   const age=j/(n-1),dead=j===n-1
   leaves.add([1.02,6.36,.12],j*2.39996,{length:2.55+.75*rnd(),width:.94,rise:2.15-2.35*age,droop:1.55+.95*age+.3*rnd(),curl:-.25,cell:0,fold:.52,
    from:dead?0x8a7440:0x5e6f2b,to:dead?0xa58b52:j<5?0x93a444:0x6d8a35})
  }
  return done()
 }
 if(kind===FANPALM){
  finish(mesh(g,tube([V(0,-.4,0),V(0,.6,0),V(.05,3.4,0),V(.03,6.7,0)],[.37,.25,.19,.165],far?6:10),0x8a7a66),4)
  finish(cyl(g,0x8b7348,.04,5.95,0,.36,1.25,9,.24),4)
  const n=30
  for(let j=0;j<n;j++){
   const age=j/(n-1)
   leaves.add([.03,6.72,0],j*2.39996,{length:1.62+.3*rnd(),width:1.42,rise:1.5-2.5*age,droop:.35+.5*age,cell:1,fold:.18,segs:4,from:age>.86?0x92793f:0x566b2f,to:age>.86?0xa78d57:0x7f9845})
  }
  return done()
 }
 if(kind===SAGUARO){
  const green=0x5a6b3d,rib=far?0:.17,n=far?8:26
  const cap=(x,y,z,r)=>{const m=finish(mesh(g,new T.SphereGeometry(r*.93,far?6:16,far?3:7,0,TAU,0,PI/2),green,x,y,z),0);m.scale.y=1.15}
  mesh(g,tube([V(0,-.3,0),V(0,.4,0),V(.02,2.3,0),V(0,4.5,0)],[.27,.27,.33,.27],n,rib),green);cap(0,4.48,0,.27)
  for(const [a,y,r,h] of [[.4,1.75,.74,1.75],[3.4,2.3,.66,1.25],[1.9,2.75,.58,.7]]){
   const u=cos(a),w=sin(a)
   mesh(g,tube([V(u*.2,y,w*.2),V(u*r*.72,y+.02,w*r*.72),V(u*r,y+.26,w*r),V(u*r,y+h*.6,w*r),V(u*r,y+h,w*r)],[.15,.17,.19,.195,.17],far?6:20,rib),green);cap(u*r,y+h-.01,w*r,.17)
  }
  return [merged(g)]
 }
 if(kind===AGAVE){
  for(let j=0;j<27;j++){const t=j/27;leaves.add([0,.02,0],j*2.39996,{length:.42+.42*t,width:.15,rise:1.0-.85*t,droop:.10+.12*t,curl:.05,cell:3,fold:-.55,segs:4,from:0x6f8570,to:0x93a68c})}
  finish(mesh(g,new T.IcosahedronGeometry(.13,0),0x5d6b55,0,.03,0),2)
  return done()
 }
 // Alder, poplar, cherry, lime and oak: the woods of the green coast.
 if(kind<5)return broadleaf(g,{seed:kind+1,...[
  {n:10,low:2.5,high:6.45,wide:2.05,size:.70,color:0x5d7034,leaf:LEAF.round},{n:12,low:2.2,high:7.6,wide:1.45,size:.60,color:0x465e31,leaf:LEAF.birch},
  {n:9,low:2.4,high:5.35,wide:2.35,full:.45,size:.70,color:0xc79592,blossom:true,leaf:LEAF.blossom},{n:11,low:2.3,high:6.7,wide:1.85,size:.68,color:0x5f6e39,leaf:LEAF.lime},
  {n:12,low:2.4,high:6.7,wide:2.75,full:.42,size:.78,color:0x3f5a33,trunk:1.2,leaf:LEAF.oak}][kind]},far,full,merged,far?9:kind===2?36:32)
 if(kind===ACACIA)return broadleaf(g,{n:13,low:4.2,high:5.35,wide:3.0,full:.5,size:.62,color:0x6b7434,leaf:LEAF.acacia,seed:4,shelf:.36,trunk:1.12},far,full,merged,far?9:28)
 if(kind===MAPLE)return broadleaf(g,{n:11,low:2.2,high:6.35,wide:2.15,size:.70,color:0x9c4f28,leaf:LEAF.maple,seed:7},far,full,merged,far?9:32)
 // The big tree of the avenues: a clear stem, long limbs that fan out and an airy crown in layers.
 if(kind===ZELKOVA)return broadleaf(g,{n:15,low:3.5,high:8.3,wide:2.8,full:.55,size:.68,color:0x50662f,leaf:LEAF.round,seed:19,shelf:.54,trunk:1.12,wood:0x4d453c},far,full,merged,far?9:34)
 if(kind===HEDGE){
  const cloud=[],tones=[0x3f5a26,0x4d6a2c,0x5b7630]
  for(let i=0;i<9;i++)cloud.push([.13*sin(i*2.4),.34+.13*sin(i*4.1),-.92+i*.23,.35+.05*sin(i*3.3),tones[i%3],false,true,i%2?LEAF.round:LEAF.nettle,[0,.25,-.92+i*.23,.62,.66]])
  for(let i=0;i<7;i++)beam(g,0x3d3226,V(0,-.05,-.8+i*.27),V(.18*cos(i*2.1),.42,-.8+i*.27+.1),.014)
  return full?[merged(g),{geometry:leafCloud(cloud,far?8:26),material:leafMaterial(),leaves:true}]:[merged(g)]
 }
 if(kind===BIRCH){
  const parts=broadleaf(g,{n:12,low:2.1,high:7.1,wide:1.32,size:.55,color:0xab8a3a,leaf:LEAF.birch,seed:11,trunk:.8,bark:WHITE,wood:0xbdb6aa},far,full,merged,far?9:30)
  return parts
 }
 if(kind===GIANT){
  if(!far)for(let j=0;j<6;j++){const a=j*1.05;finish(mesh(g,tube([V(.15*cos(a),1.9,.15*sin(a)),V(.36*cos(a),.7,.36*sin(a)),V(.95*cos(a),-.2,.95*sin(a))],[.06,.13,.05],5),0x6e6250),4)}
  finish(cyl(g,0x74695a,0,4.4,0,.36,9.4,far?7:11,.12),4)
  // Boughs in tiers high up, with light falling through between them.
  const list=[...boughs({n:9,low:7.2,high:10.4,wide:3.3,full:.45,size:.92,color:0x3d5c24,leaf:LEAF.jungle,seed:3,shelf:.46}),...boughs({n:4,low:5.5,high:6.9,wide:2.3,full:.6,size:.66,color:0x34521f,leaf:LEAF.jungle,seed:9,shelf:.46})]
  for(const [i,q] of list.entries())if(i<9||i>26&&i<31){const out=Math.hypot(q[0],q[2]),from=V(0,Math.max(4.6,q[1]-.5*out-.3),0),end=V(q[0],q[1]-.1,q[2]);if(far)beam(g,0x6a5f50,from,end,.07);else finish(mesh(g,tube([from,from.clone().lerp(end,.5).add(V(.12*sin(i),.10*out,.12*cos(i))),end],[.13,.08,.02],5),0x6a5f50),4)}
  if(!far)for(let j=0;j<9;j++){const q=list[j+4],x=q[0]*.8,z=q[2]*.8;finish(mesh(g,tube([V(x,q[1],z),V(x+.1,q[1]-1.7,z),V(x+.03,q[1]-3.3-.4*(j%3),z+.1)],[.022,.018,.008],3),0x4c5a2c),4)}
  const parts=[merged(g)]
  if(full)parts.push({geometry:leafCloud(list,far?9:32),material:leafMaterial(),leaves:true})
  return parts
 }
 if(kind===CYPRESS){
  finish(cyl(g,0x5b4a3a,0,.6,0,.13,1.6,7),4)
  const list=[];for(let j=0;j<13;j++){const t=j/12,r=.50*sin(PI*(.22+t*.76))**.7;list.push([.08*sin(j*2.4),.75+t*5.2,.08*cos(j*2.4),r+.10,0x2f4427,false,false,LEAF.cypress,[0,.75+t*5.2,0,r*.95,r*1.7]])}
  const parts=[merged(g)]
  if(full)parts.push({geometry:leafCloud(list,far?12:50),material:leafMaterial(),leaves:true})
  return parts
 }
 if(kind===SNOWPINE){
  bole(g,0,0,0,.165,7.3,far?5:9)
  if(!full)return [merged(g)]
  const tree=growPines({x:0,y:0,z:0,s:1},far,1)
  tree.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:tree.material.map,alphaTest:tree.material.alphaTest,side:T.DoubleSide})
  return [merged(g),tree]
 }
 if(kind===BANANA){
  finish(cyl(g,0x72793f,0,.45,0,.13,1.1,8,.08),4)
  for(let j=0;j<10;j++){const t=j/10;leaves.add([0,.85,0],j*2.39996,{length:1.25+.45*rnd(),width:.58,rise:1.75-1.3*t,droop:.75+.65*t,cell:2,fold:.3,from:0x4d6d25,to:0x7c9a3a})}
  return done()
 }
 if(kind===FERN){
  for(let j=0;j<22;j++){const t=j/22;leaves.add([0,.02,0],j*2.39996,{length:.70+.34*rnd(),width:.21,rise:1.0-.62*t,droop:.55+.35*t,photo:j%2,fold:.30,segs:5,from:0x33461c,to:0x586f2e})}
  finish(mesh(g,new T.IcosahedronGeometry(.08,0),0x47402c,0,0,0),2)
  return [merged(g),...(full?[leaves.part(flora.ferns??=fernMaterial())]:[])]
 }
 if(kind===DRYBUSH||kind===SNOWBUSH||kind===7){
  const tones={[DRYBUSH]:[0x8c7c43,0x77713e,0x9a8a52],[SNOWBUSH]:[0xc3ced3,0x8fa09a,0xdde5ea],7:[0x4c5f2d,0x5e6d32,0x3b5629]}[kind],cloud=[]
  for(let i=0;i<5;i++){const a=i*2.4;cloud.push([.30*cos(a)*(i?1:0),.26+.10*sin(i*2.1),.26*sin(a)*(i?1:0),.36+.09*sin(i*3.3),tones[i%3],false,true,kind===DRYBUSH?LEAF.willow:kind===SNOWBUSH?LEAF.frost:i%2?LEAF.round:LEAF.nettle,[0,.16,0,.66,.62]])}
  for(let i=0;i<6;i++)beam(g,0x5b4a36,V(0,-.05,0),V(.36*cos(i*1.05),.42,.36*sin(i*1.05)),.012)
  return full?[merged(g),{geometry:leafCloud(cloud,far?8:kind===DRYBUSH?17:26),material:leafMaterial(),leaves:true}]:[merged(g)]
 }
 // Crops. Each plant is a set of real stems and heads rather than a round bush.
 if(kind===LAVENDER){
  finish(mesh(g,new T.IcosahedronGeometry(.06,0),0x47402c,0,0,0),2)
  for(let j=0;j<16;j++){const a=j*2.39996;leaves.add([.30*cos(a)*(j%3)/2,.0,.62*sin(a*1.7)],a,{length:.20+.12*rnd(),width:.045,rise:.36,droop:.12,photo:BLADE,fold:.1,segs:2,from:0x4f5e3c,to:0x7f8f68})}
  const n=far?18:44
  for(let j=0;j<n;j++){
   const a=j*2.39996,q=Math.sqrt((j+.5)/n),x=.34*q*cos(a),z=.70*q*sin(a),lean=.10+.20*q,h=.50+.16*rnd(),w=far?.022:.009
   leaves.add([x,.12,z],a,{length:lean,width:w,rise:h,droop:.02,photo:STEM,fold:.05,segs:1,from:0x4c5c38,to:0x6f7d5c})
   leaves.add([x+cos(a)*lean*.86,.12+h*.94,z+sin(a)*lean*.86],a+1,{length:.05,width:far?.24:.15,rise:.24+.08*rnd(),droop:0,photo:HEAD+10+j%2,fold:.3,segs:1,from:0xb9aee0,to:rnd()<.4?0xffffff:0xd6cdf6})
  }
  return done()
 }
 if(kind===MARIGOLD){
  // Sunflowers, all facing the morning.
  for(let k=0;k<(far?2:3);k++){
   const x=(k-1)*.12+.1*rnd(),z=(k-1)*.48+.1*rnd(),h=1.25+.40*rnd(),turn=.4*(rnd()-.5)
   finish(cyl(g,0x5f7434,x,h/2,z,.021,h,far?3:5,.015),0)
   for(let j=0;j<(far?4:7);j++){const t=j/7;leaves.add([x,.24+t*(h-.42),z],j*2.39996+k,{length:.30+.12*sin(t*3),width:.24,rise:.16,droop:.24,photo:BLADE,fold:.25,segs:2,from:0x3c5224,to:0x587030})}
   // The photographed head leans back a little; a green cup carries it.
   const c=cos(turn),s=sin(turn),cup=cyl(g,0x4d6429,x+.03*c,h+.03,z+.03*s,.075,.03,far?6:9);cup.rotation.set(0,-turn,-1.12)
   finish(cup,0)
   leaves.add([x+.16*c,h-.16,z+.16*s],turn+PI,{length:.215,width:.44,rise:.40,droop:0,photo:HEAD+7,sway:0,fold:.12,segs:2,from:0xffffff,to:0xffffff})
  }
  return done()
 }
 if(kind===ROSE){
  finish(mesh(g,new T.IcosahedronGeometry(.06,0),0x47402c,0,0,0),2)
  // Tulips in mixed reds and pinks, planted close.
  const tones=[[8,1,1,1],[9,1,1,1],[8,1.2,5,1],[9,1,3.6,1.7]].map(([cell,...rgb])=>[HEAD+cell,new T.Color(...rgb)]),n=far?12:24
  for(let j=0;j<n;j++){
   const x=((j%4)-1.5)*.23+.08*rnd(),z=(Math.floor(j/4)-(n/8-.5))*(far?.48:.24)+.06*rnd(),h=.42+.11*rnd(),a=rnd()*TAU,[photo,from]=tones[Math.floor(rnd()*3.4)]
   leaves.add([x,0,z],a,{length:.02,width:far?.022:.011,rise:h,droop:0,photo:STEM,fold:0,segs:1,from:0x4d6a32,to:0x62803f})
   for(let k=0;k<(far?1:2);k++)leaves.add([x,0,z],a+k*2.6,{length:.13,width:.062,rise:.30,droop:.07,photo:BLADE,fold:.45,segs:2,from:0x456539,to:0x6b8a58})
   for(let k=0;k<(far?1:3);k++)leaves.add([x,h-.012,z],a+k*TAU/3,{length:.012,width:far?.12:.095,rise:.118,droop:0,photo,fold:-.35,segs:1,from,to:from})
  }
  return done()
 }
 // Rocks. Snow and dust settle on the upper faces.
 const tone={6:[0x77746c,0x85807a,0x67655f],[REDROCK]:[0x9c5330,0xad6440,0x8a4527],[SNOWROCK]:[0x64686c,0x72767a,0x585c60],[SCREE]:[0x8f8876,0x7d776a,0x99917f]}[kind]
 if(kind===SCREE){for(let i=0;i<9;i++){const a=i*2.4,r=.16+.105*i;stone(g,tone[i%3],r*cos(a),.02,r*sin(a),.09+.05*rnd(),.06+.04*rnd(),.08+.05*rnd(),a,1+i%3,true)}return [merged(g)]}
 stone(g,tone[0],-.12,.20,.02,.86,.62,.70,.4,1,far);stone(g,tone[1],.62,.06,.20,.46,.36,.42,1.9,2,far);stone(g,tone[2],.22,.02,-.52,.36,.25,.33,3.1,3,far)
 if(!far)for(let i=0;i<5;i++)stone(g,tone[i%3],.98*cos(i*1.9+.4),-.02,.86*sin(i*1.9+.4),.13,.09,.12,i,1+i%3,true)
 if(kind===SNOWROCK)for(const [x,y,z,w,d] of [[-.12,.62,.02,.62,.5],[.62,.33,.20,.33,.3]]){const m=finish(mesh(g,new T.IcosahedronGeometry(1,far?1:2),0xe6edf3,x,y,z),0);m.scale.set(w,.17,d)}
 return [merged(g)]
}
