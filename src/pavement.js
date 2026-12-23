// Lay roads directly on the terrain, so there's no offset ribbon to clip
// through the ground (or a second collision surface at a junction).
import * as T from 'three'
import {roadLines,bounds} from './land.js'
import {cityFrame,cityHalf} from './citymap.js'

const {floor,ceil,min,max,sqrt,cos}=Math
const pitch=10,steps=24,side=steps+1,range=5.8
const startX=floor(bounds.minX/pitch),startZ=floor(bounds.minZ/pitch)
const width=ceil(bounds.maxX/pitch)-startX,depth=ceil(bounds.maxZ/pitch)-startZ
const originX=startX*pitch,originZ=startZ*pitch
const clamp=T.MathUtils.clamp
const uniform=value=>({value})
export const pavement={}

function texture(data,w,h,format=T.RGBAFormat,linear=true){
 const t=new T.DataTexture(data,w,h,format)
 if(linear)t.magFilter=t.minFilter=T.LinearFilter
 t.needsUpdate=true
 return t
}

// Each 10 m page is indexed only where a paved centreline passes. Store
// distance, signed lateral offset, dash phase and clearance to other lanes.
// An extra sample shared at every page seam makes bilinear filtering valid
// right up to the edge, including where two roads meet on a slope.
export function bakeLanes(){
 const pages=new Map(),dx=pitch/steps
 for(const {a,paved,n,metro} of roadLines){
  if(n===0||metro)continue
  let station=0
  for(let j=1;j<a.length;j++){
   const p=a[j-1],q=a[j],u=q.x-p.x,v=q.z-p.z,len=Math.hypot(u,v)
   if(len<.001)continue
   const x0=floor((min(p.x,q.x)-range-originX)/pitch),x1=floor((max(p.x,q.x)+range-originX)/pitch)
   const z0=floor((min(p.z,q.z)-range-originZ)/pitch),z1=floor((max(p.z,q.z)+range-originZ)/pitch)
   const seg={a,paved,x:p.x,z:p.z,u:u/len,v:v/len,len,station}
   for(let z=max(z0,0);z<=min(z1,depth-1);z++)for(let x=max(x0,0);x<=min(x1,width-1);x++){
    const id=x+z*width
    if(!pages.has(id))pages.set(id,{x:originX+x*pitch,z:originZ+z*pitch,list:[],paved:false})
    const page=pages.get(id)
    page.list.push(seg)
    if(paved)page.paved=true
   }
   station+=len
  }
 }
 const count=Array.from(pages.values()).filter(p=>p.paved).length
 const cols=ceil(sqrt(count+1)),dim=side*cols
 const table=new Uint8Array(width*depth*2),field=new Uint8Array(dim*dim*4)
 const distances=new Float32Array(side*side),second=new Float32Array(side*side)
 const ids=new Array(side*side)
 let slot=0
 for(const [id,page] of pages){
  if(!page.paved)continue
  slot++
  const col=slot%cols,row=floor(slot/cols)
  table[2*id]=col;table[2*id+1]=row
  distances.fill(range*range);second.fill(range*range);ids.fill(null)
  const base=(row*dim+col)*side
  for(const s of page.list){
   const {x,z,len,u,v,a,station,paved}=s
   const ox=page.x-x,oz=page.z-z
   const i0=max(0,ceil((min(0,u*len)-ox-range)/dx)),i1=min(steps,floor((max(0,u*len)-ox+range)/dx))
   const j0=max(0,ceil((min(0,v*len)-oz-range)/dx)),j1=min(steps,floor((max(0,v*len)-oz+range)/dx))
   for(let j=j0;j<=j1;j++){
    const b=oz+j*dx
    for(let i=i0;i<=i1;i++){
     const l=ox+i*dx,t=clamp(l*u+b*v,0,len),du=l-t*u,dv=b-t*v,d=du*du+dv*dv
     const m=j*side+i
     if(paved&&d<distances[m]){
      if(ids[m]!==a)second[m]=min(second[m],distances[m])
      ids[m]=a;distances[m]=d
      const k=4*(base+j*dim+i)
      field[k]=Math.round(sqrt(d)*42)
      field[k+1]=Math.round(128+(b*u-l*v)*20)
      field[k+2]=Math.round(127+126*cos((station+t)*Math.PI/3.6))
     }else if(d<second[m]&&ids[m]!==a)second[m]=d
    }
   }
  }
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const k=4*(base+j*dim+i),m=j*side+i
   if(ids[m]===null)field[k]=255
   field[k+3]=Math.round(255*T.MathUtils.smoothstep(second[m],16,30))
  }
 }
 return {
  pageMap:uniform(texture(table,width,depth,T.RGFormat,false)),
  roadField:uniform(texture(field,dim,dim)),
  roadSize:uniform(new T.Vector4(originX,originZ,width,depth)),
  roadPage:uniform(new T.Vector3(side,steps,dim))
 }
}

export async function preparePavement(){
 const keys=['tarMap','tarNormal','tarRough','trailMap','trailNormal','grassMap']
 const images=__SURFACES__.map(async (src,i)=>{
  const img=new Image()
  img.src=src
  await img.decode()
  return img
 })
 const scans=await Promise.all(images)
 scans.forEach((img,i)=>{
  if(keys[i]==='tarRough')return
  const t=new T.Texture(keys[i]==='tarNormal'?packed(img,scans[2]):img)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=i===0||i===3?8:4
  t.colorSpace=keys[i].endsWith('Map')?T.SRGBColorSpace:T.NoColorSpace
  t.needsUpdate=true
  pavement[keys[i]]=uniform(t)
 })
 Object.assign(pavement,bakeLanes(),{cityFrame:uniform(new T.Vector4(...cityFrame)),cityHalf:uniform(new T.Vector2(...cityHalf))})
}
// The ground samples as many textures as WebGL allows in one draw, so the
// roughness scan rides in the blue channel of the normal map.
function packed(normal,rough){
 const w=normal.width,h=normal.height,read=img=>{
  const c=document.createElement('canvas');c.width=w;c.height=h
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);return [c,g,g.getImageData(0,0,w,h)]
 }
 const [canvas,g,a]=read(normal),b=read(rough)[2].data
 for(let i=0;i<a.data.length;i+=4)a.data[i+2]=b[i]
 g.putImageData(a,0,0)
 return canvas
}

// High frequency material detail uses filtered scans. The longer wavelength
// variations, repairs and marking wear are independent of the tile repeat.
export const lanePrelude=`
 uniform sampler2D pageMap,roadField,tarMap,tarNormal,trailMap,trailNormal,grassMap;
 uniform vec4 roadSize,cityFrame;uniform vec2 cityHalf;
 uniform vec3 roadPage;
 vec4 laneAt(vec2 pos){
   vec2 gridPos=(pos-roadSize.xy)*.1;
   vec2 page=floor(texture2D(pageMap,(floor(gridPos)+.5)/roadSize.zw).rg*255.+.5);
   if(page.x+page.y<.5)return vec4(1.,1.,0.,0.);
   return texture2D(roadField,(page*roadPage.x+fract(gridPos)*roadPage.y+.5)/roadPage.z);
 }
 float lineCoverage(float d,float halfWidth,float aa){
   return clamp((halfWidth+aa-d)/(2.*aa),0.,1.)*min(1.,halfWidth/aa);
 }
`
export const laneSurface=`
 vec4 laneData=laneAt(p);
 float lateral=laneData.r*(255./42.);
 float signedD=(laneData.g*255.-128.)*.05;
 // Subtract the interpolated distance across the crown, so the centre
 // stripe is no wider on diagonals than it is on a straight.
 float stripeD=abs(signedD);
 float aa=clamp(.65*fwidth(signedD),.012,.36);
 float paintAA=clamp(.65*fwidth(lateral),.012,.32);
 float breakUp=(grit.z-.5)*.11+.23*(clod.w-.5)+.086*(sand.z-.5);
 float tar=1.-smoothstep(3.77-paintAA,3.85+paintAA,lateral+breakUp);
 float berm=1.-smoothstep(3.81,4.62,lateral+breakUp*2.);
 float driveLine=abs(lateral-1.77);
 float tyres=1.-smoothstep(.055,.49,abs(driveLine-.92)+.079*(clod.x-.5));
 float binder=smoothstep(.57,.74,.36*cloud.y+.55*clod.g+.09*grit.y);
 float gritTrack=(1.-smoothstep(3.08,4.67,dist+.55*(clod.z-.5)))*lane.z*(1.-cliff);
 float dryBank=max(berm,gritTrack)*(1.-max(waterline,basin));
 float grown=(1.-lane.z)*(1.-cliff)*(1.-waterline)*smoothstep(.07,.6,soilPos.y);
 vec3 greens=texture2D(grassMap,p*.285+(cloud.xy-.5)*.13).rgb;
 // Two scales and angles of the same scan hide its repeat.
 vec3 greensB=texture2D(grassMap,mat2(.79,.61,-.61,.79)*p*.117+.31).rgb;
 float litter=mix(dot(greens,vec3(.28,.65,.07)),dot(greensB,vec3(.28,.65,.07)),.32+.36*clod.y);
 vec3 grassBase=meadowTone(cloud,clod)*(.30+5.6*litter);
 // Between the blades you look down on shaded thatch and earth. From afar only
 // the sunlit tips are visible, so the tone rises with distance.
 float thatch=(1.-smoothstep(14.,62.,range));
 grassBase=mix(grassBase,mix(vec3(.062,.046,.026),vec3(.128,.100,.058),clod.y)*(.35+4.6*litter),thatch*(.36+.34*smoothstep(.48,.72,.6*grit.y+.4*clod.w)));
 grassBase*=mix(1.12,.60,thatch);
 // Turf takes the tone of the local country. Where grass is thin, open sand,
 // red earth or leaf litter shows, with wind ripples across the dunes.
 vec3 turfTone=grassBase*turfAtPlace(p);
 float loose=.61+.42*cloud.x+.31*clod.y+.30*(grit.x-.5)+.24*(sand.w-.5);
 vec3 scan=texture2D(trailMap,p*.171+(clod.xy-.5)*.11).rgb,scanB=texture2D(trailMap,mat2(.71,.70,-.70,.71)*p*.063).rgb;
 float earthy=mix(dot(scan,vec3(.3,.6,.1)),dot(scanB,vec3(.3,.6,.1)),.4);
 vec3 bareTone=bioSoil.rgb*loose*(.42+3.05*earthy);
 float dune=(1.-bioSoil.a)*smoothstep(.45,.6,bioSoil.r)*(1.-snow);
 float ripples=sin(dot(p,vec2(6.1,3.4))+4.*cloud.y+2.6*clod.x+sin(p.y*.7))*smoothstep(34.,9.,range);
 bareTone*=1.+.10*dune*ripples;
 float stones=(1.-bioSoil.a)*smoothstep(.70,.84,grit.x*.6+sand.z*.4)*(1.-dune)*(1.-snow);
 bareTone=mix(bareTone,bioRock.rgb*(.5+.7*grit.g),stones*.65);
 float turfShare=smoothstep(.0,.55,bioSoil.a*1.15-.42*(clod.z+.6*grit.y-.62));
 soil=mix(soil,mix(bareTone,turfTone,turfShare),grown*.95);

 vec2 dirtUV=p*.302+(cloud.yz-.5)*.14;
 vec3 roadDust=texture2D(trailMap,dirtUV).rgb;
 vec2 looseNormal=texture2D(trailNormal,dirtUV).xy*2.-1.;
 float trackDamp=smoothstep(.59,.82,.59*cloud.a+.32*clod.x+.19*grit.r);
 float trackLine=smoothstep(.32,.68,.39*clod.r+.33*grit.a+.28*sand.b);
 vec3 earthRoad=roadDust*vec3(1.37,1.58,1.66)*(.65+.53*cloud.y+.24*grit.r);
 earthRoad*=1.-rut*(.17+.28*trackLine)-.33*trackDamp;
 earthRoad*=mix(vec3(1.),bioSoil.rgb/vec3(.255,.205,.15),.78*(1.-bioSoil.a)*(1.-snow));
 earthRoad+=lip*vec3(.024,.017,.009)+peb*.09;
 float loam=trackDamp*rut*smoothstep(.31,.67,clod.a+.26*grit.b);
 wet=max(wet,loam*gritTrack*.93);
 soil=mix(soil,earthRoad,dryBank*(.86-.65*wet));
 soil=mix(soil,vec3(.068,.042,.023),loam*gritTrack*.7);
 // Fresh snow lies on everything but the packed wheel tracks and steep rock.
 vec3 snowTone=vec3(.70,.755,.825)*(.86+.16*cloud.x+.13*clod.y+.09*(grit.y-.5)+.05*(sand.x-.5));
 float drift=snow*(1.-cliff*.86)*(1.-waterline);
 soil=mix(soil,snowTone,drift*mix(1.,.80-.62*rut,dryBank));
 wet=mix(wet,.0,drift*.7);
 // Gravel transitions into a crumbling, irregular bitumen shoulder.
 soil=mix(soil,mix(roadDust,vec3(.150,.145,.136),.62)*(.44+.86*grit.z),berm*.82);

 vec2 tarUV=p*.229+vec2(.021,-.013)*cloud.g;
 vec2 secondary=mat2(.81,.586,-.586,.81)*p*.141;
 float wear=smoothstep(.31,.7,clod.r*.41+cloud.g*.59);
 vec3 ballast=mix(texture2D(tarMap,tarUV).rgb,texture2D(tarMap,secondary).rgb,wear*.83);
 float dust=dot(ballast,vec3(.25,.55,.2));
 vec3 tarScan=texture2D(tarNormal,tarUV).xyz;
 vec2 tarN=tarScan.xy*2.-1.;
 float tarR=tarScan.z;
 float aggregate=clamp(.089+1.05*(dust-.097),.023,.28);
 float mottling=.81+.31*cloud.g+.14*(clod.r-.5)+.19*(grit.a-.5);
 float tarEdge=smoothstep(3.19,3.78,lateral+breakUp);
 vec3 paving=vec3(.942,.99,1.044)*aggregate*mottling;
 paving*=1.-.19*tyres-.17*binder+.15*tarEdge+.07*(sand.g-.5);
 paving=mix(paving,roadDust,tarEdge*.22);
 // Repair the longitudinal seam and wear white fog lines into both edges.
 float seam=1.-smoothstep(.012,.036+paintAA,abs(lateral-.23+.043*(clod.r-.5)));
 paving*=1.-.43*seam*smoothstep(.23,.66,cloud.r+.18*grit.x);
 float edges=lineCoverage(abs(lateral-3.42),.074,paintAA);
 float centre=lineCoverage(stripeD,.085,aa)*(1.-smoothstep(.2,.63,lateral));
 float dash=smoothstep(.381,.484,laneData.b);
 float fleck=smoothstep(.055,.35,.38*grit.g+.49*sand.r+.13*clod.a);
 float mask=laneData.a*fleck*mix(.65,.95,grit.g)*(.8+.2*clod.y);
 float paint=max(edges,centre*dash)*mask;
 paving=mix(paving,mix(vec3(.84,.80,.69),vec3(.98,.61,.112),centre*dash),paint);
 // Setts in the old town, polished in the wheel tracks and dusty at the kerb.
 vec2 cityP=vec2(dot(p-cityFrame.xy,cityFrame.zw),dot(p-cityFrame.xy,vec2(-cityFrame.w,cityFrame.z)));
 float town=1.-smoothstep(0.,7.,length(max(abs(cityP)-cityHalf,0.)));
 if(town>.001){
  vec2 sett=cityP*vec2(4.6,6.4)+.35*(clod.xy-.5);sett.x+=.5*mod(floor(sett.y),2.);
  vec2 sf=abs(fract(sett)-.5),sw=max(fwidth(sett),vec2(.001));
  vec2 sj=smoothstep(.36-.5*sw,.49+.5*sw,sf);
  float gap=max(sj.x,sj.y),far_=smoothstep(.3,1.1,max(sw.x,sw.y));
  float each=texture2D(noiseMap,(floor(sett)+.5)/256.).r;
  vec3 stoneTone=mix(vec3(.205,.180,.150),vec3(.135,.128,.122),each)*(.78+.52*texture2D(noiseMap,(floor(sett)+.5)/256.).b);
  stoneTone*=mix(1.-.62*gap,.74,far_);
  stoneTone=mix(stoneTone,vec3(.30,.245,.185),.42*smoothstep(2.6,3.9,lateral+1.2*(cloud.x-.5)))*(1.+.12*tyres);
  paving=mix(paving,stoneTone,town);
  tarN=mix(tarN,(sf-.25)*vec2(1.,1.)*gap*1.5*(1.-far_)*sign(fract(sett)-.5),town);
  tarR=mix(tarR,.62,town);paint*=1.-town;tyres*=1.-town;binder*=1.-town;
  soil=mix(soil,vec3(.31,.255,.19)*(.72+.5*earthy)*(.85+.3*cloud.x),town*(1.-tar));
 }
 // Ploughed snow and blown sand gather outside the wheel tracks.
 float gutter=smoothstep(2.55,3.75,lateral+1.9*(cloud.x-.5)+1.1*(clod.y-.5));
 paving=mix(paving,snowTone*.93,snow*gutter*.92);
 paving=mix(paving,bareTone*.93,(1.-bioSoil.a)*(1.-snow)*gutter*.72);
 soil=mix(soil,paving,tar);
 float tarRoughness=clamp(.36+.39*tarR+.09*paint-.096*tyres-.07*binder,.35,.89);
 wet=mix(wet,.033+.14*binder,tar);
 vec2 looseB=texture2D(trailNormal,p*.171+(clod.xy-.5)*.11).xy*2.-1.;
 vec2 aggregateNormal=mix(looseNormal*.45*dryBank+looseB*(.55-.38*snow)*grown*(1.-turfShare*.55)*(1.-smoothstep(30.,80.,range)),tarN*.38,tar);
`
