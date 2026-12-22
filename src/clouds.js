import * as T from 'three'

// Three mountain ranges beyond the simulation boundary. Project a strip of
// terrain onto each cylinder, storing the visible slope and relief. The sky
// shader then needs just one filtered lookup per range, even in a mirror.
export function mountainAtlas(){
 const width=4096,rows=128,steps=80,mask=width-1
 const data=new Uint8ClampedArray(width*rows*3*4)
 const surface=new Float32Array(width*(steps+1))
 const profile=new Float32Array(width)
 const lattice=new Float32Array(256*256)
 let seed=381456
 for(let i=0;i<lattice.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  lattice[i]=seed/4294967296
 }
 // Keep the angular lattice periodic. Higher octaves are pinched into
 // narrow ridges, while neighbouring facets share the same broad uplift.
 function noise(x,z,period){
  const u=x*period/width,v=z*period/width,a=Math.floor(u),b=Math.floor(v)
  let dx=u-a,dy=v-b
  dx*=dx*(3-2*dx);dy*=dy*(3-2*dy)
  const l=(a&(period-1))&255,r=((a+1)&(period-1))&255
  const lo=(b&255)<<8,hi=((b+1)&255)<<8
  const bottom=lattice[lo+l]*(1-dx)+lattice[lo+r]*dx
  return bottom+dy*(lattice[hi+l]*(1-dx)+lattice[hi+r]*dx-bottom)
 }
 for(let layer=0;layer<3;layer++){
  const shift=layer*731+37
  for(let x=0;x<width;x++){
   const base=noise(x,shift,8)*.51+noise(x,shift+94,16)*.28+noise(x,shift+278,32)*.21
   // Low passes let the light through at the two ends of the day.
   const saddle=Math.sin(x*Math.PI*2/width+.20)**2
   profile[x]=(.08+.98*base*base)*(.395+.80*saddle/(saddle+.09))
  }
  for(let i=0;i<=steps;i++){
   const t=i/steps,z=shift+i*2.7
   // The front shoulder hides the foot of the steeper peaks behind it.
   const slope=Math.sin(t*Math.PI*.72)**1.17
   for(let x=0;x<width;x++){
    const bend=(noise(x,z,32)-.5)*37
    const u=x+bend
    let ridge=0
    for(let o=64,amp=.182-.04*layer;o<=2048;o*=2,amp*=.525){
     const f=1-Math.abs(2*noise(u,z,o)-1)
     ridge+=amp*f*f
    }
    const raw=slope*(profile[x]*(.80+ridge)+(.15+.11*layer)*noise(u,z,32)+.23*ridge)
    surface[i*width+x]=raw>.82?.82+(raw-.82)/(1+7*(raw-.82)):raw
   }
  }
  // Traverse from front to back so a nearer spur masks the slope behind.
  const span=[.265,.164,.099][layer],rise=span*width/(Math.PI*4)
  for(let x=0;x<width;x++){
   let top=0,silhouette=0
   for(let i=1;i<steps;i++){
    const base=i*width,k=base+x
    const h=surface[k],end=Math.min(rows-3,Math.ceil(h*rows))
    silhouette=Math.max(silhouette,h*rows)
    if(end<=top)continue
    const side=(surface[base+((x+1)&mask)]-surface[base+((x-1)&mask)])*rise
    const forward=(surface[k+width]-surface[k-width])*rise/2.7
    const inv=1/Math.sqrt(1+side*side+forward*forward)
    // Break the uniform exposed rock into small crags, seams and gullies.
    // Shade remains a material property here so that direct light can
    // change direction during a drive.
    const stone=noise(x,shift+i*2.7,128)*.52+noise(x,shift+i*2.7,512)*.48
    const light=56+152*stone-83*Math.min(1,Math.max(0,forward))+82*(1-i/steps)
    for(;top<end;top++){
     const p=((layer*rows+top)*width+x)*4
     data[p]=128-127*side*inv
     data[p+1]=128-127*forward*inv
     data[p+2]=light
     data[p+3]=255
    }
   }
   data[((layer*rows+top-1)*width+x)*4+3]=255*(silhouette-top+1)
  }
 }
 const tex=new T.DataTexture(new Uint8Array(data.buffer),width,rows*3)
 tex.wrapS=T.RepeatWrapping
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}

// A periodic relief map of a distant cumulus bank. Bake the rounded lobes
// once, then light them from the current sun in every view, including water.
// Density and slope are independent, so soft edges keep their silver lining.
export function cloudBank(){
 const w=2048,h=256
 const field=new Float32Array(w*h),alpha=new Float32Array(w*h)
 let seed=8736
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function lobe(x,y,rx,ry,z){
  const maxY=Math.min(Math.ceil(y+ry),h)
  for(let j=Math.max(0,Math.floor(y-ry));j<maxY;j++){
   const line=1-((j-y)/ry)**2
   for(let i=Math.floor(x-rx);i<x+rx;i++){
    const r=line-((i-x)/rx)**2
    if(r<=0)continue
    const k=j*w+(i&(w-1))
    const d=z+Math.sqrt(r)*ry*.83
    const overlap=Math.max(0,5-Math.abs(d-field[k]))
    field[k]=Math.max(d,field[k])+overlap*overlap*.05
    alpha[k]=Math.max(alpha[k],Math.min(1,r*2.7))
   }
  }
 }
 for(let i=0;i<15;i++){
  const cx=(i+rand()*.72)*w/15,y=15+rand()*22
  const size=28+rand()*42
  for(let j=0;j<12;j++){
   const dx=rand()*2-1
   const radius=size*(.18+.32*rand())*(1-.41*dx*dx)
   const x=cx+dx*size*1.35,top=y+radius+rand()*size*.86*(1-dx*dx)
   lobe(x,(y+top)/2,radius*1.48,(top-y)*.57,0)
   for(let k=0;k<8;k++){
    const s=radius*(.29+rand()*.64)
    lobe(x+(rand()-.5)*radius*2.1,top-(top-y)*rand()*.93,s*1.35,s,2+rand()*6)
   }
  }
 }
 const data=new Uint8ClampedArray(w*h*4)
 for(let y=1;y<h-1;y++)for(let x=0;x<w;x++){
  const i=y*w+x
  const dx=(field[y*w+((x-1)&(w-1))]-field[y*w+((x+1)&(w-1))])*.37
  const dy=(field[i-w]-field[i+w])*.37
  const n=1/Math.hypot(dx,dy,1)
  data[i*4]=128+127*dx*n
  data[i*4+1]=128+127*dy*n
  data[i*4+2]=field[i]*6.5
  data[i*4+3]=255*alpha[i]
 }
 const tex=new T.DataTexture(new Uint8Array(data.buffer),w,h)
 tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.wrapS=T.RepeatWrapping
 tex.generateMipmaps=true
 tex.needsUpdate=true
 return tex
}
