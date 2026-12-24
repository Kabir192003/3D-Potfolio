// The painted map of the world, and finding the nearest road on it.
import {bounds,roadLines,sampleLand} from './land.js'
import {metroShore} from './metromap.js'
const {hypot,atan2,abs,ceil,min,max}=Math,{minX:X0,maxX:X1,minZ:Z0,maxZ:Z1}=bounds
export function paintMap(){
 const b=document.createElement('canvas');b.width=X1-X0;b.height=Z1-Z0
 const q=b.getContext('2d'),land=document.createElement('canvas');land.width=ceil(b.width/3);land.height=ceil(b.height/3)
 const ctx=land.getContext('2d'),im=ctx.createImageData(land.width,land.height)
 let i=0
 for(let y=0;y<land.height;y++)for(let x=0;x<land.width;x++){
  const a=X0+3*x,z=Z0+3*y,h=sampleLand(a,z)
  const c=h<-.5?(h<-2?0x16486a:0x267d8e):h<.06?0xc2b286:h>78?0xab9f87:h>57?0x8a8269:h>39?0x717653:h>22?0x50684b:h>12?0x537755:h>6?0x63865b:0x87a86c
  const town=a>-400&&z>980?metroShore(a,z):-1
  if(town>14){const v=town>22?((x*7+y*13)%5)*2:10;im.data[i++]=92+v;im.data[i++]=101+v;im.data[i++]=108+v;im.data[i++]=255;continue}
  const shade=h>0?min(1.28,max(.68,1+.075*(sampleLand(a+2,z+2)-h))):1
  im.data[i++]=(c>>16)*shade;im.data[i++]=(c>>8&255)*shade;im.data[i++]=(c&255)*shade;im.data[i++]=255
 }
 ctx.putImageData(im,0,0);q.drawImage(land,0,0,b.width,b.height)
 q.lineJoin=q.lineCap='round'
 for(const paved of [false,true]){
  q.beginPath()
  for(const {a,paved:sealed} of roadLines)if(sealed===paved){q.moveTo(a[0].x-X0,a[0].z-Z0);for(let j=1;j<a.length;j++)q.lineTo(a[j].x-X0,a[j].z-Z0)}
  q.strokeStyle=paved?'#243b42':'#805b43';q.lineWidth=paved?7:5;q.stroke()
  q.strokeStyle=paved?'#fff9e6':'#ecc083';q.lineWidth=paved?4.6:3.3;q.stroke()
 }
 return b
}
// Nearest road point, as {line,i,d}. y keeps decks and the streets below them apart.
export function nearRoad(x,z,y=null){
 let best=null
 for(const line of roadLines)for(let i=0;i<line.a.length;i++){
  const p=line.a[i],d=hypot(p.x-x,p.z-z);if(best&&d>=best.d||y!=null&&line.deck&&abs((p.y??0)-y)>4)continue
  best={line,i,d}
 }
 return best
}
const facing=(a,b)=>atan2(-(b.z-a.z),b.x-a.x)
// The middle of the lane on the left, where traffic drives in this country. On the
// highway the middle line is a concrete barrier.
function inLane(line,p,yaw){
 const half=p.half||line.half||0;if(half<5||line.metro&&!line.deck)return {x:p.x,z:p.z}
 const open=Math.min(1,Math.max(0,(half-8.4)/2.9)),off=line.highway||half>8?2.35+open:(half-.5)/2
 return {x:p.x-off*Math.sin(yaw),z:p.z-off*Math.cos(yaw)}
}
// A place to stand on the road, facing along it, closest to the given heading.
export function onRoad(x,z,y,yaw){
 const {line,i}=nearRoad(x,z,y),a=line.a,p=a[i],q=a[min(i+1,a.length-1)],r=a[max(0,i-1)];let turn=facing(r,q)
 if(yaw!=null&&Math.cos(turn-yaw)<0)turn+=Math.PI
 return {...inLane(line,p,turn),y:line.deck?p.y:null,yaw:turn}
}
// Somewhere to start from with room to build up speed before a stunt.
export function runUp(s,metres){
 const {line,i}=nearRoad(s.x,s.z,s.y),a=line.a,n=a.length,loop=hypot(a[0].x-a[n-1].x,a[0].z-a[n-1].z)<3
 const at=k=>a[loop?(k%(n-1)+(n-1))%(n-1):min(n-1,max(0,k))],way=Math.cos(facing(at(i-1),at(i+1))-s.yaw)>0?-1:1
 let d=0,k=i;while(d<metres&&(loop?abs(k-i)<n/2:k>0&&k<n-1)){const p=at(k),q=at(k+way);d+=hypot(p.x-q.x,p.z-q.z);k+=way}
 const p=at(k),q=at(k-way),yaw=facing(p,q);return {...inLane(line,p,yaw),y:line.deck?p.y:null,yaw,name:s.name}
}
