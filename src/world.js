import {ridge} from './ridge.js'
import {exhibits} from './exhibits.js'
import * as T from 'three'
import {surveyValley,scenerySeed,V,PI,TAU,clamp,rand,cos,sin,pick,abs,max,min,height,solid,stops,track,mountain,shore,WATER,bridges,distance,settle,roomFor} from './land.js'
import {scene,batch,box,cyl,mesh,rock,beam,group,wood,ink,cream,red,teal,animations,mat,blob,sign,label,glow,lamp,windows,crate,basic,bake} from './art.js'
import {ground,flora,leaves,blossomWind,detailed} from './nature.js'
import {country} from './backcountry.js'
import {finish} from './materials.js'
import {valleyObstacles} from './openworld.js'
export const gates=[],links=[]
function fence(x,z,n){
 [x,z]=settle(x+n*.675,z,n*1.35,.2);x-=n*.675
 for(let j=0;j<=n;j++){
 let a=x+j*1.35
 box(batch,wood,a,.45,z,.144,.99,.144);box(batch,0xeea65f,a,.948,z,.163,.084,.173)
 if(j)for(let y of [.35,.737])box(batch,0xd58445,a-.68,y,z,1.36,.129,.072)
 }
 solid(x+n*.675,0,z,n*1.35,.8,.143)
}
function board(x,z,rows){
 [x,z]=settle(x,z,4.1,.4)
 box(batch,wood,x,1.54,z,.164,3.102,.196)
 rows.forEach(([txt,i,c],j)=>{
 let y=2.57-j*.764,r=j%2?.054:-.048
 let g=group(batch,x,y,z+.13);g.rotation.set(0,-.18,r)
 box(g,c,0,0,0,3.52,.724,.168);let d=i===2?-1:1
 box(g,c,d*1.754,0,0,.512,.512,.157).rotation.z=PI/4
 for(let a of [-1,1])box(g,cream,1.55*a,0,.09,.062,.062,.022)
 label(g,txt,0,0,.094,2.95,.602)
 links.push({i,p:V(x,y,z+.24),r:1.75,h:.36})
 })
 solid(x,0,z,.215,2.83,.215)
}
function cabin(x,z,i=-1,s=1){
 [x,z]=settle(x,z,6*s,5.2*s)
 let g=group(batch,x,height(x,z),z),c=i===7?0x3c4773:i===4?0xdd4f28:teal
 g.scale.setScalar(s)
 box(g,cream,0,1.46,0,5.3,2.92,3.63)
 for(let a of [-1,1]){
 let pane=box(g,basic(0x23505a),a*1.594,1.484,1.838,1.272,1.51,.112);windows.push(pane)
 for(let j=-1;j<2;j++)box(g,cream,a*1.594+.64*j,1.484,1.93,.074,1.52,.078)
 box(g,cream,a*1.594,1.585,1.93,1.32,.08,.08)
 box(g,c,a*1.594,.72,1.958,1.52,.14,.29)
 box(g,c,a*2.589,1.419,1.834,.164,2.849,.169)
 let roof=box(g,red,0,3.792,a*1.067,6,.192,2.923);roof.rotation.x=a*.726
 for(let j=0;j<20;j++)box(g,j%2?0xf9481e:0xe04822,-2.91+j*.307,3.846,a*1.14,.067,.135,2.948).rotation.x=a*.726
 }
 box(g,c,0,1.171,1.84,1.143,2.337,.128)
 box(g,0xffba39,.328,1.128,1.968,.093,.091,.115)
 box(g,0x964434,1.84,4.611,-.629,.582,1.786,.67)
 box(g,0x713b33,1.84,5.54,-.629,.774,.262,.812)
 for(let j=0;j<5;j++){
 let smoke=rock(scene,cream,x+1.84*s,5.7*s,z-.629*s,.2);smoke.castShadow=false
 animations.push(t=>{let k=(t*.294+j/5)%1;smoke.position.y=g.position.y+(5.69+k*2.35)*s;smoke.position.x=x+(1.84+k*k*1.56+.12*sin(4*k+t))*s;smoke.scale.setScalar(s*(.154+.211*sin(k*PI))*(1-k**4))})
 }
 if(i!==-1){
 box(g,c,0,2.84,2.237,4.17,.943,.18)
 label(g,stops[i].name.toUpperCase(),0,2.84,2.339,3.87,.824)
 links.push({i,p:V(x,g.position.y+2.3*s,z+2.24*s),r:2.79,h:2.2})
 for(let j=-3;j<=3;j++)box(g,j%2===0?red:cream,j*.612,2.231,2.286,.616,.112,.996).rotation.x=.246
 }
 solid(x,g.position.y,z,5.36*s,4.65*s,3.74*s)
}
function harbour(){
 sign()
 links.push({i:0,p:V(0,2,-4.2),r:7.18,h:1.75})
 let x=-11.15,z=-4.249
 for(let j=0;j<4;j++)cyl(batch,j%2?red:cream,x,j*1.073+.535,z,1.197-j*.116,1.08,14,1.081-j*.116)
 cyl(batch,ink,x,4.31,z,1.108,.169,16)
 cyl(batch,basic(0xffdf84),x,4.926,z,.649,1.164,10)
 for(let i=0;i<10;i++){
 let a=i*TAU/10
 cyl(batch,ink,x+.664*cos(a),4.904,z+.664*sin(a),.04,1.173,6)
 cyl(batch,ink,x+1.059*cos(a),4.589,z+1.059*sin(a),.034,.51,5)
 beam(batch,ink,V(x+1.059*cos(a),4.811,z+1.059*sin(a)),V(x+1.059*cos(a+TAU/10),4.811,z+1.059*sin(a+TAU/10)),.045)
 }
 cyl(batch,red,x,5.867,z,1.012,.824,14,.119);cyl(batch,ink,x,6.51,z,.04,.579);rock(batch,red,x,6.89,z,.118)
 for(let j=0;j<3;j++)box(batch,ink,x,j*1.36+.7,z+1.146-j*.157,.342,.593,.156)
 solid(x,0,z,2.13,5.56,2.13)
 cabin(13.45,-4.58,-1,1.18)
 lamp(7.83,-.76);lamp(-8.14,-.22)
 fence(-15,-1.25,4);fence(7.5,-1.16,6)
 board(18.2,7.4,[['Workshop',1,teal],['Station',2,0xbc4a23]])
 crate(17.6,9.4)
 for(let j=0;j<17;j++){
 let a=rand(-15,15);if(abs(a)<7||abs(a-11)<1)continue
 const stone=rock(batch,pick([0x8c9934,0x688b29,0x9cad34,0x828075]),a,.25,rand(-2.14,-.96)-1.95,rand(.36,.86)),r=2*stone.scale.x
 ;[stone.position.x,stone.position.z]=settle(a,stone.position.z,r,r,0,.2)
 }
 for(let i=0;i<55;i++){
 let a=rand(-80,120),b=rand(-35,-12)
 if(shore(a,b)<-4)rock(batch,pick([0x67636a,0x746966,0x7d777a]),a,WATER,b,rand(.65,2.49),rand(.4,2.11),rand(.82,2.13))
 }
 for(let j=0;j<4;j++){
 let boat=group(scene,[4,-29,32,93][j],WATER,[-16.4,-14,-15,21][j]);boat.rotation.y=.28
 cyl(boat,red,0,.196,0,.948,.461,6,1.312).scale.z=.42
 cyl(boat,cream,0,.48,0,1.307,.109,6).scale.z=.42
 cyl(boat,wood,0,1.7,0,.039,2.439,6)
 for(let s of [-1,1]){let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([s*.081,.714,0,s*1.08,.714,0,s*.081,s===1?2.45:2.92,0],3));geo.computeVertexNormals();mesh(boat,geo,new T.MeshLambertMaterial({color:s===1?0xffb02c:cream,side:T.DoubleSide}))}
 animations.push(t=>{boat.position.y=WATER+.065*sin(t*1.87+j);boat.rotation.z=.057*cos(t*1.73+j);boat.position.x+=0})
 }
 for(let i=0;i<9;i++){
 let g=group(scene)
 let wings=[-1,1].map(s=>{let b=group(g);box(b,cream,s*.224,0,0,.448,.052,.149);box(b,ink,s*.47,-.02,0,.108,.042,.118);return b})
 animations.push(t=>{let a=t*.094+i*2.7;g.position.set(6+17*cos(a),4+sin(i*4),-15+5*sin(a)+i*.68);g.rotation.y=a;wings.forEach((v,j)=>v.rotation.z=(j?1:-1)*(.35+sin(t*3+i*7)*.34))})
 }
}
function strip(points,width,race){
 for(let j=0;j<points.length-1;j++){
 let p=points[j],q=points[j+1],x=(p.x+q.x)/2,z=(p.z+q.z)/2,y=height(x,z),a=Math.atan2(p.z-q.z,q.x-p.x),l=p.distanceTo(q)
 let g=group(batch,x,y+.015,z);g.rotation.order='YXZ';g.rotation.y=a;g.rotation.z=Math.atan2(height(q.x,q.z)-height(p.x,p.z),l)
 if(!race){if(j%22===0&&!stops.some(s=>Math.hypot(s.x-x,s.z-z)<9))lamp(x+sin(a)*4.45,z+cos(a)*4.45);continue}
 box(g,0x40394b,0,0,0,l+.43,.038,width)
 for(let s of [-1,1]){
 box(g,Math.floor(j/2)%2?red:cream,0,.023,s*(width/2+.319),l+.1,.061,.676)
 box(g,cream,0,.025,s*(width/2-.133),l+.097,.013,.067)
 }
 for(let k=0;k<8;k++)box(g,pick([0x51475a,0x605260,0x544658]),rand(-.45,.45),.026,rand(-4.81,4.81),.036,.01,.035)
 if(j%34===17)lamp(x+sin(a)*6.54,z+cos(a)*6.54)
 }
}
function circuit(){
 strip(track,10.36,true);strip(mountain,8,false)
 for(let j=0;j<9;j++){
 let i=Math.floor(310*j/9),p=track[i],n=track[i+1].clone().sub(p).normalize(),g=group(batch,p.x,0,p.z);g.rotation.y=Math.atan2(-n.z,n.x)
 for(let s of [-1,1]){
 let z=s*6.42
 // Where a street joins the circuit the gantry hangs from one side only.
 if(roomFor(p.x-n.z*z,p.z+n.x*z,.7,.7)<.1)continue
 box(g,ink,0,2,z,.421,4,.465)
 for(let k=0;k<4;k++)box(g,k%2?cream:red,0,.22+.432*k,z,.654,.432,.698)
 solid(p.x-n.z*z,0,p.z+n.x*z,.63,4.18,.63)
 }
 let accent=box(scene,basic(0xffdd46),p.x,4.176,p.z,.639,.216,13.27,g.rotation.y);accent.visible=false;gates.push({pos:p,n,light:accent})
 if(!j){
 box(g,red,0,4.325,0,.595,1.046,13.45)
 for(let s of [-1,1])label(g,'W E S T   H E A D',s*.306,4.28,0,8.5,.87).rotation.y=s*PI/2
 for(let k=0;k<3;k++)for(let l=0;l<22;l++)box(g,(l+k)%2?cream:ink,(k-1)*.471,.049,(l-10.5)*.471,.472,.018,.473)
 }else{
 box(g,teal,0,3.87,0,.424,.435,12.97)
 for(let s of [-1,1])label(g,'0'+j,s*.238,3.888,0,1,.527).rotation.y=s*PI/2
 }
 }
 for(let j=0;j<4;j++){
 let z=62.525-j*.881
 box(batch,0x96807d,-32.6,.277+j*.253,z,18,.552+j*.511,.92)
 for(let k=0;k<23;k++)box(batch,pick([red,red,cream,cream]),-41.23+k*.779,.614+j*.508,z,.711,.162,.597)
 }
 box(batch,red,-32.6,4.99,60.89,19,.28,4.764).rotation.x=.101
 for(let x of [-40.6,-32.6,-24.6])cyl(batch,ink,x,2.43,59,.13,4.974)
 solid(-32.6,0,60.9,18,2,4.2)
 for(let x of [-57,-40]){box(batch,ink,x,2.17,77.224,.1,4.34,.1);box(batch,teal,x+.545,2.964,77.204,.995,2.69,.097);label(batch,'PIT LANE',x+.545,2.964,77.266,2.43,.689).rotation.z=PI/2}
 cabin(-52,81.79,-1)
 for(let i=0;i<9;i++)crate(-59+i*2.68,74.55,1,true)
}
function districts(){
 for(let i of [1,2,3,4,7,8]){
 let {x,z}=stops[i];cabin(x,z-6.42,i)
 lamp(x-4.1,z-2.65);lamp(x+4.1,z-2.65)
 if(i!==8)fence(x+4.59,z-3.49,4);crate(x-3.42,z-4.94,2);crate(x-4.6,z-4.94)
 const [bx,bz]=settle(x+3.89,z-4.6,2.1,1.3),g=group(batch,bx,0,bz-.3)
 for(let j=0;j<4;j++)box(g,wood,0,.582,j*.201,1.961,.088,.177)
 for(let s of [-1,1]){box(g,ink,s*.719,.579,0,.117,1.148,.111);box(g,ink,s*.719,.27,.546,.116,.531,.106)}
 for(let j=0;j<2;j++)box(g,wood,0,.884+j*.24,0,1.995,.207,.089)
 solid(bx,0,bz,2,.92,.72)
 }
 for(let [x,z,i] of [[-14,9,10],[4,138,4],[46,72,6],[82,110,9],[106,144,13],[219,37,11],[175,112,12]]){
 [x,z]=settle(x,z,4.7,.4)
 let y=height(x,z)
 box(batch,wood,x,y+1,z,.16,2,.19);box(batch,teal,x,y+1.87,z,4.56,.956,.194);label(batch,stops[i].place,x,y+1.87,z+.107,4.356,.836)
 solid(x,y,z,.22,2.32,.22);lamp(x-2.83,z)
 links.push({i,p:V(x,y+1.87,z),r:2.31,h:.53})
 }
 // The jump stands on the green between the lanes. Cones edge the practice
 // lane and the landing, never the line a car takes.
 for(let x=-19;x<13;x+=4)for(let z of [12.9,20.9])if(roomFor(x,z,.6,.6)>.3)crate(x,z,1,true)
 let a=.38,jx=4.2,jz=9.75
 box(batch,wood,jx,1.01,jz,5.812,.194,5.1).rotation.z=a
 solid(jx,.913,jz,5.812,.194,5.08,0,a)
 for(let i=0;i<15;i++)box(batch,i%2?0xd77a32:0xf29848,jx+(i-7)*.36,1.118+(i-7)*.36*Math.tan(a),jz,.368,.06,5.047).rotation.z=a
 for(let [x,z,a] of bridges){
 let g=group(batch,x,0,z);g.rotation.y=a
 solid(x,-1.62,z,18.225,1.725,7.42,a)
 box(g,0x6a3831,0,-.153,0,18.23,.284,7.39)
 for(let j=-12;j<=12;j++){
 finish(box(g,[0xb8855e,0xc69b72,0xaa7c58,0xb78f70][(j+12)%4],j*.729,.048,0,.716,.113,7.4),1,2)
 for(let s of [-1,1])cyl(g,ink,j*.729,.111,s*3.16,.048,.018,6)
 }
 for(let s of [-1,1]){
 finish(box(g,0xac815b,0,.894,s*3.635,18.55,.137,.157),1)
 box(g,0x99512e,0,.42,s*3.634,18.45,.09,.093)
 for(let j=-3;j<=3;j++){
 finish(box(g,0xa27551,j*3,-.48,s*3.648,.238,3.226,.238),1,1)
 box(g,ink,j*3,1.166,s*3.648,.298,.092,.298)
 box(g,0xffbb65,j*3,.818,s*3.648,.25,.121,.25)
 if(abs(j)===3){
 box(g,ink,j*3,1.269,s*3.648,.419,.12,.419)
 box(g,basic(0xffda73),j*3,1.51,s*3.648,.278,.383,.278)
 cyl(g,ink,j*3,1.81,s*3.648,.35,.226,4,.038).rotation.y=PI/4
 }
 }
 solid(x+sin(a)*s*3.64,0,z+cos(a)*s*3.64,18.5,.96,.2,a)
 }
 }
 let x=180,z=113.5,y=height(x,z)
 let fire=new T.PointLight(0xff7623,26,10);fire.position.set(x,y+1.1,z);scene.add(fire)
 for(let i=0;i<10;i++){
 let a=i*.628;rock(batch,0x76575b,x+cos(a),y+.17,z+sin(a),.31)
 let flame=cyl(scene,basic(i%2?0xff7722:0xffe379),x+cos(a)*.4,y+.58,z+sin(a)*.4,.34,1,5,0)
 animations.push(t=>{flame.scale.y=1+.577*sin(i*8+t*4);fire.intensity=25+4*sin(11*t)})
 }
 for(let d of [-1,1]){
 let a=x+d*4.77,b=z-1.26,h=height(a,b)
 cyl(batch,0xf79837,a,h+1.36,b,2.411,2.964,6,.057)
 box(batch,ink,a,h+.664,b+1.388,.882,1.361,.421);solid(a,h,b,3.58,2,3.62)
 }
 // The middle arch spans the trail to Copper Ridge, so it is wider.
 for(let a of [95,108,124])for(let j=0,n=a===108?12:8;j<=n;j++){
 let u=j*PI/n,x=a+cos(u)*(n>8?7.35:4.98),z=165+sin(a)
 rock(batch,pick([0x9e6449,0xc97942,0x8c4f44]),x,(n>8?1.6+max(0,height(a,z))+sin(u)*6.4:.75+sin(u)*5),z,1.659,2.1,1.916)
 if(j===0||j===n)solid(x,0,z,2.72,4,2.8)
 }
}
export function buildWorld(){ground();surveyValley(true);harbour();districts();details();circuit();exhibits(links);scenerySeed(1521132895);flora();surveyValley(false);scenerySeed(2210085708);ridge(links);valleyObstacles();country(links,detailed);leaves();blossomWind();bake()}
export const buoys=[]
function details(){
 for(let i=0;i<8;i++){
 let x=35+i*3.59,z=95+.82*sin(x),g=group(scene,x,WATER,z)
 cyl(g,red,0,0,0,.243,.16,10,.207);cyl(g,cream,0,.142,0,.207,.12,10,.168);cyl(g,red,0,.253,0,.168,.117,10,.072)
 buoys.push({x,z,g,v:V()})
 }
 // A compact film camera on the cinema roof.
 let cam=group(batch,-23,5.08,23.58)
 box(cam,ink,0,.56,0,1.98,1.112,.91)
 for(let s of [-1,1]){
 cyl(cam,0x243b44,.53*s,1.421,0,.549,.469,20).rotation.x=PI/2
 for(let j=0;j<5;j++)cyl(cam,cream,.53*s+.317*cos(j*TAU/5),1.421+.317*sin(j*TAU/5),.249,.106,.033,10).rotation.x=PI/2
 }
 cyl(cam,ink,1.356,.62,0,.185,.739,8,.682).rotation.z=-PI/2
 for(let [x,z] of [[23.45,135.8],[30.5,135.8]]){
 [x,z]=settle(x,z,.8,.8)
 cyl(batch,red,x,.94,z,.381,1.867,12)
 cyl(batch,ink,x,.097,z,.465,.194);cyl(batch,ink,x,1.615,z,.397,.26)
 cyl(batch,red,x,1.876,z,.51,.189,12,.442)
 label(batch,'POST',x,1.146,z+.39,.585,.28)
 solid(x,0,z,.768,1.82,.76)
 }
 let lens=group(batch,64,5.1,21.58)
 cyl(lens,ink,0,.466,0,.175,1.053)
 let tube=group(lens,0,1.194,0);tube.rotation.z=-1.071
 for(let [y,r,h,c] of [[0,.37,2.733,cream],[1.28,.451,.402,ink],[-1.28,.396,.367,ink],[-1.64,.204,.5,wood]])cyl(tube,c,0,y,0,r,h,12)
 for(let j=0;j<3;j++){
 const [a,b]=settle(23.79+j*5.28,-1.697,3.2,.4)
 let g=group(batch,a,0,b)
 for(let s of [-1,1])box(g,wood,s*1.584,1.36,0,.157,2.84,.182)
 box(g,ink,0,1.663,0,3.126,1.718,.24)
 let c=[0x287583,0x994769,0x43288d][j]
 box(g,c,0,1.676,.128,2.949,1.5,.04)
 label(g,['Old town','Paint shop','Cliff trail'][j],0,1.866,.155,2.662,.62)
 for(let k=0;k<6;k++)box(g,[cream,0xff9836,0xff6271,0x7be6d6,0xc0db59,cream][(k+j)%6],-.916+k*.366,1.323,.156,.318,.208,.052)
 solid(a,0,b,3.18,2.419,.242);links.push({i:14+j,p:V(a,1.66,b),r:1.55,h:.9})
 }
 for(let [x,z] of [[221,35.6],[105,143.84]]){
 [x,z]=settle(x,z,8.9,3.5)
 let y=height(x,z)
 for(let j=0;j<18;j++)box(batch,j%2?wood:0xd98644,x+(j-8.5)*.49,y+.122,z,.462,.197,3.24)
 solid(x,y-.8,z,8.81,1.02,3.24)
 for(let j=-2;j<=2;j++)box(batch,wood,x+j*2.08,y+.586,z-1.54,.166,1.157,.159)
 box(batch,0xdd9759,x,y+1.145,z-1.54,8.74,.117,.154);solid(x,y,z-1.54,8.7,1.124,.164)
 }
}
export function floatBuoys(car,t,delta){
 for(let q of buoys){
 let p=q.g.position
 let local=p.clone().sub(car.position).applyQuaternion(car.quaternion.clone().invert())
 let d=V(local.x-clamp(local.x,-1.98,1.98),0,local.z-clamp(local.z,-1.12,1.12))
 q.v.x+=(q.x-p.x)*delta*4;q.v.z+=(q.z-p.z)*delta*4
 q.v.multiplyScalar(Math.exp(-2.39*delta));p.addScaledVector(q.v,delta)
 if(d.length()<.43&&abs(local.y)<1.76){
 if(d.length()<.01)d.z=local.z<0?-1:1
 let dx=max(.09,.43-d.length())
 d.normalize().applyQuaternion(car.quaternion);p.addScaledVector(d,dx);q.v.addScaledVector(d,dx*5)
 }
 p.y=WATER+.065*sin(t*1.6+p.x*.93+p.z*.37);q.g.rotation.x=.114*cos(t*1.9+q.x)+q.v.z*.132;q.g.rotation.z=-q.v.x*.132
 }
}
