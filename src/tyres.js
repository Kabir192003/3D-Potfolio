// Tyres for the car you drive: tread blocks and grooves cut into the shape, and moulded sidewalls with raised
// letters. The profile is that of the model's own tyre, so it still fits the wheel.
import * as T from 'three'
const {abs,min,max,PI,round,hypot}=Math,TILES=12,EDGE=.27
const fract=x=>x-Math.floor(x),step=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)},zig=x=>abs(fract(x)*4-2)-1
const cut=(x,w)=>1-step(w*.36,w*.64,abs(x)),wave=(x,n)=>fract(x*n)-.5
// How deep a spot of the tread lies, 0 on a block to 1 in a groove. u runs along a twelfth of the way round, t
// across from -1 to 1. First what is wide enough to be cut into the shape, then the fine slits.
const patterns={
 road(u,t){ // four straight grooves, slanted slots and fine slits
  const a=abs(t),s=t<0?-1:1,big=max(cut(a-.22,.085),cut(a-.61,.075));let slot=0,slit=0
  if(a<.18){slit=cut(wave(u+zig(t*5)*.012,8),.07)*.7;slot=cut(wave(u+.06,4),.1)*step(.07,.1,a)}
  else if(a>.26&&a<.575){slot=cut(wave(u+t*s*.17,8),.15)*step(.33,.38,a);slit=cut(wave(u+t*s*.17+zig(a*22)*.004+.0625,8),.06)*.7}
  else if(a>.65){slot=cut(wave(u+.03*s,8),.17);slit=max(cut(wave(u+.03*s+.042,8),.055),cut(wave(u+.03*s+.083,8),.055))*.7*(1-step(.96,1,a))}
  return [big,max(slot*.85,slit)]
 },
 sport(u,t){ // three wide grooves, big shoulders and long swept slots
  const a=abs(t),big=max(cut(t,.1),cut(a-.4,.115));let slot=0
  if(a>.07&&a<.33)slot=cut(wave(u+a*.55,4),.075)*step(.12,.16,a)*(1-step(.27,.3,a))
  else if(a>.47)slot=max(cut(wave(u+.06*Math.sin(a*4),5),.095)*step(.56,.6,a),cut(wave(u+.1+.06*Math.sin(a*4),5),.045)*step(.66,.7,a)*.6)
  return [big,slot*.9]
 },
 terrain(u,t){ // staggered blocks between crooked grooves
  const a=abs(t),s=t<0?-1:1,bend=zig(u*6+(s<0?.5:0))*.045,ring=cut(a-.34-bend,.12),lug=a>.34+bend,x=lug?wave(u+(s<0?1/12:0)+.02*a,6):wave(u+t*.16,6)
  const big=max(ring,lug?cut(x,.27)*step(.38,.44,a):cut(x,.2),lug?0:cut(t-zig(u*6)*.05,.055)*.7)
  const slit=lug?max(cut(wave(u+(s<0?1/12:0)+.055+zig(a*16)*.006,6),.04),cut(wave(u+(s<0?1/12:0)+.111+zig(a*16)*.006,6),.04))*(1-step(.9,.95,a)):cut(wave(u+t*.16+.083+zig(t*14)*.007,6),.04)
  return [big,slit*.75]
 }
}
const depth={road:.0078,sport:.007,terrain:.0125},names={road:'GRAND ROUTE H/T',sport:'APEX CORSA R',terrain:'TERRA A/T'}
const texture=(data,W,H,colour)=>{const t=new T.DataTexture(data,W,H);t.wrapS=T.RepeatWrapping;if(colour)t.colorSpace=T.SRGBColorSpace;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=16;t.needsUpdate=true;return t}
// Heights in metres to a picture of the slopes. dx, dy: size of a pixel in metres.
function slopes(h,W,H,dx,dy){
 const out=new Uint8Array(W*H*4)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,a=-(h[y*W+(x+1)%W]-h[y*W+(x+W-1)%W])/(2*dx),b=-(h[min(H-1,y+1)*W+x]-h[max(0,y-1)*W+x])/(2*dy),l=127/hypot(a,b,1)
  out[i*4]=128+a*l;out[i*4+1]=128+b*l;out[i*4+2]=128+l;out[i*4+3]=255
 }
 return out
}
const grain=(x,y)=>((x*7919^y*104729)*2654435761>>>24)/255
const treads={}
function treadOf(kind,fine){
 if(treads[kind])return treads[kind]
 const W=fine?768:512,H=fine?1536:1024,h=new Float32Array(W*H),colour=new Uint8Array(W*H*4)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const [a,b]=patterns[kind](x/W,(y/(H-1)*2-1)*1.15),g=max(a,b),i=y*W+x,n=grain(x,y);h[i]=-g*.0045+n*.00006
  const c=50-g*43+n*6;colour[i*4]=c;colour[i*4+1]=c+.6;colour[i*4+2]=c+1.8;colour[i*4+3]=255
 }
 const map=texture(colour,W,H,true),normalMap=texture(slopes(h,W,H,.2/W,.27/H),W,H)
 for(const t of [map,normalMap])t.repeat.set(TILES,1)
 return treads[kind]=new T.MeshStandardMaterial({map,normalMap,roughness:.8,normalScale:new T.Vector2(1.3,1.3)})
}
// The sidewall is one picture all the way round. y runs from the bead up to the tread.
function wallOf(kind,label,round,high,fine){
 const W=fine?6144:3072,H=fine?512:256,c=document.createElement('canvas');c.width=W;c.height=H
 const g=c.getContext('2d',{willReadFrequently:true}),k=(W/round)/(H/high);g.fillStyle='#000';g.fillRect(0,0,W,H);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle'
 // Letters are as wide as they are high on the tyre, whatever the shape of a pixel.
 const write=(text,at,s,size,font,shade='#fff')=>{g.save();g.translate(at*W,(1-s)*H);g.scale(k,1);g.font=font.replace('$',size*H);g.fillStyle=shade;g.fillText(text,0,0);g.restore()}
 const bold='italic 900 $px "Arial Black",Arial,sans-serif',plain='700 $px Arial,sans-serif'
 for(const a of [.0,.5]){
  write('COASTAL',a+.125,.53,.29,bold);write(names[kind],a+.31,.53,.17,bold,'#eee');write(label,a+.435,.53,.13,plain,'#ddd')
  write('TUBELESS   RADIAL   OUTSIDE   '+(kind==='sport'?'EXTRA LOAD':'M+S'),a+.125,.305,.06,plain,'#999');write('MAX LOAD 1060 KG  AT 340 KPA   TREAD 2 STEEL 2 POLYESTER',a+.36,.305,.055,plain,'#999')
 }
 const ink=g.getImageData(0,0,W,H).data,h=new Float32Array(W*H),colour=new Uint8Array(W*H*4)
 for(let y=0;y<H;y++){
  const s=y/(H-1),bar=(at,w)=>step(at-w,at-w*.6,s)*(1-step(at+w*.6,at+w,s))
  // Rim guard, rings, and a band of fine ribs under the shoulder.
  const ring=bar(.15,.055)*.0028+bar(.37,.006)*.0006+bar(.695,.006)*.0008+bar(.725,.005)*.0006,ribs=bar(.80,.05),teeth=step(.88,.9,s)
  for(let x=0;x<W;x++){
   const i=y*W+x,letter=ink[((H-1-y)*W+x)*4]/255,n=grain(x,y),u=x/W,rib=ribs*(.5+.5*Math.sin(u*2*PI*420))*.0007,tooth=teeth*(1-cut(wave(u,TILES*(kind==='terrain'?6:8)),.2))*(kind==='terrain'?.004:.0016)
   h[i]=ring+letter*.0016+rib+tooth+n*.00004
   const v=35+letter*44+(ring>.001?9:0)-ribs*14*(1-rib/.0007)-(tooth<.0008?teeth*16:0)+n*5;colour[i*4]=v;colour[i*4+1]=v+.5;colour[i*4+2]=v+1.6;colour[i*4+3]=255
  }
 }
 return new T.MeshStandardMaterial({map:texture(colour,W,H,true),normalMap:texture(slopes(h,W,H,round/W,high/H),W,H),roughness:.62,normalScale:new T.Vector2(1.5,1.5)})
}
// geo: the smooth tyre of the model. Gives {tread, walls: [right, left], materials}.
export function moulded(geo,kind,fine){
 // The outline: radius, sideways position and direction for every row of the model's tyre.
 const p=geo.attributes.position,q=geo.attributes.normal,uv=geo.attributes.uv,rows=new Map()
 for(let i=0;i<p.count;i++){const v=round(uv.getY(i)*4000)/4000,r=hypot(p.getX(i),p.getY(i));if(!rows.has(v))rows.set(v,[v,r,p.getZ(i),(q.getX(i)*p.getX(i)+q.getY(i)*p.getY(i))/r,q.getZ(i)])}
 const line=[...rows.values()].sort((a,b)=>a[0]-b[0]),at=v=>{
  let i=0;while(i<line.length-2&&line[i+1][0]<v)i++
  const a=line[i],b=line[i+1],k=min(1,max(0,(v-a[0])/(b[0]-a[0]||1)));return [1,2,3,4].map(j=>a[j]+(b[j]-a[j])*k)
 }
 const sheet=(from,to,R,S,place,turn=1)=>{ // R rows, S steps round
  const n=(R+1)*(S+1),pos=new Float32Array(n*3),nor=new Float32Array(n*3),map=new Float32Array(n*2),ix=new Uint32Array(R*S*6);let k=0
  for(let j=0;j<=R;j++){
   const w=j/R,v=from+(to-from)*w,[r,z,nr,nz]=at(v),l=hypot(nr,nz)||1
   for(let i=0;i<=S;i++){
    const u=i/S,a=u*2*PI,c=Math.cos(a),s=Math.sin(a),d=place(u,v),o=j*(S+1)+i,e=r+nr/l*d
    pos.set([c*e,s*e,z+nz/l*d],o*3);nor.set([c*nr/l,s*nr/l,nz/l],o*3);map.set([turn>0?u:1-u,w],o*2)
   }
  }
  const x=(S+1),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),m=((R>>1)*x)*3
  A.fromArray(pos,m);B.fromArray(pos,m+3).sub(A);C.fromArray(pos,m+x*3).sub(A);const flip=B.cross(C).dot(C.fromArray(nor,m))<0
  for(let j=0;j<R;j++)for(let i=0;i<S;i++){const a=j*x+i,b=a+1,c=a+x,d=c+1;ix.set(flip?[a,c,b,b,c,d]:[a,b,c,b,d,c],k);k+=6}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('uv',new T.BufferAttribute(map,2));g.setIndex(new T.BufferAttribute(ix,1));g.computeBoundingSphere();g.computeBoundingBox();return g
 }
 const cutter=patterns[kind],blocks=kind==='terrain'
 const tread=sheet(EDGE,1-EDGE,fine?120:72,TILES*(blocks?fine?56:24:fine?20:12),(u,v)=>{const t=(v-.5)/.2;return -depth[kind]*cutter(fract(u*TILES),t)[0]*(1-step(1.02,1.14,abs(t)))})
 // The end of the profile that points away from the car carries the wide letters; both sides are moulded.
 const steps=fine?256:144,flat=()=>0,outerFirst=line[0][2]>0,ends=[[0,EDGE],[1,1-EDGE]],[outer,inner]=outerFirst?ends:ends.reverse()
 const join=turn=>{
  const a=sheet(...outer,fine?26:16,steps,flat,turn),b=sheet(...inner,10,steps,flat,-turn),n=a.attributes.position.count,g=new T.BufferGeometry()
  for(const [k,s] of [['position',3],['normal',3],['uv',2]]){const l=new Float32Array((n+b.attributes[k].count)*s);l.set(a.attributes[k].array);l.set(b.attributes[k].array,n*s);g.setAttribute(k,new T.BufferAttribute(l,s))}
  g.setIndex([...a.index.array,...Array.from(b.index.array,i=>i+n)]);g.computeBoundingSphere();g.computeBoundingBox();return g
 }
 let low=9,big=0,side=0;for(const [,r,z] of line){low=min(low,r);big=max(big,r);side=max(side,abs(z))}
 let high=0;{let [r,z]=at(outer[0]);for(let i=1;i<=20;i++){const [a,b]=at(outer[0]+(outer[1]-outer[0])*i/20);high+=hypot(a-r,b-z);r=a;z=b}}
 const width=round((side*2000-5)/10)*10+5,label=width+'/'+round((big-low)/(side*2)*20)*5+' R'+round(low*2/.0254)+(kind==='sport'?' 103Y':' 110V')
 const wall=wallOf(kind,label,2*PI*(low+big)/2,high,fine),walls=[join(-1),join(1)]
 walls[0].addEventListener('dispose',()=>{wall.map.dispose();wall.normalMap.dispose()})
 return {tread,walls,wall,face:treadOf(kind,fine)}
}
