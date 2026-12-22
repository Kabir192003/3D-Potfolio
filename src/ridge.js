import * as T from 'three'
import {length,point,stages,sector,nearest,altitude} from './trail.js'
import {room,settle,V,PI,TAU,rand,sin,cos,pick,height,distance,solid,trailBodies,shore,abs} from './land.js'
import {scene,batch,box,cyl,mesh,rock,beam,group,ink,cream,red,teal,animations,label,glow,lamp,basic} from './art.js'
import {tree} from './nature.js'
const amber=0xffac20,bark=0x663428,sap=0xf6b06c,stone=[0x664741,0x956048,0xc38059,0x84645c,0x5c525a]
export const flags=[]
function collider(o,type){
 // Registered before the scene is batched, so the tyres hit the visible hull.
 o.updateWorldMatrix(true,false)
 const p=o.geometry.attributes.position.clone().applyMatrix4(o.matrixWorld)
 trailBodies.push({type,points:p.array})
}
function crag(m,side,scale=1){
 const {x,z}=point(m,side),y=height(x,z)
 const b=rock(batch,pick(stone),x,y-.053,z,rand(.42,.88)*scale,rand(.19,.39)*scale,rand(.38,.75)*scale)
 b.rotation.x*=.4;b.rotation.z*=.4
 collider(b,'rock')
}
function trunk(m,side,long,rad,angle=0,broken=false){
 const a=point(m,side),g=group(batch,a.x,height(a.x,a.z),a.z)
 g.rotation.y=a.yaw+angle
 const dx=sin(g.rotation.y)*long*.5,dz=cos(g.rotation.y)*long*.5
 const rise=height(a.x+dx,a.z+dz)-height(a.x-dx,a.z-dz)
 const log=group(g,0,rad*.516,0)
 log.rotation.x=PI/2-Math.atan2(rise,long)
 const core=cyl(log,bark,0,0,0,rad,long,10,rad*.92)
 collider(core,'log')
 for(let j=0;j<7;j++){
 const t=j*TAU/7
 box(log,j%2?0x8c4c30:0x512d28,rad*.939*cos(t),0,rad*.939*sin(t),rad*.16,long*rand(.66,.98),rad*.19)
 }
 for(const s of [-1,1]){
 for(let j=0;j<4;j++)cyl(log,[sap,0xb26b40,sap,0x8a4729][j],0,(long*.5+.003+j*.007)*s,0,(.86-.21*j)*rad,.016,10)
 if(broken)for(let i=0;i<5;i++){
 const a=i*TAU/5
 cyl(log,i%2?sap:bark,rad*.61*cos(a),s*long*.5,rad*.61*sin(a),.069,rand(.34,.75),4,.012)
 }
 }
 if(broken){
 beam(g,bark,V(0,rad*.62,.52),V(.42,rad*2.7,.93),rad*.25)
 beam(g,sap,V(.42,rad*2.7,.93),V(.44,rad*2.73,.95),rad*.19)
 }
 return g
}
function marker(gate){
 const {x,z,yaw,i}=gate,marks=[]
 const c=i===0?red:amber
 for(let s of [-1,1]){
 const p=point(i===0&&s===-1?3.72:gate.m,4.27*s),y=height(p.x,p.z)
 let g=group(batch,p.x,y,p.z);g.rotation.y=yaw
 cyl(g,bark,0,.98,0,.119,2.4,8)
 for(let j=0;j<3;j++)cyl(g,j===1?cream:ink,0,.26+j*.24,0,.157,.24,8)
 cyl(g,c,0,2.18,0,.143,.12,8)
 box(g,ink,0,1.77,0,.59,.65,.59)
 for(let n=0;n<4;n++){
 const a=n*PI/2
 label(g,String(i||'★').padStart(i?2:1,'0'),sin(a)*.302,1.77,cos(a)*.302,.52,.414,'#fff5ce',null,.94).rotation.y=a
 }
 let cap=box(scene,basic(0xffde68),p.x,y+1.333,p.z,.23,.23,.23)
 cap.rotation.z=PI*.25;marks.push(cap,glow(scene,p.x,y+1.35,p.z,1.38,0xffac23))
 let pennant=group(scene,p.x,y+2.01,p.z)
 const tri=new T.BufferGeometry()
 tri.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,-.52,0,1.1,-.28,0],3));tri.computeVertexNormals()
 mesh(pennant,tri,new T.MeshLambertMaterial({color:c,side:T.DoubleSide}))
 animations.push(t=>{pennant.rotation.y=yaw+.18+.24*sin(t*4.2+i);pennant.rotation.x=.25*sin(t*6+x)})
 solid(p.x,y,p.z,.275,2.24,.275)
 }
 flags.push(marks)
}
function trailhead(links){
 const x=108,z=192.3,y=height(x,z)
 const g=group(batch,x,y,z)
 for(let s of [-1,1]){
 box(g,bark,3.98*s,2.35,0,.26,5.75,.28)
 solid(x+3.98*s,y-.5,z,.31,5.8,.31)
 box(g,ink,3.98*s,.4,0,.38,1.24,.376)
 beam(g,bark,V(3.96*s,2.83,0),V(2.4*s,5.1,0),.115)
 lamp(x+s*4.69,z+.38,true)
 }
 const sign=group(g,0,1.65,0)
 box(sign,teal,0,2.59,0,8.48,1.83,.3)
 box(sign,amber,0,1.685,0,8.47,.1,.325)
 box(sign,ink,0,3.61,0,8.85,.22,.71)
 label(sign,'COPPER RIDGE',0,2.9,.162,7.44,1.03)
 label(sign,'4 × 4   /   803 M    •    17 SECTORS',0,2.04,.164,6.17,.54,'#ffb638')
 label(sign,'TRAILHEAD    ↑',0,2.68,-.162,6.81,1.05).rotation.y=PI
 solid(x,y+3.34,z,8.12,1.97,.4)
 links.push({i:19,p:V(x,y+4.3,z),r:4.22,h:1.55})
 for(let i=0;i<3;i++){
 const a=115.6+i*.84
 cyl(batch,ink,a,y+.24,z+1,.49,.48,16)
 cyl(batch,0x393136,a,y+.47,z+1,.5,.08,16)
 cyl(batch,bark,a,y+.523,z+1,.29,.028,16)
 }
 // Painted roadside wayfinders on both approaches from Copper Strand.
 for(let [a,b] of [[101,155],[104,176],[113,184]]){
 const h=height(a,b)
 box(batch,bark,a,h+.93,b,.17,2,.19)
 box(batch,amber,a,h+1.68,b,3.66,.86,.19)
 for(let side of [-1,1])label(batch,'4×4 TRAIL',a,h+1.68,b+.105*side,3.4,.72,'#242a2d').rotation.y=side<0?PI:0
 solid(a,h,b,.21,1.97,.23)
 }
 for(let a of [104,112])for(let b=169;b<190;b+=3.5){
 const h=height(a,b)
 cyl(batch,bark,a,h+.423,b,.164,1.12,7)
 cyl(batch,cream,a,h+.88,b,.169,.12,7)
 }
}
function cairn(x,z,y){
 for(let j=0;j<4;j++)rock(batch,pick(stone),x,y+.16+j*.252,z,.61-j*.115,.179,.46-j*.072)
}
function stump(x,z,y){
 let r=rand(.3,.57)
 cyl(batch,bark,x,y+.31,z,r,.96,8,.76*r);cyl(batch,sap,x,y+.799,z,r*.74,.024,8)
 cyl(batch,0xb26537,x,y+.82,z,r*.47,.019,8)
 for(let i=0;i<4;i++)beam(batch,bark,V(x,y+.51,z),V(x+r*1.5*cos(i*1.57),y,z+r*1.5*sin(i*1.57)),r*.25)
 solid(x,y,z,r*1.44,.76,r*1.44)
}
// Aggregate small loose stones into local low-poly meshes. This keeps the
// scattering dense without generating thousands of draw calls or colliders.
function gravel(){
 const chunks=new Map()
 const jewel=new T.IcosahedronGeometry(1,0).attributes.position
 const col=new T.Color()
 function chip(x,z,r){
 const k=Math.floor(x/16)*100+Math.floor(z/16)
 if(!chunks.has(k))chunks.set(k,{p:[],c:[]})
 const {p,c}=chunks.get(k),y=height(x,z)+.007
 const h=rand(.33,.75)*r,w=rand(.6,1.42)*r
 col.setHex(pick([0x79594b,0xffce88,0xad7550,0xa48a75,0x876b56,0xcc9468])).multiplyScalar(rand(.78,1.26))
 for(let i=0;i<jewel.count;i++){
 p.push(x+r*jewel.getX(i),y+h*jewel.getY(i),z+w*jewel.getZ(i));c.push(col.r,col.g,col.b)
 }
 }
 for(let i=0;i<2100;i++){
 const m=rand(0,length),s=sector(m),a=rand()<.48?1:-1
 const d=a*(rand()<.73?rand(1.63,4.38):rand(0,1.57)),p=point(m,d)
 const n=s.type==='gravel'||s.type==='rocks'?5:2
 for(let j=0;j<n;j++)chip(p.x+rand(-.54,.54),p.z+rand(-.54,.54),rand(.047,.14)*(abs(d)>2?1.38:.79))
 }
 for(let i=0;i<950;i++){
 const x=rand(-45,98),z=rand(-4,65),d=distance(x,z)
 if(d>4||shore(x,z)<.5)continue
 for(let j=0;j<4;j++)chip(x+rand(-.55,.55),z+rand(-.55,.55),rand(.041,.125)*(d<1.6?.66:1))
 }
 const material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
 for(const {p,c} of chunks.values()){
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals()
 const o=mesh(scene,geo,material);o.castShadow=false
 }
}
function trailDetails(){
 // Striped depth boards on both banks and small clumps of rushes.
 for(let centre of [299,718]){
 for(let sign of [-1,1]){
 const p=point(centre,sign*3.83)
 for(let j=0;j<12;j++)box(batch,j%2?cream:red,p.x,-1.16+j*.166,p.z,.183,.166,.183,p.yaw)
 for(let n=-10;n<=10;n+=2){
 const a=point(centre+n,sign*(4.8+.41*sin(n))),y=height(a.x,a.z)
 if(y>1.3||y< -1.65)continue
 for(let k=0;k<6;k++){
 const x=a.x+.37*cos(k*2),z=a.z+.34*sin(k*2),h=1.14+.24*sin(k+1)
 const b=V(x+.13*cos(k),y+h,z+.1*sin(k))
 beam(batch,0x899638,V(x,y-.07,z),b,.024)
 cyl(batch,0x874325,b.x,b.y,b.z,.071,.32,6)
 }
 }
 }
 }
 // A little family paddles just outside the tyre line.
 for(let j=0;j<4;j++){
 const duck=group(scene),small=j!==0,col=small?0xffbe29:cream
 const base=point(299-j*1.41,3.18)
 const breast=rock(duck,col,0,.181,0,.557,.339,.353)
 breast.rotation.set(0,0,0)
 rock(duck,small?col:0x125448,.331,.517,0,.265)
 box(duck,0xff842e,.586,.466,0,.22,.094,.206)
 for(let s of [-1,1]){
 box(duck,ink,.449,.544,.208*s,.06,.066,.056)
 const wing=rock(duck,small?0xfaa819:0x915442,-.068,.235,s*.249,.329,.186,.121)
 wing.rotation.set(0,0,-.116)
 }
 duck.scale.setScalar(small?.524:.84);duck.rotation.y=base.yaw
 animations.push(t=>{
 const off=.16*sin(t*1.5-j)
 duck.position.set(base.x+base.dx*off,-.551+.057*sin(t*2.47+j),base.z+base.dz*off)
 duck.rotation.z=.06*sin(2*t+j)
 })
 }
 // Cut wood at the sawmill with outer bark, pale ends and dark heartwood.
 for(let m of [254,477,674]){
 const p=point(m,-5.43),y=height(p.x,p.z)
 let stack=group(batch,p.x,y,p.z);stack.rotation.y=p.yaw+.24
 for(let row=0;row<3;row++)for(let n=0;n<4-row;n++){
 let l=3.12+.48*cos(row*9+n),z=(n-(3-row)/2)*.59
 let wood=group(stack,.105*sin(n*9),.214+.503*row,z)
 wood.rotation.z=PI/2
 cyl(wood,bark,0,0,0,.293,l,9)
 for(let s of [-1,1]){
 cyl(wood,sap,0,l*.5*s,0,.238,.024,10)
 cyl(wood,0xcd773b,0,(l*.5+.02)*s,0,.155,.024,10)
 cyl(wood,sap,0,(l*.5+.039)*s,0,.072,.024,9)
 }
 }
 solid(p.x,y,p.z,3.3,1.51,2.25,stack.rotation.y)
 }
 for(let m of [179,504,749]){
 const p=point(m,-4.88),y=height(p.x,p.z)
 cyl(batch,ink,p.x,y+2.42,p.z,.064,5.3,9)
 solid(p.x,y,p.z,.16,4.87,.16)
 const sock=group(scene,p.x,y+4.78,p.z)
 for(let j=0;j<6;j++){
 const ring=cyl(sock,j%2?cream:red,.179+j*.356,0,0,.431-j*.053,.363,12,.378-j*.053)
 ring.rotation.z=-PI/2
 }
 animations.push(t=>{sock.rotation.y=-.32+.34*sin(t*1.16+m);sock.rotation.z=-.134+.117*sin(2*t+m)+.038*sin(t*7)})
 }
}

function siltStakes(stage,end){
 // Light flexible markers on the bank, outside the suggested tyre line.
 for(let m=stage.m+5;m<end-4;m+=5.4){
 const p=point(m,3.8*stage.firmSide)
 const g=group(batch,p.x,height(p.x,p.z),p.z)
 g.rotation.y=p.yaw
 cyl(g,ink,0,.49,0,.087,1.08,7)
 cyl(g,cream,0,.76,0,.096,.135,7)
 cyl(g,0x138058,0,1.05,0,.127,.37,7)
 cyl(g,basic(0x71ffae),0,1.12,0,.132,.135,7)
 cyl(g,ink,0,1.27,0,.132,.063,7)
 }
}
export function ridge(links){
 trailhead(links)
 for(const gate of stages)marker(gate)
 for(let i=0;i<stages.length;i++){
 const {type,m}=stages[i],end=stages[i+1]?.m??length
 if(type==='slush')siltStakes(stages[i],end)
 if(type==='rocks'){
 for(let j=m+6;j<end-4;j+=rand(2,3.25)){
 const a=rand(-2.87,2.6)
 for(let n=0;n<3;n++)crag(j+n*.4,a+n*.55,rand(.82,1.31))
 }
 }
 if(type==='logs'){
 for(let n=0;n<4;n++)trunk(m+6+(end-m-10)*n/4,n%2?1.4:-1.4,rand(3.56,5.08),rand(.165,.228),rand(-.41,.4),true)
 }
 for(let j=m+7;j<end-4;j+=8.7){
 const p=point(j),b=point(j+6),turn=p.dx*b.dz-p.dz*b.dx
 const edge=point(j,4.22*(turn>0?-1:1)),y=height(edge.x,edge.z)
 if(room(edge.x,edge.z)<.5)continue
 const g=group(batch,edge.x,y,edge.z);g.rotation.y=p.yaw
 box(g,bark,0,.46,0,.144,1.23,.144)
 box(g,cream,0,.91,0,.168,.17,.168)
 if(abs(turn)>.2){
 box(g,ink,0,1.41,0,.135,.854,1.36)
 for(let a of [-1,1])for(let k of [-1,1])box(g,amber,a*.081,1.41+k*.157,0,.044,.135,.631).rotation.x=k*Math.sign(turn)*.597
 }else box(g,amber,0,1.05,0,.169,.125,.169)
 }
 }
 for(let j=9;j<length;j+=rand(2.1,4.2)){
 const side=rand()<.5?1:-1,p=point(j,rand(5.3,7.3)*side)
 let {x,z}=p,y=height(x,z),type=sector(j).type
 if(distance(x,z)<5.05||y<-.56||[254,477,674].some(m=>{const p=point(m,-5.43);return Math.hypot(p.x-x,p.z-z)<3.15})||abs(x-108)<7&&z<204)continue
 if(type==='rocks'||type==='gravel'&&rand()<.52){
 const r=rand(1,2.12)
 const hue=pick([0x874838,0xb8613c,0xa75536,0xb27352])
 ;[x,z]=settle(x,z,2.4*r,2.4*r,0,.1);y=height(x,z)
 for(let i=0;i<3;i++)rock(batch,i===2?0xd59361:hue,x+.12*i,y+r*(i*.55-.25),z,r*(1.16-i*.184),r*.652,r*(1.12-i*.161))
 solid(x,y-.39,z,1.52*r,1.56*r,1.52*r)
 }else if(type==='logs'||rand()<.23){
 if(rand()<.55){
 const log=trunk(j,side*5.87,2.61,.451,1.41,true),{x,z}=log.position
 // A valley exit runs past the end of the course.
 if(room(x,z)<1.5){log.removeFromParent();trailBodies.pop()}
 }
 else stump(x,z,y)
 }else if(rand()<.26)cairn(x,z,y)
 else {
 // Keep low foliage near the high banks so the driver sees the silt and stakes.
 const size=rand(.56,1.03),species=pick([0,0,0,1,3,5,7])
 const bank=type==='slush'||sector(j+5).type==='slush'||sector(j-5).type==='slush'
 tree(x,z,bank?size*.49:size,species)
 }
 }
 for(let j=0;j<720;j++){
 let x=rand(-17,254),z=rand(180,309),y=height(x,z)
 if(y<.3||distance(x,z)<7.73||shore(x,z)<1.9)continue
 if(rand()<.41){let r=rand(.76,2.55);rock(batch,pick(stone),x,y,z,r,r*1.28,r);solid(x,y,z,r*1.45,r,r*1.45)}
 else tree(x,z,rand(.68,1.55),pick([0,0,0,0,0,1,3,5,6]))
 }
 gravel()
 trailDetails()
}
