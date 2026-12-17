import * as T from 'three'

// Separable inverse FFT. The absolute scale is removed when packing
// slope and crest channels. Every frequency is periodic over the tile.
function transform(real,imag,n){
 for(const step of [1,n])for(let row=0;row<n;row++){
  const start=step===1?row*n:row
  for(let i=1,j=0;i<n;i++){
   let mask=n>>1
   while(j&mask){j^=mask;mask>>=1}
   j|=mask
   if(i>=j)continue
   const a=start+i*step,b=start+j*step
   let f=real[a];real[a]=real[b];real[b]=f
   f=imag[a];imag[a]=imag[b];imag[b]=f
  }
  for(let size=1;size<n;size*=2){
   const u=Math.cos(Math.PI/size),v=Math.sin(Math.PI/size)
   let x=1,y=0
   for(let j=0;j<size;j++){
    for(let i=j;i<n;i+=2*size){
     const a=start+i*step,b=a+size*step
     const r=x*real[b]-y*imag[b],s=y*real[b]+x*imag[b]
     real[b]=real[a]-r;imag[b]=imag[a]-s;real[a]+=r;imag[a]+=s
    }
    const tmp=x*u-y*v;y=y*u+x*v;x=tmp
   }
  }
 }
}
let field
export function windRipples(){
 if(field)return field
 const n=512,data=new Uint8ClampedArray(n*n*4)
 const real=new Float32Array(n*n),imag=new Float32Array(n*n)
 const freq=Array.from({length:n},(_,i)=>i<n/2?i:i-n)
 for(let channel=0;channel<4;channel++){
  let seed=12775
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)+1)/4294967297
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=i+j*n,x=freq[i],z=freq[j],k2=Math.max(1,x*x+z*z),wave=Math.sqrt(k2)
   const wind=(.452*x+.892*z)/wave
   const power=(.04+wind**4)*Math.exp(-22/k2-.000112*k2)/(k2*k2)
   const scale=channel===0?x:channel===1?z:channel===2?wave:k2
   const amplitude=Math.sqrt(-2*power*Math.log(rand()))*scale
   const phase=2*Math.PI*rand()+(channel<2?Math.PI/2:0)
   real[k]=amplitude*Math.cos(phase);imag[k]=amplitude*Math.sin(phase)
  }
  transform(real,imag,n)
  let sum=0
  for(const f of real)sum+=f*f
  const weight=41*n/Math.sqrt(sum)
  for(let i=0;i<real.length;i++)data[4*i+channel]=128+weight*real[i]
 }
 const tex=new T.DataTexture(new Uint8Array(data.buffer),n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 field=tex
 return tex
}

// Only the most recent contacts are needed. Positions stay in world space
// when the vehicle turns, leaves the water or comes to rest.
export class Wake {
 constructor(){
  this.points=Array.from({length:12},()=>new T.Vector4())
  this.clear()
 }
 clear(){
  this.last=-10;this.cursor=0
  for(const p of this.points)p.set(0,0,-10,0)
 }
 step(p,time,speed,inWater){
  if(time<this.last)this.clear()
  if(!inWater||speed<.65||time-this.last<.105)return
  this.points[this.cursor].set(p.x,p.z,time,Math.min(1,speed*.145))
  this.cursor=(this.cursor+1)%this.points.length
  this.last=time
 }
}
export const wake=new Wake()
