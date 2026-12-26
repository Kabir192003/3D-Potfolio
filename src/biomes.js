// Landscape character. Every district belongs to a biome. Weights blend over
// roughly a hundred metres, so a drive passes from one country into the next.
const {sin,cos,abs,min,max,floor,exp,sqrt,round}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const smooth=(x,a,b)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)}
export const COAST=0,CANYON=1,DUNES=2,SNOW=3,JUNGLE=4,TROPIC=5,BLOOM=6,AUTUMN=7,SAVANNA=8
export const biomeNames=['Green coast','Red canyon','Desert dunes','Snow peaks','Jungle','Tropical coast','Flower fields','Autumn forest','Golden plains']
// Index = district id. The eight inner districts keep the original countryside.
const assigned=[COAST,COAST,COAST,COAST,COAST,COAST,COAST,COAST,
 AUTUMN,BLOOM,AUTUMN,SAVANNA,DUNES,JUNGLE,JUNGLE,CANYON,SAVANNA,TROPIC,BLOOM,TROPIC,TROPIC,TROPIC,
 AUTUMN,SNOW,SNOW,AUTUMN,CANYON,COAST]
const count=9
// Ground: open soil or turf colour, share of grass. Rock: cliff colour. Leaf: far canopy.
// Lies: share of rock in layers, of leaf litter on the ground, and how damp the rock is.
export const ground=[
 {soil:[.128,.166,.050],grass:1,rock:[.267,.223,.182],lies:[.15,.42,.45],canopy:[.085,.135,.045],blade:[0xb9a959,0x72954f]},
 {soil:[.455,.180,.082],grass:.05,rock:[.500,.170,.074],lies:[1,0,0],canopy:[.130,.150,.060],blade:[0xc79a4e,0x9a8f45]},
 {soil:[.640,.440,.235],grass:.0,rock:[.560,.360,.190],lies:[.85,0,0],canopy:[.140,.170,.070],blade:[0xd2b26a,0xa59a50]},
 {soil:[.740,.800,.880],grass:.04,rock:[.190,.200,.220],lies:[0,.1,.15],canopy:[.120,.180,.150],blade:[0xe8eef2,0xb9c9c2]},
 {soil:[.066,.125,.028],grass:1,rock:[.172,.172,.138],lies:[0,.7,1],canopy:[.035,.105,.022],blade:[0x7fa03a,0x3f7a2c]},
 {soil:[.560,.450,.290],grass:.42,rock:[.420,.350,.250],lies:[.7,.2,.3],canopy:[.075,.160,.035],blade:[0xb4b04e,0x6fa03e]},
 {soil:[.150,.190,.050],grass:1,rock:[.300,.240,.180],lies:[.35,.3,.25],canopy:[.095,.150,.045],blade:[0xbfb45a,0x86a848]},
 {soil:[.215,.115,.040],grass:.75,rock:[.220,.200,.180],lies:[.2,1,.4],canopy:[.340,.105,.022],blade:[0xc08a3e,0x8f8a3c]},
 {soil:[.400,.270,.095],grass:.78,rock:[.420,.260,.150],lies:[.8,.12,.05],canopy:[.165,.175,.055],blade:[0xdcb450,0xb89a42]}
]
// Colour of the living grass, relative to the turf of the green coast.
export const turf=[[1,1,1],[2.5,1.7,1.45],[2.9,2.05,1.9],[3.1,2.9,5.4],[.60,.96,.52],[1.10,1.13,.74],[1.04,1.12,.84],[1.5,1.04,.76],[2.75,1.68,1.1]]
const step=10
let W=0,H=0,x0=0,z0=0,field,open,openStep=5,OW=0,OH=0
export const wave=(x,z)=>sin(x*.021+1.7*sin(z*.013))*.5+.32*sin(z*.034-x*.017+1.1)+.18*sin(x*.067+z*.059)
export function prepareBiomes(bounds,districts,roads){
 x0=bounds.west;z0=bounds.north
 W=Math.ceil((bounds.east-x0)/step)+2;H=Math.ceil((bounds.south-z0)/step)+2
 field=new Float32Array(W*H*count)
 const d=new Float64Array(districts.length)
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  let x=x0+i*step,z=z0+j*step,low=1e9
  // Folded borders read as natural transitions instead of straight lines.
  x+=34*sin(z*.019+.8)+15*sin(z*.051-x*.021);z+=30*sin(x*.017)+13*sin(x*.047+z*.023)
  for(const [k,q] of districts.entries()){d[k]=sqrt((x-q.x)**2+1.3*(z-q.z)**2);low=min(low,d[k])}
  const o=(j*W+i)*count;let sum=0
  // The island of the drag strip is as green as the coast.
  if(x0+i*step>1430){field[o+COAST]=1;continue}
  // Green woodland round the race circuit.
  if(z0+j*step>1180&&x0+i*step<-262){field[o+COAST]=1;continue}
  for(let k=0;k<d.length;k++){const w=exp((low-d[k])/27);if(w>.004){field[o+assigned[k]]+=w;sum+=w}}
  for(let k=0;k<count;k++)field[o+k]/=sum
 }
 // Metres to the closest road anywhere on the map. The precise road index
 // only looks 12 m ahead, which is too short to place whole mountains.
 OW=Math.ceil((bounds.east-x0)/openStep)+2;OH=Math.ceil((bounds.south-z0)/openStep)+2
 open=new Float32Array(OW*OH).fill(1e6)
 const seed=(x,z)=>{
  const i=round((x-x0)/openStep),j=round((z-z0)/openStep)
  for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
   const a=i+u,b=j+v
   if(a<0||b<0||a>=OW||b>=OH)continue
   const k=b*OW+a
   open[k]=min(open[k],sqrt((x0+a*openStep-x)**2+(z0+b*openStep-z)**2))
  }
 }
 for(const line of roads)for(const p of line)seed(p.x,p.z)
 // The original valley stays open: treat it as one large road surface.
 for(let z=-55;z<=335;z+=openStep)for(let x=-140;x<=320;x+=openStep){
  const i=round((x-x0)/openStep),j=round((z-z0)/openStep);open[j*OW+i]=0
 }
 const a=openStep,b=a*Math.SQRT2
 for(let j=0;j<OH;j++)for(let i=0;i<OW;i++){
  const k=j*OW+i;let v=open[k]
  if(i)v=min(v,open[k-1]+a)
  if(j){v=min(v,open[k-OW]+a);if(i)v=min(v,open[k-OW-1]+b);if(i<OW-1)v=min(v,open[k-OW+1]+b)}
  open[k]=v
 }
 for(let j=OH-1;j>=0;j--)for(let i=OW-1;i>=0;i--){
  const k=j*OW+i;let v=open[k]
  if(i<OW-1)v=min(v,open[k+1]+a)
  if(j<OH-1){v=min(v,open[k+OW]+a);if(i<OW-1)v=min(v,open[k+OW+1]+b);if(i)v=min(v,open[k+OW-1]+b)}
  open[k]=v
 }
}
export function openness(x,z){
 const u=clamp((x-x0)/openStep,0,OW-1.001),v=clamp((z-z0)/openStep,0,OH-1.001),i=floor(u),j=floor(v),a=u-i,b=v-j,k=j*OW+i
 return (open[k]*(1-a)+open[k+1]*a)*(1-b)+(open[k+OW]*(1-a)+open[k+OW+1]*a)*b
}
const out=new Float32Array(count)
// Reused output array: copy it if it has to outlive the next call.
export function biomeAt(x,z){
 const u=clamp((x-x0)/step,0,W-1.001),v=clamp((z-z0)/step,0,H-1.001),i=floor(u),j=floor(v),a=u-i,b=v-j
 const k=(j*W+i)*count,p=(1-a)*(1-b),q=a*(1-b),r=(1-a)*b,s=a*b
 for(let n=0;n<count;n++)out[n]=field[k+n]*p+field[k+count+n]*q+field[k+W*count+n]*r+field[k+(W+1)*count+n]*s
 return out
}
export function biomeKind(x,z,dither=0){
 const w=biomeAt(x,z);let best=0,top=-1
 for(let n=0;n<count;n++){const v=w[n]+(w[n]>.02?dither*.34*sin(n*9.1+x*1.73+z*2.31):0);if(v>top){top=v;best=n}}
 return best
}
// Farm fields on the flower plains, on a slanted grid with tracks in between.
export function fieldAt(x,z){
 if(biomeAt(x,z)[BLOOM]<.62)return null
 const a=(x*.94+z*.342)/47,b=(z*.94-x*.342)/38,i=floor(a),j=floor(b),u=abs(a-i-.5),v=abs(b-j-.5)
 const k=((i*7+j*13)%10+10)%10
 if(k>5)return null
 return {crop:k%5,turn:.349+(k%2?PI/2:0),path:u>.455||v>.445,id:(i+60)*128+j+60}
}
const PI=Math.PI
function ridged(x,z){
 const a=1-abs(sin(x*.0235+1.3*sin(z*.0171)+.6)),b=1-abs(sin(z*.0312-x*.0189+1.1*sin(x*.021)))
 const c=1-abs(sin(x*.071+z*.049)),d=1-abs(sin(z*.113-x*.087+1.9))
 return .44*a*b+.33*a+.15*c*b+.08*d
}
// Mountains, mesas, dunes and karst towers in the country between the roads.
// `far` is the distance to the nearest road and `s` the distance to the shore.
export function landform(x,z,s,far=openness(x,z)){
 if(far<13||s<5)return 0
 const w=biomeAt(x,z),n=wave(x,z),coast=smooth(s,5,44)
 let h=0
 if(w[COAST]>.01)h+=w[COAST]*15*smooth(far,17,82)*(.62+.6*n)
 if(w[CANYON]>.01){
  // Two terraces with steep faces and flat tops, broken by dry side canyons.
  const q=far+11*n+3.4*sin(x*.13+z*.09)+1.8*sin(z*.31-x*.27),gap=smooth(sin(x*.029+z*.037+2.1*sin(z*.011)),-.72,-.38)
  h+=w[CANYON]*gap*(17*smooth(q,20,26.5)+15*smooth(q,37,43)+9*smooth(q,55,60)+.6*sin(x*.2)*sin(z*.23))
 }
 if(w[DUNES]>.01){
  const u=(x*.82+z*.57)*.047+.9*sin((z*.82-x*.57)*.016)+.4*sin(x*.031),t=u-floor(u)
  const crest=t<.7?smooth(t,0,.7):1-smooth(t,.7,1)
  h+=w[DUNES]*smooth(far,12,36)*(9.5*crest*(.72+.4*n)+4*smooth(far,30,80))
 }
 if(w[SNOW]>.01)h+=w[SNOW]*(66*smooth(far,14,92)*ridged(x,z)+7*smooth(far,14,40))
 if(w[JUNGLE]>.01){
  const q=far+10*n+2.7*sin(x*.17-z*.12),cell=sin(x*.041+1.2*sin(z*.023))*sin(z*.047+1.1*sin(x*.019))
  h+=w[JUNGLE]*(29*smooth(q,19,39)*smooth(cell,.02,.42)+6*smooth(far,18,70))
 }
 if(w[TROPIC]>.01)h+=w[TROPIC]*(1.3*smooth(far,14,40)*(1+n)+10*smooth(far,48,96)*smooth(n,.05,.6))
 if(w[BLOOM]>.01)h+=w[BLOOM]*5.5*smooth(far,24,90)*(.5+.7*n)
 if(w[AUTUMN]>.01)h+=w[AUTUMN]*(26*smooth(far,16,86)*(.55+.55*n)+6*smooth(far,22,60)*ridged(x,z))
 if(w[SAVANNA]>.01){
  const q=far+9*n+2.5*sin(x*.15+z*.19)
  h+=w[SAVANNA]*(3*smooth(far,16,60)*(.6+n)+17*smooth(q,31,38)*smooth(sin(x*.033+.7)*sin(z*.039+2.2),.34,.62))
 }
 return max(0,h)*coast
}
// Snow lies on the northern peaks and on every summit above the tree line.
export const snowCover=(x,z,y,w=biomeAt(x,z))=>max(smooth(w[SNOW],.3,.72),w[DUNES]+w[CANYON]+w[SAVANNA]>.3?0:smooth(y+4*wave(x*3,z*3),50,62))
