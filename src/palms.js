// Coconut palms, fan palms and banana plants. A trunk and its whole crown are one shape and one draw. No two
// look the same: the shader leans the trunk, turns, lifts and drops each frond by where the plant stands.
import * as T from 'three'
import {letGo} from './vault.js'
import {sin,cos,PI,TAU,abs} from './land.js'
import {air} from './sky.js'
import {crisp} from './temporal.js'

const {min,max,hypot,floor}=Math,random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const mix=(a,b,t)=>a+(b-a)*t
// Two stacks of pictures drawn by tools/palms/draw.py: colour with cover, and slope with the light that shines through.
const FROND=0,OLD=1,FAN=2,BARK=3,layers=4,wide=1024,high=2048
const sheets={palmMap:{value:null},palmSlope:{value:null}}
const load=async src=>{const img=new Image();img.src=src;await img.decode();return img}
export async function preparePalms(){
 const files=typeof __PALMS__==='undefined'?[]:__PALMS__
 if(!files.length)return
 const img=await Promise.all(files.map(load)),draw=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high'
  // Pictures start at the bottom row, as the card does.
  return i=>{g.setTransform(1,0,0,-1,0,h);g.drawImage(img[i],0,0,w,h);return g.getImageData(0,0,w,h).data}}
 const big=draw(wide,high),small=draw(wide/2,high/2),area=wide*high*4,colour=new Uint8Array(area*layers),slope=new Uint8Array(area/4*layers)
 for(let k=0;k<layers;k++){
  colour.set(big(k*3),k*area)
  if(k<BARK){const a=big(k*3+1),o=k*area;for(let i=0;i<area;i+=4)colour[o+i+3]=a[i]}
  slope.set(small(k<BARK?k*3+2:k*3+1),k*area/4)
 }
 const stack=(data,w,h,space,sharp)=>{
  const t=new T.DataArrayTexture(data,w,h,layers)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=sharp;t.colorSpace=space;t.needsUpdate=true
  return letGo(t)
 }
 sheets.palmMap.value=stack(colour,wide,high,T.SRGBColorSpace,8);sheets.palmSlope.value=stack(slope,wide/2,high/2,T.NoColorSpace,2)
}
// Which way this one leans, how far, and how tall it is. The distant pictures use the same rule, so a palm keeps
// its place when the picture hands over to the full plant.
const habit=`
 float chance(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 vec3 habit(vec2 home,vec4 stem){float a=6.2832*chance(home+5.3);return vec3(vec2(cos(a),sin(a))*stem.y*mix(stem.z,1.9-stem.z,chance(home)),stem.x*(.24*chance(home+9.2)-.12));}
`
// For the vertex shader of the distant trees: moves the picture's corner p of the plant at place.
const farPalms=habit+`
 void farPalm(inout vec3 p,vec4 place,vec4 kind,vec3 side,float y){
  vec4 stem;if(kind.x==11.)stem=vec4(STEM_PALM);else if(kind.x==12.)stem=vec4(STEM_FAN);else return;
  vec3 h=habit(place.xz,stem);float k=max(0.,y)/stem.x;
  // The first picture of each plant leans to its right, the second towards the eye.
  float drawn=abs(kind.w)<.5?stem.y*(fract(kind.w*7.)>.5?-1.:1.):0.;
  p+=place.w*k*(side*(dot(h.xy,side.xz)-drawn)+vec3(0.,h.z,0.));
 }
`
// Moves the plant: lean and height of this one, then the wind. Shared by the picture and its shadow.
const motion=`
 attribute vec3 leafAt,across;attribute vec4 move;uniform float clockTime;uniform vec4 stem;varying vec3 palmUV,palmTint;
${habit}
 float spine(float k,float bend){return mix(k*k,k*(2.-k),bend);}
`
const pose=`
 vec3 transformed=position;palmUV=leafAt;palmTint=vec3(-1.);
 {
  vec2 home=vec2(1.7,3.1);
  #ifdef USE_INSTANCING
   home=instanceMatrix[3].xz;
   float h2=chance(home+3.7);vec3 h=habit(home,stem);
   vec3 top=vec3(stem.y*spine(1.,.6),stem.x,0.),rel=transformed-top;
   if(move.w>.5){
    float a=chance(home+move.w*.37),b=chance(home+move.w*.71)-.5,turn=(a-.5)*.62,c=cos(turn),s=sin(turn);
    rel.xz=vec2(c*rel.x+s*rel.z,c*rel.z-s*rel.x);
    rel.y+=b*.34*length(rel.xz);
    // Some fronds have dropped already.
    if(fract(a*7.)<stem.w)rel*=.001;
    transformed=top+rel;
   }
   vec3 lean=vec3(h.x,0.,h.y)*mat3(instanceMatrix)/length(instanceMatrix[0].xyz);
   transformed+=lean*spine(move.x,h2)-vec3(stem.y*spine(move.x,.6),0.,0.);
   transformed.y+=h.z*move.x;
   palmTint=mix(vec3(1.),mix(vec3(.80,.92,.92),vec3(1.10,1.02,.78),h2),step(.5,move.w)*.8);
  #endif
  float gust=.6+.4*sin(clockTime*.47+home.x*.031+home.y*.027),t=move.y,free=t*t,far=home.x*.23+home.y*.61;
  transformed.xz+=stem.x*.0085*move.x*move.x*gust*vec2(sin(clockTime*.83+far),.7*sin(clockTime*.67+far*1.3));
  float id=move.w*2.4;
  transformed.y+=free*gust*.13*sin(clockTime*1.7+id*1.7+far);
  transformed+=across*(free*gust*.11*sin(clockTime*1.25+id+far));
  // Leaflets tremble along the frond, most at their tips.
  transformed.y+=abs(move.z)*gust*.030*sin(clockTime*5.3+t*19.+id*3.+move.z*2.);
 }`
const cover=`
 // Smaller sizes of the picture lose thin leaflets: raise the cover to match, so far crowns stay as full.
 vec2 texel=palmUV.xy*vec2(${wide}.,${high}.),ax=dFdx(texel),ay=dFdy(texel);
 float qa=dot(ax,ax),qb=dot(ay,ay),level=.5*log2(max(1.,max(min(qa,qb),max(qa,qb)/64.)));
`
const uniforms=stem=>({...air,...sheets,stem:{value:new T.Vector4(...stem)}})
function material(stem){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaToCoverage:true})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms(stem))
  s.vertexShader=motion+'varying vec3 vAcross;\n'+s.vertexShader.replace('#include <begin_vertex>',pose+`
   vec3 sideways=across;
   #ifdef USE_INSTANCING
    sideways=mat3(instanceMatrix)*sideways;
   #endif
   vAcross=normalMatrix*sideways;`)
  s.fragmentShader='#define THIN_LEAF\nprecision highp sampler2DArray;uniform sampler2DArray palmMap,palmSlope;uniform vec3 solar;uniform float moonlight;varying vec3 palmUV,palmTint,vAcross;float palmThin,palmGloss;\n'+s.fragmentShader
   .replace('#include <lights_lambert_pars_fragment>',T.ShaderChunk.lights_lambert_pars_fragment.replace('#define RE_Direct\t',`
   // Glossy leaves: light on the near side, light that comes through from behind, and a sheen.
   void RE_Direct_Palm(const in IncidentLight l,const in vec3 p,const in vec3 n,const in vec3 v,const in vec3 c,const in LambertMaterial m,inout ReflectedLight r){
    float d=dot(n,l.direction);
    r.directDiffuse+=max(0.,d)*l.color*BRDF_Lambert(m.diffuseColor);
    if(palmGloss>0.){
     float through=max(0.,-d)*.36+.6*pow(max(1e-4,dot(v,-l.direction)),4.);
     r.directDiffuse+=through*palmThin*(1.-.7*moonlight)*l.color*BRDF_Lambert(m.diffuseColor)*vec3(1.12,1.25,.55);
     float shine=max(0.,dot(n,normalize(v+l.direction)));shine*=shine;shine*=shine;shine*=shine;shine*=shine;
     r.directSpecular+=l.color*shine*shine*palmGloss*max(0.,d);
    }
   }
   #define RE_Direct\t`).replace('RE_Direct_Lambert\n','RE_Direct_Palm\n'))
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    ${cover}
    vec4 leaf=texture(palmMap,palmUV);
    bool wood=palmUV.z>2.5;
    float open=wood?1.:leaf.a*(1.+.20*level);
    if(open<.16)discard;
    diffuseColor.a=wood?1.:clamp((open-.44)/max(fwidth(open),.0001)+.5,0.,1.);
    diffuseColor.rgb*=leaf.rgb;
    // Not one of many: this is the picture for the distance. Solid edges, and the light that shines through stays in it.
    if(palmTint.r<0.){diffuseColor.a=step(.45,open);if(open<.45)discard;if(!wood)diffuseColor.rgb*=vec3(1.38,1.32,1.08);}
    else diffuseColor.rgb*=palmTint;
    vec3 tilt=texture(palmSlope,palmUV).rgb;palmThin=wood?0.:tilt.b;palmGloss=wood?0.:.13/(1.+.8*level);
    if(wood)diffuseColor.rgb*=.35+.65*tilt.b;`)
   .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
    {
     vec2 g=(tilt.xy*2.-1.)*(wood?1.1:1.)/(1.+.12*level);
     vec3 T0=vAcross-normal*dot(vAcross,normal);T0/=max(length(T0),1e-4);vec3 B0=cross(normal,T0);
     normal=normalize(normal*sqrt(max(.05,1.-dot(g,g)))+T0*g.x+B0*g.y);
     if(!gl_FrontFacing)normal=-normal;
    }`)
   .replace('#include <opaque_fragment>',`
    outgoingLight+=reflectedLight.directSpecular;
    if(!wood){
     // The sky mirrored in the wax of the leaf.
     float slant=1.-max(0.,dot(normalize(vViewPosition),normal));
     outgoingLight+=reflectedLight.indirectDiffuse/max(diffuseColor.rgb,vec3(.02))*(.012+.05*slant*slant*slant);
    }
    #include <opaque_fragment>`)
  crisp(s)
 }
 return mat
}
function shadow(stem){
 const mat=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms(stem))
  s.vertexShader=motion+s.vertexShader.replace('#include <begin_vertex>',pose)
  s.fragmentShader='precision highp sampler2DArray;uniform sampler2DArray palmMap;varying vec3 palmUV,palmTint;\n'+s.fragmentShader.replace('#include <map_fragment>','if(palmUV.z<2.5&&texture(palmMap,palmUV).a<.36)discard;')
 }
 return mat
}
class Shape{
 constructor(far){this.far=far;this.p=[];this.n=[];this.c=[];this.l=[];this.a=[];this.m=[];this.ix=[]}
 get size(){return this.p.length/3}
 point(p,n,c,uv,a,m){this.p.push(...p);const k=hypot(...n)||1;this.n.push(n[0]/k,n[1]/k,n[2]/k);this.c.push(...c);this.l.push(...uv);this.a.push(...a);this.m.push(...m)}
 grid(first,rows,cols){for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=first+i*(cols+1)+j,b=a+cols+1;this.ix.push(a,a+1,b,b,a+1,b+1)}}
 // A round stem up the y axis. line: [height, radius, colour]; spine gives where its middle is.
 stem(line,n,{H,spine,long,layer=BARK,box=[0,0,1,1],move=1}){
  const first=this.size,c=new T.Color()
  for(const [y,r,tone] of line){
   const k=max(0,min(1,y/H)),x=spine(k);c.set(tone)
   for(let j=0;j<=n;j++){const a=TAU*j/n,u=cos(a),w=sin(a);this.point([x+u*r,y,w*r],[u,.05,w],[c.r,c.g,c.b],[box[0]+box[2]*(1-j/n),box[1]+box[3]*(y/long),layer],[w,0,-u],[k*move,0,0,0])}
  }
  this.grid(first,line.length-1,n)
 }
 // One leaf: a bent rib with a folded blade on both sides. lift and fall: angle of the inner and outer half of the
 // blade in degrees above its plane, at the foot and at the tip.
 leaf([x,y,z],a,{length,width,rise,bend,power=1.3,twist=0,lift=[20,10],fall=[-10,-40],box,layer,segs,from,to,id,k=1,centre=[x,y,z],shade=.55,soft=.3}){
  const first=this.size,c1=new T.Color(from),c2=new T.Color(to),c=new T.Color(),fine=!this.far
  const cross=fine?[-1,-.46,0,.46,1]:[-1,0,1],rad=PI/180,step=length/segs
  let px=x,py=y,pz=z
  for(let i=0;i<=segs;i++){
   const t=i/segs,e=max(-88,rise-bend*t**power)*rad,q=twist*t*rad
   const d=[cos(a)*cos(e),sin(e),sin(a)*cos(e)],s0=[-sin(a),0,cos(a)],n0=[s0[1]*d[2]-s0[2]*d[1],s0[2]*d[0]-s0[0]*d[2],s0[0]*d[1]-s0[1]*d[0]]
   const S=s0.map((v,j)=>v*cos(q)+n0[j]*sin(q)),N=n0.map((v,j)=>v*cos(q)-s0[j]*sin(q))
   const f1=mix(...lift,t)*rad,f2=mix(...fall,t)*rad
   c.copy(c1).lerp(c2,t).multiplyScalar(mix(shade,1,min(1,t*2.6)))
   for(const w of cross){
    const s=Math.sign(w),r=abs(w),inner=fine?min(r,.46):r*.5,outer=fine?max(0,r-.46):r*.5,h=width/2
    const o=s*(inner*cos(f1)+outer*cos(f2))*h,v=(inner*sin(f1)+outer*sin(f2))*h,f=!w?0:r<1&&fine?(f1+f2)/2:fine?f2:(f1+f2)/2
    const p=[px+S[0]*o+N[0]*v,py+S[1]*o+N[1]*v,pz+S[2]*o+N[2]*v]
    // The crown shades partly as one round body, so single cards never flash.
    const out=[p[0]-centre[0],p[1]-centre[1]+.4,p[2]-centre[2]],m=hypot(...out)||1
    const nn=N.map((q,j)=>q*cos(f)-s*S[j]*sin(f)+soft*out[j]/m)
    this.point(p,nn,[c.r,c.g,c.b],[box[0]+box[2]*(.5+w*.5),box[1]+box[3]*t,layer],S.map((q,j)=>q*cos(f)+s*N[j]*sin(f)),[k,t,w,id])
   }
   const e1=max(-88,rise-bend*(t+.5/segs)**power)*rad
   px+=cos(a)*cos(e1)*step;py+=sin(e1)*step;pz+=sin(a)*cos(e1)*step
  }
  this.grid(first,segs,cross.length-1)
 }
 ball([x,y,z],r,tone,long=1.2){
  const first=this.size,c=new T.Color(tone),n=5,m=3
  for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){const b=PI*i/m,a=TAU*j/n,u=[sin(b)*cos(a),-cos(b),sin(b)*sin(a)],g=.62+.38*(i/m);this.point([x+u[0]*r,y+u[1]*r*long,z+u[2]*r],u,[c.r*g,c.g*g,c.b*g],[.76+.22*j/n,.02+.4*i/m,FAN],[sin(a),0,-cos(a)],[1,0,0,0])}
  this.grid(first,m,n)
 }
 done(){
  const g=new T.BufferGeometry()
  for(const [name,a,n] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['leafAt',this.l,3],['across',this.a,3],['move',this.m,4]])g.setAttribute(name,new T.Float32BufferAttribute(a,n))
  g.setIndex(this.ix)
  // Room for the plants that lean further than this one.
  g.computeBoundingSphere();g.boundingSphere.radius+=1.4
  return g
 }
}
// stem: height, lean, least share of that lean, share of fronds already lost.
const plants={
 palm:{stem:[7.2,.95,.12,.10],seed:41,build(s,rnd,far,H,spine){
  const x=spine(1),line=[],rings=far?4:11
  for(let i=0;i<=rings;i++){const y=-.4+(H+.32)*(i/rings)**(far?1:1.12);line.push([y,.098+.055*(1-y/H)+.15*Math.exp(-max(0,y)/.32),i>rings-1?0x7d6248:0xffffff])}
  s.stem(line,far?5:10,{H,spine,long:2.05})
  // Brown fibre and the stubs of old fronds under the crown.
  if(!far)s.stem([[H-.55,.115,0x9a7a52],[H-.2,.17,0x8a6a42],[H+.08,.13,0x7f7a40],[H+.3,.03,0x8d9550]],8,{H,spine,long:.9,layer:FAN,box:[.76,.02,.22,.4]})
  const n=27,centre=[x,H+.1,0]
  for(let j=0;j<n;j++){
   const age=j/(n-1),a=j*2.39996+.3*rnd(),q=rnd(),side=rnd()<.5?-1:1
   if(far&&j%3===2){rnd();rnd();rnd();continue}
   s.leaf([x+.07*cos(a),H+.16-.30*age,.07*sin(a)],a,{length:mix(2.5,3.5,min(1,age*2.4))*(.92+.16*q),width:far?1.85:1.62,rise:mix(84,-14,age**.85)+8*(rnd()-.5),bend:mix(42,88,age**.7)+16*(rnd()-.5),
    twist:side*(18+52*rnd()),lift:[mix(42,8,age),mix(26,-14,age)],fall:[mix(24,-46,age),mix(-6,-74,age)],box:[0,0,1,1],layer:FROND,segs:far?3:6,id:j+1,centre,
    from:0xffffff,to:j<4?0xf6ffb8:age>.8?0xfff0b0:0xffffff})
  }
  // Dead fronds hang against the trunk.
  for(let j=0;j<(far?2:4);j++){const a=j*1.83+.9;s.leaf([x+.10*cos(a),H-.22,.10*sin(a)],a,{length:2.5+.5*rnd(),width:1.0,rise:-18-22*rnd(),bend:62,power:.55,twist:50*(rnd()-.5),lift:[-30,-50],fall:[-60,-80],box:[0,0,.5,1],layer:OLD,segs:far?2:5,id:40+j,centre,from:0xc0b4a8,to:0xf0e4d4,soft:.1})}
  if(far)return
  for(let b=0;b<3;b++){
   const a=b*2.2+.5
   for(let j=0;j<3+b%2;j++){const r=.20+.07*(j%2),q=a+(j-2)*.23;s.ball([x+cos(q)*r,H-.20-.11*(j%3)-.03*b,sin(q)*r],.088+.018*rnd(),b===2?0x9a7440:j%2?0x8fa048:0x74893c)}
   s.leaf([x+.1*cos(a+.9),H-.02,.1*sin(a+.9)],a+.9,{length:.95,width:.34,rise:38,bend:95,box:[.51,.01,.23,.48],layer:FAN,segs:4,id:60+b,centre,from:0xa8a890,to:0xb4b488,lift:[0,0],fall:[0,0]})
  }
 }},
 fan:{stem:[7.3,.16,-.6,.06],seed:97,build(s,rnd,far,H,spine){
  const x=spine(1),line=[],rings=far?3:8
  for(let i=0;i<=rings;i++){const y=-.4+(H+.3)*i/rings;line.push([y,.135+.06*(1-y/H)+.13*Math.exp(-max(0,y)/.4),0xd8c4ae])}
  s.stem(line,far?5:10,{H,spine,long:1.3})
  const centre=[x,H,0],n=30
  const leaf=(a,y,rise,bend,o,id)=>{
   // A long thorny stalk carries a round pleated blade.
   s.leaf([x+.08*cos(a),y,.08*sin(a)],a,{length:2.0,width:1.62,rise,bend,twist:40*(rnd()-.5),box:[0,.5,1,.5],layer:FAN,segs:far?2:4,id,centre,...o})
  }
  for(let j=0;j<n;j++){const age=j/(n-1);leaf(j*2.39996+.25*rnd(),H+.12-.3*age,mix(80,-28,age)+10*(rnd()-.5),mix(20,62,age),{power:1.8,lift:[26,20],fall:[12,-24],from:0xffffff,to:age>.85?0xffe6a0:0xffffff},j+1)}
  // The skirt of dead leaves.
  const m=far?9:15
  for(let j=0;j<m;j++){const v=j/m;leaf(j*2.39996,H-.30-1.5*v,-46-16*rnd(),42,{length:1.15,width:far?1.3:1.0,power:.5,box:[0,0,.5,.45],lift:[-20,-30],fall:[-30,-60],segs:far?1:2,from:0xb8a898,to:0xdccab8,shade:.45,soft:.2},0)}
 }},
 banana:{stem:[1.75,.12,-.5,.12],seed:151,build(s,rnd,far,H,spine){
  const x=spine(1),centre=[x,H,0]
  s.stem([[-.2,.15,0x8c7a4c],[.3,.135,0xa09a56],[1.1,.105,0xa6b060],[H+.1,.05,0xa8bc68]],far?5:9,{H,spine,long:2.2,layer:FAN,box:[.76,.02,.22,.4]})
  for(let j=0;j<11;j++){
   const age=j/10,a=j*2.39996+.4*rnd(),torn=j%3?0:.5
   s.leaf([x+.03*cos(a),H-.10-.25*age,.03*sin(a)],a,{length:mix(1.35,1.95,min(1,age*2))*(.9+.2*rnd()),width:mix(.42,.66,min(1,age*2)),rise:mix(86,34,age),bend:mix(30,112,age),power:1.6,twist:60*(rnd()-.5),lift:[mix(46,20,age),mix(30,-6,age)],fall:[mix(36,2,age),mix(10,-36,age)],
    box:[.5+.012,torn,.476,.497],layer:OLD,segs:far?3:5,id:j+1,centre,from:0xf4ffd8,to:age>.85?0xffe0a0:0xffffff,shade:.7})
  }
  // One dry leaf hangs down the stem.
  s.leaf([x,H-.3,0],2.1,{length:1.3,width:.40,rise:-30,bend:55,power:.5,lift:[-40,-50],fall:[-60,-80],box:[.512,0,.476,.497],layer:OLD,segs:far?2:5,id:30,centre,from:0xe89a78,to:0xc88a68})
 }}
}
const four=v=>v.map(x=>x.toFixed(3)).join()
export const palmGLSL=farPalms.replace('STEM_PALM',four(plants.palm.stem)).replace('STEM_FAN',four(plants.fan.stem))
export function growPalm(name,far){
 const plant=plants[name],{stem:[H,lean]}=plant,s=new Shape(far)
 plant.build(s,random(plant.seed),far,H,k=>lean*mix(k*k,k*(2-k),.6))
 plant.material??=material(plant.stem);plant.shadow??=shadow(plant.stem)
 return [{geometry:s.done(),material:plant.material,customDepthMaterial:plant.shadow}]
}
