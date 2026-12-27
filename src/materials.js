import * as T from 'three'
import {air,skyGLSL} from './sky.js'
import {bounds,V,solids,clamp,sin,cos} from './land.js'
import {climate,climateGLSL} from './climate.js'
import {scans,scanGLSL} from './scans.js'
import {bark,barkGLSL} from './bark.js'
import {steady} from './lamps.js'

// Ground-level sky visibility from the footprints of the actual colliders.
// Bake once after world assembly. The contact skirt is independent of sun
// azimuth, so the ground stays anchored as shadows slide around and at night.
export const shelter={value:null}
export function bakeShelter(){
 const scale=1.5,w=(bounds.maxX-bounds.minX)*scale,h=(bounds.maxZ-bounds.minZ)*scale
 const data=new Uint8Array(w*h).fill(255)
 for(const shape of solids){
  const {x,z,r}=shape
  if(shape.h<.4)continue
  const trunk=shape.w<.65&&shape.d<.65&&shape.h>2
  const spread=trunk?1.85:clamp(shape.h*.6,.46,2.4)
  const rx=shape.w*.5,rz=shape.d*.5,range=(rx+rz+spread)*scale
  const cx=(x-bounds.minX)*scale,cz=(z-bounds.minZ)*scale,c=cos(r),s=sin(r)
  for(let j=Math.max(0,Math.floor(cz-range));j<Math.min(h,cz+range);j++){
   for(let i=Math.max(0,Math.floor(cx-range));i<Math.min(w,cx+range);i++){
    const dx=(i+.5-cx)/scale,dz=(j+.5-cz)/scale
    const a=Math.max(0,Math.abs(dx*c-dz*s)-rx),b=Math.max(0,Math.abs(dx*s+dz*c)-rz)
    const v=Math.max(0,1-Math.sqrt(a*a+b*b)/spread)
    const k=j*w+i
    data[k]=Math.min(data[k],255*(1-v*v*(trunk?.61:.75)))
   }
  }
 }
 const tex=new T.DataTexture(data,w,h,T.RedFormat)
 tex.magFilter=tex.minFilter=T.LinearFilter
 tex.needsUpdate=true
 shelter.value=tex
}

// Batching retains the local grain coordinates on timber, aggregate and
// masonry. These coordinates stay attached even to rotated bridges and logs.
export function finish(m,type,axis=0){
 m.userData.finish={type,axis}
 return m
}
// Rock shapes also serve as ducks, statues and flower heads. Only earthy colours are real stone.
const hue={}
function stony(c){c.getHSL(hue,T.SRGBColorSpace);return hue.l>.13&&hue.l<.72&&(hue.s<.16||hue.h<.15&&hue.s<.66)}
export function addGrain(m,g){
 const p=g.attributes.position
 const f=m.userData.finish
 const a=new Float32Array(p.count*3)
 if(f){
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)*m.scale.x,y=p.getY(i)*m.scale.y,z=p.getZ(i)*m.scale.z
   const u=[x,y,z][f.axis],v=[z+y,x+z,x+y][f.axis]
   a[i*3]=u+m.position.x*1.73
   a[i*3+1]=v+m.position.z*.71+m.position.x*.593
   a[i*3+2]=f.type===2&&!stony(m.material.color)?2.3:f.type
  }
 }
 g.setAttribute('grain',new T.BufferAttribute(a,3))
}
export function sceneryMaterial(){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.83})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,climate,scans,bark)
  s.vertexShader='attribute vec3 grain; varying vec3 uvMaterial, surfaceP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   uvMaterial=grain;surfaceP=position;
   #ifdef USE_INSTANCING
    surfaceP=(instanceMatrix*vec4(position,1.)).xyz;
   #endif
  `)
  s.fragmentShader=skyGLSL+climateGLSL+scanGLSL+barkGLSL+'varying vec3 uvMaterial,surfaceP;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 world=surfaceP.xz+surfaceP.y*vec2(.31,.83);
   vec2 side=surfaceP.xy+surfaceP.z*vec2(-.77,.21);
   vec3 micro=texture2D(noiseMap,world*.107).rgb-.5;
   float relief=micro.g*.075;
   float polished=0.,stoneOpen=1.;vec3 stoneGrade=vec3(0.),stepX=dFdx(surfaceP),stepY=dFdy(surfaceP);
   if(uvMaterial.z>.5&&uvMaterial.z<1.5){
    vec2 board=uvMaterial.xy;
    float wave=noiseAt(board*vec2(.78,3.8));
    float knot=length(vec2(fract(board.x*.65)-.54,fract(board.y*1.67)-.46));
    float ring=exp(-knot*10.);
    board.y+=.028*wave+.046*ring;
    float fiber=texture2D(noiseMap,board*vec2(.007,.28)).g;
    float grain=sin(board.y*137.+wave*4.+ring*6.)*.45+.55;
    relief=.36*fiber+.23*grain+.39*wave-.47;
    diffuseColor.rgb*=vec3(.69,.78,.85)*(.96+relief*.97-.66*ring);
    polished=.22;
   }else if(uvMaterial.z>6.5){
    // A staggered run of individual weathered slates along each roof batten.
    vec2 tile=vec2(uvMaterial.x*2.64,surfaceP.y*6.99);
    tile.x+=.5*mod(floor(tile.y),2.);
    vec2 local=fract(tile);
    float joint=max(1.-smoothstep(.0,.055,local.x),1.-smoothstep(.0,.14,local.y));
    float tone=noiseAt(floor(tile)*3.13);
    relief=.41*tone-.27*joint+.13*micro.g;
    diffuseColor.rgb*=.72+relief-.33*joint;
    polished=.23;
   }else if(uvMaterial.z>5.5){
    float patina=noiseAt(side*vec2(2.7,.82))*.57+noiseAt(side*5.2)*.34+micro.g*.15;
    float soot=smoothstep(.56,.82,patina);
    vec2 brick=vec2((surfaceP.x+surfaceP.z)*1.32,surfaceP.y*3.6);
    brick.x+=.5*mod(floor(brick.y),2.);
    float seam=max(abs(fract(brick.x)-.5),abs(fract(brick.y)-.5));
    relief=.21*patina+.11*micro.r-.17*smoothstep(.433,.51,seam);
    diffuseColor.rgb*=(.89+relief)*(1.-.33*soot);
   }else if(uvMaterial.z>4.5){
    vec2 course=vec2((surfaceP.x+surfaceP.z)*1.09,surfaceP.y*3.1);
    course.x+=.5*mod(floor(course.y),2.);
    vec2 joint=abs(fract(course)-.5);
    float mortar=smoothstep(.43,.5,max(joint.x,joint.y));
    relief=.31*micro.r+.43*noiseAt(floor(course))-.27*mortar;
    diffuseColor.rgb*=.79+relief;
   }else if(uvMaterial.z>3.5){
    // Photographed bark. The hollows stay dark, and algae and moss cover the damp side.
    vec3 up=inverseTransformDirection(normalize(vNormal),viewMatrix);
    float light=barkAt(floor((uvMaterial.z-4.)*10.+.5),surfaceP,up,stepX,stepY,stoneGrade);
    diffuseColor.rgb*=.12+2.2*light;stoneOpen=clamp(.35+1.4*light,.35,1.);polished=-.10;
    float moss=liesAt(surfaceP.xz).z*smoothstep(.55,.95,noiseAt(side*vec2(1.9,.55))*.62+micro.g+.42*dot(up,vec3(-.45,.45,-.77))+.22);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.070,.094,.026)*(.5+1.5*light),moss*.8);
   }else if(uvMaterial.z>2.5){
    // Keep the inner canopy dark and mottled between the moving leaves.
    relief=noiseAt(world*5.7)*.58+noiseAt(side*9.7)*.57+micro.r*.42-.54;
    diffuseColor.rgb*=.62+relief*.74;
   }else if(uvMaterial.z>1.5&&uvMaterial.z<2.1){
    // Stone: the same scans and local tone as the cliffs, so boulders look broken off them.
    float range=length(surfaceP-cameraPosition);
    vec3 up=inverseTransformDirection(normalize(vNormal),viewMatrix);
    vec4 soilHere,rockHere,lies=liesAt(surfaceP.xz);climateAt(surfaceP.xz,soilHere,rockHere);
    Rock r=looseRock(surfaceP,up,stepX,stepY,range);
    vec3 own=diffuseColor.rgb;float light=dot(own,vec3(.3,.6,.1));
    vec3 tone=mix(own,rockHere.rgb*mix(1.,light/max(.02,dot(rockHere.rgb,vec3(.3,.6,.1))),.45),.75);
    diffuseColor.rgb=tone*r.tone;stoneGrade=r.grade;stoneOpen=r.open;polished=.12-.2*(r.rough-.5);
    // Moss and lichen on damp tops, dust and sand on dry ones.
    vec3 n=bend(up,r.grade);float cover=texture2D(noiseMap,world*.0061).g,top=smoothstep(.25,.85,n.y+.5*(cover-.5));
    float moss=lies.z*(1.-rockHere.a)*smoothstep(.34,.66,cover*.5+.32*top+.16*lies.z);
    if(moss>.01){vec2 q=vec2(surfaceP.x+surfaceP.z*.6,surfaceP.y-surfaceP.z*.8)/2.1,qx=vec2(stepX.x+stepX.z*.6,stepX.y-stepX.z*.8)/2.1,qy=vec2(stepY.x+stepY.z*.6,stepY.y-stepY.z*.8)/2.1;
     Scan m=scanAt(MOSS,q,qx,qy);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.105,.118,.052),vec3(.062,.082,.022),lies.z*lies.z)*m.tone*1.2,moss*(.35+.6*smoothstep(.75,1.25,m.tone.g)));}
    diffuseColor.rgb=mix(diffuseColor.rgb,soilHere.rgb*.92,(1.-soilHere.a)*(1.-rockHere.a)*top*.38);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.755,.825),smoothstep(.35,.7,rockHere.a)*smoothstep(.55,.8,n.y+.3*(cover-.5)));
   }else if(uvMaterial.z>1.5){
    float veins=noiseAt(world*1.91)+noiseAt(side*2.46)-1.;
    float band=sin(surfaceP.y*14.+surfaceP.z*2.8+veins*1.48);
    float seam=smoothstep(.89,1.,band)*smoothstep(-.4,.7,veins);
    float pits=texture2D(noiseMap,side*.045).b-.5;
    relief=.38*veins+.37*micro.b+.31*pits-.42*seam;
    diffuseColor.rgb*=.94+relief*.92;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.088,.12,.041),smoothstep(.29,.87,veins)*.58);
   }else{
    diffuseColor.rgb*=.97+micro.g*.095;
   }
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor-polished-relief*.29,.33,.96);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 bump=vec2(dFdx(relief),dFdy(relief));
   normal=normalize(normal-vec3(bump,0.)*.29);
   if(dot(stoneGrade,stoneGrade)>.000001)normal=normalize(mat3(viewMatrix)*bend(inverseTransformDirection(normal,viewMatrix),stoneGrade));
  `).replace('#include <aomap_fragment>',`
   reflectedLight.indirectDiffuse*=stoneOpen;reflectedLight.indirectSpecular*=stoneOpen;reflectedLight.directDiffuse*=mix(1.,stoneOpen,.6);reflectedLight.directSpecular*=stoneOpen;
  `).replace('#include <opaque_fragment>',`
   // Warm sand bounce on vertical shaded faces and cooler skylight on tops.
   vec3 wn=inverseTransformDirection(normal,viewMatrix);
   outgoingLight*=sunCover(surfaceP);
   outgoingLight+=diffuseColor.rgb*vec3(.14,.099,.062)*(1.-max(0.,wn.y))*(1.-moonlight*.9);
   #include <opaque_fragment>
  `)
 }
 return mat
}

export const probe={value:null},hasProbe={value:false}
// Where the reflections were captured, how high the road is there, and the size of the room when indoors.
export const mirrorSpace={probeAt:{value:V(0,1.24,0)},floorY:{value:0},room:{value:new T.Vector4()},
 // Where each side of the surroundings was seen from: they are renewed in turn, while the car drives on. sharp: how many times finer than 256 they are, as a power of two.
 seenFrom:{value:Array.from({length:6},()=>V(0,1.24,0))},sharp:{value:0}}
// Soft light panels along both sides of the player's car on the home screen: x, z across the car, and their strength.
// Only its reflections show them, so that at night too the paint looks as it was chosen.
export const studio={value:new T.Vector3(0,1,0)}
const reflections=`uniform vec3 studio;uniform samplerCube probe;uniform bool hasProbe;uniform vec3 probeAt;uniform float floorY;uniform vec4 room;uniform vec3 seenFrom[6];uniform float sharp;
 // Clear lacquer lets the paint through face-on and is a mirror at a shallow angle.
 float lacquerAt(float slant){
  // In full daylight everything around is bright: the paint itself has to win from it.
  float day=(1.-moonlight)*(1.-dusk);return .04+mix(.42,.5,day)*pow(slant,5.);
 }
 // What the lacquer shows over the paint. A deep blue sky pales on it, or it would turn warm paints purple.
 vec3 varnish(vec3 under,vec3 clean,float lacquer){
  clean/=1.+mix(1.1,.5,(1.-moonlight)*(1.-dusk))*dot(clean,vec3(.25,.6,.15)); // lamps and white clouds give a glint and do not bleach the panels
  return under*(1.-lacquer*.7)+mix(vec3(dot(clean,vec3(.25,.6,.15))),clean,.55+.45*lacquer)*lacquer;}
 // No paint gives back all the light it gets. Bright panels level off below white, so that their shape stays visible
 // and only the glints on them bloom.
 vec3 settle(vec3 c){float t=max(c.r,max(c.g,c.b)),a=.24,b=.68;return t>a?c*(a+(b-a)*(1.-exp((a-t)/(b-a))))/t:c;}
 // What a mirror at this point would show. Rays that meet the road, or a wall of the garage, are
 // bent to the spot they really hit, so reflections slide over the panels as the car or the viewer moves.
 vec3 seen(vec3 at,vec3 R,float blur){
  if(!hasProbe){vec3 sky=atmosphere(R);return mix(horizon*.25,sky,smoothstep(-.18,.08,R.y));}
  vec3 ray=R;float shade=1.;
  float lift=max(.03,at.y-floorY),run=R.y<-.004?lift/-R.y:1e3;
  if(room.w>.5){
   vec3 low=vec3(-room.x,floorY,-room.z),high=vec3(room.x,floorY+room.y,room.z),d=mix(vec3(1e-4),R,step(vec3(1e-4),abs(R)));
   vec3 t=max((low-at)/d,(high-at)/d);ray=at+R*max(.1,min(t.x,min(t.y,t.z)))-probeAt;
  }else if(run<60.){
   ray=at+R*run-probeAt;vec3 a=abs(ray);int side=a.x>a.y&&a.x>a.z?(ray.x>0.?0:1):a.y>a.z?(ray.y>0.?2:3):ray.z>0.?4:5;
   ray+=probeAt-seenFrom[side];
  }
  // Close to the car the road lies in its shadow.
  shade=mix(.16,1.,smoothstep(.0,1.7,run*length(R.xz)));
  // Where the surface bends quickly, one pixel shows a wide part of the surroundings.
  float spread=log2(1.+90.*max(length(dFdx(R)),length(dFdy(R))));
  vec3 c=textureLod(probe,ray,max(blur>0.?blur+sharp:0.,spread+sharp-.6)).rgb*shade;
  if(studio.z>0.){
   float e=.05+.075*blur,side=abs(dot(normalize(R.xz+vec2(1e-4)),studio.xy));
   c+=vec3(.93,.97,1.)*studio.z*smoothstep(.14-e,.14+e,R.y)*(1.-smoothstep(.60-e,.60+e,R.y))*smoothstep(.30-e,.62+e,side);
   c+=vec3(1.,.97,.93)*studio.z*.2*smoothstep(.86-e,.93+e,R.y);
  }
  return c;
 }
`
// How much of the metal shows, by how light the paint is: all of it up to silver, almost none in white.
const flecks='float fleck=1.-.88*smoothstep(.36,.66,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));'
export function vehicleFinish(color,kind){
 const clear=kind==='tint'||kind==='lens'||kind==='taillens',window=kind==='glass'||clear,paint=kind==='paint'
 const mat=new T.MeshPhysicalMaterial({
  color,metalness:window?.0:paint?.22:.86,roughness:window?.06:paint?.42:.3,
  clearcoat:window?.7:paint?1:0,clearcoatRoughness:window?.03:.035
 })
 if(paint)mat.specularIntensity=0 // under lacquer only the metal flakes shine
 // See-through glass: the cabin shows at a steep angle, the sky at a shallow one.
 if(clear)Object.assign(mat,{transparent:true,opacity:kind==='lens'?.12:kind==='taillens'?.72:.5})
 // Paint can be polished, satin, matte, chrome or change colour with the angle.
 const look=paint?{gloss:{value:1},mirror:{value:0},flipping:{value:0},haze:{value:1.1},spread:{value:3.6},flip:{value:new T.Color(color)}}:null
 mat.userData.look=look
 mat.customProgramCacheKey=()=>kind
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,{probe,hasProbe,studio},mirrorSpace,look);if(kind==='taillens')steady(s)
  // Very small triangles would otherwise take their direction from beside themselves and sparkle.
  s.vertexShader=(paint?'varying vec3 paintAt;\n':'')+s.vertexShader.replace('#include <normal_pars_vertex>','centroid varying vec3 vNormal;').replace('#include <begin_vertex>','#include <begin_vertex>'+(paint?'\npaintAt=position;':''))
  s.fragmentShader=skyGLSL+reflections+(look?'varying vec3 paintAt;uniform float gloss,mirror,flipping,haze,spread;uniform vec3 flip;':'')+'\n'+s.fragmentShader.replace('#include <normal_pars_fragment>','centroid varying vec3 vNormal;').replace('#include <opaque_fragment>',`
   vec3 eye=normalize(vViewPosition);
   float facing=clamp(dot(eye,normal),0.,1.),slant=1.-facing;
   vec3 R=inverseTransformDirection(reflect(-eye,normal),viewMatrix),N=inverseTransformDirection(normal,viewMatrix);
   vec3 at=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
   // Indoors the lamps are in the reflection already.
   if(room.w>.5)outgoingLight=totalDiffuse+totalEmissiveRadiance;
   ${paint?`// White is solid paint: flakes in it would mirror the whole street and look like chrome.
   ${flecks}
   // Three layers. Pigment lit by the whole surroundings, metal flakes that mirror them softly in the
   // paint's own colour, and clear lacquer: almost invisible face-on, a mirror at a shallow angle.
   vec3 pigment=diffuseColor.rgb;
   pigment=mix(pigment,flip,flipping*smoothstep(.25,.95,slant));
   outgoingLight*=mix(vec3(1.),pigment/max(vec3(.02),diffuseColor.rgb),flipping);
   // Light at an angle passes through more pigment: edges turn deeper and richer.
   vec3 deep=pigment*mix(vec3(1.),pigment/max(.02,max(pigment.r,max(pigment.g,pigment.b))),slant*.7);
   vec3 around=seen(at,N,5.5),soft=seen(at,R,spread);
   float metal=metalnessFactor*fleck;
   float flake=metal*(.22+1.5*facing*facing)*(room.w>.5?1.:1.-.45*max(moonlight,dusk));
   outgoingLight=outgoingLight*mix(.86,.62+.5*facing,metal)*mix(vec3(1.),pigment/max(.02,max(pigment.r,max(pigment.g,pigment.b))),.25)+deep*(around*.34*(1.-metal*.6)+soft*flake*1.15);
   outgoingLight=settle(outgoingLight);
   float lacquer=lacquerAt(slant)*gloss*mix(.72,1.,fleck);
   // Close by, single flakes catch the light as the eye moves past them.
   float grain=length(fwidth(paintAt));
   if(grain<.0022&&gloss>.6){
    vec3 cell=floor(paintAt/.0011);float h=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453),turn=fract(h*57.31+dot(eye,vec3(3.1,5.3,4.7)));
    outgoingLight+=deep*flake*step(.93,h)*pow(turn,6.)*(1.-smoothstep(.0011,.0022,grain))*(soft*1.6+reflectedLight.directDiffuse*2.4);
   }
   vec3 clean=seen(at,R,room.w>.5?max(haze,1.8*gloss):haze+.9*max(moonlight,dusk)); // the lamps of the garage hang close: their edges stay soft
   outgoingLight=mix(varnish(outgoingLight,clean,lacquer),clean*mix(pigment,vec3(1.),lacquer)*.94,mirror);`
   :window?`float lacquer=.05+.95*pow(slant,4.8);
   vec3 clean=seen(at,R,0.);
   outgoingLight+=clean*lacquer;`
   :`vec3 metal=mix(diffuseColor.rgb,vec3(1.),pow(slant,5.)*.8);
   vec3 shown=seen(at,R,roughnessFactor*6.5);
   outgoingLight+=shown/(1.+.4*dot(shown,vec3(.25,.6,.15)))*metal*(.25+.75*metalnessFactor);`}
   ${clear?`// Reflections stay at full strength where the glass itself is thin.
   float cover=clamp(max(diffuseColor.a+lacquer*.8,max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b))*${kind==='lens'?'.55':'.3'}),0.,1.);
   outgoingLight*=${kind==='lens'?'1.':'1.15'};diffuseColor.a=cover;`:''}
   #include <opaque_fragment>
  `)
 }
 return mat
}

// Every car that is not the player's: one surface for the whole body, so that a car is a single draw. What a spot
// is made of comes with the mesh, its paint and which lamps are lit with the instance.
// tone: colour and how much of it is the owner's paint. trim: metalness, roughness, kind, strength of a lamp.
export const stuff={plain:0,paint:1,glass:2,metal:3,head:4,tail:5,amber:6,turn:7,headTurn:8,tailTurn:9}
export function everyday(){
 const mat=new T.MeshPhysicalMaterial({color:0xffffff,metalness:1,roughness:1,clearcoat:1,clearcoatRoughness:.04,side:T.DoubleSide,shadowSide:T.BackSide})
 mat.customProgramCacheKey=()=>'everyday'
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,{probe,hasProbe},mirrorSpace);steady(s)
  s.vertexShader='attribute vec4 tone,trim,signal;varying vec4 vTone,vTrim;varying vec3 vSignal;\n'+s.vertexShader.replace('#include <normal_pars_vertex>','centroid varying vec3 vNormal;').replace('#include <begin_vertex>',`#include <begin_vertex>
   vTone=vec4(tone.rgb*tone.rgb,tone.a);vTrim=vec4(trim.xy,trim.z*16.,trim.w);
   // Indicators blink on one side of the car only.
   vSignal=vec3(signal.xy,position.z*signal.z>0.?1.:0.);`)
  s.fragmentShader=skyGLSL+reflections+'varying vec4 vTone,vTrim;varying vec3 vSignal;\n'+s.fragmentShader.replace('#include <normal_pars_fragment>','centroid varying vec3 vNormal;')
  .replace('#include <color_fragment>',`
   int kind=int(vTrim.z+.5);bool painted=kind==1,glazed=kind==2||kind>3&&kind!=7;
   #ifdef USE_COLOR
    diffuseColor.rgb=mix(vTone.rgb,vColor.rgb,vTone.a);
   #else
    diffuseColor.rgb=vTone.rgb;
   #endif`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=vTrim.y;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vTrim.x;')
  .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
   material.clearcoat=painted?1.:glazed?.7:0.;
   if(painted){material.specularColor=diffuseColor.rgb*metalnessFactor;material.specularF90=metalnessFactor;}`)
  .replace('#include <opaque_fragment>',`
   if(kind>0){
    vec3 eye=normalize(vViewPosition);
    float facing=clamp(dot(eye,normal),0.,1.),slant=1.-facing;
    vec3 R=inverseTransformDirection(reflect(-eye,normal),viewMatrix),at=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
    if(painted){
     vec3 N=inverseTransformDirection(normal,viewMatrix),pigment=diffuseColor.rgb;
     vec3 deep=pigment*mix(vec3(1.),pigment/max(.02,max(pigment.r,max(pigment.g,pigment.b))),slant*.7);
     ${flecks}
     float metal=metalnessFactor*fleck,flake=metal*(.22+1.5*facing*facing)*(1.-.45*max(moonlight,dusk)),lacquer=lacquerAt(slant)*mix(.72,1.,fleck);
     outgoingLight=outgoingLight*mix(.86,.62+.5*facing,metal)+deep*(seen(at,N,5.5)*.34*(1.-metal*.6)+seen(at,R,3.6)*flake*1.15);
     outgoingLight=varnish(settle(outgoingLight),seen(at,R,1.1),lacquer);
    }else if(kind==3||kind==7)outgoingLight+=seen(at,R,roughnessFactor*6.5)*mix(diffuseColor.rgb,vec3(1.),pow(slant,5.)*.8)*(.25+.75*metalnessFactor);
    else outgoingLight+=seen(at,R,0.)*(.05+.95*pow(slant,4.8));
    bool blink=kind>6&&vSignal.z>.01;
    if(blink)outgoingLight+=vec3(1.,.3,.012)*3.6;
    else if(kind==4||kind==8)outgoingLight+=vec3(1.,.93,.82)*vTrim.w*(.12+vSignal.y*2.6);
    else if(kind==5||kind==9)outgoingLight+=vec3(1.,.035,.008)*vTrim.w*(.1+vSignal.y*.9+vSignal.x*3.);
    else if(kind==6)outgoingLight+=vec3(1.,.32,.01)*vTrim.w*(.04+vSignal.z*3.4);
   }
   #include <opaque_fragment>
  `)
 }
 return mat
}

// Finishes for the paint in the garage. Metalness is how much of the paint is flakes: they mirror the surroundings in
// the paint's own colour, and much of that looks like tinted chrome.
export const coats={
 gloss:{name:'Gloss',metalness:.22,roughness:.42,clearcoat:1,gloss:1,haze:1.1},metallic:{name:'Metallic',metalness:.4,roughness:.4,clearcoat:1,gloss:1},
 pearl:{name:'Pearl',metalness:.3,roughness:.4,clearcoat:1,gloss:1,haze:.7,flip:1},satin:{name:'Satin',metalness:.25,roughness:.5,clearcoat:.1,gloss:.5,haze:3.1},
 matte:{name:'Matte',metalness:.1,roughness:.8,clearcoat:0,gloss:.16,haze:4.6},chrome:{name:'Chrome',metalness:.9,roughness:.12,clearcoat:1,gloss:1,mirror:.95}
}
// The second colour of a pearl, seen where the paint turns away: its neighbour on the colour wheel, a little lighter. Greys turn a cool blue.
export const sheen=(color,to=new T.Color())=>{const {h,s,l}=color.getHSL({}),m=Math.max(l,Math.min(.6,l*1.6+.04));return s<.2?to.setHSL(.58,.35,m):to.setHSL((h+.09)%1,Math.min(1,s+.1),m)}
export function coat(mat,kind='gloss'){
 const c=coats[kind]||coats.gloss,l=mat.userData.look;if(!l)return
 mat.metalness=c.metalness;mat.roughness=c.roughness;mat.clearcoat=c.clearcoat;l.gloss.value=c.gloss;l.haze.value=c.haze||0;l.mirror.value=c.mirror||0;l.flipping.value=c.flip||0
 sheen(mat.color,l.flip.value)
}
// A small moving reflection probe for paint and glass. Update one face at a
// time while driving, then re-capture all six after a map jump or clock change.
const order=[0,4,1,5,2,0,4,1,5,3]
// The car's own parts are on a layer that the probe does not see. Hiding the car instead would put out its
// lamps, and with fewer lights every surface in the world needs a different program.
export const carLayer=3
export class VehicleProbe {
 constructor(type,car){
  this.car=car;this.size=globalThis.driveApp?1024:512;this.pause=globalThis.driveApp?.015:.032
  this.buffer=new T.WebGLCubeRenderTarget(this.size,{type,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  this.eye=new T.CubeCamera(.23,130,this.buffer)
  // While driving, half of a side is drawn with every picture. A whole side with every second one would make them
  // heavy and light by turns, and the heavy ones reach the screen late. A side appears only once it is complete.
  this.sheet=new T.WebGLRenderTarget(this.size,this.size,{type,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});this.half=0
  this.print=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{sheet:{value:this.sheet.texture}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D sheet;void main(){gl_FragColor=texelFetch(sheet,ivec2(gl_FragCoord.xy),0);}',depthTest:false,depthWrite:false,toneMapped:false}))
  this.print.frustumCulled=false;this.flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
  this.last=V(1e4,0,0)
  this.face=0 // turn in `order`: the four sides change fastest, so they come round twice as often
  this.time=-1
  this.night=-1
  this.warm=-1
 }
 capture(renderer,scene,full){
  if(!full){hasProbe.value=false;return}
  const {eye,car,buffer}=this,t=air.clockTime.value
  // Reflections are renewed often only while the picture has time to spare.
  const gone=t-(this.seen??t);this.seen=t;if(gone>0&&gone<.2)this.beat=(this.beat??.016)*.95+gone*.05
  const night=air.moonlight.value,warm=air.dusk.value
  const reset=!hasProbe.value||this.last.distanceToSquared(car.position)>64||
   Math.abs(this.night-night)>.17||Math.abs(this.warm-warm)>.21
  if(!reset&&!this.half&&t-this.time<(this.last.distanceToSquared(car.position)>.01?(this.beat<.0092?this.pause:.032)-gone*1.5:.3))return
  if(reset||!this.half){this.last.copy(car.position);this.time=t}
  this.night=night;this.warm=warm
  mirrorSpace.probeAt.value.copy(car.position).y+=.35
  // Both halves of a side are seen from the same point.
  if(reset||!this.half)eye.position.copy(mirrorSpace.probeAt.value)
  mirrorSpace.floorY.value=car.position.y-.8;mirrorSpace.room.value.w=0;mirrorSpace.sharp.value=Math.log2(this.size/256)
  const auto=renderer.shadowMap.autoUpdate
  car.traverse(o=>{if(!o.isLight&&o.layers.mask===1)o.layers.set(carLayer)})
  renderer.shadowMap.autoUpdate=false
  // Other cars and shop windows look at this picture too. While it is being painted they show the plain sky instead,
  // or the graphics card refuses to draw them and they are missing from the reflections.
  probe.value=null;hasProbe.value=false
  try{
   if(reset){this.half=0;for(const c of eye.children)if(c.view){c.view=null;c.updateProjectionMatrix()}
    eye.update(renderer,scene);for(const v of mirrorSpace.seenFrom.value)v.copy(eye.position)}
   else{
    eye.updateMatrixWorld()
    const side=order[this.face],{sheet,size}=this,w=size/2,x=this.half*w,look=eye.children[side]
    look.setViewOffset(size,size,x,0,w,size);sheet.viewport.set(x,0,w,size);sheet.scissor.set(x,0,w,size);sheet.scissorTest=true
    renderer.setRenderTarget(sheet);renderer.render(scene,look)
    this.half^=1
    if(!this.half){
     renderer.setRenderTarget(buffer,side);renderer.render(this.print,this.flat)
     mirrorSpace.seenFrom.value[side].copy(eye.position);this.face=(this.face+1)%order.length
    }
   }
  }finally{
   renderer.setRenderTarget(null)
   renderer.shadowMap.autoUpdate=auto
  }
  probe.value=buffer.texture
  hasProbe.value=true
 }
}

// A shallow recess behind the window frame. Framing stays on the wall as
// the viewer moves, while the curtain and reflected sky move independently.
export function cottageGlass(){
 const pane=new T.MeshBasicMaterial({color:0x274756})
 pane.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air)
  s.vertexShader='varying vec3 windowWorld,windowFacing;varying vec2 paneUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   windowWorld=(modelMatrix*vec4(position,1.)).xyz;
   windowFacing=normalize(mat3(modelMatrix)*normal);
   paneUV=uv;
  `)
  s.fragmentShader=skyGLSL+'varying vec3 windowWorld,windowFacing;varying vec2 paneUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eye=normalize(cameraPosition-windowWorld),n=normalize(windowFacing);
   vec3 R=reflect(-eye,n);
   float shade=clamp(dot(eye,n),.0,1.);
   vec2 recess=paneUV-.16*vec2(dot(eye,cross(vec3(0.,1.,0.),n)),eye.y)/max(.25,shade);
   float curtain=smoothstep(.22,.32,abs(recess.x-.5)+.043*sin(6.*recess.y));
   float fold=.77+.19*sin(61.*recess.x+recess.y*2.);
   float frame=smoothstep(.0,.119,min(min(paneUV.x,1.-paneUV.x),min(paneUV.y,1.-paneUV.y)));
   float on=smoothstep(.24,.71,moonlight+dusk*.54);
   float treeLine=noiseAt(R.xz*32.)*.35+noiseAt(R.xz*12.)*.66;
   vec3 sky=mix(vec3(.026,.046,.023),atmosphere(R),smoothstep(.19,.27,.54*treeLine+R.y));
   outgoingLight*=mix(.42,1.08,on)*mix(1.,fold*.62,curtain)*(.37+.63*frame);
   outgoingLight+=sky*(.216+.67*pow(1.-shade,3.))*(1.-on*.84);
   outgoingLight+=radiance*pow(clamp(dot(R,solar),.0,1.),720.)*(1.-moonlight);
   #include <opaque_fragment>
  `)
 }
 return pane
}
