import * as T from 'three'
import {sampleLand,bounds,V} from './land.js'
import {urban} from './plots.js'
import {biomeAt,snowCover,fieldAt,BLOOM} from './biomes.js'
import {townGround} from './citymap.js'
import {metro,lawnAt,lawns,metroShore} from './metromap.js'
import {onBlock,cityBlocks,blockWest} from './circuitmap.js'
// The one green block beside the race circuit. The other blocks there are paved.
for(const [a,b,kind] of cityBlocks)if(kind==='park')lawns.push({x0:blockWest(a,b)+3.6,x1:-271.6,z0:a+3.6,z1:b-3.6,tall:.42})
import {climate,climateGLSL} from './climate.js'
import {air} from './sky.js'
import {shelter} from './materials.js'
import {scene} from './art.js'
import {detailLayer} from './detail.js'
import {stance} from './motor.js'

// Real blades instead of painted tufts. The ground around the camera is kept in
// a small scrolling map (height, cover, length), so the GPU can root hundreds of
// thousands of curved blades on it. Patches are culled and thinned by distance.
const {floor,ceil,min,max,abs,hypot,sin,cos}=Math
const N=320,cell=.5,half=N/2
const M=256,mark=.25
const side=4,reach=76
const levels=[{count:4400,steps:3,near:0,far:12},{count:1900,steps:2,near:12,far:32},{count:640,steps:1,near:32,far:reach}]
const full=levels[0].count
// How tall and how thick each landscape grows its grass.
const tall=[1,.8,1.15,.62,1.35,1.05,1.05,.9,1.75]
const cover=[1,.24,.13,.16,.95,.72,1,.68,.96]
const uniform=value=>({value})
const smooth=(x,a,b)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)}
const wrap=(i,n)=>((i%n)+n)%n

function blades({count,steps}){
 const verts=steps*2+1,pos=new Float32Array(count*verts*2),root=new Float32Array(count*verts*4),trait=new Float32Array(count*verts*4),ix=[]
 let seed=40961
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let k=0;k<count;k++){
  // Every prefix of this sequence is evenly spread, so blades can drop out
  // one by one with distance without leaving holes or rows.
  const x=(k*.7548776662+rng()*.02)%1*side,z=(k*.5698402910+rng()*.02)%1*side
  const a=[rng()*6.2832,rng(),rng(),rng()],own=rng()
  for(let v=0;v<verts;v++){
   const i=k*verts+v,t=v===verts-1?1:floor(v/2)/steps
   pos.set([v===verts-1?0:v%2?1:-1,t],i*2)
   root.set([x,z,k/full,own],i*4);trait.set(a,i*4)
  }
  const b=k*verts
  for(let s=0;s<steps-1;s++)ix.push(b+s*2,b+s*2+1,b+s*2+2,b+s*2+1,b+s*2+3,b+s*2+2)
  ix.push(b+steps*2-2,b+steps*2-1,b+steps*2)
 }
 return {pos,root,trait,ix}
}
const vertexHead=`
 uniform sampler2D noiseMap,shelter;uniform sampler2D turfField,turfMarks;
 uniform vec4 turfFrame;uniform float clockTime,turfDense;
 attribute vec2 edge;attribute vec4 root,trait;attribute vec2 patchAt;
 varying vec3 bladeTone,bladeAt;varying vec2 bladeUV;varying float bladeDry;
 ivec2 wrapped(ivec2 i,int n){return ((i%n)+n)%n;}
 vec4 turfAt(vec2 p,out vec2 slope){
  vec2 g=p*${(1/cell).toFixed(1)},f=fract(g);ivec2 i=ivec2(floor(g));
  ivec2 a=wrapped(i,${N}),b=wrapped(i+1,${N});
  vec4 s=texelFetch(turfField,a,0),t=texelFetch(turfField,ivec2(b.x,a.y),0),u=texelFetch(turfField,ivec2(a.x,b.y),0),v=texelFetch(turfField,b,0);
  slope=vec2(t.x+v.x-s.x-u.x,u.x+v.x-s.x-t.x)*${(.5/cell).toFixed(1)};
  return mix(mix(s,t,f.x),mix(u,v,f.x),f.y);
 }
 float hash1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
`
const vertexBody=`
 float h4=hash1(patchAt*.25);vec2 spot=root.xy;
 if(h4>.5)spot.x=${side}.-spot.x;if(fract(h4*8.)>.5)spot.y=${side}.-spot.y;if(fract(h4*32.)>.5)spot=spot.yx;
 vec2 ground=patchAt+spot,slope;
 // Grass grows in clumps: blades draw together at the foot and lean away from the middle of their tuft.
 vec2 plot=ground*2.1,home=floor(plot);home+=.5+.62*(vec2(hash1(home),hash1(home+7.3))-.5);
 vec2 off=plot-home;float reachOut=length(off),tussock=hash1(floor(plot)+3.7);
 ground-=off/2.1*.42*tussock*smoothstep(.9,.2,reachOut);
 vec4 land=turfAt(ground,slope);
 float away=length(vec3(ground.x,land.x,ground.y)-cameraPosition);
 // Share of the full number of blades that is left at this distance.
 float keep=mix(1.,.43,smoothstep(4.,12.,away));keep=mix(keep,.145,smoothstep(11.,31.,away));keep*=turfDense;
 vec4 cloud=textureLod(noiseMap,ground*.00163,0.),clod=textureLod(noiseMap,ground*.0069,0.);
 vec4 tuft=textureLod(noiseMap,ground*.0427,0.),fine=textureLod(noiseMap,ground*.173,0.);
 // Thin cover breaks up into separate tussocks instead of an even stubble.
 float grows=smoothstep(.0,.22,land.y*1.25-.62*(1.-land.y)*(1.2-tuft.y)-root.w*.12);
 grows*=smoothstep(keep,keep*.82,root.z)*(1.-smoothstep(.55,.95,length(slope)+.34*(tuft.x-.5)));
 // The field ends blade by blade, never along a line.
 grows*=1.-smoothstep(${reach-16}.,${reach-3}.,away+root.w*18.);
 float worn=texelFetch(turfMarks,wrapped(ivec2(floor(ground*${(1/mark).toFixed(1)})),${M}),0).r;
 float age=clockTime-worn,flat_=1.-smoothstep(14.,24.,age);
 float drift=.55*cloud.y+.45*clod.x;
 float len=(.13+.26*trait.y*trait.y+.16*tuft.x)*(.55+.95*smoothstep(.28,.72,drift))*land.z*grows;
 len*=.74+.52*tussock;
 float stalk=step(.982,trait.w)*step(.35,drift);
 len*=1.+.70*stalk;
 // Three kinds of blade: fine fescue, common meadow grass, and now and then a broad one.
 float kind_=fract(trait.y*7.31+root.w*3.),fine_=step(kind_,.52),broad_=step(.93,kind_);
 vec2 face=vec2(cos(trait.x),sin(trait.x));
 vec2 toEye=normalize(cameraPosition.xz-ground+.0001);
 // Far blades turn their broad side to the viewer to keep the sward closed.
 vec2 across=normalize(mix(vec2(-face.y,face.x),vec2(-toEye.y,toEye.x),smoothstep(9.,30.,away)*.85)+.0001);
 float wide=(.0046+.0046*trait.z)*mix(1.,.62,fine_)*(1.+.45*broad_)*mix(1.,.42,stalk)*mix(.72,1.26,smoothstep(2.,10.,away))*pow(keep/turfDense,-.66);
 wide=max(wide,away*.00062)*smoothstep(0.,.05,len);
 // Gusts travel over the field as visible waves, with a quick flutter on top.
 vec2 wind=vec2(.83,.56);
 float gust=textureLod(noiseMap,(ground-wind*clockTime*5.2)*.0052,0.).x*.68+textureLod(noiseMap,(ground-wind*clockTime*7.4)*.017,0.).y*.32;
 gust=smoothstep(.3,.78,gust);
 float flutter=sin(clockTime*(4.1+trait.z*2.7)+trait.x*7.+ground.x*1.7)*(.045+.09*gust);
 vec2 bend=face*(.12+.62*trait.z*trait.z+.25*fine_)*(1.-.6*stalk)+off*(.35+.75*tussock)+wind*(.10+.78*gust)+vec2(-wind.y,wind.x)*flutter;
 bend=mix(bend,normalize(face+wind*.4)*1.6,flat_);
 float t=edge.y,rise=len*mix(1.,.13,flat_),bow=t*t;
 vec3 along=vec3(bend.x*len*bow,rise*t*(1.-.20*t*min(1.4,dot(bend,bend))),bend.y*len*bow);
 vec3 tangent=normalize(vec3(bend.x*2.*t,1.15-.5*t,bend.y*2.*t));
 vec3 breadth=vec3(across.x,0.,across.y);
 vec3 bladeN=normalize(cross(breadth,tangent));bladeN*=sign(bladeN.y+.0001);
 vec3 landN=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 rounded=normalize(bladeN+breadth*edge.x*.55);
 vec3 bladePoint=vec3(ground.x,land.x-.025,ground.y)+along+breadth*edge.x*wide*mix(1.-t*t*.82,.6+1.3*smoothstep(.45,.70,t)*(1.-smoothstep(.9,1.,t)),stalk);
 vec3 objectNormal=normalize(mix(landN,rounded,mix(.46,.16,smoothstep(12.,46.,away))));
 if(grows<.004)bladePoint=vec3(ground.x,-500.,ground.y);
 vec4 soilTone,rockTone;climateAt(ground,soilTone,rockTone);
 vec3 tone=meadowTone(cloud,clod)*turfAtPlace(ground);
 // Dry blades keep a green foot; whole fields of straw only grow in dry country.
 float dry=smoothstep(.86,1.02,trait.w+.20*(fine.x-.5)+.16*(cloud.w-.5)+.10*(1.-soilTone.a));
 tone=mix(tone,vec3(.200,.168,.076)*mix(1.,1.75,1.-soilTone.a),dry*(1.-rockTone.a)*mix(.72*smoothstep(.0,.55,edge.y),.85,1.-soilTone.a));
 // Each tuft has a tone of its own, from blue-green to olive.
 tone*=mix(vec3(.90,.98,1.10),vec3(1.10,1.02,.82),fract(tussock*5.7));
 tone=mix(tone,vec3(.150,.122,.062)*(.8+.5*trait.y),stalk*smoothstep(.40,.62,edge.y));
 tone*=(.72+.62*trait.y)*(.80+.42*tuft.z)*mix(1.,.78,flat_);
 tone=mix(tone,vec3(.52,.57,.62),rockTone.a*.35*t);
 // Where the sward thins out, and at the end of the field, blades take the tone of the ground they stand on:
 // turf, dead leaves under trees, or bare soil.
 vec4 lies=liesAt(ground);
 // Dead leaves lie where the ground shader (scans.js) puts them.
 float litter_=smoothstep(.30,.62,lies.y*smoothstep(.40,.62,.6*textureLod(noiseMap,ground*.00052+.5,0.).g+.4*textureLod(noiseMap,ground*.0017+.2,0.).b+.16*(lies.y-.5)));
 vec3 bed=mix(meadowTone(cloud,clod)*turfAtPlace(ground),mix(vec3(.135,.092,.050),vec3(.275,.125,.045),smoothstep(.5,1.,lies.y)),litter_*.8);
 bed=mix(soilTone.rgb*.8,bed,smoothstep(.05,.45,land.y));
 float thin=max(.62*(1.-smoothstep(.12,.72,land.y)),.80*smoothstep(26.,64.,away));
 tone=mix(tone,bed*1.05,thin*mix(1.,.72,edge.y)*(1.-rockTone.a));
 // Young shoots are cooler. The tips yellow in the sun.
 tone*=mix(vec3(.86,1.,.80),vec3(1.16,1.03,.80),smoothstep(.1,1.,t)*.8);
 bladeTone=tone;bladeAt=bladePoint;bladeUV=vec2(edge.x,t);bladeDry=dry;
`
function material(uniforms){
 const mat=new T.MeshLambertMaterial({side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,climate,uniforms,{noiseMap:air.noiseMap,clockTime:air.clockTime,solar:air.solar,moonlight:air.moonlight,shelter})
  s.vertexShader=climateGLSL+vertexHead+s.vertexShader
   .replace('#include <beginnormal_vertex>',vertexBody)
   .replace('#include <begin_vertex>','vec3 transformed=bladePoint;')
  s.fragmentShader='uniform vec3 solar;uniform float moonlight;uniform sampler2D shelter;uniform vec4 turfFrame;varying vec3 bladeTone,bladeAt;varying vec2 bladeUV;varying float bladeDry;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`
    // A pale midrib, fine veins beside it, and one half of the folded blade a little darker.
    float rib=1.-smoothstep(.0,.26,abs(bladeUV.x)),fold=smoothstep(-.12,.12,bladeUV.x);
    diffuseColor.rgb=bladeTone*(.84+.15*rib+.16*fold+.07*sin(bladeUV.x*17.));`)
   .replace('#include <normal_fragment_begin>','float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
   .replace('#include <opaque_fragment>',`
    vec3 eye=normalize(cameraPosition-bladeAt);
    float height_=bladeUV.y,day=1.-moonlight*.93;
    // Deep in the sward little sky is visible. Sunlight glows through the tips.
    float depth_=mix(.24,1.,smoothstep(.0,.72,height_));
    float through=pow(max(0.,dot(-eye,solar)),3.);
    vec3 lit=reflectedLight.directDiffuse;
    float sunlit=clamp(dot(lit,vec3(.33))/max(.004,dot(diffuseColor.rgb,vec3(.33)))*1.1,0.,1.);
    outgoingLight+=bladeTone*vec3(1.25,1.12,.42)*(.20+1.75*through)*height_*sunlit*day;
    vec3 wn=inverseTransformDirection(normal,viewMatrix),hv=normalize(eye+solar);
    float sheen=pow(max(0.,dot(wn,hv)),22.)*(.35+.65*pow(1.-max(0.,dot(eye,wn)),2.));
    outgoingLight+=vec3(1.,.97,.86)*sheen*.17*sunlit*height_*day;
    outgoingLight*=depth_*mix(.5,1.,texture2D(shelter,(bladeAt.xz-turfFrame.xy)*turfFrame.zw).r);
    #include <opaque_fragment>`)
 }
 return mat
}
export class Turf{
 constructor(){
  this.data=new Float32Array(N*N*4);this.marks=new Float32Array(M*M).fill(-1e4)
  const tex=(d,n,format)=>{const t=new T.DataTexture(d,n,n,format,T.FloatType);t.needsUpdate=true;return t}
  this.field=tex(this.data,N,T.RGBAFormat);this.wear=tex(this.marks,M,T.RedFormat)
  this.dense=uniform(1)
  const mat=material({turfField:uniform(this.field),turfMarks:uniform(this.wear),turfDense:this.dense,
   turfFrame:uniform(new T.Vector4(bounds.minX,bounds.minZ,1/(bounds.maxX-bounds.minX),1/(bounds.maxZ-bounds.minZ)))})
  this.meshes=levels.map(level=>{
   const g=new T.InstancedBufferGeometry(),{pos,root,trait,ix}=blades(level)
   // three needs a position attribute; the real shape comes from the shader.
   g.setAttribute('position',new T.BufferAttribute(new Float32Array(pos.length/2*3),3))
   g.setAttribute('edge',new T.BufferAttribute(pos,2));g.setAttribute('root',new T.BufferAttribute(root,4));g.setAttribute('trait',new T.BufferAttribute(trait,4))
   g.setIndex(new T.BufferAttribute(new Uint32Array(ix),1))
   const at=new T.InstancedBufferAttribute(new Float32Array(1200*2),2);at.setUsage(T.DynamicDrawUsage)
   g.setAttribute('patchAt',at);g.instanceCount=0
   const m=new T.Mesh(g,mat);m.frustumCulled=false;m.receiveShadow=true;m.matrixAutoUpdate=false;m.layers.set(detailLayer)
   scene.add(m)
   return {m,at,level,n:0}
  })
  this.pressed=[];this.clock=0
  this.frustum=new T.Frustum();this.view=new T.Matrix4();this.box=new T.Box3()
 }
 sample(i,j){
  const x=i*cell,z=j*cell,k=4*(wrap(j,N)*N+wrap(i,N)),d=this.data
  d[k]=sampleLand(x,z)
  if(z>1180&&(x>-262||metroShore(x,z)>-.4||onBlock(x,z,1.2))){const l=lawnAt(x,z);d[k+1]=l?.92:0;d[k+2]=l?l.tall:.4;if(l)d[k]=metro.level+.17;return}
  const g=sampleLand(x,z,1),verge=sampleLand(x,z,2)
  if(g<.12||verge<4.05||d[k]<-.32||urban(x,z)||townGround(x,z)>.86){d[k+1]=0;d[k+2]=.4;return}
  const w=biomeAt(x,z);let c=0,t=0
  for(let n=0;n<w.length;n++)if(w[n]>.004){c+=w[n]*cover[n];t+=w[n]*tall[n]}
  // Snow lies over the grass on high ground; a few stems still poke through.
  if(d[k]>44)c*=1-.93*snowCover(x,z,d[k],w)
  // Crop rows are weeded: short, thin grass between the plants.
  if(w[BLOOM]>.62&&verge>7.6){const f=fieldAt(x,z);if(f&&!f.path){c*=.40;t*=.30}}
  // Mown verges, then rough grass, then open meadow.
  d[k+1]=c*smooth(g,.12,.6)*smooth(verge,4.05,4.7);d[k+2]=t*(.42+.58*smooth(verge,4.4,7.6))
 }
 scroll(x,z){
  const i=Math.round(x/cell),j=Math.round(z/cell)
  if(this.i!==undefined&&abs(i-this.i)<4&&abs(j-this.j)<4)return
  const i0=i-half,j0=j-half
  if(this.i===undefined||abs(i-this.i)>=N||abs(j-this.j)>=N){
   for(let b=j0;b<j0+N;b++)for(let a=i0;a<i0+N;a++)this.sample(a,b)
  }else{
   const p0=this.i-half,q0=this.j-half
   for(let b=j0;b<j0+N;b++){
    const old=b>=q0&&b<q0+N
    for(let a=i0;a<i0+N;a++){
     if(old&&a>=p0&&a<p0+N){a=p0+N-1;continue}
     this.sample(a,b)
    }
   }
  }
  this.i=i;this.j=j;this.field.needsUpdate=true
 }
 // Choose the patches in view, nearest level first.
 update(camera,tier=0){
  const p=camera.position
  this.scroll(p.x,p.z)
  this.dense.value=[1,.62,.4][tier]??.4
  this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(const q of this.meshes)q.n=0
  const a0=floor((p.x-reach)/side),a1=floor((p.x+reach)/side),b0=floor((p.z-reach)/side),b1=floor((p.z+reach)/side)
  for(let b=b0;b<=b1;b++)for(let a=a0;a<=a1;a++){
   const x=a*side,z=b*side,dx=max(0,x-p.x,p.x-x-side),dz=max(0,z-p.z,p.z-z-side),flat=hypot(dx,dz)
   if(flat>reach)continue
   let low=1e9,high=-1e9,grass=0
   for(const u of [0,4,8])for(const v of [0,4,8]){
    const k=4*(wrap(b*8+v,N)*N+wrap(a*8+u,N)),h=this.data[k]
    if(h<low)low=h;if(h>high)high=h;grass+=this.data[k+1]
   }
   if(!grass)continue
   this.box.min.set(x-.8,low-.3,z-.8);this.box.max.set(x+side+.8,high+1.3,z+side+.8)
   if(!this.frustum.intersectsBox(this.box))continue
   const dist=hypot(flat,max(0,p.y-high-1)),q=this.meshes[dist<levels[0].far?0:dist<levels[1].far?1:2]
   if(q.n<1200){q.at.array[q.n*2]=x;q.at.array[q.n*2+1]=z;q.n++}
  }
  for(const q of this.meshes){
   q.m.geometry.instanceCount=q.n;q.m.visible=q.n>0
   if(q.n){q.at.clearUpdateRanges();q.at.addUpdateRange(0,q.n*2);q.at.needsUpdate=true}
  }
 }
 restore(){this.marks.fill(-1e4);this.wear.needsUpdate=true}
 // The four tyres leave flattened tracks that slowly stand up again.
 tick(car,ground,t){
  this.clock=t
  if(!ground||this.i===undefined)return 0
  const p=car.position,f=V(1,0,0).applyQuaternion(car.quaternion)
  let hits=0
  const {reach,track}=stance
  const r=ceil((reach+.6)/mark),ci=Math.round(p.x/mark),cj=Math.round(p.z/mark)
  if(this.mi!==undefined&&(abs(ci-this.mi)>M/2||abs(cj-this.mj)>M/2))this.marks.fill(-1e4)
  // Cells that wrap around to a new place start out untouched.
  else if(this.mi!==undefined)for(let b=0;b<M;b++)for(const [now,was,row] of [[ci,this.mi,false],[cj,this.mj,true]]){
   const n=now-was,s=Math.sign(n)
   for(let q=0;q<abs(n);q++){const e=wrap(was+s*(M/2+q)+(s>0?0:-1),M);this.marks[row?e*M+b:b*M+e]=-1e4}
  }
  this.mi=ci;this.mj=cj
  for(let j=cj-r;j<=cj+r;j++)for(let i=ci-r;i<=ci+r;i++){
   const x=i*mark+mark/2,z=j*mark+mark/2,dx=x-p.x,dz=z-p.z
   if(abs(dx*f.x+dz*f.z)>reach+.25||abs(abs(dx*f.z-dz*f.x)-track)>.2)continue
   const k=wrap(j,M)*M+wrap(i,M),g=this.data[4*(wrap(Math.round(z/cell),N)*N+wrap(Math.round(x/cell),N))+1]
   if(t-this.marks[k]>14&&g>.15)hits++
   this.marks[k]=t
  }
  this.wear.needsUpdate=true
  return hits
 }
}
