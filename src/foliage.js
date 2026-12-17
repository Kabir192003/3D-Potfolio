import * as T from 'three'

// Precompute coverage and light variation once. Mipmaps gradually fuse small
// features into a single silhouette instead of sparkling at driving speed.
function canopy(){
 // Each card is a spray of little overlapping leaves. Shade each face,
 // fold and midrib separately so a clump reads clearly at close range.
 const n=192,data=new Uint8ClampedArray(n*n*4)
 let seed=82255
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function leaf(x,y,a,l,w,tint){
  const c=Math.cos(a),s=Math.sin(a)
  for(let j=Math.max(0,Math.floor(y-l));j<Math.min(n,y+l);j++)
   for(let k=Math.max(0,Math.floor(x-l));k<Math.min(n,x+l);k++){
    const dx=k-x,dy=j-y
    const u=(dx*c+dy*s)/l,v=(dy*c-dx*s)/w+.18*u*u
    const edge=1-u*u-Math.abs(v)**1.37+.05*Math.sin(u*19)
    if(edge<0)continue
    const b=(k+j*n)*4
    data[b]=tint+23*u+34*edge-(v<0?-14:26)-27*Math.abs(v)
    data[b+1]=255*(1-Math.abs(v))
    data[b+2]=255*edge
    data[b+3]=255
   }
 }
 for(let b=0;b<11;b++){
  const a=b*2.39996,c=Math.cos(a),s=Math.sin(a),l=50+rng()*32
  leaf(96+c*l*.5,96+s*l*.5,a,l*.52,1.42,61)
  const count=9+Math.floor(rng()*6)
  for(let i=0;i<count;i++){
   const d=(i+1)/count,t=a+(i%2?1:-1)*(.35+rng()*1.08)
   const x=96+c*l*d+Math.cos(t)*6,y=96+s*l*d+Math.sin(t)*6
   leaf(x,y,t+rng()*.52,7+rng()*10,3+rng()*5,88+72*rng()+25*d)
  }
 }
 return filtered(new Uint8Array(data.buffer),n)
}

function meadow(){
 // One cluster occupies each of the original crossed triangles. Strands
 // curve independently, with the tips and bases still sharing tyre motion.
 const n=128,data=new Uint8Array(n*n*4)
 for(let i=-3;i<=3;i++){
  const h=1-Math.abs(i)*.142-.076*Math.sin(i*7.4)
  for(let j=0;j<n*h;j++){
   const y=j/n,t=y/h
   const x=.5+.143*i*(1-y)+.097*Math.sin(i*3.7+1.3)*4*t*(1-t)
   const w=(.045-.022*t)*(1-t*t)+.003
   for(let k=0;k<n;k++){
    const d=(k/n-x)/w
    if(Math.abs(d)>1)continue
    const b=(j*n+k)*4
    data[b]=148+27*d+54*t+26*Math.cos(i*7.1)
    data[b+1]=255*(1-Math.abs(d))
    data[b+2]=t*255
    data[b+3]=255
   }
  }
 }
 return filtered(data,n)
}

function filtered(data,size){
 const t=new T.DataTexture(data,size,size)
 t.generateMipmaps=true
 t.minFilter=T.LinearMipmapLinearFilter
 t.magFilter=T.LinearFilter
 t.needsUpdate=true
 return t
}

export const foliage={leaves:{value:canopy()},grass:{value:meadow()}}
