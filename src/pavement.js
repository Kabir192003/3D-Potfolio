// Lay roads directly on the terrain, so there's no offset ribbon to clip
// through the ground (or a second collision surface at a junction).
import {fineStacks} from './fine.js'
import * as T from 'three'
import {letGo} from './vault.js'
import {roadLines,bounds} from './land.js'
import {PAVED} from './mainland.js'
import {decks} from './metromap.js'
import {cityFrame,cityHalf} from './citymap.js'
import {openGround,snowGround} from './scans.js'
import {lap,yard,nearLap,trap,ringSurface} from './circuitmap.js'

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
// An extra sample shared at every page seam makes bilinear filtering valid
// right up to the edge, including where two roads meet on a slope.
// The road runs on under the first metres of every bridge, with the same tarmac and lines.
// Only then does the deck take over, so no edge is seen where they meet.
function paintedLines(){
 const lines=roadLines.map(r=>({...r}))
 for(const [n,{line,half,leads}] of decks.entries())for(const way of leads||(n?[line]:[line,[...line].reverse()])){
  if(way[0].z>1100&&!leads)continue
  const lead=[];let r=0;for(let i=0;i<way.length&&r<16;i++){if(i)r+=Math.hypot(way[i].x-way[i-1].x,way[i].z-way[i-1].z);lead.push({x:way[i].x,z:way[i].z,half})}
  const big=lines.find(l=>l.highway&&[l.a[0],l.a[l.a.length-1]].some(p=>Math.hypot(p.x-way[0].x,p.z-way[0].z)<1))
  if(!big)lines.push({a:lead,paved:true,n:-1})
  else if(Math.hypot(big.a[0].x-way[0].x,big.a[0].z-way[0].z)<1){big.before=lead.length-1;big.a=[...lead.slice(1).reverse(),...big.a]}
  else big.a=[...big.a,...lead.slice(1)]
 }
 return lines
}
// The gravel beds and the paved yard of the circuit reach further than any road. Which pages hold some of them.
function circuitPages(pages){
 const found=new Set(),add=(x,z)=>{const i=floor((x-originX)/pitch),j=floor((z-originZ)/pitch),id=i+j*width;if(i<0||j<0||i>=width||j>=depth)return;found.add(id);if(!pages.has(id))pages.set(id,{x:originX+i*pitch,z:originZ+j*pitch,list:[]})}
 for(let i=0;i<lap.length;i+=2)for(const k of [0,1]){const t=trap(i,k),q=lap[i],s=k?1:-1;if(t)for(let d=t[0];d<=t[1]+3;d+=3)add(q.x+s*q.nx*d,q.z+s*q.nz*d)}
 for(let x=-474;x<-390;x+=5)for(let z=1460;z<1808;z+=5)if(yard(x,z)<4)add(x,z)
 return found
}
// In the third channel -10 and below marks the circuit: -10 plus the place of the racing line on its
// tarmac, -20 for gravel. Other roads keep the phase of their broken line there.
export function bakeLanes(){
 const pages=new Map(),dx=pitch/steps
 for(const {a,paved,n,metro,highway,before,raced,strip} of paintedLines()){
  if(metro||!paved)continue
  // No broken line through a tight bend: overtaking is not allowed there.
  const turn=a.map((p,i)=>{const q=a[max(0,i-9)],r=a[min(a.length-1,i+9)],t=Math.atan2(r.z-p.z,r.x-p.x)-Math.atan2(p.z-q.z,p.x-q.x);return highway?0:Math.abs(Math.atan2(Math.sin(t),cos(t)))/(Math.hypot(r.x-q.x,r.z-q.z)||1)*2})
  // Counted from the old first point, so the deck can carry the broken line on in step.
  let station=0;for(let j=1;j<=(before||0);j++)station-=Math.hypot(a[j].x-a[j-1].x,a[j].z-a[j-1].z)
  for(let j=1;j<a.length;j++){
   const p=a[j-1],q=a[j],u=q.x-p.x,v=q.z-p.z,len=Math.hypot(u,v)
   if(len<.001)continue
   const half=p.half||(n===0?5.2:PAVED),wider=(q.half||half)-half,range=max(half,half+wider)+VERGE
   const x0=floor((min(p.x,q.x)-range-originX)/pitch),x1=floor((max(p.x,q.x)+range-originX)/pitch)
   const z0=floor((min(p.z,q.z)-range-originZ)/pitch),z1=floor((max(p.z,q.z)+range-originZ)/pitch)
   const seg={a,x:p.x,z:p.z,u:u/len,v:v/len,len,station,half,wider:wider/len,range,raced,strip,off:raced?p.line||0:0,turn:raced?((q.line||0)-(p.line||0))/len:0,solid:T.MathUtils.smoothstep(turn[j],.011,.017)}
   for(let z=max(z0,0);z<=min(z1,depth-1);z++)for(let x=max(x0,0);x<=min(x1,width-1);x++){
    const id=x+z*width
    if(!pages.has(id))pages.set(id,{x:originX+x*pitch,z:originZ+z*pitch,list:[]})
    pages.get(id).list.push(seg)
   }
   station+=len
  }
 }
 const gravel=circuitPages(pages)
 const cols=ceil(sqrt(pages.size+1)),dim=side*cols,half=T.DataUtils.toHalfFloat
 const table=new Uint8Array(width*depth*2),field=new Uint16Array(dim*dim*4)
 const edges=new Float32Array(side*side),second=new Float32Array(side*side),phase=new Float32Array(side*side)
 const ids=new Array(side*side)
 let slot=0
 for(const [id,page] of pages){
  slot++
  const col=slot%cols,row=floor(slot/cols)
  table[2*id]=col;table[2*id+1]=row
  edges.fill(VERGE);second.fill(VERGE);ids.fill(null);phase.fill(0)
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
     // The strip runs straight on past the slip roads: its tarmac and its lines belong to it alone.
     if(ids[m]?.strip&&edges[m]<0){if(edges[m]>-1)second[m]=min(second[m],d);continue}
     if(d<edges[m]||s.strip&&d<0){
      if(ids[m]&&ids[m]!==a)second[m]=edges[m]
      if(s.strip&&d<-1)second[m]=VERGE
      ids[m]=a;edges[m]=d
      const k=4*(base+j*dim+i)
      field[k+1]=half(b*u-l*v)
      phase[m]=s.raced?s.off+t*s.turn-10:max(cos((station+t)*Math.PI/6),3*s.solid)
     }else if(d<second[m]&&ids[m]!==a)second[m]=d
    }
   }
  }
  if(gravel.has(id))for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const x=page.x+i*dx,z=page.z+j*dx,m=j*side+i,y=yard(x,z)
   if(y<edges[m]){edges[m]=y;phase[m]=-10;field[4*(base+j*dim+i)+1]=half(30)}
   else if(edges[m]>=VERGE&&ringSurface(x,z)==='gravel')phase[m]=-20
  }
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const k=4*(base+j*dim+i),m=j*side+i
   field[k]=half(edges[m])
   field[k+2]=half(phase[m])
   field[k+3]=half(second[m])
  }
 }
 return {
  pageMap:uniform(texture(table,width,depth,T.RGFormat)),
  roadField:uniform(letGo(texture(field,dim,dim,T.RGBAFormat,T.HalfFloatType))),
  roadSize:uniform(new T.Vector4(originX,originZ,width,depth)),
  roadPage:uniform(new T.Vector3(side,steps,dim))
 }
}

const load=async src=>{const img=new Image();img.src=src;await img.decode();return img}
export async function preparePavement(){
 const fine=await fineStacks('road'),roads=fine?{tarMap:uniform(fine[0]),tarNormal:uniform(fine[1])}:roadScans(await Promise.all(__ROADS__.map(load)))
 Object.assign(pavement,roads,bakeLanes(),{cityFrame:uniform(new T.Vector4(...cityFrame)),cityHalf:uniform(new T.Vector2(...cityHalf))})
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
  return uniform(letGo(t))
 }
 return {tarMap:stack(colour,T.SRGBColorSpace,16),tarNormal:stack(slope,T.NoColorSpace,8)}
}

// High frequency material detail uses filtered scans. The longer wavelength
// variations, repairs and marking wear are independent of the tile repeat.
export const lanePrelude=`
 uniform sampler2D pageMap,roadField;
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
 float highway=smoothstep(6.5,7.5,roadHalf)*step(past,2.1)*step(-4.,laneData.b);
 // The race circuit has its own finer tarmac, clean edges and beds of gravel.
 float raced=smoothstep(-5.,-5.6,laneData.b),trapBed=smoothstep(-15.,-17.,laneData.b+1.2*(clod.y-.5)+1.4*(grit.z-.5));
 // How far a highway has opened out from the width of a bridge to its full width.
 float opened=smoothstep(8.4,11.3,roadHalf);
 vec3 lanes=mix(vec3(.30,4.35,7.95),vec3(1.35,5.35,9.3),opened);
 float aa=clamp(.65*fwidth(signedD),.012,.36);
 float paintAA=clamp(.65*fwidth(lateral),.012,.32);
 float breakUp=(grit.z-.5)*.11+.23*(clod.w-.5)+.086*(sand.z-.5);
 breakUp*=1.-.75*highway;breakUp*=1.-.9*raced;
 float tar=1.-smoothstep(3.77-paintAA,3.85+paintAA,lateral+breakUp);
 float berm=1.-smoothstep(3.81,4.62,lateral+breakUp*2.);berm*=1.-raced;
 // Wheels run either side of the middle of each lane.
 float driveLine=abs(stripeD-.5*(roadHalf-.5));
 driveLine=mix(driveLine,min(abs(stripeD-.5*(lanes.x+lanes.y)),abs(stripeD-.5*(lanes.y+lanes.z))),highway);
 float tyres=1.-smoothstep(.055,.55,abs(driveLine-.86)+.079*(clod.x-.5));
 float binder=smoothstep(.57,.74,.36*cloud.y+.55*clod.g+.09*grit.y);
 // The edge of a trail is ragged: earth between tufts of grass, never a ruled line.
 float gritTrack=(1.-smoothstep(3.25,4.35,dist+1.15*(grit.y-.5)+1.0*(clod.z-.5)+.5*(sand.y-.5)))*lane.z*(1.-cliff);
 float dryBank=max(berm,gritTrack)*(1.-max(waterline,basin));
 ${openGround}
 // What is not beaten earth is the country itself, right up to the ragged edge.
 soil=mix(soil,openTone,lane.z*(1.-gritTrack)*(1.-waterline)*smoothstep(.07,.6,soilPos.y)*(1.-cliff)*(1.-basin));
 // Trails: earth beaten hard in the wheel tracks, loose stones and gravel thrown up between and beside them.
 vec2 dirtUV=p*.333+(cloud.yz-.5)*.14,stonyUV=mat2(.83,.557,-.557,.83)*p*.41;
 vec3 roadDust=roadScan(dirtUV,2.)*vec3(.200,.158,.116);vec2 looseNormal=vec2(0.);float loam=0.,trailOpen=1.,trodden=rut;
 if(dryBank>.004){
  Scan stones=Scan(vec3(1.),.5,vec2(0.),1.,.9),earth_=stones;
  if(fine>.004){stones=scanFree(SCREE,flatP/1.9,flatX/1.9,flatY/1.9,.4);earth_=scanFree(SAND,flatP/2.3,flatX/2.3,flatY/2.3,.4);}
  // Each track has a crumbling edge where stones lie highest.
  float beaten=1.-smoothstep(.17,.42,track+.34*(stones.high-.5)+.22*(grit.w-.5)+.26*(clod.y-.5));
  beaten*=1.-.55*smoothstep(.55,.75,clod.w);
  trodden=beaten*(.72+.5*grit.y);
  float heaped=smoothstep(.30,.62,.55*stones.high+.32*outer+.34*(1.-smoothstep(.0,.35,abs(track-.55)))+.42*(middle-.5)+.30*(clod.x-.5));
  heaped*=1.-.88*beaten;
  vec3 packedScan=roadScan(dirtUV,2.),stonyScan=roadScan(stonyUV,3.);
  packedScan=mix(vec3(dot(packedScan,vec3(.3,.6,.1))),packedScan,.6);stonyScan=mix(vec3(dot(stonyScan,vec3(.3,.6,.1))),stonyScan,.6);
  // Earth of the country the trail runs through: brown under trees, red in the canyon, pale among the dunes.
  vec3 local=mix(mix(vec3(dot(bioSoil.rgb,vec3(.3,.6,.1))),bioSoil.rgb,.84)*.76,mix(vec3(.172,.122,.079),bioRock.rgb*vec3(.80,.72,.62),.42),smoothstep(.2,.7,bioSoil.a));
  local=mix(local,vec3(.150,.126,.104),snow*.9);
  vec3 stoneHue=mix(local*1.05,bioRock.rgb*.92,.55);
  vec3 bedTone=local*mix(packedScan*packedScan,earth_.tone*(.55+.9*earth_.high),.5*fine)*(.86+.30*cloud.y);
  vec3 heapTone=stoneHue*mix(stonyScan*stonyScan,stones.tone*(.34+1.32*stones.high),.72*fine)*(.86+.26*clod.x);
  vec3 earthRoad=mix(bedTone,heapTone,heaped);
  // The tread of the last cars, pressed into the damp earth of the tracks.
  float trackDamp=smoothstep(.52,.78,.59*cloud.a+.32*clod.x+.19*grit.r);
  float near_=1.-smoothstep(9.,24.,range);
  float lugs=smoothstep(.35,.65,texture2D(noiseMap,p*.62).r)*near_;
  earthRoad*=1.-beaten*(.20+.20*trackDamp+.16*lugs*(1.-heaped));
  earthRoad*=1.+.16*(1.-beaten)*(1.-heaped)*(grit.x-.5)*2.;
  earthRoad*=mix(1.,.80+.40*sand.z,.7);
  loam=trackDamp*beaten*smoothstep(.36,.70,clod.a+.26*grit.b);
  vec2 packedN=texture(tarNormal,vec3(dirtUV,2.)).xy*2.-1.,stonyN=texture(tarNormal,vec3(stonyUV,3.)).xy*2.-1.;
  looseNormal=mix(packedN*1.5+earth_.tilt*.8*fine,stonyN*1.6+stones.tilt*1.5*fine,heaped);
  trailOpen=mix(1.,mix(earth_.open,stones.open,heaped),fine);
  roadDust=mix(roadDust,earthRoad,.7);
  wet=max(wet,loam*gritTrack*.80);
  soil=mix(soil,earthRoad,dryBank*(.97-.60*wet));
  soil=mix(soil,local*.30,loam*gritTrack*.7);
  groundOpen=mix(groundOpen,trailOpen,gritTrack);groundGrade*=1.-gritTrack;
 }
 // Fresh snow lies on everything but the packed wheel tracks and steep rock.
 ${snowGround}
 float drift=snow*(1.-cliff*.86)*(1.-waterline);
 soil=mix(soil,snowTone,drift*mix(1.,.84-.66*trodden,dryBank));
 wet=mix(wet,.0,drift*.7);
 // Gravel transitions into a crumbling, irregular bitumen shoulder.
 soil=mix(soil,mix(roadDust,vec3(.150,.145,.136),.62)*(.44+.86*grit.z),berm*.82);

 // Mown grass runs right up to the white line of the circuit.
 soil=mix(soil,turfTone*(.82+.3*clod.y),raced*.85);
 vec2 bedN=vec2(0.);
 if(trapBed>.002){
  vec2 at_=p*.4545;float rake=sin(dot(p,vec2(.8,.6))*4.2+2.*cloud.x);
  soil=mix(soil,mix(roadScan(at_,5.),roadScan(mat2(.8,.6,-.6,.8)*at_*.37,5.),.35)*vec3(.40,.335,.245)*(.86+.2*cloud.y+.05*rake),trapBed);
  bedN=(texture(tarNormal,vec3(at_,5.)).xy*2.-1.)*1.5*trapBed;groundGrade*=1.-trapBed;wet*=1.-trapBed;
 }

 // One tarmac for every road, bridge and street (metroface.js uses the same scans and
 // tone). A scan 30 m wide lays stains, cracks and old skid marks over it, so no tile is
 // ever seen to repeat. Only its light and dark count: the scan itself has a violet cast.
 vec2 tarFine=p*.5,tarWide=mat2(.94,.342,-.342,.94)*p*.0334;
 float mix_=raced>.5?4.:0.;
 vec3 ballast=roadScan(tarFine,mix_);
 // The drag strip: fresh, neutral tarmac in three wide lanes.
 float drag=step(1440.,p.x)*raced;
 ballast=mix(ballast,vec3(dot(ballast,vec3(.25,.55,.2))),drag);
 vec3 stains=vec3(dot(roadScan(tarWide,1.),vec3(.25,.55,.2)));
 float wear=smoothstep(.31,.7,clod.r*.41+cloud.g*.59);
 vec3 tarScan=texture(tarNormal,vec3(tarFine,mix_)).xyz;
 vec2 tarN=(tarScan.xy*2.-1.)*1.5+(texture(tarNormal,vec3(tarWide,1.)).xy*2.-1.)*.8;
 float tarR=tarScan.z;
 float worn=stains.x;
 // Lines stop where another road runs through.
 float painted=smoothstep(.2,1.3,laneData.a);
 float tarEdge=smoothstep(3.19,3.78,lateral+breakUp);
 // The stones stand out up close.
 float grainy=1.+.9*(1.-smoothstep(6.,40.,range));
 vec3 paving=vec3(.060,.062,.066)*pow(max(ballast,vec3(.02)),vec3(.8*grainy))*mix(vec3(1.),stains,.45)*(.90+.2*cloud.g+.1*(clod.r-.5));
 // Down the road the fine stones merge, and a coarser grain takes over so the tarmac never goes flat.
 float midway=smoothstep(.02,.10,max(length(dFdx(p)),length(dFdy(p))))*tar;
 if(midway>0.)paving*=mix(1.,clamp(1.+(dot(textureGrad(tarMap,vec3(mat2(.8,.6,-.6,.8)*p*.11,0.),mat2(.8,.6,-.6,.8)*dFdx(p)*.11,mat2(.8,.6,-.6,.8)*dFdy(p)*.11).rgb,vec3(1.85))-1.)*1.4,.5,1.6),midway*.8);
 // Rubber lies along the racing line, with marbles of it blown to both sides.
 float groove=raced*(1.-smoothstep(.5,2.9,abs(signedD-laneData.b-10.)+.8*(cloud.x-.5)));
 tyres*=1.-raced;binder*=1.-raced;
 paving*=(1.-.44*groove)*(1.+.10*raced)*(1.-.16*drag);
 paving*=1.-.17*tyres-.15*binder+.12*tarEdge*(1.-highway);
 paving=mix(paving,roadDust,tarEdge*.22*(1.-.6*highway)*(1.-raced));
 // The joint between the two passes of the paving machine.
 float seam=1.-smoothstep(.012,.036+paintAA,abs(signedD-.23+.043*(clod.r-.5)));seam*=1.-raced;
 paving*=1.-.43*seam*smoothstep(.23,.66,cloud.r+.18*grit.x);
 float single=1.-highway;
 float dash=smoothstep(.45,.55,laneData.b);
 // One broken yellow line. Through bends it becomes a solid pair.
 float pair=smoothstep(1.4,2.,laneData.b)*smoothstep(4.6,5.4,roadHalf);
 float centre=mix(lineCoverage(stripeD,.075,aa)*dash,lineCoverage(abs(stripeD-.14),.06,aa),pair)*single;
 float edges=lineCoverage(abs(past+mix(.53,.24,raced)),mix(.075,.10,raced),paintAA)*single;
 // Highway: yellow beside the median, a broken white line between the lanes, white at the shoulder.
 float inner=lineCoverage(abs(stripeD-lanes.x),.08,aa)*highway;
 edges+=(lineCoverage(abs(stripeD-lanes.z),.085,aa)+lineCoverage(abs(stripeD-lanes.y),.075,aa)*dash)*highway;
 centre=max(centre,inner);
 edges+=lineCoverage(abs(stripeD-2.9),.075,aa)*smoothstep(-.05,.05,sin(p.y*.5236))*drag;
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
 float tarRoughness=clamp(.24+.62*tarR-.10*groove-.12*paint-.10*tyres-.08*binder,.35,.95);
 wet=mix(wet,.033+.14*binder,tar);
 vec2 aggregateNormal=mix(looseNormal*.95*dryBank*(1.-raced)*(1.-snow*.6)+bedN,tarN*.38,tar);
`
