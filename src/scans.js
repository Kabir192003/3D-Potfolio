// Photo scans of rock and ground, shared by the terrain, the distant landscape, boulders and crags.
// All layers sit in two texture arrays, so they cost two of the sixteen texture units a surface may use.
// tools/ground/pack.py makes the pictures. Colours are relative to their mean: the place gives the tone.
import * as T from 'three'
import {letGo} from './vault.js'
import {fineStacks} from './fine.js'
export const layers=['wall','block','beds','face','moss','crag','scree','litter','turf','sand','dune','snow']
const uniform=value=>({value}),N=1024
export const scans={scanMap:uniform(null),scanData:uniform(null)}
// Runs in a worker, so unpacking never holds up the page. Colour takes the height as its fourth
// channel; the other array holds both slopes, occlusion and roughness.
async function unpack(jobs,N){
 const canvas=typeof OffscreenCanvas==='undefined'?Object.assign(document.createElement('canvas'),{width:N,height:N}):new OffscreenCanvas(N,N)
 const q=canvas.getContext('2d',{willReadFrequently:true}),out=[]
 const picture=async url=>{const r=await fetch(url);if(!r.ok)throw Error('No ground layer at '+url+': '+r.status);return createImageBitmap(await r.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})}
 for(const [a,b] of jobs){
  const [colour,sheet]=await Promise.all([picture(a),picture(b)])
  const read=(img,y)=>{q.globalCompositeOperation='copy';q.drawImage(img,0,y,N,N,0,0,N,N);return q.getImageData(0,0,N,N).data}
  const map=new Uint8Array(read(colour,0).buffer),data=new Uint8Array(N*N*4)
  for(const [y,to,c] of [[0,data,0],[1,data,1],[2,map,3],[3,data,2],[4,data,3]]){const s=read(sheet,y*N);for(let i=0;i<s.length;i+=4)to[i+c]=s[i]}
  colour.close();sheet.close();out.push([map,data])
 }
 return out
}
function worker(jobs){
 if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return unpack(jobs,N)
 const url=URL.createObjectURL(new Blob([unpack.toString()+`;onmessage=async e=>{try{const r=await ${unpack.name}(...e.data);postMessage(r,r.flat().map(a=>a.buffer))}catch(x){postMessage(String(x))}}`],{type:'text/javascript'}))
 return new Promise((done,fail)=>{
  const w=new Worker(url),end=()=>{w.terminate();URL.revokeObjectURL(url)}
  w.onmessage=e=>{end();typeof e.data==='string'?fail(Error(e.data)):done(e.data)}
  w.onerror=e=>{end();fail(Error('Ground layers: '+e.message))}
  w.postMessage([jobs,N])
 }).catch(()=>unpack(jobs,N))
}
export async function prepareScans(){
 const fine=await fineStacks('ground');if(fine){[scans.scanMap.value,scans.scanData.value]=fine;return}
 const jobs=layers.map(n=>['','-data'].map(k=>new URL('ground/'+n+k+'.webp?'+__BUILD__,location.href).href)),crew=3
 const map=new Uint8Array(N*N*4*layers.length),data=new Uint8Array(N*N*4*layers.length)
 await Promise.all(Array.from({length:crew},async(_,k)=>{
  const mine=jobs.map((_,i)=>i).filter(i=>i%crew===k),got=await worker(mine.map(i=>jobs[i]))
  got.forEach(([a,b],i)=>{map.set(a,mine[i]*N*N*4);data.set(b,mine[i]*N*N*4)})
 }))
 for(const [name,bytes] of [['scanMap',map],['scanData',data]]){
  const t=new T.DataArrayTexture(bytes,N,N,layers.length)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true
  t.anisotropy=8;t.colorSpace=name==='scanMap'?T.SRGBColorSpace:T.NoColorSpace;t.needsUpdate=true
  scans[name].value=letGo(t)
 }
}
export const scanGLSL=`
 uniform sampler2DArray scanMap,scanData;
 ${layers.map((n,i)=>'const float '+n.toUpperCase()+'='+i+'.;').join('')}
 // One look at a scan. tone: colour relative to the mean. tilt: slope along the two axes of the picture.
 struct Scan{vec3 tone;float high;vec2 tilt;float open,rough;};
 // at: place in the picture, in tiles, second axis up. The steps come from outside, so this may stand in a branch.
 Scan scanAt(float layer,vec2 at,vec2 gx,vec2 gy){
  const vec2 up=vec2(1.,-1.);vec3 q=vec3(at*up,layer);
  vec4 a=textureGrad(scanMap,q,gx*up,gy*up),b=textureGrad(scanData,q,gx*up,gy*up);
  vec2 n=b.xy*2.-1.;
  return Scan(a.rgb*4.545,a.a,-n/sqrt(max(.06,1.-dot(n,n))),b.z,b.w);
 }
 Scan mixScan(Scan a,Scan b,float k){return Scan(mix(a.tone,b.tone,k),mix(a.high,b.high,k),mix(a.tilt,b.tilt,k),mix(a.open,b.open,k),mix(a.rough,b.rough,k));}
 // The land is divided into wide patches that each show another part of the scan, so nothing repeats.
 // The higher of the two wins where patches meet, as with real layers of stone.
 Scan scanFree(float layer,vec2 at,vec2 gx,vec2 gy,float size){
  float l=textureLod(noiseMap,at*size/256.+.37,0.).r*5.,i=floor(l),k=smoothstep(.36,.64,l-i);
  vec2 oa=fract(vec2(.7549,.5698)*(i+1.)),ob=fract(vec2(.7549,.5698)*(i+2.));
  if(k<=.002)return scanAt(layer,at+oa,gx,gy);
  if(k>=.998)return scanAt(layer,at+ob,gx,gy);
  Scan a=scanAt(layer,at+oa,gx,gy),b=scanAt(layer,at+ob,gx,gy);
  return mixScan(a,b,smoothstep(.32,.68,k+.5*(b.high-a.high)));
 }
 // Rock seen from any side. grade: slope of the relief in the world, to bend the normal with.
 struct Rock{vec3 tone,grade;float high,open,rough;};
 void lay(inout Rock r,Scan s,float w,vec3 u,vec3 v){r.tone+=s.tone*w;r.grade+=(u*s.tilt.x+v*s.tilt.y)*w;r.high+=s.high*w;r.open+=s.open*w;r.rough+=s.rough*w;}
 vec3 bend(vec3 n,vec3 grade){return normalize(n-(grade-n*dot(n,grade)));}
 // Beds of rock dip gently across the whole map, so ledges line up from one cliff to the next.
 const vec3 DIP=vec3(.085,1.,-.055);
 // A cliff: walls and blocks of 10 to 20 m, broken up by a second layer at 45 m, and crisp stone close by.
 // Each spot is seen along the nearest of sixteen directions, upright or leaning back with the slope, so
 // nothing is stretched. beds: 0 blocky, 1 in layers. range: metres to the viewer. gx, gy: steps of at per pixel.
 Rock cliffRock(vec3 at,vec3 n,vec3 gx,vec3 gy,float beds,float range){
  Rock r=Rock(vec3(0.),vec3(0.),0.,0.,0.);
  vec2 odd=textureLod(noiseMap,at.xz*.0031+at.y*.0023,0.).rg-.5;
  float turn=atan(n.z,n.x)*1.2732395+odd.x*.36,way=floor(turn),lean=1.-smoothstep(.33,.43,n.y+odd.y*.10);
  float next=smoothstep(.38,.62,turn-way),near=1.-smoothstep(24.,58.,range),mid=1.-smoothstep(420.,700.,range);
  for(int k=0;k<4;k++){
   float part=((k&1)==0?1.-next:next)*(k<2?lean:1.-lean);if(part<.006)continue;
   float a=(way+float(k&1))*.7853982;vec3 d=vec3(cos(a),0.,sin(a)),u=vec3(-d.z,0.,d.x),v=k<2?DIP:DIP*.7071-d*.7071;
   vec2 q=vec2(dot(at,u),dot(at,v)),qx=vec2(dot(gx,u),dot(gx,v)),qy=vec2(dot(gy,u),dot(gy,v));
   q.x+=17.3*mod(way+float(k&1)+8.,8.);
   // Which rock stands here changes every few dozen metres.
   float kind=textureLod(noiseMap,at.xz*.00023+vec2(at.y*.00031,.13),0.).g+odd.y*.05;
   float layer=kind+beds*.75>.62?BEDS:kind>.42?BLOCK:WALL,size=layer==BEDS?8.5:layer==BLOCK?10.5:14.;
   Scan s=scanAt(layer==BEDS?BEDS:BLOCK,q/43.+.21,qx/43.,qy/43.);
   s.tone=mix(vec3(1.),s.tone,.55);s.tilt*=.75;s.open=mix(1.,s.open,.7);
   if(mid>.004){
    Scan b=scanFree(layer,q/size,qx/size,qy/size,.42);
    s.tone*=mix(vec3(1.),b.tone,mid);s.tilt+=b.tilt*mid;s.open*=mix(1.,b.open,mid);s.high=mix(s.high,b.high,mid);s.rough=mix(s.rough,b.rough,mid);
   }
   if(near>.004){
    Scan d_=scanAt(FACE,q/2.3,qx/2.3,qy/2.3);
    // Close up the wide shapes are blurred, so the fine stone takes over.
    float hand=1.-smoothstep(5.,18.,range);
    s.tilt=s.tilt*(1.-.35*hand)+d_.tilt*(.9+.5*hand)*near;s.tone*=mix(vec3(1.),d_.tone,(.75+.35*hand)*near);s.open*=mix(1.,d_.open,.9*near);s.high+=(d_.high-.5)*.22*near;
   }
   lay(r,s,part,u,v);
  }
  return r;
 }
 // Loose rocks and boulders, seen from the three main sides.
 Rock looseRock(vec3 at,vec3 n,vec3 gx,vec3 gy,float range){
  Rock r=Rock(vec3(0.),vec3(0.),0.,0.,0.);
  vec3 w=pow(abs(n)+.0001,vec3(6.));w/=w.x+w.y+w.z;w=smoothstep(.14,.8,w);w/=w.x+w.y+w.z;
  float near=1.-smoothstep(50.,110.,range);
  for(int k=0;k<3;k++){
   float part=k==0?w.x:k==1?w.y:w.z;if(part<.006)continue;
   vec3 u=k==0?vec3(0.,0.,1.):vec3(1.,0.,0.),v=k==1?vec3(0.,0.,-1.):vec3(0.,1.,0.);
   vec2 q=vec2(dot(at,u),dot(at,v)),qx=vec2(dot(gx,u),dot(gx,v)),qy=vec2(dot(gy,u),dot(gy,v));
   Scan s=scanAt(BLOCK,q/5.7,qx/5.7,qy/5.7);s.tilt*=.7;
   if(near>.004){Scan d_=scanAt(FACE,q/1.7+.4,qx/1.7,qy/1.7);s.tone*=mix(vec3(1.),d_.tone,near);s.tilt+=d_.tilt*near;s.open*=mix(1.,d_.open,near);}
   lay(r,s,part,u,v);
  }
  return r;
 }
`
// Where rock breaks through, and what it looks like there. Shared by the ground up close and in the distance,
// so nothing changes when one takes over from the other. Fills: cliff (share of rock), stoneTone, stoneGrade,
// stoneOpen, stoneRough. Needs: at, up (normal of the land), gx, gy, range, soil and rock colours, lies, snow.
export const outcropGLSL=`
 void outcrop(vec3 at,vec3 up,vec3 gx,vec3 gy,float range,vec4 soilC,vec4 rockC,vec4 lies,float snow,
  out float cliff,out vec3 tone,out vec3 grade,out float open_,out float rough){
  cliff=0.;tone=rockC.rgb;grade=vec3(0.);open_=1.;rough=.9;
  float steep=1.-smoothstep(.56,.90,up.y);
  if(steep<.012)return;
  // Between turf and cliff, single crags and slabs stand out of the slope.
  vec2 flat_=vec2(1.,-1.)/47.;
  Scan crag=scanAt(CRAG,at.xz*flat_,gx.xz*flat_,gy.xz*flat_);
  float rocky=steep*mix(1.25,1.,soilC.a)+(crag.high-.5)*.62*(1.-steep*.5);
  if(rocky<.22)return;
  Rock r=cliffRock(at,up,gx,gy,lies.x,range);
  r.grade+=vec3(crag.tilt.x,0.,-crag.tilt.y)*.7*(1.-steep);
  vec3 n=bend(up,r.grade);
  // Turf and snow settle on the ledges, soil in the cracks of gentler rock. The edge stays crisp.
  float ledge=smoothstep(.58,.86,n.y)*max(soilC.a*.8,snow);
  cliff=smoothstep(.44,.56,rocky+(r.high-.5)*.42-ledge*mix(.95,.30,steep));
  if(cliff<.004)return;
  tone=rockC.rgb*r.tone*1.04;
  // Beds of different colour run through layered rock, strongest in the red country.
  float layer=dot(at,DIP),dl=max(abs(dot(gx,DIP)),abs(dot(gy,DIP))),red=smoothstep(.02,.32,rockC.r-rockC.g);
  if(lies.x>.1){
   float wide=textureLod(noiseMap,vec2(.37,layer*.00107),0.).r,thin=textureLod(noiseMap,vec2(.71,layer*.0046),log2(1.+dl*1.2)).g;
   float amount=lies.x*(.45+.55*red);
   tone*=mix(1.,.62+.62*wide+.22*(thin-.5),amount);
   tone=mix(tone,dot(tone,vec3(.4,.4,.2))*vec3(1.75,1.30,.98),amount*smoothstep(.60,.78,wide)*.62);
  }
  // Water runs down from the ledges and leaves dark streaks.
  float along=dot(at.xz,vec2(abs(up.z),abs(up.x))+.2);
  float streak=textureLod(noiseMap,vec2(along*.0047,at.y*.00033),log2(1.+range*.0016)).b,film=textureLod(noiseMap,vec2(along*.0011,at.y*.0005)+.4,0.).r;
  float wet=smoothstep(.52,.74,streak*.62+film*.38)*steep*(.30+.70*lies.z);
  tone*=1.-.58*wet;
  // Lichen and moss keep to the damp side away from the sun and to the tops.
  float shade=smoothstep(-.5,.8,dot(up.xz,vec2(.66,.75))),cover=textureLod(noiseMap,at.xz*.00061+at.y*.0009,0.).g;
  float green=min(1.,lies.z*1.15)*(1.-snow)*smoothstep(.30,.62,cover*.62+shade*.30+.16*n.y+.12*(r.high-.5)+.16*(lies.z-.45));
  if(green>.01){
   float near=1.-smoothstep(60.,130.,range);vec3 coat=vec3(1.);float patch_=.5;
   if(near>.01){
    bool side=abs(up.x)>abs(up.z);
    vec2 q=vec2(side?at.z:at.x,at.y)/3.1,qx=vec2(side?gx.z:gx.x,gx.y)/3.1,qy=vec2(side?gy.z:gy.x,gy.y)/3.1;
    Scan m=scanAt(MOSS,q,qx,qy);coat=mix(coat,m.tone,near);patch_=mix(.5,smoothstep(.75,1.25,m.tone.g),near);
   }
   tone=mix(tone,mix(vec3(.105,.118,.052),vec3(.062,.082,.022),lies.z*lies.z)*coat*1.2,green*(.30+.62*patch_));
  }
  grade=r.grade;open_=r.open;rough=clamp(mix(.62+.36*r.rough,.34,wet*.8),.3,1.);
 }
`
// Open ground away from the road: turf, leaf litter, sand, gravel and rubble. Stands inside the road shader and
// sets soil, bareTone, turfTone and turfShare there. groundGrade and groundOpen go on to the light.
export const openGround=`
 float grown=(1.-lane.z)*(1.-waterline)*smoothstep(.07,.6,soilPos.y);
 // Further off, the scans have faded into their mean, so they can be left out.
 float fine=(1.-smoothstep(80.,150.,range))*step(cliff,.995);
 vec2 flatP=vec2(p.x,-p.y),flatX=vec2(stepX.x,-stepX.z),flatY=vec2(stepY.x,-stepY.z);
 float broad=textureLod(noiseMap,p*.00052+.5,0.).g,middle=textureLod(noiseMap,p*.0017+.2,0.).b;
 Scan grass_=Scan(vec3(1.),.5,vec2(0.),1.,.9),bare_=grass_;
 float dune=(1.-bioSoil.a)*smoothstep(.45,.6,bioSoil.r)*(1.-snow);
 float turfShare=smoothstep(.12,.52,bioSoil.a*1.12-.40*(.55*broad+.3*middle+.3*clod.z-.36));
 // Rubble at the foot of the cliffs and where the ground is thin on a slope.
 float rubble=(1.-snow)*(1.-dune*.7)*smoothstep(.34,.66,lies.w*1.05+.55*(1.-slopeN.y)+.6*(middle-.5)+.4*(broad-.5)-.20*bioSoil.a);
 float leaves=lies.y*(1.-snow)*smoothstep(.40,.62,.6*broad+.4*middle+.16*(lies.y-.5));
 if(fine>.004&&lane.z<.995&&snow<.99){
  if(turfShare*(1.-rubble)>.01)grass_=scanFree(TURF,flatP/2.1,flatX/2.1,flatY/2.1,.4);
  if(leaves>.01){Scan s=scanFree(LITTER,flatP/2.7,flatX/2.7,flatY/2.7,.4);float k=smoothstep(.30,.62,leaves+.5*(s.high-grass_.high));leaves=k;grass_=mixScan(grass_,s,k);}
 }
 if(fine>.004&&(turfShare<.99||rubble>.01||grown<.99)&&snow<.99){
  bare_=scanFree(SAND,flatP/2.5,flatX/2.5,flatY/2.5,.4);
  float stony=max(rubble,(1.-dune)*(1.-turfShare)*smoothstep(.45,.70,.5*middle+.5*broad+.1*(clod.x-.5)));
  if(stony>.01){Scan s=scanFree(SCREE,flatP/2.2,flatX/2.2,flatY/2.2,.4);bare_=mixScan(bare_,s,smoothstep(.25,.65,stony+.4*(s.high-bare_.high)));}
  if(dune>.01){Scan s=scanAt(DUNE,flatP.yx/11.,flatX.yx/11.,flatY.yx/11.);bare_.tilt+=s.tilt.yx*dune*1.5;bare_.tone*=mix(vec3(1.),s.tone*(.72+.56*s.high),dune);}
 }
 grass_.tone=mix(vec3(1.),grass_.tone,fine);bare_.tone=mix(vec3(1.),bare_.tone,fine);
 float litter=dot(grass_.tone,vec3(.28,.65,.07));
 vec3 grassBase=meadowTone(cloud,clod)*(.55+1.15*litter);
 // Between the blades you look down on shaded thatch and earth. From afar only
 // the sunlit tips are visible, so the tone rises with distance.
 float thatch=(1.-smoothstep(14.,62.,range));
 grassBase=mix(grassBase,mix(vec3(.062,.046,.026),vec3(.128,.100,.058),clod.y)*(.45+1.05*litter),thatch*(.36+.34*smoothstep(.48,.72,.6*grit.y+.4*clod.w)));
 grassBase*=mix(1.12,.60,thatch);
 // Turf takes the tone of the local country, leaf litter that of the trees above.
 vec3 turfTone=mix(grassBase*turfAtPlace(p),mix(vec3(.135,.092,.050),vec3(.275,.125,.045),smoothstep(.5,1.,lies.y))*grass_.tone,leaves*.82);
 float earthy=.12*dot(bare_.tone,vec3(.3,.6,.1)),loose=.84+.22*broad+.12*cloud.x;
 vec3 bareTone=bioSoil.rgb*loose*bare_.tone;
 // Stones in green country lie in dark earth, in dry country in sand.
 vec3 rubbleTone=mix(bioRock.rgb*.86,mix(bioSoil.rgb*.8,vec3(.085,.062,.040),bioSoil.a),mix(.30,.46*(1.-smoothstep(.45,.75,bare_.high)),bioSoil.a))*bare_.tone;
 bareTone=mix(bareTone,rubbleTone,(1.-dune)*(1.-turfShare)*smoothstep(.45,.70,.5*middle+.5*broad)*.45);
 float rough_=smoothstep(.3,.7,rubble+.35*(bare_.high-.5));
 vec3 openTone=mix(mix(bareTone,turfTone,turfShare),rubbleTone,rough_);
 float asTurf=turfShare*(1.-rough_);
 groundGrade=vec3(1.,0.,0.)*mix(bare_.tilt.x,grass_.tilt.x,asTurf)+vec3(0.,0.,-1.)*mix(bare_.tilt.y,grass_.tilt.y,asTurf);
 groundGrade*=fine*(1.-snow)*(1.-lane.z*.35);groundOpen=mix(1.,mix(bare_.open,grass_.open,asTurf),fine*(1.-snow));
 // Beaches, tracks and worn patches keep their own colour and take the grain of the scans.
 soil*=mix(vec3(1.),bare_.tone,(1.-grown)*(1.-cliff)*(1.-basin)*.85);
 soil=mix(soil,openTone,grown*.95);
 soil=mix(soil,stoneTone,cliff);
`
// Fresh snow: soft drifts with a fine crust.
export const snowGround=`
 Scan crust=Scan(vec3(1.),.5,vec2(0.),1.,.9);
 if(snow>.01&&fine>.004)crust=scanFree(SNOW,flatP/2.6,flatX/2.6,flatY/2.6,.4);
 float hollow=fine*(crust.high-.5);
 vec3 snowTone=vec3(.70,.755,.825)*(.94+.10*broad+.06*cloud.x+.10*hollow);
`
