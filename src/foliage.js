import * as T from 'three'

// Four variants per atlas. Allocate once, with a stream independent of the
// course generator. Keep all silhouettes clear of neighbouring atlas cells.
export function atlas(draw){
 const n=256,side=n*2,data=new Uint8ClampedArray(side*side*4)
 let seed=82255
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let variant=0;variant<4;variant++){
  const start=(variant%2+(variant>>1)*side)*n
  function dab(x,y,r,g,b){
   x=Math.round(x);y=Math.round(y)
   if(x<4||y<4||x>=n-4||y>=n-4)return
   const j=4*(start+y*side+x)
   data[j]=r;data[j+1]=g;data[j+2]=b;data[j+3]=255
  }
  draw(dab,rng,variant)
 }
 const t=new T.DataTexture(new Uint8Array(data.buffer),side,side)
 t.generateMipmaps=true
 t.minFilter=T.LinearMipmapLinearFilter
 t.magFilter=T.LinearFilter
 t.needsUpdate=true
 return t
}

// The UV footprint is triangular. Short leaves arc out below the longer
// central blades. G stores dry seed heads, B the local tip transmission.
function meadow(dab,rng,kind){
 const {sin,abs}=Math
 const count=[15,18,14,12][kind]
 for(let i=0;i<count;i++){
  const f=2*(i+rng())/count-1
  const broad=kind===3&&i%3===0
  const h=(.61+.36*rng())*(1-.63*abs(f))*(broad?.69:1)
  const bend=(rng()-.5)*.45
  const width=(broad?.073:.016+rng()*.021)
  const seed=kind===2&&h>.48&&rng()<.54
  const tone=106+65*rng(),dry=seed?109:kind===2?54:15
  const isFolded=i%2?1:-1
  for(let j=4;j<h*256;j++){
   const y=j/256,t=y/h
   const center=.5+(.42*f+bend*t*t+.076*sin(t*4+f*10)*t)*(1-y)
   const tuft=seed&&t>.8
   const w=width*(broad?sin(t*Math.PI):1-t*t+.03)*(1-.66*y)
    +(tuft?.013*(1+.58*sin(t*171)):0)+.002
   const half=Math.ceil(w*256)
   for(let k=-half;k<=half;k++){
    const x=center+k/256
    if(abs(x-.5)>.49*(1-y))continue
    const rel=k/half
    const light=tone+.37*255*t+rel*isFolded*42+(abs(rel)<.13?21:0)
    dab(x*256,j,light,tuft?248:dry,22+t*228)
   }
  }
 }
 // Let the central leader taper to a fine irregular point.
 for(let j=5;j<249;j++){
  const t=j/249
  const x=128+56*sin(t*3.1)*(1-t)*(kind%2?1:-1)
  for(let k=-4*(1-t*t);k<=4*(1-t*t);k++)dab(x+k,j,163+53*t+7*k,19,t*244)
 }
}

// Photographed twigs, made by tools/leaves: 16 cells of leaves and one bough of spruce. Every twig hangs from the
// bottom of its cell. Colours are relative to the average of the cell, which is .25: the tree brings its own tone.
const photo=()=>{const t=new T.Texture();t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
export const needles=photo()
// Two fern fronds, and beside them four by four flower heads in their own colours.
export const lowPlants=photo()
export const foliage={leaves:{value:photo()},grass:{value:atlas(meadow)}}
// First cell and number of cells of each kind of leaf.
export const LEAF={round:[0,2],lime:[2,2],oak:[4,2],maple:[6,2],blossom:[8,2],birch:[10,1],acacia:[11,1],jungle:[12,1],cypress:[13,1],nettle:[14,1],willow:[15,1],
 // The third number is snow, which lies on the upper side of a bush.
 frost:[0,2,1]}
export async function prepareFoliage(){
 await Promise.all([[foliage.leaves.value,0],[needles,1],[lowPlants,3]].map(async ([t,i])=>{
  const img=new Image()
  img.src=__LEAVES__[i]
  await img.decode()
  t.image=img;t.needsUpdate=true
 }))
}
// Smaller versions of a cut-out picture are thinner. Give the lost cover back, or crowns would thin out with distance.
export const coverGLSL=`
 // Living leaves are never neon or teal: hold red and blue in their natural share of the green. Snow and blossom stay.
 vec3 leafTone(vec3 c){
  float strong=smoothstep(.30,.55,1.-min(c.r,c.b)/max(c.g,.001))*step(c.r,c.g);
  vec3 calm=vec3(max(c.r,c.g*.66),c.g*.90,clamp(c.b,c.g*.16,c.g*.34));
  return mix(c,calm*.80,strong);
 }
 float leafCover(float a,vec2 texel){
  vec2 x=dFdx(texel),y=dFdy(texel);
  return a*(1.+.22*max(0.,.5*log2(max(dot(x,x),dot(y,y)))));
 }
`
