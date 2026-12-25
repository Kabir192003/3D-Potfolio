// One material for the whole modern city. Every face carries its position in metres,
// a finish and a seed. Walls carry photographed surfaces, windows are true recesses with
// furnished rooms behind them, glass reflects the street, and streets draw their own markings.
import * as T from 'three'
import {air,skyGLSL} from './sky.js'
import {pavement} from './pavement.js'
import {metro,lane,AVENUE,STREET} from './metromap.js'
import {SKIN,skins,skinGLSL,fetchSkins} from './skins.js'
import {prints,shopNames} from './prints.js'

export const GLASS=1,PUNCHED=2,RIBBON=3,BALCONY=4,SHOP=5,CONCRETE=6,LOUVRE=7,ROOF=8,PAVING=9,ASPHALT=10,SIGN=11,SCREEN=12,LIGHT=13,PAINT=14,BARS=15,STONE=16,DECKROAD=17,LATTICE=18,PANE=19,TILE=20,CANAL=21,LAWN=22,STEEL=23,SEAT=24,BODYWORK=25,BLOCKS=26,LANTERN=27,TILES=28,CLOTH=29,CABIN=30
// Window module and storey height of each façade, in metres.
export const moduleOf={[GLASS]:[1.5,3.9],[PUNCHED]:[3.2,3.5],[RIBBON]:[3.2,3.7],[BALCONY]:[6.4,3],[SHOP]:[4.2,4.6]}

export const tall=['居酒屋','ラーメン','カラオケ','喫茶室','書店','焼肉','寿司','ホテル','くすり','歯科','麺処','酒場','美容室','時計','写真館','ゲーム','古着','花屋','音楽','整体','天ぷら','餃子','不動産','英会話','楽器','珈琲','定食','銭湯','眼鏡','質屋','占い','星見']
export const wide=['HOSHIMI','KUMO COFFEE','TORA RAMEN','24H MART','NEON ARCADE','STARVIEW HOTEL','MIZU SPA','ほしみ駅','LUCKY LOUNGE','YORU RECORDS','SORA BOOKS','くすり DRUGS','コンビニ 24','カラオケ ムーン','BLUE KITE','UMI SUSHI','NAMI NOODLES','ORBIT TOYS','PIXEL PALACE','駐車場 PARKING','ICHI-NI BAR','TSUKI FILMS','KAZE SPORTS','MOMO SWEETS','RIN FASHION','AKARI LIGHTING','地下鉄 METRO','GREEN TEA 茶','星見中央 CENTRAL','湾岸通り BAYSIDE','北大橋 NORTH BRIDGE','出口 EXIT 2']
const inks=[['#e8264a','#fff4e2'],['#fff3df','#d3202f'],['#0f2a63','#7fe3ff'],['#ffcf2e','#1b1612'],['#101418','#ff4fa3'],['#0d6b4e','#fff6dc'],['#f4f7fa','#1f4fd0'],['#5a1fa8','#ffe25e'],['#ff6a1f','#fff8e8'],['#111418','#58f0c4']]
// Places in the print atlas as [u, v, width, height]: names on the left half, posters and shop boards on the right.
export const tallUV=i=>[(i%16)/32,1-(1+Math.floor(i/16)%2)*.25,1/32,.25]
export const wideUV=i=>[(i%4)/8,.5-(1+Math.floor(i/4)%8)*.0625,.125,.0625]
// Mean colour of the light an upright sign gives, 0 to 1.
export const tallInk=i=>inks[(i*7+3)%inks.length]
const spot=(x,y,w,h)=>[.5+x/4096,1-(y+h)/2048,w/4096,h/2048]
export const vendingUV=i=>spot(i*256,724,256,448)
export const bannerUV=i=>spot(1024+i*128,724,128,448)
// The last three of that row hang from the lamp posts.
export const pennantUV=i=>bannerUV(5+i%3)
export const badgeUV=i=>spot(i*256,1792,256,256)
export const posterUV=i=>spot(i%8*256,Math.floor(i/8)*362,256,362)
export const shopUV=i=>spot(i%3*682,1172+Math.floor(i/3)*155,682,155)
// Which shop stands in double bay b of a building with this seed. The shader uses the same sum.
const TRADES=10
export const shopOf=(seed,b)=>(Math.floor(Math.fround(seed)*997)+b*3)%TRADES
function atlas(){
 const canvas=document.createElement('canvas');canvas.width=4096;canvas.height=2048
 const c=canvas.getContext('2d')
 if(typeof window!=='undefined'&&c.strokeRect){
  c.textAlign='center';c.textBaseline='middle'
  const face='"Hiragino Sans","Yu Gothic","Noto Sans CJK JP","Noto Sans JP",Meiryo,sans-serif'
  tall.forEach((s,i)=>{
   const x=i%16*128,y=Math.floor(i/16)*512,[bg,fg]=inks[(i*7+3)%inks.length]
   c.fillStyle=bg;c.fillRect(x,y,128,512);c.strokeStyle=fg;c.lineWidth=5;c.strokeRect(x+9,y+9,110,494)
   c.fillStyle=fg;const k=Math.min(104,440/s.length);c.font=`900 ${k*.92}px ${face}`
   ;[...s].forEach((q,j)=>{const cy=y+256+(j-(s.length-1)/2)*k;if(q==='ー'){c.save();c.translate(x+64,cy);c.rotate(Math.PI/2);c.fillText(q,0,0);c.restore()}else c.fillText(q,x+64,cy)})
  })
  wide.forEach((s,i)=>{
   const x=i%4*512,y=1024+Math.floor(i/4)*128,[bg,fg]=i>27?['#08694a','#f7fff9']:inks[(i*3+1)%inks.length]
   c.fillStyle=bg;c.fillRect(x,y,512,128)
   if(i>27){c.strokeStyle=fg;c.lineWidth=5;c.strokeRect(x+9,y+9,494,110)}
   c.fillStyle=fg;c.font=`900 74px ${face}`;c.fillText(s,x+256,y+68,470)
  })
  c.save();c.translate(2048,0);prints(c,face);c.restore()
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 return t
}

// The light of Akari Lane, worked out once while it is built (alley.js): what glows along the west and the east
// wall, seen in the wet paving, and the light that falls on the ground, with the middle of the lane as fourth value.
export const laneLight={value:null};{const t=new T.DataArrayTexture(new Uint8Array(12),1,1,3);t.needsUpdate=true;laneLight.value=t}
const f=n=>n.toFixed(3)
// A pixel pays for the size of its shader, even for the parts it skips. So the faces of a mesh are drawn in
// groups, each with a shader that holds only its own finishes. Railings and lattice masts have holes and stand
// apart as well: leaving out pixels stops the graphics card from skipping walls hidden behind other walls.
const parts={towers:[GLASS],windows:[PUNCHED,RIBBON],balconies:[BALCONY],shops:[SHOP],streets:[PAVING,ASPHALT,DECKROAD,BLOCKS],open:[BARS,LATTICE],rest:null}
export const partNames=Object.keys(parts)
export const partOf=type=>{const i=partNames.findIndex(k=>parts[k]?.includes(type));return i<0?partNames.length-1:i}
let people=null
// Clothes, skin and hair under the same lamps as the streets.
export const peopleMaterial=()=>people?.()
export function metroMaterial(){
 const signs={value:atlas()};fetchSkins()
 people=()=>surfaces(signs,'people')
 // The material itself knows every finish and serves small moving things, such as trains.
 const mat=surfaces(signs,'all');mat.parts=partNames.map(k=>surfaces(signs,k))
 return mat
}
function surfaces(signs,part){
 const all=part==='all',on=k=>String(all||part===k),open=all||part==='open',glazed=String(part!=='streets'&&part!=='open'&&part!=='people')
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,{signs,tarMap:pavement.tarMap,tarNormal:pavement.tarNormal})
  Object.assign(s.uniforms,skins,{laneMap:laneLight})
  s.vertexShader='uniform float clockTime;attribute vec4 face; varying vec4 fc; varying vec3 at,facing;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   if(face.z>28.5&&face.z<29.5)transformed.xz+=vec2(.035,.05)*sin(clockTime*2.1+position.y*2.3+face.w*40.)*(.6+.4*sin(clockTime*.7+face.w*17.));
   mat4 stand=modelMatrix;
   #ifdef USE_INSTANCING
   stand=modelMatrix*instanceMatrix;
   #endif
   fc=face;at=(stand*vec4(transformed,1.)).xyz;facing=mat3(stand)*normal;facing=dot(facing,facing)>1e-6?normalize(facing):vec3(0.,1.,0.);
  `)
  if(part==='people'){
   s.vertexShader='attribute float limb;attribute vec3 top,low;attribute vec4 gait;\n'+s.vertexShader.replace('attribute vec4 face;','').replace('fc=face;','fc=vec4(position.xy,14.,0.);').replace(/if\(face\.z>28\.5[^;]*;/,'').replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    // Legs swing from the hip and bend at the knee, arms go against them. x is ahead.
    float side_=mod(limb,2.)>.5?0.:3.1416,arm=step(2.5,limb),on_=step(.5,limb),beat=gait.x+side_+arm*3.1416,swing=sin(beat)*gait.y*mix(.46,.38,arm)*on_+arm*.06;
    float bend=(1.-arm)*on_*gait.y*(.12+.85*max(0.,cos(beat)))*smoothstep(.54,.44,position.y)-arm*(.18+.30*gait.y)*smoothstep(1.14,1.04,position.y);
    vec3 stride=position;float cb=cos(bend),sb=sin(bend),py=mix(.50,1.10,arm);vec2 low_=stride.xy-vec2(0.,py);
    if(on_>.5&&position.y<py){stride.xy=vec2(low_.x*cb+low_.y*sb,-low_.x*sb+low_.y*cb)+vec2(0.,py);objectNormal.xy=vec2(objectNormal.x*cb+objectNormal.y*sb,-objectNormal.x*sb+objectNormal.y*cb);}
    float cs=cos(swing),ss=sin(swing),hip=mix(.90,1.38,arm);low_=stride.xy-vec2(0.,hip);
    if(on_>.5){stride.xy=vec2(low_.x*cs-low_.y*ss,low_.x*ss+low_.y*cs)+vec2(0.,hip);objectNormal.xy=vec2(objectNormal.x*cs-objectNormal.y*ss,objectNormal.x*ss+objectNormal.y*cs);}
    stride.y+=gait.y*(.022*cos(gait.x*2.)-.018);stride.x+=.02*gait.y*smoothstep(.8,1.6,position.y);
   `).replace('#include <begin_vertex>','vec3 transformed=stride;').replace('#include <color_vertex>',`
    vec3 flesh=mix(vec3(.62,.40,.28),vec3(.40,.23,.145),gait.z*gait.z),locks=gait.w<.80?vec3(.018,.014,.012):gait.w<.96?vec3(.085,.045,.022):vec3(.24,.15,.07);
    vColor.rgb=color.r<.1?top:color.r<.35?low:color.r<.6?flesh*color.g:color.r<.85?locks:vec3(.022,.021,.022);
   `)
  }
  s.fragmentShader=skyGLSL+skinGLSL+`
   const bool HAS_TOWERS=${on('towers')},HAS_WINDOWS=${on('windows')},HAS_BALCONIES=${on('balconies')},HAS_SHOPS=${on('shops')},HAS_STREETS=${on('streets')},HAS_REST=${String(all||part==='rest')},HAS_HOLES=${String(open)},GLAZED=${glazed},COATED=${String(all||part==='rest')};
   uniform float wetRoads;uniform sampler2D signs;uniform highp sampler2DArray tarMap,tarNormal;
   varying vec4 fc;varying vec3 at,facing;
   float gRough,gMetal,gGlass,gFres,gAO,gCoat,gWet;vec3 gGlow,gTilt,gInside;
   // What a curved car body mirrors: the sky, a soft line of buildings and the road.
   vec3 kerbside(vec3 R,float evening){
    float a=atan(R.z,R.x),edge=.30+.13*sin(a*3.+1.)+.07*sin(a*7.);
    vec3 sky=horizon*mix(1.05,.62,clamp(R.y,0.,1.)),wall=horizon*.16+vec3(1.,.72,.42)*evening*.10*(.6+.4*sin(a*11.));
    vec3 c=mix(wall,sky,smoothstep(edge-.10,edge+.12,R.y));return mix(horizon*.07,c,smoothstep(-.10,.05,R.y));
   }
   float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float stripe(float d,float w,float aa){return clamp((w-d)/max(aa,.0005)+.5,0.,1.);}
   // A thin line that turns into its share of the area once it is narrower than a pixel.
   float seam(float d,float w,float aa){return stripe(d,w,aa)*min(1.,2.*w/max(aa,.0001));}
   // Broken lines, which turn into their share of paint once a gap is narrower than a pixel.
   float dashes(float along,float aa){return mix(stripe(abs(mod(along+2.25,10.)-5.),2.75,aa),.55,smoothstep(2.5,7.,aa));}
   float box2(vec2 q,vec2 a,vec2 b,vec2 aa){vec2 s=clamp((q-a)/aa+.5,0.,1.)*clamp((b-q)/aa+.5,0.,1.);return s.x*s.y;}
   // Rooms as they were built in tools/city/rooms.py: width, height and depth.
   const vec3 SHOPS=vec3(8.4,3.4,7.),OFFICE=vec3(9.,3.1,9.),HOME=vec3(6.4,2.7,5.);
   // Light in a room: a little day through the window, lamps when somebody is in.
   vec3 lamps(vec3 pic,float lit,float id,float evening){
    vec3 bulb=mix(vec3(1.10,.96,.80),vec3(.90,1.,1.10),step(.55,fract(id*7.3)));
    return pic*(horizon*mix(.62,.10,moonlight)+.015+lit*bulb*mix(.55,2.1,evening));
   }
   // One building across the street. w: metres along and up, k: its number, far: size of a pixel there.
   vec3 across(vec2 w,float k,float far,float evening){
    float a=hash(vec2(k,2.)),b=hash(vec2(k,7.));vec2 m=vec2(mix(1.5,3.2,b),mix(3.4,3.9,a)),g=vec2(w.x,w.y-4.6)/m,c=fract(g);
    float n=hash(floor(g)+k*17.),blur=smoothstep(.22,.8,far/m.x),sill=b<.4?0.:.16;
    vec3 tone=mix(mix(vec3(.17,.17,.175),vec3(.50,.47,.42),a),vec3(.34,.19,.13),step(.86,b));
    float pane=mix(smoothstep(sill,sill+.05,c.x)*step(.26,c.y)*step(c.y,.84),mix(.58,.42,step(.4,b)),blur);
    vec3 col=tone*(horizon*.80+radiance*.15);col=mix(col,horizon*(.16+.30*mix(n,.5,blur))+.004,pane*.9);
    float on=mix(step(.52,n),.45,blur);col+=pane*on*mix(vec3(1.25,.76,.40),vec3(.66,.84,1.),step(.62,fract(n*7.)))*evening*.55;
    // Shops along the pavement stay lit all day.
    float s=hash(vec2(floor(w.x/4.2),k));vec3 shop=mix(vec3(1.,.80,.56),vec3(.80,.94,1.),step(.5,s))*(.28+.9*evening)*(.35+.65*s);
    shop=mix(shop,.35+.35*cos(6.28*(s+vec3(0.,.33,.67))),step(3.2,w.y))*step(.05,abs(fract(w.x/4.2)-.5)+.02);
    return mix(shop*.8,col,smoothstep(4.3,4.6,w.y));
   }
   // What glass sees: the houses across the road, taller ones behind them, the road, and sky above.
   vec3 opposite(vec3 R,vec3 p,float seed){
    vec2 n=normalize((abs(facing.y)>.7?R.xz:facing.xz)+vec2(1e-5,0.)),s=vec2(n.y,-n.x);
    float evening=smoothstep(.12,.62,moonlight+dusk*.62),out_=max(dot(R.xz,n),.05),slide=dot(R.xz,s),along=dot(p.xz,s),eye=length(p-cameraPosition);
    // The road between.
    float road=(p.y-3.1)/max(-R.y,.0001);if(R.y<0.&&road*out_<25.)return horizon*mix(.10,.17,step(.5,fract(road*out_/9.)))*.8+vec3(1.,.8,.55)*evening*.05;
    // Nearest first, and what is hidden is never worked out.
    vec3 col=vec3(0.);float open_=1.;
    {
     float t=25./out_;vec2 w=vec2(along+slide*t,p.y+R.y*t-3.15);
     if(w.y<42.){float k=floor(w.x/14.7)+3.,h=hash(vec2(k,5.)),high=mix(13.,41.,h*h),far=(t+eye)*.0012+.02,mask=(1.-smoothstep(high-far,high+far,w.y))*step(.10,hash(vec2(k,9.)));
      if(mask>.002){col=mask*mix(across(w,k,far,evening),horizon*.85,.03);open_=1.-mask;}}
    }
    if(open_>.01){
     // Taller ones in the haze behind: a tone and a grid of windows.
     float t=105./out_;vec2 w=vec2(along+slide*t,p.y+R.y*t-3.15);
     if(w.y<176.){float k=floor(w.x/33.)+301.,h=hash(vec2(k,5.)),high=mix(30.,175.,h*h),far=(t+eye)*.0012+.02,mask=(1.-smoothstep(high-far,high+far,w.y))*step(.22,hash(vec2(k,9.)));
      vec2 g=w/vec2(2.6,3.7);vec3 tall=mix(vec3(.17,.17,.175),vec3(.50,.47,.42),hash(vec2(k,2.)))*(horizon*.44+radiance*.08)+horizon*.15+vec3(1.,.80,.55)*evening*.24*step(.55,hash(floor(g)+k*17.))*step(.2,fract(g.y));
      col+=open_*mask*mix(tall,horizon*.85,.26);open_*=1.-mask;}
    }
    if(open_>.01){
     vec3 sky=atmosphere(vec3(R.x,max(R.y,.012),R.z));vec2 cp=R.xz/(max(R.y,0.)+.16);
     float cl=noiseAt(cp*2.3+clockTime*.012)*.64+noiseAt(cp*5.7+3.)*.36;
     col+=open_*mix(sky,horizon*.72+radiance*.16,smoothstep(.50,.71,cl)*smoothstep(.02,.24,R.y)*(1.-moonlight)*.78);
    }
    return col;
   }
   // Finish of an outside wall. pick runs from 0 to 1 and chooses the material, m is the window module.
   void wall(inout vec3 col,vec2 p,vec2 dx,vec2 dy,vec2 fw,float seed,vec2 m){
    float pick=fract(seed*17.31+.07),n=floor(seed*97.);vec2 q=p+vec2(n*.37,n*.61),e=vec2(mod(p.x,m.x*2.),mod(p.y,m.y));vec3 t;float lean=1.;
    float level=seam(min(e.y,m.y-e.y),.008,fw.y),upright=seam(min(e.x,m.x*2.-e.x),.008,fw.x),joint=max(level,upright);
    // Choose first and read the scan once: every extra read makes the shader bigger for all pixels.
    int k=${SKIN.ceramic};vec2 u=q;float keep=.5,gain=1.;
    if(pick<.32)joint*=.8;
    // Cast in panels, so every storey starts on a fresh pour.
    else if(pick<.48){vec2 id=floor(p/vec2(m.x*2.,m.y));k=${SKIN.concrete};u=vec2(p.x+n*.37+hash(id)*2.71,e.y+.02);keep=.25;gain=.92+.16*hash(id+n);lean=1.6;}
    else if(pick<.58){k=${SKIN.board};keep=.3;lean=1.5;joint=level;}
    else if(pick<.74){k=${SKIN.render};keep=.2;lean=1.4;joint=level;}
    else if(pick<.85){k=${SKIN.brick};keep=1.;col=mix(col*.8,skinMean[${SKIN.brick}].rgb*(.75+.5*fract(seed*5.1)),.80);joint=level*.5;}
    else if(pick<.93){k=${SKIN.granite};keep=.4;col*=.85;lean=.7;joint=0.;}
    if(pick<.93){
     t=skin(k,u,dx,dy,keep)*gain;gRough=relief.z;
     if(k==${SKIN.render}){t*=mix(vec3(1.),skinTone(${SKIN.plaster},q*.43,dx*.43,dy*.43,.1),.45);gRough=.9;}
     if(k==${SKIN.granite})gRough=clamp(gRough-.18,.2,.8);
    }else{
     // Folded metal trays with a shadow gap, none of them perfectly flat.
     vec2 z=vec2(m.x*.5,m.y/3.),c=mod(p,z),id=floor(p/z);float r=hash(id+n);c=min(c,z-c);
     joint=max(seam(c.x,.009,fw.x),seam(c.y,.009,fw.y))*1.3;t=vec3(.93+.12*r);gTilt+=vec3((r-.5)*.03,(hash(id+n+4.)-.5)*.03,0.);relief=vec4(0.);gRough=.34+.12*r;gMetal=.35;}
    gTilt.xy+=relief.xy*lean;col*=t*(1.-.62*min(joint,1.));gRough=mix(gRough,.85,min(joint,1.));
   }
   // Years of rain and sun. run: how much water comes down here, from sills, copings and joints above.
   void weather(inout vec3 col,vec2 p,vec3 N,float seed,float top,float run){
    float age=.35+.65*fract(seed*7.7),u=p.x+seed*40.;
    if(top>.5&&top<500.)run+=1.15*exp(-max(0.,top-p.y)*.55)+.22*exp(-max(0.,top-p.y)*.07);
    vec3 n1=texture2D(noiseMap,vec2(u*4.7,p.y*.17)*.00390625).rgb,n2=texture2D(noiseMap,vec2(u*.37,p.y*.31)*.00390625+.37).rgb;
    float lines=.55*n1.r+.45*n1.g,cloud=.7*n2.r+.3*n2.b;
    col*=.84+.32*cloud;float soot=clamp((smoothstep(.38,.78,lines)*1.1+.12)*run*age,0.,1.);
    col=mix(col,col*vec3(.44,.41,.37),soot);
    float foot=exp(-max(0.,at.y-3.15)*1.9);if(foot>.02)col=mix(col,vec3(.105,.098,.086),.55*foot*(.35+.9*noiseAt(vec2(u*1.7,p.y*3.))));
    float sun=.16*age*smoothstep(-.1,.8,dot(N,vec3(.35,.2,.9)));col=mix(col,vec3(dot(col,vec3(.3,.59,.11)))*1.14,sun);gRough=clamp(gRough+.22*soot,.05,1.);
   }
   // Half the width of the streets that meet at crossing k: every fourth is an avenue.
   vec2 streetHalf(vec2 k){return vec2(mod(k.x,4.)==0.?${f(AVENUE)}:${f(STREET)},k.y==0.||k.y==4.||k.y==10.?${f(AVENUE)}:${f(STREET)});}
   vec3 lampGlow(vec2 p){
    // Pools below the lamp columns, which stand every 27 m along both kerbs.
    vec2 c=vec2(fract((p.x+13.7)/27.333)-.5,fract((p.y+7.)/29.667)-.5)*vec2(27.333,29.667);
    vec2 k=floor(p/vec2(82.,89.)+.5),hw=streetHalf(k),off=abs(p-k*vec2(82.,89.));
    float du=abs(off.x-hw.x-.9),dv=abs(off.y-hw.y-.9);
    float e=exp(-(du*du+c.y*c.y)*.018)+exp(-(dv*dv+c.x*c.x)*.018);
    vec2 south=(p-vec2(-41.,340.))*vec2(1.,.62);float core=max(exp(-dot(p,p)/9000.),.8*exp(-dot(south,south)/11000.));
    vec3 neon=mix(vec3(1.,.58,.56),vec3(.60,.80,1.),smoothstep(.35,.65,noiseAt(p*.047)));
    return vec3(1.,.83,.62)*(.16+.92*min(e,1.25))+neon*core*.46;
   }
   uniform sampler2DArray laneMap;
   const vec3 LANE=vec3(${f(lane.x)},${f(lane.z0)},${f(lane.length)});const float LANEWIDE=${f(lane.width)};
   bool inLane(vec3 p){return abs(p.x-LANE.x)<LANEWIDE*.5&&p.z>LANE.y-4.&&p.z<LANE.y+LANE.z+4.;}
   // Layer 0 and 1: the walls by height and place. Layer 2: the ground. Sharp at 0, a soft average from 4 on.
   vec3 laneTone(float a,float z,float layer,float lod){vec3 c=textureLod(laneMap,vec3(a,(z-LANE.y)/LANE.z,layer),lod).rgb;return c*c*4.;}
   // Light that reaches a face in the lane: from the ground side of the map, and from the signs opposite.
   vec3 laneFall(vec3 p,vec3 n){
    float h=max(0.,p.y-3.15);
    vec3 e=laneTone((p.x+n.x*1.1-LANE.x)/LANEWIDE+.5,p.z+n.z*1.1,2.,abs(n.y)>.7?.0:3.)*(n.y>.5?1.:.62)*exp(-h*.16);
    if(n.y<.7)e+=laneTone(clamp(h/20.,.02,.98),p.z+n.z*2.5,n.x>0.?1.:0.,4.6)*(.35+.5*abs(n.x));
    return e;
   }
   // Block paving in a herringbone, rubbed smooth and damp: the signs along the walls stand in it as soft streaks.
   void blocks(inout vec3 col,vec3 V_,vec2 wx,vec2 wy,float fine,float evening){
    vec2 q=at.xz/.15,c=floor(q),l=fract(q),size=vec2(2.,1.);float r=mod(c.x-c.y,4.);
    if(r>.5&&r<1.5){l.x+=1.;c.x-=1.;}else if(r>2.5)size=vec2(1.,2.);else if(r>1.5){l.y+=1.;c.y-=1.;size=vec2(1.,2.);}
    float aa=max(length(wx),length(wy))/.15,near_=1.-smoothstep(.25,.9,aa);vec2 e=min(l,size-l);float edge=min(e.x,e.y),id=hash(c+7.),k=hash(c.yx+31.);
    float gap=(1.-smoothstep(.035,.035+max(aa,.03),edge))*mix(.35,1.,near_);
    vec3 tone=mix(vec3(.205,.098,.060),vec3(.155,.092,.068),smoothstep(.3,.8,k));tone=mix(tone,vec3(.158,.124,.100),step(.90,id))*(.74+.52*id);
    tone*=skinTone(${SKIN.granite},at.xz*1.7,wx*1.7,wy*1.7,.2);float wear=noiseAt(at.xz*.33)*.6+noiseAt(at.xz*1.1)*.4;tone*=.72+.56*wear;
    tone=mix(tone,vec3(.040,.032,.027),gap*.85);
    // Water lies in the joints and in the hollows of the lane.
    float damp=mix(.18,1.,evening*wetRoads)*clamp(.26+1.05*smoothstep(.36,.74,noiseAt(at.xz*.21+4.))+.25*gap,0.,1.);
    vec2 lean=(vec2(id,k)-.5)*.035*near_+(vec2(l.x<size.x*.5?-1.:1.,l.y<size.y*.5?-1.:1.)*vec2(step(e.x,e.y),step(e.y,e.x)))*(1.-smoothstep(.0,.10,edge))*.10*near_*(1.-.6*damp);
    lean+=(vec2(noiseAt(at.xz*6.),noiseAt(at.zx*6.+9.))-.5)*.030;
    col=tone*mix(1.,.62,damp);gTilt=vec3(lean,0.);gRough=mix(.80,.30,damp);
    if(evening>.01){
     vec3 n=normalize(vec3(lean.x,1.,lean.y)),R=reflect(V_,n);R.y=max(R.y,.02);
     float mid=(textureLod(laneMap,vec3((at.x-LANE.x)/LANEWIDE+.5,(at.z-LANE.y)/LANE.z,2.),0.).a-.5)*8.,way=R.x>0.?1.:-1.;
     float t=(way*3.55-(at.x-LANE.x-mid))/(abs(R.x)<.004?way*.004:R.x);t=max(t,.2);float z=at.z+R.z*t,h=R.y*t;
     float F=.035+.965*pow(1.-clamp(dot(-V_,n),0.,1.),5.),spread=log2(1.+min(t,60.)*mix(1.3,.5,damp));
     vec3 seen_=laneTone(clamp(h/20.,.004,.996),z,way>0.?1.:0.,spread)*(1.-smoothstep(16.,20.,h))*smoothstep(130.,50.,t);
     gGlow+=(seen_*1.75+horizon*.08)*F*damp*(.72+.5*id)*(1.-.75*gap)*evening;
    }
   }
   void surface(inout vec3 col){
    float kind=floor(fc.z+.5),seed=fc.w,top=fract(fc.z)*1024.;
    vec2 p=fc.xy,fw=max(fwidth(p),vec2(.0008)),dx=dFdx(p),dy=dFdy(p),wx=dFdx(at.xz),wy=dFdy(at.xz);
    vec3 N=normalize(facing+vec3(0.,1e-5,0.)),V_=normalize(at-cameraPosition);
    vec3 right=normalize(cross(vec3(0.,1.,0.),N)+vec3(.00001,0.,0.));
    vec3 d=vec3(dot(V_,right),V_.y,max(.02,-dot(V_,N)));
    float fine=texture2D(noiseMap,(at.xz+at.yy*vec2(.7,.3))*.11).g;
    float evening=smoothstep(.12,.62,moonlight+dusk*.62);
    gAO=1.;gRough=.82;
    // Level concrete and stone is laid out over the ground, not over the face.
    if(abs(N.y)>.7&&(kind==6.||kind==16.)){p=at.xz;dx=wx;dy=wy;fw=max(fwidth(p),vec2(.0008));top=0.;}
    if(HAS_STREETS&&kind>25.5&&kind<26.5)blocks(col,V_,wx,wy,fine,evening);
    else if(HAS_REST&&kind>26.5){
     if(kind<27.5){
      // Paper lantern: hoops of bamboo under the paper, the bulb brightest in the middle.
      float hoop=1.-.42*(1.-smoothstep(.10,.28,abs(fract(p.y/.045)-.5)*2.))*(1.-smoothstep(.2,.6,fw.y/.045)),hot=.55+.75*pow(clamp(dot(-V_,N),0.,1.),1.5);
      col*=hoop;gGlow=col*hot*(.10+1.9*evening);gRough=.8;
     }else if(kind<28.5){
      // Small glazed wall tiles in a half bond.
      vec2 s_=seed<.5?vec2(.107,.062):vec2(.30,.075),q=p/s_;q.x+=.5*mod(floor(q.y),2.);vec2 id=floor(q),j=(.5-abs(fract(q)-.5))*s_;float r=hash(id+seed*50.),far=smoothstep(.3,1.,max(fw.x/s_.x,fw.y/s_.y));
      float line_=max(seam(j.x,.0035,fw.x),seam(j.y,.0035,fw.y));col*=mix(.72+.56*r,1.,far)*(.86+.28*fine);col=mix(col,mix(vec3(.30,.285,.26),col*.4,step(.35,dot(col,vec3(.33)))),line_*.8);
      gTilt=vec3((r-.5)*.05,(hash(id+9.)-.5)*.05,0.)*(1.-far);gRough=mix(.24,.85,line_);weather(col,p,N,seed,top,.18);
     }else if(kind>29.5){
      // Window of a train: strip lights, grab rails, seats along the far side, the far windows, and people.
      vec3 S=vec3(0.,2.55,2.5);float t=min(S.z/max(d.z,.02),d.y>0.?(S.y-p.y)/max(d.y,1e-3):p.y/max(-d.y,1e-3));vec3 h=vec3(p+d.xy*t,d.z*t);float on=mix(.42,1.25,evening);
      vec3 lampc=vec3(1.,.95,.86)*on;
      vec3 in_;if(h.y>S.y-.02){float strip=stripe(abs(abs(h.z-1.25)-.62),.09,.02);in_=mix(vec3(.62)*lampc*.7,vec3(2.2,2.1,1.95)*on,strip);}
      else if(h.y<.02)in_=vec3(.22,.23,.24)*lampc;
      else{float far=step(.98,h.y)*step(h.y,2.05)*step(.12,abs(fract(h.x/1.9)-.5)*-1.+.62);in_=mix(vec3(.66,.67,.65)*lampc*.8,horizon*.35+vec3(.02,.022,.028),far);
       float seat=step(h.y,.98)*step(.12,h.y);in_=mix(in_,mix(vec3(.05,.34,.37),vec3(.30,.31,.32),step(h.y,.42))*lampc*(.8+.2*step(.06,fract(h.x/.48))),seat);}
      // Standing and sitting passengers, one plane near the window and one in the aisle.
      for(int i=0;i<2;i++){float z=i==0?.55:1.55;vec2 w=p+d.xy/d.z*z;if(d.z<.05)break;float c=floor(w.x/.62)+seed*70.+float(i)*13.+floor(at.x*0.),k=hash(vec2(c,3.+float(i)));if(k>.52)continue;
       vec2 b=vec2(fract(w.x/.62)-.5,w.y);b.x=b.x*.62+(k-.26)*.2;float tall_=i==0?1.18+k*.2:1.52+k*.35;float head=length((b-vec2(0.,tall_))/vec2(.095,.125)),body_=max(abs(b.x)-mix(.20,.13,smoothstep(tall_-.55,tall_-.12,b.y)),b.y-tall_+.13);
       vec3 cloth=mix(vec3(.06,.07,.09),mix(vec3(.34,.30,.25),vec3(.10,.16,.28),step(.5,fract(k*31.))),step(.3,fract(k*17.)))*lampc;if(b.y>0.&&body_<0.){in_=cloth*(.7+.3*smoothstep(.2,-.1,b.x));break;}if(head<1.){in_=mix(vec3(.50,.36,.27),vec3(.05,.04,.035),step(tall_+.02,b.y))*lampc;break;}}
      gInside=in_*in_*.95+in_*.10;gGlass=1.;gFres=.06;col=vec3(.02);
     }else{
      // Printed cloth and paper, lit by the street and a little by the lamp behind it.
      vec3 t=texture2D(signs,p).rgb;col=t*.8;gRough=.9;gGlow=t*evening*(.10+.42*fract(seed*7.));
      // Thin cloth: with the sun behind it the colour glows through, in soft folds.
      float behind=max(0.,-dot(N*(dot(N,V_)>0.?-1.:1.),solar)),fold=.80+.20*sin(at.y*5.+at.x*7.+clockTime*2.);
      gGlow+=t*t*radiance*(1.-moonlight)*fold*(.16*behind+.42*behind*pow(max(0.,dot(V_,solar)),3.));
     }
    }else if((HAS_TOWERS||HAS_WINDOWS||HAS_BALCONIES)&&kind<4.5&&kind>.5){
     vec2 m=kind<1.5?vec2(${moduleOf[GLASS]}):kind<2.5?vec2(${moduleOf[PUNCHED]}):kind<3.5?vec2(${moduleOf[RIBBON]}):vec2(${moduleOf[BALCONY]});
     vec2 cell=floor(p/m),c=p-cell*m;float id=hash(cell+seed*91.),blur=smoothstep(.22,.8,max(fw.x/m.x,fw.y/m.y));
     vec3 slope=d/d.z;
     if(HAS_TOWERS&&kind<1.5){
      // Unitised curtain wall: clear vision glass over a fritted spandrel.
      float sp=stripe(c.y,.92,fw.y),mull=max(stripe(min(c.x,m.x-c.x),.035,fw.x),max(stripe(abs(c.y-.92),.03,fw.y),stripe(min(c.y,m.y-c.y),.03,fw.y)));
      mull=mix(mull,.07,blur);sp=mix(sp,.235,blur);
      vec3 tint=seed<.25?vec3(.34,.50,.56):seed<.5?vec3(.30,.42,.54):seed<.75?vec3(.46,.48,.47):vec3(.50,.42,.33);
      vec2 rc=vec2(floor(cell.x/6.),cell.y);float office=hash(rc+seed*31.),floor_=hash(vec2(cell.y,seed*53.));
      float lit=step(mix(.62,.44,evening),office*.62+floor_*.38);
      vec3 in_=vec3(.02);if(sp<.99&&mull<.99)in_=lamps(roomView(10+int(mix(office,floor_,.65)*3.99),OFFICE,vec2(p.x-rc.x*9.,max(c.y-.30,0.)),vec2(9.,3.6),d,office>.5,fw),lit,office,evening);
      // Roller blinds stop at different heights, some tenants keep slats.
      float low=mix(1.1,3.,hash(cell+2.)),blind=step(.70,id)*stripe(low-c.y,0.,fw.y),slat=id>.86?mix(.62+.38*smoothstep(.2,.5,abs(fract(c.y/.05)-.5)),.8,smoothstep(.2,.6,fw.y/.05)):1.;
      in_=mix(in_,vec3(.46,.45,.42)*slat*(horizon*.42+.02+vec3(1.,.90,.74)*lit*mix(.10,.42,evening)),blind*.93);
      gInside=mix(in_*tint*1.5,tint*.15*(horizon+.05)*(.8+.4*fine),sp);
      // Aluminium caps stand proud of the glass: one side catches light, the other is in shade.
      float cap=min(c.x,m.x-c.x)<min(abs(c.y-.92),min(c.y,m.y-c.y))?1.:0.,edge_=c.x<m.x*.5?1.:-1.;
      gGlass=1.-mull;gFres=mix(.20,.28,seed);col=mix(vec3(.05),col,.45)*(.7+.35*fine);gMetal=.6;gRough=.34;
      gTilt=vec3((id-.5)*.020,(hash(cell+9.)-.5)*.018,0.)*(1.-blur);if(blur<.6){vec3 wave=texture2D(noiseMap,(c*2.1+id*50.)*.00390625).rgb-.5;gTilt.xy+=(vec2(sin(c.x*2.1+id*6.),cos(c.y*1.3+id*9.))+.8*wave.xy)*.0036*(1.-blur);}
      gTilt.x+=mull*cap*edge_*.35*(1.-blur);
     }else if(HAS_WINDOWS&&kind<3.5){
      bool band=kind>2.5;
      vec2 lo=band?vec2(-.01,.95):vec2(.5+.35*seed,.82),hi=band?vec2(m.x+.01,2.95):vec2(m.x-.5-.35*seed,2.72);
      float hole=box2(c,lo,hi,fw),depth=band?.16:.30;
      vec2 e=c+slope.xy*depth;float deep=box2(e,lo,hi,fw*1.4);
      if(band)deep=clamp((e.y-lo.y)/fw.y+.5,0.,1.)*clamp((hi.y-e.y)/fw.y+.5,0.,1.);
      vec2 g=band?vec2(mod(e.x,1.6),e.y):e;
      float frame=band?stripe(min(g.x,1.6-g.x),.035,fw.x):1.-box2(e,lo+.055,hi-.055,fw);
      if(!band)frame=max(frame,stripe(abs(e.x-m.x*.5),.03,fw.x));
      vec2 rc=vec2(floor(cell.x/(band?3.:2.)),cell.y);float who=hash(rc+seed*17.),use=fract(seed*5.3);
      float lit=step(mix(.72,.50,evening),who);bool home=!band&&use<.55;vec3 S=home?HOME:OFFICE;vec2 F=band?vec2(9.6,3.35):vec2(6.4,home?2.95:3.3);
      gGlass=hole*deep*(1.-frame);vec3 in_=vec3(.02);
      if(gGlass>.004){
       in_=lamps(roomView(home?14+int(who*37.)%4:10+int(who*41.)%4,S,vec2(p.x-rc.x*F.x+slope.x*depth,max(e.y-.08,0.)),F,d,fract(who*13.)>.5,fw),lit,who,evening);
       // Curtains hang in folds just inside, offices have slatted blinds.
       float half_=abs(e.x-m.x*.5),style=fract(id*13.7),folds=mix(.72+.28*sin(e.x*46.+3.*sin(e.x*9.+id*20.)),.86,smoothstep(.02,.10,fw.x));vec3 cloth=mix(vec3(.66,.62,.54),mix(vec3(.42,.30,.24),vec3(.40,.46,.50),step(.6,fract(id*7.1))),step(.62,fract(id*11.3)))*folds;
       float drawn=home?(style<.55?smoothstep(-.015,.015,half_-.35-.5*hash(cell+3.)):style<.70?.86:0.):0.;
       if(!home&&style<.5){drawn=stripe(mix(1.,2.6,fract(id*29.))-e.y,0.,fw.y)*.92;cloth=vec3(.56,.55,.51)*mix(.55+.45*smoothstep(.15,.5,abs(fract(e.y/.05)-.5)),.78,smoothstep(.2,.6,fw.y/.05));}
       in_=mix(in_,cloth*(horizon*.50+.012+vec3(1.,.74,.48)*lit*mix(.08,.60,evening)),drawn);
      }
      gInside=in_;gFres=.085;
      vec3 keep=vec3((id-.5)*.012,(hash(cell+5.)-.5)*.012,0.)*(1.-blur);if(blur<.6&&gGlass>.004)keep.xy+=(texture2D(noiseMap,(c*2.1+id*40.)*.00390625).rg-.5)*.006;
      // Water leaves the ends of each sill and washes the wall below.
      float under=c.y<lo.y?lo.y-c.y:m.y+lo.y-c.y,ends=band?.25:exp(-min(abs(c.x-lo.x+.05),abs(c.x-hi.x-.05))*7.),run=exp(-under*1.05)*(band?.75:smoothstep(lo.x-.22,lo.x+.02,c.x)*smoothstep(hi.x+.22,hi.x-.02,c.x))*(.45+.9*ends);
      if(gGlass<.999){wall(col,p,dx,dy,fw,seed,m);weather(col,p,N,seed,top,run);}
      gTilt=mix(gTilt,keep,hole*deep);
      // Reveals sit in shade, the sill catches the light.
      // On the way in the wall shows its thickness: the head is darkest, the sill is metal.
      float head=step(hi.y,e.y),foot_=step(e.y,lo.y);
      col=mix(col,mix(col*mix(.40,.22,head),vec3(.25,.255,.255),foot_),hole*(1.-deep));gAO=mix(1.,mix(.6,.35,head),hole*(1.-deep));
      vec3 bar=fract(seed*3.1)<.6?vec3(.052,.055,.06):vec3(.46,.47,.47);col=mix(col,bar,hole*deep*frame);gRough=mix(gRough,.38,hole*deep*frame);
      float ledge=(1.-hole)*box2(c,vec2(lo.x-.06,lo.y-.09),vec2(hi.x+.06,lo.y),fw);col=mix(col,mix(col,vec3(.62,.62,.60),.6)*(.75+.5*fine),ledge);
      col*=1.-.38*(1.-hole)*(1.-blur)*box2(c,vec2(lo.x-.07,lo.y-.15),vec2(hi.x+.05,lo.y-.09),fw);
     }else if(HAS_BALCONIES){
      // Apartment balconies 1.4 m deep with a parapet, partitions and sliding doors.
      float slab=stripe(c.y,.16,fw.y),rail=stripe(c.y,1.22,fw.y)*(1.-slab),style=fract(seed*7.);
      vec2 size=vec2(m.x,m.y);vec2 wl=vec2(d.x>0.?size.x-.08-c.x:c.x-.08,d.y>0.?size.y-c.y:c.y-.16)/max(abs(d.xy),vec2(.0001));
      float bk=1.4/d.z,t=min(bk,min(wl.x,wl.y));vec2 h=c+d.xy*t;float dz=d.z*t;
      bool front=slab>.5||rail>.5&&style>=.7;vec3 skin_=col;if(front||t==bk)wall(skin_,front?p:h+cell*m,dx,dy,fw,seed,m);if(!front)gTilt*=.5;
      vec3 shade=skin_*(t==bk?.62:t==wl.y?(d.y>0.?.36:.50):.46)*(1.-.32*dz/1.4);
      float door=t==bk?box2(h,vec2(1.,.2),vec2(3.1,2.35),fw)+box2(h,vec2(3.9,.2),vec2(5.6,2.35),fw):0.;
      float fr=stripe(abs(h.x-2.05),.035,fw.x)+stripe(abs(h.x-4.75),.03,fw.x);
      float lit=step(mix(.88,.42,evening),hash(cell+seed*23.+step(3.5,h.x)));
      float ac=t==bk?box2(h,vec2(.18,.18),vec2(.92,.80),fw):0.;
      shade=mix(shade,vec3(.52,.52,.49)*(.62-.38*smoothstep(.2,.24,length(h-vec2(.50,.48)))),ac);
      float wing=step(3.5,h.x),who=hash(cell+wing*7.+seed*29.);
      vec3 pane=vec3(.02);
      if(door>.004){
       pane=lamps(roomView(14+int(who*37.)%4,HOME,vec2(h.x,max(h.y-.18,0.)),vec2(m.x,2.72),d,who>.5,fw),lit,who,evening);
       float folds=mix(.72+.28*sin(h.x*46.+3.*sin(h.x*9.+who*20.)),.86,smoothstep(.02,.10,fw.x)),mid=wing>.5?4.75:2.05,drawn=fract(who*5.7)<.34?.95:smoothstep(-.015,.015,abs(h.x-mid)-.25-.7*fract(who*11.));
       vec3 cloth=mix(vec3(.66,.62,.54),mix(vec3(.46,.33,.27),vec3(.42,.47,.52),step(.5,fract(who*17.))),step(.55,fract(who*23.)))*folds;
       pane=mix(pane,cloth*(horizon*.30+.012+vec3(1.05,.74,.46)*lit*mix(.05,.62,evening)),drawn);
      }
      float clear=1.;
      if(style<.4)clear=.5*step(.035,mod(c.x,1.6));else if(style<.7)clear=step(.022,abs(mod(c.x,.12)-.06));else clear=0.;
      clear=mix(clear,style<.4?.5:style<.7?.6:0.,smoothstep(.3,.9,fw.x/.12));
      gInside=pane;gGlass=door*(1.-min(fr,1.))*(1.-slab)*(1.-rail*(1.-clear*.75));gFres=.07;
      vec3 out_=skin_;if(front)weather(out_,p,N,seed,top,.55*exp(-abs(c.y-1.22)*1.6)*step(c.y,1.22)+.5*slab);
      vec3 guard=style<.4?mix(vec3(.30,.38,.40),shade,clear):style<.7?mix(vec3(.10,.11,.12),shade,clear):out_;
      col=mix(mix(shade,guard,rail),out_,slab);
      col=mix(col,vec3(.50,.51,.51),box2(c,vec2(0.,1.18),vec2(m.x,1.25),fw));
      // Bedding airs over a few rails.
      float air_=step(.78,hash(cell+11.))*(1.-smoothstep(.55,.62,evening)),b0=.5+3.*fract(id*19.);
      vec3 quilt=mix(vec3(.70,.68,.64),mix(vec3(.55,.62,.72),vec3(.72,.52,.50),step(.5,fract(id*31.))),step(.4,fract(id*43.)))*(.86+.10*sin(c.x*9.+c.y*3.)+.12*fine);float on_=air_*box2(c,vec2(b0,.42+.2*fract(id*7.)),vec2(b0+1.35,1.27),fw);
      col=mix(col,quilt,on_);gGlass*=1.-on_;
      gAO=mix(.62,1.,max(slab,rail*(1.-clear)));
     }
    }else if(HAS_SHOPS&&kind<5.5){
     // Street level: glazed shop bays with lit shelves, a fascia and the odd shutter.
     vec2 m=vec2(${moduleOf[SHOP]});vec2 cell=floor(p/m),c=p-cell*m;float id=hash(cell+seed*71.);
     float shut=step(.90,id),depth=.35;vec2 e=c+d.xy/d.z*depth;
     float hole=box2(c,vec2(.12,.02),vec2(m.x-.12,3.35),fw),deep=box2(e,vec2(.12,.02),vec2(m.x-.12,3.35),fw);
     float frame=max(1.-box2(e,vec2(.17,.10),vec2(m.x-.17,3.28),fw),max(stripe(abs(e.y-2.45),.03,fw.y),stripe(abs(mod(e.x,1.36)-.05),.025,fw.x)));
     float pair=floor(cell.x/2.),trade=mod(floor(seed*997.)+pair*3.,${f(TRADES)}),n7=hash(cell+7.);
     vec3 in_=vec3(.02);
     if(hole*deep>.004&&shut<.5){
      vec3 pic=roomView(int(trade+.5),SHOPS,vec2(p.x-pair*8.4+d.x/d.z*depth,max(e.y-.02,0.)),vec2(8.4,3.36),d,false,fw);
      in_=pic*(horizon*mix(.42,.06,moonlight)+mix(vec3(1.,.95,.89),vec3(2.3,2.2,2.),evening));
      // Posters on the glass at eye height, and a frosted band low down.
      vec2 pq=(e-vec2(.36+1.9*step(.7,n7),1.02))/vec2(.86,1.216);
      if(n7>.42&&min(pq.x,pq.y)>0.&&max(pq.x,pq.y)<1.){float i=floor(fract(n7*53.)*16.);vec2 k=vec2(1./16.,362./2048.);
       in_=textureGrad(signs,vec2(.5+(mod(i,8.)+.01+.98*pq.x)*k.x,1.-(floor(i/8.)+1.-pq.y)*k.y),dx/.86*k,dy/1.216*k).rgb*(horizon*.42+.02+vec3(1.,.93,.82)*mix(.10,.75,evening));}
      in_=mix(in_,vec3(.62,.64,.64)*(horizon*.4+.2*evening+.05),step(.5,fract(id*9.7))*box2(e,vec2(.17,.62),vec2(m.x-.17,.80),fw)*.8);
     }
     // Every other bay is the door, with a kick plate and a push bar.
     float way=mod(cell.x,2.),side_=abs(e.x-m.x*.5);frame=max(frame,way*max(stripe(abs(side_-.72),.035,fw.x),box2(e,vec2(m.x*.5-.72,.10),vec2(m.x*.5+.72,.30),fw))*step(e.y,2.45));
     float bar=way*stripe(abs(side_-.10),.014,fw.x)*step(.75,e.y)*step(e.y,1.55);
     gInside=mix(in_,vec3(.42)*(horizon*.6+.1),bar);gGlass=hole*deep*(1.-frame)*(1.-shut);gFres=.07;vec3 tilt=vec3((id-.5)*.008,(n7-.5)*.006,0.);
     // The board over the shop carries its name, set in a metal tray.
     vec2 nq=(vec2(p.x-pair*8.4,c.y)-vec2(2.33,3.54))/vec2(3.74,.85);
     vec3 fascia=mix(vec3(.10,.105,.11),.24+.22*cos(6.28*(hash(vec2(pair,seed))+vec3(0.,.33,.67))),step(.45,hash(vec2(pair,seed+3.))))*(.8+.4*fine)*(1.-.5*seam(abs(mod(p.x,1.4)-.7),.006,fw.x)),shine=fascia*.4;
     if(min(nq.x,nq.y)>0.&&max(nq.x,nq.y)<1.){vec2 k=vec2(682./4096.,155./2048.);fascia=textureGrad(signs,vec2(.5+(mod(trade,3.)+.004+.992*nq.x)*k.x,1.-1172./2048.-(floor(trade/3.)+1.-nq.y)*k.y),dx/3.74*k,dy/.85*k).rgb*.8;shine=fascia*1.3;}
     // Roller shutters, dented and dusty.
     float over=step(3.5,c.y)*step(c.y,4.45);vec3 roll=vec3(.38),slats=vec3(0.),pier=col;if(shut>.5&&hole*deep>.004){roll=vec3(.40,.41,.41)*skin(${SKIN.shutter},c,dx,dy,.3)*(.75+.35*fine);slats=vec3(relief.xy,0.);}
     gTilt=vec3(0.);if(hole<.999&&over<.5||hole*(1.-deep)>.004){wall(pier,p,dx,dy,fw,fract(seed+.37),vec2(4.2,4.6));weather(pier,p,N,seed,0.,.25);}
     gTilt=mix(gTilt*(1.-over),mix(tilt,slats,shut),hole);
     col=mix(pier,fascia,over);
     col=mix(col,mix(col*.30,mix(vec3(.07,.075,.08),roll,shut),deep),hole);gRough=mix(gRough,.42,max(hole,over));gAO=mix(1.,.5,hole*(1.-deep));
     gGlow+=shine*over*evening*1.1;
     // An awning light washes the bay below it.
     gGlow+=col*(1.-gGlass)*vec3(1.,.82,.6)*evening*.55*exp(-abs(c.y-3.1));
    }else if(HAS_REST&&kind<6.5){
     // Bare concrete, cast against panels or against boards.
     wall(col,p,dx,dy,fw,fract(seed*3.7)<.6?.01906:.02657,vec2(1.355,2.71));weather(col,p,N,seed,top,.2*(1.-abs(N.y)));gRough=max(gRough,.7);
    }else if(HAS_REST&&kind<7.5){float w=fract(p.y/.16),far=smoothstep(.2,.7,fw.y/.16);col*=mix(.30+.80*w,.72,far)*(.78+.40*fine);gTilt.y=(.35-.5*step(.82,w))*(1.-far);weather(col,p,N,seed,0.,.35);gMetal=.4;gRough=.5;}
    else if(HAS_REST&&kind<8.5){
     // Flat roofs: loose gravel, or bitumen sheets a metre wide with sealed laps and old puddles.
     float wet=smoothstep(.52,.74,.7*noiseAt(at.xz*.17+seed*30.)+.3*noiseAt(at.xz*.71)),sheet=step(.5,fract(seed*7.3+floor(noiseAt(at.xz*.003)*3.)*.31));
     vec3 g=skin(${SKIN.gravel},at.xz,wx,wy,.5);vec2 lap=vec2(mod(at.x,1.),mod(at.z+floor(at.x)*2.7,8.));float line_=max(seam(min(lap.x,1.-lap.x),.035,fwidth(at.x)),seam(min(lap.y,8.-lap.y),.03,fwidth(at.z)));
     if(sheet>.5){float r=hash(vec2(floor(at.x),floor((at.z+floor(at.x)*2.7)/8.)));col*=mix(vec3(1.),g,.35)*(.40+.10*r)*(1.-.35*line_)*(1.+.12*step(lap.x,.1));gTilt=vec3(relief.xy*.35,0.);gRough=.82-.35*wet;}
     else{col=mix(col,skinMean[${SKIN.gravel}].rgb,.5)*g*.80;gTilt=vec3(relief.xy,0.);gRough=.92;}
     col*=1.-.34*wet;col=mix(col,col*vec3(.75,.85,.55),.45*smoothstep(.62,.80,noiseAt(at.xz*.33+9.)));
    }
    else if(HAS_STREETS&&kind<9.5){
     // Pavement: ground-face pavers, a granite kerb and the raised yellow guide strip.
     float quarter=hash(floor((at.xz-vec2(${f(metro.x)},${f(metro.z)}))/vec2(82.,89.))+3.),grime_=.6*noiseAt(at.xz*.31)+.4*noiseAt(at.xz*1.3);vec3 slab;
     if(quarter<.45){slab=vec3(.285,.278,.268)*skin(${SKIN.pavers},at.xz,wx,wy,.35);gTilt=vec3(relief.xy,0.)*1.2;}
     else if(quarter<.75){slab=vec3(.33,.325,.315)*skin(${SKIN.flags},at.xz,wx,wy,.4);gTilt=vec3(relief.xy,0.)*1.4;}
     else{slab=vec3(.235,.235,.238)*skin(${SKIN.granite},at.xz,wx,wy,.4);gTilt=vec3(relief.xy,0.);}
     gRough=relief.z;
     // Slabs that were lifted and relaid keep a colour of their own, chewing gum and spills stay.
     slab*=.90+.22*hash(floor(at.xz/1.8)+7.)*step(.7,hash(floor(at.xz/5.4)));vec2 gum=fract(at.xz/.9)-.5,gi=floor(at.xz/.9);slab*=1.-.45*step(.55,hash(gi))*(1.-smoothstep(.012,.02,length(gum-.6*(vec2(hash(gi+1.),hash(gi+2.))-.5))))*(1.-smoothstep(.01,.03,fw.x));
     float kerb=step(p.y,.18),tact=step(1.62,p.y)*step(p.y,1.92);
     vec2 b=fract(p/.06)-.5;float near_=1.-smoothstep(.2,.6,fw.x/.06),bump=(1.-smoothstep(.22,.40,length(b)))*near_;
     float cut=seam(min(mod(p.x,.3),.3-mod(p.x,.3)),.003,fw.x);
     slab=mix(slab,vec3(.56,.37,.055)*(.74+.34*bump+.3*fine)*(1.-.35*smoothstep(.45,.8,noiseAt(at.xz*2.3)))*(1.-.5*cut),tact);gTilt.xy=mix(gTilt.xy,vec2(0.),tact);
     float face_=seam(min(mod(p.x,1.),1.-mod(p.x,1.)),.005,fw.x);
     vec3 stone=vec3(.40,.395,.385)*mix(vec3(1.),skin(${SKIN.gravel},at.xz*2.6,wx*2.6,wy*2.6,.3),.35);slab=mix(slab,stone*(1.-.6*face_)*(1.-.35*smoothstep(.12,.0,p.y)),kerb);gTilt.xy=mix(gTilt.xy,vec2(0.),kerb);
     // A steel cover now and then, with a chequered top.
     vec2 cv=mod(at.xz,vec2(17.3,13.1))-vec2(6.,5.);float in2=max(abs(cv.x),abs(cv.y)),lid=stripe(in2,.31,fw.x)*step(1.5,p.y);vec2 ck=abs(fract(cv/.05)-.5);
     slab=mix(slab,vec3(.15,.148,.145)*(.75+.5*mix(step(ck.x+ck.y,.32),.5,smoothstep(.2,.7,fw.x/.05)))*(1.-.7*seam(abs(in2-.285),.006,fw.x)),lid);gRough=mix(gRough,.45,lid);
     slab*=1.-.34*smoothstep(.45,.78,grime_);gRough=clamp(gRough-.30*smoothstep(.62,.80,grime_),.2,1.);
     gWet=evening*(.16+.62*smoothstep(.56,.70,noiseAt(at.xz*.16+7.)))*(1.-kerb);slab*=1.-.30*gWet;
     col=slab*col;gTilt.z=0.;
    }else if(HAS_STREETS&&(kind<10.5||kind>16.5&&kind<17.5)){
     bool deck=kind>16.;
     vec2 q=deck?p:at.xz-vec2(${f(metro.x)},${f(metro.z)});
     vec2 w=at.xz;
     // Fresh dark tarmac with the stains and cracks of a scan 30 m wide over it.
     vec3 tar=vec3(.060,.062,.066)*mix(vec3(1.),texture(tarMap,vec3(w*.5,0.)).rgb*5.556,.8)*mix(vec3(1.),vec3(dot(texture(tarMap,vec3(mat2(.94,.342,-.342,.94)*w*.0334,1.)).rgb,vec3(1.85))),.5);tar*=.86+.22*noiseAt(w*.09)+.08*noiseAt(w*.7);
     // Down the street the fine stones merge, and a coarser grain takes over so the tarmac never goes flat.
     float midway=smoothstep(.02,.10,max(length(wx),length(wy)));
     if(midway>0.){mat2 lay=mat2(.8,.6,-.6,.8)*.11;float g=dot(textureGrad(tarMap,vec3(lay*w,0.),lay*wx,lay*wy).rgb,vec3(1.85));tar*=mix(1.,clamp(1.+(g-1.)*1.4,.5,1.6),midway*.8);}
     float patchy=step(.70,hash(floor(w/vec2(7.,5.))))*step(.12,fract(w.x/7.))*step(fract(w.x/7.),.62)*step(.2,fract(w.y/5.))*step(fract(w.y/5.),.78);
     tar*=1.-.34*patchy;
     float paint=0.,amber=0.,near=99.,halfW=${f(STREET)};
     if(deck){
      float x=abs(q.x),edge=seed;
      // The main deck carries the lanes of the highway, the arched bridges one each way.
      bool wide=edge>7.;
      paint=stripe(abs(x-edge+(wide?.35:.53)),.08,fw.x);
      if(wide){paint=max(paint,stripe(abs(x-4.35),.075,fw.x)*step(fract(q.y/12.),.33));amber=stripe(abs(x-.3),.07,fw.x);}
      else if(edge>5.)amber=stripe(x,.075,fw.x)*step(fract(q.y/12.),.33);
      float lane_=wide?min(abs(x-2.35),abs(x-6.15)):abs(x-(edge>5.?2.7:0.)),polish=exp(-pow(abs(lane_-.78),2.)*7.);tar*=1.-.14*polish;
      tar*=1.-.55*stripe(abs(mod(q.y,40.)-20.),.10,fw.y);
      col=tar;
     }else{
      vec2 aq=fwidth(q),aa=vec2(max(aq.x,aq.y));vec2 a2=abs(q);
      // Distance along and across the closest street in each direction.
      vec2 L=vec2(82.,89.),k=floor(q/L+.5),off=q-k*L;
      vec2 hw=streetHalf(k);
      bool ns=abs(off.x)<hw.x&&a2.x<575.&&abs(q.y-${f(metro.cv)})<${f(metro.halfV-18)},ew=abs(off.y)<hw.y&&abs(q.y-${f(metro.cv)})<${f(metro.halfV-18)};
      // The arched bridges arrive from the north, the ramps close one block each.
      if(abs(k.x)==6.&&q.y< -183.)ns=abs(off.x)<hw.x;
      if(abs(k.x)==2.&&q.y>95.&&q.y<172.3||abs(k.x)==5.&&q.y>629.&&q.y<706.3)ns=false;
      vec2 corner=max(vec2(a2.x,abs(q.y-${f(metro.cv)}))-vec2(548.,${f(metro.south-26-metro.cv)}),0.);float ring=length(corner)-26.;bool loop=min(corner.x,corner.y)>0.;
      if(loop){float x=abs(ring);paint=max(stripe(x,.07,aa.x)*step(fract(atan(corner.y,corner.x)*3.3),.5),stripe(abs(x-${f(STREET-.42)}),.075,aa.x));near=x;}
      else if(ns!=ew){
       float x=ns?off.x:off.y,s=ns?off.y:off.x,H=ns?hw.x:hw.y,O=ns?hw.y:hw.x,run=ns?q.y:q.x;
       float ax=abs(x),gone=abs(s)-O;near=ax;halfW=H;
       // Each edge is smoothed by the size of a pixel across it, so lines stay crisp far down the street.
       float ac=ns?aq.x:aq.y,al=ns?aq.y:aq.x;vec2 ends=vec2(al,1.);
       // Zebra crossings and stop lines before every junction.
       float zebra=box2(vec2(gone,0.),vec2(1.3,-1.),vec2(5.1,1.),ends)*step(ax,H-.3)*mix(stripe(abs(mod(x,.9)-.45),.225,ac),.5,smoothstep(.3,.8,ac));
       float stop=box2(vec2(gone,0.),vec2(6.6,-1.),vec2(7.05,1.),ends)*step(ax,H-.3)*step(0.,x*sign(s)*(ns?1.:-1.));
       float free=step(7.05,gone);
       paint=max(zebra,stop);
       // Arrows in the lanes that lead up to an avenue junction.
       if(H>7.&&x*sign(s)*(ns?1.:-1.)>0.&&gone>10.&&gone<16.){float c=abs(mod(ax,4.75)-2.4),y=gone-10.;paint=max(paint,y<1.9?stripe(c,y*.24,ac):stripe(c,.085,ac)*step(y,5.));}
       paint=max(paint,free*seam(abs(ax-H+.42),.075,ac));
       if(H>7.){
        paint=max(paint,free*seam(abs(ax-4.75),.07,ac)*dashes(run,al));
        amber=free*seam(abs(ax-.16),.07,ac);
       }else paint=max(paint,free*seam(ax,.07,ac)*(gone<22.?1.:dashes(run,al)));
       float lane=H>7.?abs(mod(ax,4.75)-2.4):abs(ax-2.75),polish=exp(-pow(abs(lane-.78),2.)*7.);
       tar*=1.-.15*polish;tar*=1.-.20*exp(-lane*lane*6.)*(.5+noiseAt(vec2(x,run*.2)));
      }else if(ns&&ew&&k.x==0.&&k.y==0.){
       // The scramble: two diagonals across the central junction.
       vec2 r=vec2(q.x+q.y,q.x-q.y)*.70711;
       float A=step(abs(r.x),2.2)*step(abs(r.y),12.2)*stripe(abs(mod(r.y,.95)-.475),.235,aa.x);
       float B=step(abs(r.y),2.2)*step(abs(r.x),12.2)*stripe(abs(mod(r.x,.95)-.475),.235,aa.x);
       paint=max(A,B*step(2.2,abs(r.x)));
      }
      // Covers, gullies and the dark gutter along the kerb.
      vec2 mc=vec2(near-1.35,mod(ns?q.y:q.x,41.)-17.);float r=length(mc);
      float lid=stripe(r,.33,aa.x);tar=mix(tar,vec3(.10,.10,.10)*(.7+.6*step(.5,fract(r*14.))),lid*step(ns!=ew?0.:1.,0.));
      if(!(ns&&ew))tar*=1.-.36*smoothstep(halfW-.55,halfW-.05,near);
      col=tar;
     }
     float worn=.60+.55*texture2D(noiseMap,w*.35).r;worn*=.72+.4*fine;
     col=mix(col,vec3(.66,.655,.63),clamp(paint*worn,0.,.94));col=mix(col,vec3(.74,.46,.06),clamp(amber*worn,0.,.94));
     vec3 scan=texture(tarNormal,vec3(w*.5,0.)).xyz,n=scan*2.-1.;gTilt=vec3(n.x,n.y,0.)*.57;
     gRough=clamp(.24+.62*scan.z-.12*paint,.35,.95);
     // With wet roads switched on, the road is damp from a shower after dark. Water stands in shallow dips and along the gutters, and mirrors
     // the street there (render.js draws that); elsewhere it only darkens and smooths the stones.
     if(evening*wetRoads>.01&&!deck){
      float low_=.40*noiseAt(w*.071)+.60*noiseAt(w*.23+3.)+.13*(1.-smoothstep(.2,1.3,halfW-near))+.07*(noiseAt(w*1.9)-.5),pool=smoothstep(.69,.765,low_);
      gWet=evening*wetRoads*mix(.18+.30*smoothstep(.34,.62,low_),1.,pool);col*=1.-.42*gWet;gTilt*=1.-.96*pool*evening;gRough=mix(gRough,.30,.75*evening);
     }
    }else if(HAS_REST&&kind<11.5){
     vec4 t=texture2D(signs,p);col=t.rgb*.75;gRough=.35;
     float flick=seed>.93?.55+.45*step(.12,fract(sin(floor(clockTime*13.))*91.7)):1.;
     gGlow=pow(t.rgb,vec3(1.25))*(.10+1.75*evening)*flick;
    }else if(HAS_REST&&kind<12.5){
     // LED wall: broad moving colour, a rising sun, waves and a pixel grid close up.
     float time=clockTime*.22+seed*40.;vec2 q=p/9.;float scene_=floor(mod(time*.18+seed*5.,3.)),mixer=fract(time*.18+seed*5.);
     // Scene one is a name card: big type sliding over two flat colours.
     float word=floor(hash(vec2(seed,floor(time*.18+seed*5.)))*28.);vec2 tq=vec2(fract((p.x-1.+time*3.)/16.),(p.y-4.2)/3.7);
     vec3 a=mix(vec3(.05,.10,.30),vec3(.92,.22,.30),step(p.y-p.x*.35,3.+2.*sin(time)));
     if(tq.y>0.&&tq.y<1.){vec4 ink=textureGrad(signs,vec2((mod(word,4.)+.02+.96*tq.x)*.125,.5-(floor(word/4.)+1.-tq.y)*.0625),dx/vec2(133.,59.2),dy/vec2(133.,59.2));a=ink.rgb;}
     vec2 r=p-vec2(9.,6.+3.*sin(time*.4));float sun_=1.-smoothstep(3.9,4.1,length(r));
     float wave=step(p.y,3.4+.9*sin(p.x*.55+time*3.)+.4*sin(p.x*1.3-time*2.));
     vec3 b=mix(mix(vec3(.98,.36,.42),vec3(.18,.08,.42),clamp(p.y/16.,0.,1.)),vec3(1.,.86,.42),sun_);b=mix(b,vec3(.05,.32,.62)+.2*sin(p.x*3.+time*5.)*.3,wave);
     float ringy=step(.5,fract(length(p-vec2(9.,7.))*.35-time*.7));vec3 e=mix(vec3(.96,.93,.86),vec3(.90,.10,.24),ringy);
     vec3 pic=scene_<.5?a:scene_<1.5?b:e;pic*=smoothstep(0.,.06,mixer)*smoothstep(1.,.94,mixer);
     vec2 px=abs(fract(p/.05)-.5);float dots=mix(1.-smoothstep(.30,.48,max(px.x,px.y)),.62,smoothstep(.15,.6,fw.x/.05));
     col=vec3(.02);gRough=.4;gGlow=pic*pic*dots*(.95+1.6*evening);
    }else if(HAS_REST&&kind<13.5){gGlow=col*(.30+3.2*evening);gRough=.4;}
    else if(HAS_REST&&kind<14.5){col*=.92+.12*fine;gRough=mix(.22,.6,seed);gMetal=.12;}
    else if(HAS_HOLES&&kind<15.5){vec2 g=abs(fract(p/vec2(.14,1.))-.5);if(g.x>.09&&abs(p.y-1.04)>.03&&p.y>.08){${open?'discard;':''}}gMetal=.5;gRough=.45;}
    else if(HAS_REST&&kind<16.5){
     // Stone facing: slabs of 1.2 by 0.6 m, dark granite or pale limestone.
     vec2 t=p/vec2(1.2,.6);t.x+=.5*mod(floor(t.y),2.);vec2 j=abs(fract(t)-.5),id=floor(t);float r=hash(id);bool dark_=fract(seed*9.1)<.5;
     vec3 g=dark_?skin(${SKIN.granite},p+r*2.3,dx,dy,.4):skin(${SKIN.render},p*1.7+vec2(r*2.,id.y*.31),dx*1.7,dy*1.7,.2)*(.90+.2*noiseAt(vec2(p.x*1.3+p.y*.4,p.y*5.)+r*9.));
     gTilt.xy=relief.xy*(dark_?.7:.5)+(vec2(r,hash(id+3.))-.5)*.006;col*=g*(.90+.2*r)*(1.-.6*max(seam((.5-j.x)*1.2,.004,fw.x),seam((.5-j.y)*.6,.004,fw.y)));gRough=dark_?.34:.62;weather(col,p,N,seed,top,.12);}
    else if(HAS_HOLES&&kind<18.5){vec2 g=p/2.4;vec2 j=fract(g);float w_=.045;float on=min(abs(j.x-j.y),abs(j.x+j.y-1.));on=min(on,min(min(j.x,1.-j.x),min(j.y,1.-j.y))*1.2);if(on>w_+.6*fw.x/2.4){${open?'discard;':''}}gRough=.5;gMetal=.2;}
    else if(HAS_REST&&kind<19.5){gInside=vec3(.012,.015,.018)*(horizon+.2);gGlass=1.;gFres=.07;gCoat=1.;}
    else if(HAS_REST&&kind<20.5){
     // Grey roof tiles from a scan, moss in the shade.
     col*=skin(${SKIN.slate},p,dx,dy,.5)*(.84+.32*fine);gRough=clamp(relief.z-.1,.2,.9);col=mix(col,col*vec3(.80,.95,.62),.6*smoothstep(.52,.78,noiseAt(at.xz*.6)));gTilt=vec3(relief.xy,1.)*1.1;
    }else if(HAS_REST&&kind<21.5){
     // Canal water: dark green, wind ripples and a broken reflection.
     vec2 w=at.xz;float calm=1.-smoothstep(.02,.35,max(fw.x,fw.y));vec2 drift=vec2(clockTime*.16,-clockTime*.11);
     vec2 big=vec2(noiseAt(w*.21+drift),noiseAt(w.yx*.23-drift))-.5,small=vec2(noiseAt(w*.83-drift*2.),noiseAt(w.yx*.91+drift*2.+4.))-.5;
     gTilt=vec3(big*.055+small*.045*calm,0.);
     gInside=vec3(.016,.034,.028)*(horizon*.9+radiance*.12+.1);gGlass=1.;gFres=.10;col=vec3(.02);
    }else if(HAS_REST&&kind<22.5){
     // Mown lawn, striped on the pitch.
     float s=seed>.5?step(.5,fract(at.z/10.4)):.5,n=noiseAt(at.xz*.11),k=noiseAt(at.xz*1.7);
     col*=(.62+.42*n+.35*(k-.5)+.5*(fine-.5))*(.86+.28*s);col=mix(col,col*vec3(1.25,1.12,.8),.6*smoothstep(.5,.8,noiseAt(at.xz*.05+3.)));gRough=.95;
    }else if(HAS_REST&&kind<23.5){
     // Ribbed steel sheet with faded paint, rust from the seams and water marks.
     col*=skin(${SKIN.ribs},p,dx,dy,.15);gTilt=vec3(relief.xy,0.);gRough=clamp(relief.z-.08,.3,.9);gMetal=.15;weather(col,p,N,seed,0.,.35);
     float u=(at.x+at.z)*.9+seed*40.,rust=smoothstep(.60,.78,.55*noiseAt(vec2(u*1.3,at.y*.9))+.45*noiseAt(vec2(u*7.,at.y*.8)))*fine*1.6;col=mix(col,vec3(.19,.080,.032)*(.7+.6*fine),clamp(rust,0.,.8));
    }else if(HAS_REST&&kind>24.5){
     // Car paint under clear lacquer.
     gRough=.42;gMetal=.0;gCoat=1.;
    }else if(HAS_REST){
     // Rows of folding seats.
     vec2 t=vec2(p.x/.52,p.y);float far=smoothstep(.2,.7,fw.x/.52),x=abs(fract(t.x)-.5);float on=stripe(x,.40,fw.x/.52)*step(.45,p.y)*step(p.y,1.05);
     col=mix(mix(vec3(.30,.30,.29),col,on),mix(vec3(.30),col,.6),far)*(.82+.3*fine);gRough=.6;
    }
   }
  `+s.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    gMetal=0.;gGlass=0.;gCoat=0.;gWet=0.;gFres=.06;gGlow=vec3(0.);gTilt=vec3(0.);gInside=vec3(0.);
    surface(diffuseColor.rgb);
   `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(mix(gRough,.12,gGlass),.08,1.);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=gMetal*(1.-gGlass);diffuseColor.rgb*=1.-gGlass;')
   .replace('#include <normal_fragment_maps>',`
    vec3 worldN=normalize(facing+vec3(0.,1e-5,0.))*(gl_FrontFacing?1.:-1.);
    if(gTilt.z>.5){
     // Sloping roofs: lean along the run of the tiles themselves.
     vec3 X=dFdx(at),Y=dFdy(at);vec2 A=dFdx(fc.xy),B=dFdy(fc.xy);float k=sign(A.x*B.y-A.y*B.x);
     worldN=normalize(worldN+gTilt.x*normalize((X*B.y-Y*A.y)*k)+gTilt.y*normalize((Y*A.x-X*B.x)*k));
    }else if(abs(worldN.y)>.7)worldN=normalize(worldN+vec3(gTilt.x,0.,gTilt.y));
    else worldN=normalize(worldN+gTilt.x*normalize(cross(vec3(0.,1.,0.),worldN))+vec3(0.,gTilt.y,0.));
    normal=normalize(mat3(viewMatrix)*worldN);
   `)
   .replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    // Less sky is visible down in the street.
    float canyon=mix(mix(.86,.52,moonlight),1.,smoothstep(2.,46.,at.y));
    if(${f(metro.halfV)}-abs(at.z-${f(metro.z+metro.cv)})<18.||${f(metro.halfU)}-abs(at.x-${f(metro.x)})<20.)canyon=mix(canyon,1.,.7);
    // By day sunlit walls and paving throw light back into the shade.
    // Undersides catch light thrown up from grey tarmac, not from bare earth.
    if(worldN.y<-.2){float g_=dot(reflectedLight.indirectDiffuse,vec3(.3,.55,.15));reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,vec3(g_)*vec3(.98,1.,1.03),.85*smoothstep(-.2,-.7,worldN.y));}
    if(inLane(at))canyon*=mix(1.55,.55,moonlight);
    reflectedLight.directSpecular*=1.-.9*min(1.,gWet*3.);reflectedLight.indirectDiffuse*=canyon*gAO*mix(1.75,1.,moonlight);reflectedLight.indirectSpecular*=canyon;
   `)
   .replace('#include <opaque_fragment>',`
    float cover=sunCover(at);
    outgoingLight*=cover;
    vec3 eyeV=normalize(cameraPosition-at),R=reflect(-eyeV,worldN);
    float face_=clamp(dot(eyeV,worldN),0.,1.);
    float street=exp(-max(0.,at.y-3.2)/7.5);
    float dark=smoothstep(.12,.62,moonlight+dusk*.4);bool narrow=inLane(at);
    outgoingLight+=diffuseColor.rgb*lampGlow(at.xz-vec2(${f(metro.x)},${f(metro.z)}))*street*dark*(narrow?.16:.62);
    // The strip lights of the three monorail stops.
    if(dark>.01&&at.y>12.6&&at.y<19.){vec2 a=abs(at.xz-vec2(289.,1610.)),b=abs(at.xz-vec2(207.,1966.)),c=abs(at.zx-vec2(1743.,658.));
     if((a.x<27.4&&a.y<6.4)||(b.x<27.4&&b.y<6.4)||(c.x<27.4&&c.y<6.4))outgoingLight+=diffuseColor.rgb*vec3(.80,.86,.92)*dark*(.27+.32*max(0.,worldN.y)+.10*abs(worldN.x+worldN.z));}
    if(narrow&&dark>.01)outgoingLight+=diffuseColor.rgb*laneFall(at,worldN)*dark;
    if(GLAZED&&gGlass>.003){
     float F=gFres+(1.-gFres)*pow(1.-face_,5.);
     vec3 pane=gInside*(1.-F)+(COATED&&gCoat>.5?kerbside(R,smoothstep(.12,.62,moonlight+dusk*.4))*1.3:opposite(R,at,fc.w))*F;
     pane+=radiance*F*pow(max(0.,dot(R,solar)),1400.)*26.*(1.-moonlight);
     outgoingLight=mix(outgoingLight,pane,gGlass);
    }
    else if(COATED&&gCoat>.5){
     float F=.045+.955*pow(1.-face_,5.);
     outgoingLight=outgoingLight*(1.-F)+(kerbside(R,smoothstep(.12,.62,moonlight+dusk*.4))+radiance*pow(max(0.,dot(R,solar)),900.)*30.*(1.-moonlight)*cover)*F;
    }
    outgoingLight+=gGlow;
    #include <opaque_fragment>
    ${part==='streets'?'// How wet this spot is travels in the alpha of the picture.\n    gl_FragColor.a=1.-.9*gWet;':''}
   `)
 }
 mat.customProgramCacheKey=()=>'metro-'+part
 return mat
}
