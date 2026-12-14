// Scenery for the open world, built to match the main island: dense leafy woods mixed with pines, bushes,
// flower meadows, boulders, sheep, market stalls, lamps, fences, cairns and log piles along the trails,
// wind turbines, farms, camps, huts, standing stones and lookouts. Trails carry natural obstacles like the
// Copper Ridge course: rock steps, fallen timber and slush pools marked with green stakes.
import * as T from 'three'
import {scene,batch,box,cyl,rock,group,label,basic,cream,wood,red,teal,ink,lamp,crate} from './art.js'
import {height,solid,distance,clear,shore,green,places,obstacles,obstaclePatches,openWorld as trailNet,trailBodies,hypot,PI,TAU,sin,cos,pick} from './land.js'
import {lands,landEdge,patchWeight} from './open.js'
import {tree,setCrownDensity} from './nature.js'
import {turbine} from './exhibits.js'
import {addGlowStake,buildGlowStakes} from './glowstakes.js'
// Deterministic and separate from the generator used by the rest of the world.
let seed=88123
const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const between=(a,b)=>a+(b-a)*rnd()
const noise=(x,z)=>sin(x*.045+z*.03)*.5+sin(z*.081-x*.052+2)*.5
const LEAFY=[1,2,3,4,5,6,7,1,2,6,7]
const navy=0x243244,bark=0x663428,sap=0xf6b06c,stone=[0x664741,0x956048,0xc38059,0x84645c,0x5c525a]
const dry=(x,z)=>height(x,z)>.9&&shore(x,z)>4
// Nothing else may be placed within a few metres of something already standing there.
const taken=new Set(),cell=(x,z)=>Math.floor(x/3)*10000+Math.floor(z/3)
function free(x,z,r=1){
 for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++)if(taken.has(cell(x+a*3,z+b*3)))return false
 return true
}
const claim=(x,z,r=0)=>{for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++)taken.add(cell(x+a*3,z+b*3))}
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
 box(batch,bark,px,y+.55,pz,.13,1.1,.13);addGlowStake(px,y+1.15,pz)
 }
}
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
// Flowers are instanced: one draw call for every head and one for every stem, so the meadows can be
// planted as thickly as the island's own.
const bloom=[]
const BLOOM=[cream,0xffdf32,0xfb7b60,0xb78bff,0xff9ec4]
function flowers(x,z){
 const y=height(x,z),c=BLOOM[Math.floor(rnd()*5)]
 for(let i=0;i<3;i++)bloom.push([x+(rnd()-.5)*.9,y,z+(rnd()-.5)*.9,.4+rnd()*.4,c])
}
function buildFlowers(){
 const N=bloom.length;if(!N)return
 const heads=new T.InstancedMesh(new T.CylinderGeometry(.11,.058,.12,5),new T.MeshLambertMaterial(),N)
 const stems=new T.InstancedMesh(new T.CylinderGeometry(.02,.02,1,3),new T.MeshLambertMaterial({color:0x618425}),N)
 const o=new T.Object3D(),col=new T.Color()
 bloom.forEach(([x,y,z,h,c],i)=>{
 o.position.set(x,y+h,z);o.scale.set(1,1,1);o.updateMatrix();heads.setMatrixAt(i,o.matrix);heads.setColorAt(i,col.set(c))
 o.position.set(x,y+h*.5,z);o.scale.set(1,h,1);o.updateMatrix();stems.setMatrixAt(i,o.matrix)
 })
 for(const m of [heads,stems]){m.frustumCulled=false;m.castShadow=false;scene.add(m)}
}
function pebbles(x,z,n){
 const y=height(x,z)
 for(let i=0;i<n;i++)rock(batch,pick([0x826b63,0x9a8f86,0xb3a595,0x6b5e57]),x+(rnd()-.5)*2.4,y+.08,z+(rnd()-.5)*2.4,.12+rnd()*.2,.09+rnd()*.12,.12+rnd()*.2)
}
function reeds(x,z){
 const y=height(x,z)
 for(let i=0;i<5;i++){const h=.9+rnd()*.7;cyl(batch,[0x6b7a2c,0x8a8a3c,0x5a6a28][i%3],x+(rnd()-.5)*.9,y+h*.5,z+(rnd()-.5)*.9,.03,h,3)}
}
// Patch cores are never bare: stones and pebbles on rocky ground, reeds in the mud, scrub on heath.
function patchDetail(kind,x,z,r){
 if(kind==='rocks'){if(r<.06)boulder(x,z,.6+rnd()*.6);else if(r<.85)pebbles(x,z,5)}
 else if(kind==='gravel'||kind==='clay'||kind==='sand'){if(r<.75)pebbles(x,z,3)}
 else if(kind==='mud'||kind==='slush'){if(r<.4)reeds(x,z);else if(r<.46)log(x,z,.7)}
 else if(kind==='scrub'&&r<.6)bush(x,z,.9)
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
 box(g,wood,j*1.35,.45,0,.144,.99,.144);box(g,0xeea65f,j*1.35,.948,0,.163,.084,.173)
 if(j)for(const h of [.35,.737])box(g,0xd58445,(j-.5)*1.35,h,0,1.36,.129,.072)
 }
 solid(x+cos(yaw)*n*.675,y,z-sin(yaw)*n*.675,n*1.35,.8,.2,yaw)
}
function cairn(x,z){
 const y=height(x,z)
 for(let i=0;i<5;i++)rock(batch,i===4?0xffac38:pick([0x856151,0x76575b,0x624e5a,0x8e8179]),x+.09*sin(i*3),y+.21+i*.442,z,.99-.162*i,.344,.759-i*.097)
 solid(x,y,z,1.05,1.42,.97)
}
function logPile(x,z){
 const y=height(x,z)
 for(let i=0;i<3;i++){
 const h=i===2?.948:.327,b=i===2?0:i?.36:-.36
 cyl(batch,wood,x,h+y,z+b,.341,2.489,9).rotation.z=PI/2
 for(const s of [-1,1])cyl(batch,0xffbc75,x+1.249*s,h+y,z+b,.267,.043,9).rotation.z=PI/2
 }
 solid(x,y,z,2.53,1.13,1.317)
}
function trailSign(x,z,yaw,a,b){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=yaw
 box(g,wood,0,.93,0,.185,2.13,.185)
 for(let i=0;i<2;i++)box(g,i?teal:0xf9aa26,0,1.173+i*.656,0,2.343,.588,.228)
 label(g,a,0,1.829,.127,2.023,.383);label(g,b,0,1.169,.127,2.104,.373,'#392529')
 solid(x,y,z,.235,2.13,.235)
}
function sheep(x,z){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=rnd()*TAU
 for(const s of [-1,1])for(const q of [-1,1])cyl(g,navy,s*.337,.149,q*.21,.086,.649,6)
 rock(g,cream,0,.711,0,.771,.49,.539)
 for(const s of [-1,1]){rock(g,0xfff9df,s*.268,.914,.058,.396,.351,.354);rock(g,navy,.633,.857,s*.276,.159,.079,.089)}
 rock(g,navy,.679,.716,0,.275,.293,.311)
 solid(x,y,z,.96,.966,.79,0)
}
function stall(x,z,yaw){
 const y=height(x,z),t=group(batch,x,y,z);t.rotation.y=yaw
 box(t,teal,0,.498,0,3.07,1.03,1.42);box(t,wood,0,1.043,0,3.293,.162,1.701)
 for(const s of [-1,1]){box(t,wood,1.445*s,1.48,-.48,.117,2.963,.132);cyl(t,ink,s*1.22,.362,.779,.381,.123).rotation.x=PI/2}
 for(let i=-4;i<=4;i++){
 const col=i%2?cream:red
 box(t,col,i*.411,2.835,0,.414,.123,2.168).rotation.x=.204;box(t,col,i*.411,2.471,1.021,.413,.321,.09)
 }
 for(let j=-1;j<=1;j++)for(let i=0;i<6;i++)rock(t,[0xffac38,0xde4439,0xa7c837][j+1],j*.907+(i%2-.5)*.352,1.2,(Math.floor(i/2)-1)*.3,.166)
 solid(x,y,z,3.13,2.41,1.58,yaw)
 crate(x+2.7*cos(yaw),z-2.7*sin(yaw),2)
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
 for(let i=0;i<3;i++){const a=i*2.1+yaw;log(fx+cos(a)*1.9,fz+sin(a)*1.9,.5)}
}
function stones(x,z){
 const y=height(x,z)
 for(let i=0;i<9;i++){
 const a=i*PI*2/9,sx=x+cos(a)*4.2,sz=z+sin(a)*4.2,h=2.2+rnd()*1.2
 rock(batch,0x8f8a86,sx,height(sx,sz)+h*.5,sz,.9,h,.7);solid(sx,height(sx,sz),sz,.9,h,.8,0)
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
}
function farm(x,z,yaw){
 const y=height(x,z),g=group(batch,x,y,z);g.rotation.y=yaw
 box(g,0xb5452f,0,2,0,7,4,5);box(g,0x8a2e22,0,4.4,0,7.6,.3,5.4)
 for(const s of [-1,1])box(g,0xa23a2a,0,4.7,s*1.4,7.4,.3,3).rotation.x=-s*.6
 box(g,0xf3e2c0,0,1.4,2.52,2.6,2.8,.1);box(g,0xf3e2c0,0,1.4,2.55,.1,2.8,.1)
 cyl(g,0xd9d2c4,5,2.6,-1,1.2,5.2,12);cyl(g,0x8a8078,5,5.4,-1,1.3,.8,12,0)
 solid(x,y,z,7,4.4,5,yaw)
 for(let i=0;i<6;i++){const a=yaw+.8+i*.55;haybale(x+cos(a)*8.5,z-sin(a)*8.5)}
 fenceRun(x-6*cos(yaw)-8*sin(yaw),z+6*sin(yaw)-8*cos(yaw),yaw,12)
 fenceRun(x-6*cos(yaw)+9*sin(yaw),z+6*sin(yaw)+9*cos(yaw),yaw,12)
 for(let i=0;i<4;i++)sheep(x+cos(yaw+2)*(9+i)+between(-2,2),z-sin(yaw+2)*(9+i)+between(-2,2))
}
const BUILD={hut,camp,stones,lookout,picnic,farm}
// Same signboard as the island's stops: a post, a teal board with the name, and lamps either side.
function sign(name,hx,hz,face){
 const [sx,sz]=clear(hx+cos(face)*5,hz-sin(face)*5,3.8),y=height(sx,sz),g=group(batch,sx,y,sz);g.rotation.y=face+PI/2
 box(g,wood,0,1,0,.16,2,.19);box(g,teal,0,1.87,0,4.56,.956,.194)
 label(g,name,0,1.87,.107,4.356,.836)
 solid(sx,y,sz,.22,2.32,.22)
 lamp(sx+cos(face+PI/2)*2.83,sz-sin(face+PI/2)*2.83);lamp(sx-cos(face+PI/2)*2.83,sz+sin(face+PI/2)*2.83)
}
const nearPlace=(x,z)=>places.some(p=>hypot(p.x-x,p.z-z)<8)
export function openWorld(){
 const used=[]
 // ---- named places ----
 for(const p of places){
 let best=null
 for(let k=0;k<16&&!best;k++){
 const a=k*PI/8,x=p.x+cos(a)*(11+(k>>3)*3),z=p.z-sin(a)*(11+(k>>3)*3)
 if(dry(x,z)&&distance(x,z)>7&&!used.some(u=>hypot(u[0]-x,u[1]-z)<12))best={x,z,a}
 }
 if(!best)continue
 used.push([best.x,best.z]);claim(best.x,best.z,3)
 BUILD[p.type]?.(best.x,best.z,best.a+PI)
 sign(p.name,p.x,p.z,best.a+PI)
 if(p.type!=='hut'&&rnd()<.6){const [sx,sz]=clear(best.x+cos(best.a)*9,best.z-sin(best.a)*9,4.6);if(dry(sx,sz))stall(sx,sz,best.a)}
 }
 // ---- natural obstacles on the trails ----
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
 claim(o.x,o.z,2)
 }
 for(const p of obstaclePatches)if(p.kind==='slush')stakes(p.x,p.z,p.yaw,p.rx,p.rz)
 // ---- along every trail: lamps, fences, cairns, log piles, picnic tables and direction posts ----
 let posts=0
 for(const t of trailNet.trails){
 const curve=new T.CatmullRomCurve3(t.points.map(([x,z])=>new T.Vector3(x,0,z))),len=curve.getLength(),n=Math.max(2,Math.floor(len/36))
 for(let k=1;k<n;k++){
 const u=k/n,p=curve.getPoint(u),q=curve.getPoint(Math.min(1,u+.01)),dx=q.x-p.x,dz=q.z-p.z,l=hypot(dx,dz)||1
 const side=k%2?1:-1,off=between(4.9,6.2)
 const x=p.x-dz/l*off*side,z=p.z+dx/l*off*side
 if(!dry(x,z)||!free(x,z,0)||nearPlace(x,z))continue
 const r=rnd(),yaw=Math.atan2(-dz,dx)
 if(r<.28){lamp(x,z,rnd()<.4);claim(x,z,0)}
 else if(r<.5){fenceRun(x-cos(yaw)*4,z+sin(yaw)*4,yaw,6);claim(x,z,1)}
 else if(r<.66){cairn(x,z);claim(x,z,0)}
 else if(r<.8){logPile(x,z);claim(x,z,0)}
 else if(r<.9){picnic(x,z,yaw);claim(x,z,1)}
 else if(posts++%3===0){trailSign(x,z,yaw+PI/2,'TRAIL','TO '+pick(places).name.toUpperCase().slice(0,14));claim(x,z,0)}
 }
 }
 // ---- the land itself ----
 for(const l of lands){
 const east=l.id==='east'
 // Leafy trees (the island's round, coloured canopies) with a good share of pines (the Christmas-tree shape),
 // grown in woods. About 10 trees per 1000 m2, matching the island's densest meadows.
 for(let x=l.cx-l.rx;x<l.cx+l.rx;x+=3.7)for(let z=l.cz-l.rz;z<l.cz+l.rz;z+=3.7){
 const px=x+rnd()*3.7,pz=z+rnd()*3.7
 if(landEdge(px,pz)<3||height(px,pz)<.3||shore(px,pz)<3||distance(px,pz)<4.6||!free(px,pz,0))continue
 const [cx,cz]=clear(px,pz,4.6)
 if(!free(cx,cz,0)||height(cx,cz)<.3)continue
 const wd=Math.max(0,noise(cx*.6,cz*.6)),chance=.26+.5*wd,r=rnd()
 const {w,kind}=patchWeight(cx,cz)
 if(w>.55){patchDetail(kind,cx,cz,r);continue}
 if(r<chance){
 claim(cx,cz,0)
 if(rnd()<(east?.6:.36))tree(cx,cz,.85+rnd()*.75,0)
 else{setCrownDensity(.38);tree(cx,cz,.8+rnd()*.7,LEAFY[Math.floor(rnd()*LEAFY.length)]);setCrownDensity(1)}
 }else if(r<chance+.2)bush(cx,cz,.8+rnd()*.6)
 else if(r<chance+.24){claim(cx,cz,0);boulder(cx,cz,.7+rnd()*1.2,pick([0x826b63,0x615262,0x8d716a]))}
 else if(r<chance+.265)log(cx,cz,.8+rnd()*.5)
 else if(r<chance+.285)stump(cx,cz,.8+rnd()*.5)
 }
 // Meadow flowers wherever the grass grows, as thick as the island's first meadow.
 for(let i=0;i<16000;i++){
 const x=l.cx+(rnd()*2-1)*l.rx,z=l.cz+(rnd()*2-1)*l.rz
 if(landEdge(x,z)<6||green(x,z)<.45||distance(x,z)<4||height(x,z)<.3)continue
 flowers(x,z)
 }
 // Sheep on the open meadows and wind turbines on the high ground, as on the island.
 for(let f=0;f<9;f++){
 const x=l.cx+(rnd()*2-1)*l.rx*.8,z=l.cz+(rnd()*2-1)*l.rz*.8
 if(landEdge(x,z)<12||green(x,z)<.7||distance(x,z)<9||height(x,z)<.3)continue
 for(let i=0;i<3+Math.floor(rnd()*3);i++)sheep(x+i*1.9+between(-.6,.6),z+between(-2,2))
 }
 for(let f=0;f<(east?3:1);f++){
 const x=l.cx+(rnd()*2-1)*l.rx*.7,z=l.cz+(rnd()*2-1)*l.rz*.7
 if(landEdge(x,z)>16&&dry(x,z)&&distance(x,z)>10)turbine(x,z,.85+rnd()*.2)
 }
 }
 buildFlowers();buildGlowStakes()
}
