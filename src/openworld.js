// Rocks, timber and slush markers on the original valley trails.
import {batch,box,cyl,rock,group} from './art.js'
import {room,settle,height,solid,obstacles,obstaclePatches,trailBodies,PI,TAU,sin,cos,pick} from './land.js'
import {addGlowStake,buildGlowStakes} from './glowstakes.js'
// Deterministic and separate from the generator used by the rest of the world.
let seed=88123
const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const between=(a,b)=>a+(b-a)*rnd()
const bark=0x663428,sap=0xf6b06c,stone=[0x664741,0x956048,0xc38059,0x84645c,0x5c525a]
// Registered before the scene is batched, so the tyres hit the visible hull (same as the trail course).
function collider(o,type){
 o.updateWorldMatrix(true,false)
 const p=o.geometry.attributes.position.clone().applyMatrix4(o.matrixWorld)
 trailBodies.push({type,points:p.array})
}
function crag(x,z,s){
 const y=height(x,z),b=rock(batch,pick(stone),x,y-.05,z,between(.42,.88)*s,between(.19,.39)*s,between(.38,.75)*s)
 b.rotation.x*=.4;b.rotation.z*=.4
 collider(b,'rock')
}
function trunk(x,z,yaw,long,rad){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=yaw
 const dx=sin(yaw)*long*.5,dz=cos(yaw)*long*.5,rise=height(x+dx,z+dz)-height(x-dx,z-dz)
 const log=group(g,0,rad*.516,0);log.rotation.x=PI/2-Math.atan2(rise,long)
 const core=cyl(log,bark,0,0,0,rad,long,10,rad*.92);collider(core,'log')
 for(let j=0;j<7;j++){const t=j*TAU/7;box(log,j%2?0x8c4c30:0x512d28,rad*.939*cos(t),0,rad*.939*sin(t),rad*.16,long*between(.66,.98),rad*.19)}
 for(const s of [-1,1])for(let j=0;j<4;j++)cyl(log,[sap,0xb26b40,sap,0x8a4729][j],0,(long*.5+.003+j*.007)*s,0,(.86-.21*j)*rad,.016,10)
}
function stakes(x,z,yaw,rx,rz){
 for(let i=-3;i<=3;i++)for(const s of [-1,1]){
 const px=x+cos(yaw)*i*rx*.3-sin(yaw)*s*(rz+1.4),pz=z+sin(yaw)*i*rx*.3+cos(yaw)*s*(rz+1.4),y=height(px,pz)
 // The patch can reach across a side road. Leave its lanes open.
 if(room(px,pz)<.35)continue
 box(batch,bark,px,y+.55,pz,.13,1.1,.13);addGlowStake(px,y+1.15,pz)
 }
}
function boulder(x,z,s,color=0x8a7b72){
 [x,z]=settle(x,z,3.6*s,3.2*s)
 const y=height(x,z)
 rock(batch,color,x,y+.45*s,z,2*s,1.5*s,1.8*s)
 solid(x,y,z,1.7*s,1.4*s,1.5*s)
}
export function valleyObstacles(){
 for(const o of obstacles){
 const c=cos(o.yaw),s=sin(o.yaw)
 if(o.type==='rocks'){
 // A rock step: rows of low crags across the line, passable slowly.
 for(let a=-5;a<=5;a+=1.1)for(let n=0;n<3;n++){
 const side=between(-3.1,3.1)
 crag(o.x+c*a-s*side,o.z+s*a+c*side,between(.9,1.4))
 }
 for(let i=0;i<4;i++){const side=(i%2?1:-1)*between(5.3,7),a=between(-4,4);boulder(o.x+c*a-s*side,o.z+s*a+c*side,between(.8,1.5),pick([0x874838,0xb8613c,0xa75536,0xb27352]))}
 }else{
 for(let n=0;n<3;n++)trunk(o.x+c*(n-1)*3.2,o.z+s*(n-1)*3.2,o.yaw+PI/2+between(-.45,.45),between(3.5,5),between(.17,.24))
 }
 }
 for(const p of obstaclePatches)if(p.kind==='slush')stakes(p.x,p.z,p.yaw,p.rx,p.rz)
 buildGlowStakes()
}
