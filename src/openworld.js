// Scenery for the open world: leafy forest and pines, meadows, bushes, boulders, logs, farms, camps, huts,
// standing stones and lookouts. Everything is placed to match the island and kept clear of the trails.
import {batch,box,cyl,rock,group,label,basic,cream,wood,red,teal,ink} from './art.js'
import {height,solid,distance,clear,shore,green,places,hypot,PI,sin,cos} from './land.js'
import {lands,landEdge,patchWeight} from './open.js'
import {tree,setCrownDensity} from './nature.js'
// Deterministic and separate from the generator used by the rest of the world.
let seed=88123
const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const noise=(x,z)=>sin(x*.045+z*.03)*.5+sin(z*.081-x*.052+2)*.5
const LEAFY=[1,2,3,4,5,6,7,1,2,6]
const dry=(x,z)=>height(x,z)>.9&&shore(x,z)>4
function boulder(x,z,s,color=0x8a7b72){
 const y=height(x,z)
 rock(batch,color,x,y+.45*s,z,2*s,1.5*s,1.8*s)
 solid(x,y,z,1.7*s,1.4*s,1.5*s)
}
function log(x,z,s){
 const y=height(x,z),a=rnd()*PI,g=group(batch,x,y+.4*s,z);g.rotation.y=a
 cyl(g,0x7a4a2e,0,0,0,.36*s,3.6*s,8).rotation.z=PI/2
 cyl(g,0xd9a46a,1.8*s,0,0,.31*s,.04,8).rotation.z=PI/2
 solid(x,y,z,3.6*s,.8*s,.8*s,a)
}
function stump(x,z,s){
 const y=height(x,z)
 cyl(batch,0x7a4a2e,x,y+.3*s,z,.4*s,.6*s,8);cyl(batch,0xd9a46a,x,y+.61*s,z,.34*s,.03,8)
}
function bush(x,z,s=1){
 const y=height(x,z)
 for(let k=0;k<4;k++)rock(batch,[0x4e8b34,0x6b9b2c,0x3f7a3a,0x83a427][k%4],x+(rnd()-.5)*1.1*s,y+.3*s,z+(rnd()-.5)*1.1*s,(.55+rnd()*.35)*s,(.45+rnd()*.3)*s,(.55+rnd()*.35)*s)
 if(rnd()<.45)for(let k=0;k<5;k++)rock(batch,[0xff6a8a,0xffd23c,0xfff1f1][k%3],x+(rnd()-.5)*1.3*s,y+.62*s,z+(rnd()-.5)*1.3*s,.09*s)
}
function flowers(x,z){
 const y=height(x,z),c=[cream,0xffdf32,0xfb7b60,0xb78bff,0xff9ec4][Math.floor(rnd()*5)]
 for(let i=0;i<4;i++){
 const a=x+(rnd()-.5)*.8,b=z+(rnd()-.5)*.8,h=.4+rnd()*.4
 cyl(batch,0x618425,a,y+h*.5,b,.019,h,4)
 cyl(batch,c,a,y+h,b,.057,.105,6,.108)
 }
}
function haybale(x,z){
 const y=height(x,z),g=group(batch,x,y+.55,z);g.rotation.y=rnd()*PI
 cyl(g,0xe6c565,0,0,0,.6,1.2,10).rotation.z=PI/2
 cyl(g,0xc79a3a,.61,0,0,.5,.02,10).rotation.z=PI/2
 solid(x,y,z,1.3,1.1,1.3,0)
}
function fenceRun(x,z,yaw,n){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=yaw
 for(let j=0;j<=n;j++){
 box(g,wood,j*1.35,.45,0,.144,.99,.144)
 if(j)for(const h of [.35,.737])box(g,0xd58445,(j-.5)*1.35,h,0,1.36,.129,.072)
 }
 solid(x+cos(yaw)*n*.675,y,z-sin(yaw)*n*.675,n*1.35,.8,.2,yaw)
}
// ---- place decor ------------------------------------------------------------------------
function hut(x,z,yaw){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=yaw
 box(g,0xe7c99a,0,1.3,0,5,2.6,4);box(g,0x8a5a36,0,.1,0,5.3,.2,4.3)
 for(const s of [-1,1])box(g,0xb5452f,0,3.0,s*1.25,5.6,.28,2.5).rotation.x=-s*.55
 box(g,0x5a3524,1.2,1,2.02,1,2,.1);box(g,basic(0xffd27a),-1.2,1.5,2.02,1,.9,.06)
 box(g,0x8a8078,-1.8,3.6,-.7,.7,1.6,.7)
 solid(x,y,z,5,3,4,yaw)
}
function tent(x,z,yaw,c){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=yaw
 cyl(g,c,0,1.05,0,1.7,2.1,4,0).rotation.y=PI/4
 box(g,0x5a3524,1.2,.7,0,.06,1.3,.9,0)
 solid(x,y,z,2.6,1.8,2.6,yaw)
}
function camp(x,z,yaw){
 tent(x,z,yaw,0xe9d8a6);tent(x+2.6*cos(yaw+1.2),z-2.6*sin(yaw+1.2),yaw+.6,0xd9705a)
 const fx=x-3*cos(yaw+.4),fz=z+3*sin(yaw+.4),y=height(fx,fz)
 for(let i=0;i<7;i++)rock(batch,0x7a726c,fx+cos(i*.9)*.75,y+.15,fz+sin(i*.9)*.75,.3,.22,.3)
 box(batch,basic(0xff8a2a),fx,y+.28,fz,.5,.5,.5,rnd())
 for(let i=0;i<3;i++){const a=i*2.1+yaw,lx=fx+cos(a)*1.9,lz=fz+sin(a)*1.9;log(lx,lz,.5)}
}
function stones(x,z){
 const y=height(x,z)
 for(let i=0;i<9;i++){
 const a=i*PI*2/9,sx=x+cos(a)*4.2,sz=z+sin(a)*4.2,h=2.2+rnd()*1.2
 rock(batch,0x8f8a86,sx,height(sx,sz)+h*.5,sz,.9,h,.7)
 solid(sx,height(sx,sz),sz,.9,h,.8,0)
 }
 rock(batch,0x9a948e,x,y+.4,z,1.8,.8,1.4)
}
function lookout(x,z,yaw){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=yaw
 for(const a of [-1,1])for(const b of [-1,1])box(g,wood,a*1.4,2.2,b*1.4,.24,4.4,.24)
 box(g,0xc89860,0,4.4,0,3.6,.22,3.6)
 for(const a of [-1,1]){box(g,wood,a*1.7,5,0,.12,1,3.6);box(g,wood,0,5,a*1.7,3.6,1,.12)}
 box(g,0xb5452f,0,6.2,0,4.2,.2,4.2)
 for(let i=0;i<8;i++)box(g,wood,2.1+i*.1,.3+i*.55,.7,.12,.12,1.4)
 solid(x,y,z,3.4,4.4,3.4,yaw)
}
function picnic(x,z,yaw){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=yaw
 box(g,0xc89860,0,.9,0,2.2,.12,1);for(const s of [-1,1]){box(g,0xb08040,0,.5,s*.9,2.2,.12,.4);box(g,wood,s*.8,.45,0,.12,.9,.9)}
 solid(x,y,z,2.4,1,2.2,yaw)
 box(batch,0xff5a4a,x+1.3*cos(yaw),y+.97,z-1.3*sin(yaw),.5,.05,.5,.3)
}
function farm(x,z,yaw){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=yaw
 box(g,0xb5452f,0,2,0,7,4,5);box(g,0x8a2e22,0,4.4,0,7.6,.3,5.4)
 for(const s of [-1,1])box(g,0xa23a2a,0,4.7,s*1.4,7.4,.3,3).rotation.x=-s*.6
 box(g,0xf3e2c0,0,1.4,2.52,2.6,2.8,.1);box(g,0xf3e2c0,0,1.4,2.55,.1,2.8,.1)
 cyl(g,0xd9d2c4,5,2.6,-1,1.2,5.2,12);cyl(g,0x8a8078,5,5.4,-1,1.3,.8,12,0)
 solid(x,y,z,7,4.4,5,yaw)
 for(let i=0;i<6;i++){const a=yaw+.8+i*.55,hx=x+cos(a)*8.5,hz=z-sin(a)*8.5;haybale(hx,hz)}
 fenceRun(x-6*cos(yaw)-8*sin(yaw),z+6*sin(yaw)-8*cos(yaw),yaw,12)
}
const BUILD={hut,camp,stones,lookout,picnic,farm}
function sign(name,hx,hz,face){
 const [sx,sz]=clear(hx+cos(face)*5,hz-sin(face)*5,3.8),y=height(sx,sz),g=group(batch,sx,y,sz);g.rotation.y=face+PI/2
 box(g,wood,0,1.1,0,.16,2.2,.19);box(g,teal,0,1.9,0,3.8,.84,.18)
 label(g,name,0,1.9,.1,3.6,.7)
 solid(sx,y,sz,.22,2.3,.22)
}
export function openWorld(){
 // Place decor first so forests grow around it rather than through it.
 const used=[]
 for(const p of places){
 let best=null
 for(let k=0;k<16&&!best;k++){
 const a=k*PI/8,x=p.x+cos(a)*(11+(k>>3)*3),z=p.z-sin(a)*(11+(k>>3)*3)
 if(dry(x,z)&&distance(x,z)>7&&!used.some(u=>hypot(u[0]-x,u[1]-z)<12))best={x,z,a}
 }
 if(!best)continue
 used.push([best.x,best.z])
 const yaw=best.a+PI
 BUILD[p.type]?.(best.x,best.z,yaw)
 sign(p.name,p.x,p.z,best.a+PI)
 }
 for(const l of lands){
 // Leafy trees (the island's round, coloured canopies) with a good share of pines, clustered into woods.
 for(let x=l.cx-l.rx;x<l.cx+l.rx;x+=5.5)for(let z=l.cz-l.rz;z<l.cz+l.rz;z+=5.5){
 let px=x+rnd()*5.5,pz=z+rnd()*5.5
 const e=landEdge(px,pz)
 if(e<6||!dry(px,pz))continue
 if(distance(px,pz)<5.2||used.some(u=>hypot(u[0]-px,u[1]-pz)<9))continue
 ;[px,pz]=clear(px,pz,5)
 const wd=Math.max(0,noise(px*.7,pz*.7)),forest=.1+.62*wd,r=rnd()
 const {w,kind}=patchWeight(px,pz)
 if(w>.3){
 if(kind==='rocks'&&r<.12)boulder(px,pz,.7+rnd()*.7)
 else if(kind==='mud'&&r<.1)log(px,pz,.8+rnd()*.5)
 else if(kind==='scrub'&&r<.25)bush(px,pz,.9)
 continue
 }
 if(r<forest*.62){
 // About a third of the woods are pines (the Christmas-tree shape), the rest are leafy trees.
 if(rnd()<(l.id==='east'?.55:.32))tree(px,pz,.85+rnd()*.7,0)
 else{setCrownDensity(.5);tree(px,pz,.8+rnd()*.6,LEAFY[Math.floor(rnd()*LEAFY.length)]);setCrownDensity(1)}
 }else if(r<forest*.62+.13)bush(px,pz,.8+rnd()*.6)
 else if(r<forest*.62+.16)boulder(px,pz,.7+rnd()*1.2)
 else if(r<forest*.62+.18)log(px,pz,.8+rnd()*.5)
 else if(r<forest*.62+.2)stump(px,pz,.8+rnd()*.5)
 }
 // Meadow flowers wherever the grass grows.
 for(let i=0;i<500;i++){
 const x=l.cx+(rnd()*2-1)*l.rx,z=l.cz+(rnd()*2-1)*l.rz
 if(landEdge(x,z)<8||green(x,z)<.5||distance(x,z)<4.5||!dry(x,z))continue
 flowers(x,z)
 }
 }
}
