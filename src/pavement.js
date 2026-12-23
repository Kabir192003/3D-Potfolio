// Lay roads directly on the terrain, so there's no offset ribbon to clip
// through the ground (or a second collision surface at a junction).
import * as T from 'three'
import {roadLines,bounds} from './land.js'
import {PAVED} from './mainland.js'
import {cityFrame,cityHalf} from './citymap.js'

const {floor,ceil,min,max,sqrt,cos}=Math
const pitch=10,steps=24,side=steps+1,VERGE=2.2
const startX=floor(bounds.minX/pitch),startZ=floor(bounds.minZ/pitch)
const width=ceil(bounds.maxX/pitch)-startX,depth=ceil(bounds.maxZ/pitch)-startZ
const originX=startX*pitch,originZ=startZ*pitch
const clamp=T.MathUtils.clamp
const uniform=value=>({value})
export const pavement={}

function texture(data,w,h,format=T.RGBAFormat,type=T.UnsignedByteType){
 const t=new T.DataTexture(data,w,h,format,type)
 if(type===T.HalfFloatType)t.magFilter=t.minFilter=T.LinearFilter
 t.needsUpdate=true
 return t
}

// Each 10 m page is indexed only where a paved road passes. Store the distance to the
// edge of the tarmac (below zero on the road), the offset from the middle, the phase of
// the broken line and the distance to the edge of the next road. Where two roads meet, a
// point belongs to the road it lies deeper in, and lines stop where the other begins.
// Inside the other road there is no line, so the phase tells whether one is a highway.
// An extra sample shared at every page seam makes bilinear filtering valid
// right up to the edge, including where two roads meet on a slope.
export function bakeLanes(){
 const pages=new Map(),dx=pitch/steps
 for(const {a,paved,n,metro,highway} of roadLines){
  if(n===0||metro||!paved)continue
  // No broken line through a tight bend: overtaking is not allowed there.
  const turn=a.map((p,i)=>{const q=a[max(0,i-9)],r=a[min(a.length-1,i+9)],t=Math.atan2(r.z-p.z,r.x-p.x)-Math.atan2(p.z-q.z,p.x-q.x);return highway?0:Math.abs(Math.atan2(Math.sin(t),cos(t)))/(Math.hypot(r.x-q.x,r.z-q.z)||1)*2})
  let station=0
  for(let j=1;j<a.length;j++){
   const p=a[j-1],q=a[j],u=q.x-p.x,v=q.z-p.z,len=Math.hypot(u,v)
   if(len<.001)continue
   const half=p.half||PAVED,wider=(q.half||half)-half,range=max(half,half+wider)+VERGE
   const x0=floor((min(p.x,q.x)-range-originX)/pitch),x1=floor((max(p.x,q.x)+range-originX)/pitch)
   const z0=floor((min(p.z,q.z)-range-originZ)/pitch),z1=floor((max(p.z,q.z)+range-originZ)/pitch)
   const seg={a,x:p.x,z:p.z,u:u/len,v:v/len,len,station,half,wider:wider/len,range,solid:T.MathUtils.smoothstep(turn[j],.011,.017)}
   for(let z=max(z0,0);z<=min(z1,depth-1);z++)for(let x=max(x0,0);x<=min(x1,width-1);x++){
    const id=x+z*width
    if(!pages.has(id))pages.set(id,{x:originX+x*pitch,z:originZ+z*pitch,list:[]})
    pages.get(id).list.push(seg)
   }
   station+=len
  }
 }
 const cols=ceil(sqrt(pages.size+1)),dim=side*cols,half=T.DataUtils.toHalfFloat
 const table=new Uint8Array(width*depth*2),field=new Uint16Array(dim*dim*4)
 const edges=new Float32Array(side*side),second=new Float32Array(side*side),phase=new Float32Array(side*side)
 const ids=new Array(side*side),others=new Array(side*side)
 let slot=0
 for(const [id,page] of pages){
  slot++
  const col=slot%cols,row=floor(slot/cols)
  table[2*id]=col;table[2*id+1]=row
  edges.fill(VERGE);second.fill(VERGE);ids.fill(null);others.fill(null);phase.fill(0)
  const base=(row*dim+col)*side
  for(const s of page.list){
   const {x,z,len,u,v,a,station,range}=s
   const ox=page.x-x,oz=page.z-z
   const i0=max(0,ceil((min(0,u*len)-ox-range)/dx)),i1=min(steps,floor((max(0,u*len)-ox+range)/dx))
   const j0=max(0,ceil((min(0,v*len)-oz-range)/dx)),j1=min(steps,floor((max(0,v*len)-oz+range)/dx))
   for(let j=j0;j<=j1;j++){
    const b=oz+j*dx
    for(let i=i0;i<=i1;i++){
     const l=ox+i*dx,t=clamp(l*u+b*v,0,len),du=l-t*u,dv=b-t*v,d=sqrt(du*du+dv*dv)-s.half-t*s.wider
     const m=j*side+i
     if(d<edges[m]){
      if(ids[m]&&ids[m]!==a){second[m]=edges[m];others[m]=ids[m]}
      ids[m]=a;edges[m]=d
      const k=4*(base+j*dim+i)
      field[k+1]=half(b*u-l*v)
      phase[m]=max(cos((station+t)*Math.PI/6),3*s.solid)
     }else if(d<second[m]&&ids[m]!==a){second[m]=d;others[m]=a}
    }
   }
  }
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const k=4*(base+j*dim+i),m=j*side+i
   field[k]=half(edges[m])
   field[k+2]=half(second[m]<-.3&&!!others[m]?.highway!==!!ids[m]?.highway?12:phase[m])
   field[k+3]=half(second[m])
  }
 }
 return {
  pageMap:uniform(texture(table,width,depth,T.RGFormat)),
  roadField:uniform(texture(field,dim,dim,T.RGBAFormat,T.HalfFloatType)),
  roadSize:uniform(new T.Vector4(originX,originZ,width,depth)),
  roadPage:uniform(new T.Vector3(side,steps,dim))
 }
}

const load=async src=>{const img=new Image();img.src=src;await img.decode();return img}
export async function preparePavement(){
 const keys=['trailMap','trailNormal','grassMap']
 const [scans,layers]=await Promise.all([Promise.all(__SURFACES__.map(load)),Promise.all(__ROADS__.map(load))])
 scans.forEach((img,i)=>{
  const t=new T.Texture(img)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=i===0?8:4
  t.colorSpace=keys[i].endsWith('Map')?T.SRGBColorSpace:T.NoColorSpace
  t.needsUpdate=true
  pavement[keys[i]]=uniform(t)
 })
 Object.assign(pavement,roadScans(layers),bakeLanes(),{cityFrame:uniform(new T.Vector4(...cityFrame)),cityHalf:uniform(new T.Vector2(...cityHalf))})
}
// Two stacks of road scans, one unit each: colour, and the slope of the surface with
// its roughness. The second arrives as three grey tiles (tools/roads/pack.py).
function roadScans(images){
 const size=images[0].width,count=images.length/2,colour=new Uint8Array(size*size*4*count),slope=new Uint8Array(size*size*4*count)
 const c=document.createElement('canvas');c.width=size;c.height=3*size
 const g=c.getContext('2d',{willReadFrequently:true}),area=size*size*4
 for(let k=0;k<count;k++){
  g.drawImage(images[2*k],0,0);colour.set(g.getImageData(0,0,size,size).data,k*area)
  g.drawImage(images[2*k+1],0,0)
  const d=g.getImageData(0,0,size,3*size).data,o=k*area
  for(let i=0;i<area;i+=4){slope[o+i]=d[i];slope[o+i+1]=d[i+area];slope[o+i+2]=d[i+2*area];slope[o+i+3]=255}
 }
 const stack=(data,space,sharp)=>{
  const t=new T.DataArrayTexture(data,size,size,count)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=sharp;t.colorSpace=space;t.needsUpdate=true
  return uniform(t)
 }
 return {tarMap:stack(colour,T.SRGBColorSpace,8),tarNormal:stack(slope,T.NoColorSpace,4)}
}

// High frequency material detail uses filtered scans. The longer wavelength
// variations, repairs and marking wear are independent of the tile repeat.
export const lanePrelude=`
 uniform sampler2D pageMap,roadField,trailMap,trailNormal,grassMap;
 uniform highp sampler2DArray tarMap,tarNormal;
 uniform vec4 roadSize,cityFrame;uniform vec2 cityHalf;
 uniform vec3 roadPage;
 vec4 laneAt(vec2 pos){
   vec2 gridPos=(pos-roadSize.xy)*.1;
   vec2 page=floor(texture2D(pageMap,(floor(gridPos)+.5)/roadSize.zw).rg*255.+.5);
   if(page.x+page.y<.5)return vec4(${VERGE.toFixed(1)},9.,0.,${VERGE.toFixed(1)});
   return texture2D(roadField,(page*roadPage.x+fract(gridPos)*roadPage.y+.5)/roadPage.z);
 }
 float lineCoverage(float d,float halfWidth,float aa){
   return clamp((halfWidth+aa-d)/(2.*aa),0.,1.)*min(1.,halfWidth/aa);
 }
 // The colour scans share one mean, so the tone is set where they are used.
 vec3 roadScan(vec2 uv,float layer){return texture(tarMap,vec3(uv,layer)).rgb*5.556;}
`
export const laneSurface=`
 vec4 laneData=laneAt(p);
 // Metres past the edge of the tarmac. lateral is the same on the scale of a narrow
 // road, whose edge lies 3.95 m from its middle.
 float past=laneData.r,lateral=past+3.95;
 float signedD=laneData.g;
 // Subtract the interpolated distance across the crown, so the centre
 // stripe is no wider on diagonals than it is on a straight.
 float stripeD=abs(signedD);
 float roadHalf=stripeD-past;
 float highway=smoothstep(6.5,7.5,roadHalf)*step(past,2.1);
 // Old and new tarmac blend over a few metres where a country road joins a highway.
 float joint=.5*smoothstep(3.5,8.,laneData.b)*(1.-smoothstep(0.,3.2,laneData.a-past+1.6*(cloud.x-.5)));
 float fresh=mix(highway,1.-highway,joint),painted=smoothstep(.2,1.3,laneData.a);
 // How far a highway has opened out from the width of a bridge to its full width.
 float opened=smoothstep(8.4,11.3,roadHalf);
 vec3 lanes=mix(vec3(.30,4.35,7.95),vec3(1.35,5.35,9.3),opened);
 float aa=clamp(.65*fwidth(signedD),.012,.36);
 float paintAA=clamp(.65*fwidth(lateral),.012,.32);
 float breakUp=(grit.z-.5)*.11+.23*(clod.w-.5)+.086*(sand.z-.5);
 breakUp*=1.-.75*highway;
 float tar=1.-smoothstep(3.77-paintAA,3.85+paintAA,lateral+breakUp);
 float berm=1.-smoothstep(3.81,4.62,lateral+breakUp*2.);
 // Wheels run either side of the middle of each lane.
 float driveLine=abs(stripeD-.5*(roadHalf-.5));
 driveLine=mix(driveLine,min(abs(stripeD-.5*(lanes.x+lanes.y)),abs(stripeD-.5*(lanes.y+lanes.z))),highway);
 float tyres=1.-smoothstep(.055,.55,abs(driveLine-.86)+.079*(clod.x-.5));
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

 // Trails: gravel pressed into the wheel tracks, loose stony earth between and beside them.
 vec2 dirtUV=p*.333+(cloud.yz-.5)*.14,stonyUV=mat2(.83,.557,-.557,.83)*p*.41;
 float packed=clamp(rut*.8+.3*(cloud.y-.4),0.,1.);
 vec3 roadDust=mix(roadScan(stonyUV,4.),roadScan(dirtUV,3.),packed)*vec3(.262,.205,.150);
 vec3 looseScan=mix(texture(tarNormal,vec3(stonyUV,4.)).xyz,texture(tarNormal,vec3(dirtUV,3.)).xyz,packed);
 vec2 looseNormal=(looseScan.xy*2.-1.)*1.9;
 float trackDamp=smoothstep(.59,.82,.59*cloud.a+.32*clod.x+.19*grit.r);
 float trackLine=smoothstep(.32,.68,.39*clod.r+.33*grit.a+.28*sand.b);
 vec3 earthRoad=roadDust*(.72+.42*cloud.y+.16*grit.r);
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

 // Country roads are pale, weathered tarmac, highways fresh and dark. A scan 30 m wide
 // lays stains, cracks and old skid marks over both, so no tile is ever seen to repeat.
 vec2 tarUV=p*.26+vec2(.021,-.013)*cloud.g;
 float layer=step(.5,highway+.25*(cloud.x-.5));
 vec2 fine=mix(p*.25,p*.5,layer);
 vec3 ballast=roadScan(fine,layer);
 // Only its light and dark count: the scan itself has a violet cast.
 vec3 broad=vec3(dot(roadScan(mat2(.94,.342,-.342,.94)*p*.0334,2.),vec3(.25,.55,.2)));
 float wear=smoothstep(.31,.7,clod.r*.41+cloud.g*.59);
 vec3 tarScan=texture(tarNormal,vec3(fine,layer)).xyz;
 vec2 tarN=(tarScan.xy*2.-1.)*mix(2.2,1.5,layer)+(texture(tarNormal,vec3(mat2(.94,.342,-.342,.94)*p*.0334,2.)).xy*2.-1.)*.8;
 float tarR=tarScan.z;
 float worn=dot(broad,vec3(.25,.55,.2));
 float tarEdge=smoothstep(3.19,3.78,lateral+breakUp);
 // Whole stretches were resurfaced at different times.
 float relaid=smoothstep(.44,.56,texture2D(noiseMap,p*.00041+.37).g);
 vec3 paving=mix(mix(vec3(.102,.102,.103),vec3(.076,.078,.082),relaid),vec3(.058,.060,.064),fresh);
 // The stones stand out up close.
 float grainy=1.+.9*(1.-smoothstep(6.,40.,range));
 paving*=pow(max(ballast,vec3(.02)),vec3(mix(1.25,.8,layer)*grainy))*mix(vec3(1.),broad,.45)*(.90+.2*cloud.g+.1*(clod.r-.5));
 paving*=1.-.17*tyres-.15*binder+.12*tarEdge*(1.-highway);
 paving=mix(paving,roadDust,tarEdge*.22*(1.-.6*highway));
 // The joint between the two passes of the paving machine.
 float seam=1.-smoothstep(.012,.036+paintAA,abs(signedD-.23+.043*(clod.r-.5)));
 paving*=1.-.43*seam*smoothstep(.23,.66,cloud.r+.18*grit.x);
 float single=1.-highway;
 float dash=smoothstep(.45,.55,laneData.b);
 // One broken yellow line. Through bends it becomes a solid pair.
 float pair=smoothstep(1.4,2.,laneData.b)*smoothstep(4.6,5.4,roadHalf);
 float centre=mix(lineCoverage(stripeD,.075,aa)*dash,lineCoverage(abs(stripeD-.14),.06,aa),pair)*single;
 float edges=lineCoverage(abs(past+.53),.075,paintAA)*single;
 // Highway: yellow beside the median, a broken white line between the lanes, white at the shoulder.
 float inner=lineCoverage(abs(stripeD-lanes.x),.08,aa)*highway;
 edges+=(lineCoverage(abs(stripeD-lanes.z),.085,aa)+lineCoverage(abs(stripeD-lanes.y),.075,aa)*dash)*highway;
 centre=max(centre,inner);
 float fleck=smoothstep(.055,.35,.38*grit.g+.49*sand.r+.13*clod.a);
 float mask=painted*mix(fleck,1.,.6*highway)*mix(.65,.95,grit.g)*(.8+.2*clod.y)*(.82+.18*clamp(worn,0.,1.3));
 float paint=min(1.,max(edges,centre))*mask;
 paving=mix(paving,mix(vec3(.80,.79,.74),vec3(.86,.50,.072),step(edges,centre)),paint);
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
 float gutter=smoothstep(2.75,3.85,lateral+1.5*(cloud.x-.5)+.9*(clod.y-.5));
 paving=mix(paving,snowTone*.93,snow*gutter*.92);
 paving=mix(paving,bareTone*.93,(1.-bioSoil.a)*(1.-snow)*gutter*.72);
 soil=mix(soil,paving,tar);
 float tarRoughness=clamp(.24+.62*tarR-.12*paint-.10*tyres-.08*binder,.35,.95);
 wet=mix(wet,.033+.14*binder,tar);
 vec2 looseB=texture2D(trailNormal,p*.171+(clod.xy-.5)*.11).xy*2.-1.;
 vec2 aggregateNormal=mix(looseNormal*.45*dryBank+looseB*(.55-.38*snow)*grown*(1.-turfShare*.55)*(1.-smoothstep(30.,80.,range)),tarN*.38,tar);
`
