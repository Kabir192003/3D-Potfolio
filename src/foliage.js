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

// A spray follows a leader, then divides into smaller pinnate branches.
// R records relief across each leaf, G the veins, B its transmitted light.
function canopy(dab,rng,kind){
 const {sin,cos,abs}=Math
 function blade(x,y,a,length,width,tint){
  const c=cos(a),s=sin(a),curve=rng()-.5
  const w=Math.ceil(length+width)
  for(let j=-w;j<=w;j++)for(let k=-w;k<=w;k++){
   const u=(k*c+j*s)/length
   if(abs(u)>1)continue
   const v=(j*c-k*s)/width+curve*u*u
   const edge=1-u*u-abs(v)**1.39+.061*sin(u*16+abs(v)*2)
   if(edge<=0)continue
   const rib=Math.max(0,1-abs(v)*7)
   const veins=sin((u-abs(v)*.46)*22)*7
   const shade=tint+28*u+28*edge+(v<0?14:-21)+veins
   dab(x+k,y+j,shade,rib*255,edge*202+29)
  }
 }
 function stem(x,y,a,l,w){
  const c=cos(a),s=sin(a)
  for(let i=0;i<l;i++)for(let j=-w;j<=w;j++)dab(x+i*c-j*s,y+i*s+j*c,49,0,0)
 }
 const count=[7,9,6,8][kind]
 for(let i=0;i<count;i++){
  const a=i*2.39996+.58*rng(),c=cos(a),s=sin(a)
  const l=69+38*rng()
  stem(128,128,a,l,1)
  for(let j=0;j<5;j++){
   const d=(j+.75)/5,u=128+c*l*d,v=128+s*l*d
   const t=a+(j%2?1:-1)*(.46+rng()*.91),r=(1.34-d*.72)*(20+20*rng())
   stem(u,v,t,r,1)
   const leaves=kind===1?4:5
   for(let h=0;h<leaves;h++){
    const f=(h+.5)/leaves
    const o=t+(h%2?1:-1)*(.25+.96*rng())*(h===leaves-1?.34:1)
    const length=(9+8*rng())*(kind===1?.79:1)
    const w=length*(kind===2?.37:.56)*(.79+.56*rng())
    blade(u+r*f*cos(t)+cos(o)*length*.75,v+r*f*sin(t)+sin(o)*length*.75,o,length,w,68+76*rng()+36*d)
   }
  }
 }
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

export const foliage={leaves:{value:atlas(canopy)},grass:{value:atlas(meadow)}}
