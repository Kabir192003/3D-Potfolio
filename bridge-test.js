// Drive both bridges to the drag strip from end to end, both ways, slowly and flat out: no hop, no bump, no wall.
import assert from 'node:assert/strict'
global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(t,k)=>/Gradient/.test(k)?()=>({addColorStop(){}}):/ImageData/.test(k)?(a,b,c,d)=>({data:new Uint8ClampedArray((c||a)*(d||b)*4)}):k==='measureText'?()=>({width:10}):()=>{},set:()=>true})})}
const {buildWorld}=await import('./src/world.js'),{Motor,ready,dt}=await import('./src/motor.js');buildWorld();await ready
const m=new Motor('gls')
for(const [n,x0,x1,z] of [['harbour',880,1556,1434.5],['harbour back',1540,880,1429.5],['coast',1342,1556,-577.5],['coast back',1548,1340,-582.5]])for(const lim of [12,45]){
 const s=Math.sign(x1-x0);m.reset(0,{x:x0,z,yaw:s>0?0:Math.PI});for(let i=0;i<60;i++)m.step()
 let up=0,air=0,t=0,off=0,last=0,jolt=0,min=99
 for(;t<90;t+=dt){const p=m.body.translation(),v=m.body.linvel();if((p.x-x1)*s>0)break;m.step({gas:m.speed<lim?1:0,turn:Math.max(-.3,Math.min(.3,(z-p.z)*.05*s-v.z*.09*s))*-1});m.grid?.sync?.(p.x,p.z);const w=m.body.linvel();if(t>1.5){jolt=Math.max(jolt,Math.abs(w.y-last));min=Math.min(min,m.speed);if(!m.ground)air++}last=w.y;off=Math.max(off,Math.abs(p.z-z))}
 assert(t<90&&off<1&&jolt<.15&&!air&&min>8,[n,lim,t<90,off,jolt,air,min].join(' '))
}
console.log('bridges passed');process.exit(0)
