import * as T from 'three'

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
