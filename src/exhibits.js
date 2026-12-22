import * as T from 'three'
import {V,PI,TAU,rand,sin,cos,pick,height,distance,stops,solid,props,track,mountain,shore,abs,approach,settle,roomFor} from './land.js'
import {scene,batch,box,cyl,mesh,rock,beam,group,wood,ink,cream,red,teal,animations,label,glow,lamp,windows,crate,basic,compact} from './art.js'
const brass=0xffac38,navy=0x243244,cedar=0xd67f46
function buoyRing(g,x,y,z,s=1){
 const frame=group(g,x,y,z);frame.scale.setScalar(s)
 for(let j=0;j<8;j++){
 let arc=mesh(frame,new T.TorusGeometry(.426,.125,7,5,PI/4),j%2?0xfb4822:cream)
 arc.rotation.z=j*PI/4
 }
}
function harbourProps(){
 for(let [x,z] of [[-8.22,5.67],[17.4,11.4],[-16.3,-1.62]]){
 [x,z]=settle(x+.34,z,1.4,.8);x-=.34
 const g=group(batch,x,0,z)
 for(let i=0;i<2;i++){
 let k=i*.75
 cyl(g,wood,k,.566,0,.273,1.135-i*.34,10)
 for(let j=0;j<3;j++)cyl(g,0xffcb88,k,.77-i*.27+j*.079,0,.307,.061,12)
 cyl(g,0x714236,k,1.15-i*.17,0,.302,.093,10)
 }
 buoyRing(g,.127,.7,.326,.96)
 solid(x+.34,0,z,1.24,1.19,.67)
 }
 // Mooring rope, coloured floats and a rowboat in a cradle.
 const [bx,bz]=settle(-16,6.3,4.6,1.8,-.19),g=group(batch,bx,0,bz);g.rotation.y=-.19
 for(let s of [-1,1])box(g,wood,s*1.14,.28,0,.22,.52,1.58)
 for(let [y,r,c] of [[.49,1.91,teal],[.732,2.13,0x1b8387],[.896,2.214,cream]]){
 const h=cyl(g,c,0,y,0,r,.212,10,r+.1);h.scale.z=.392
 }
 cyl(g,0x764331,0,1.01,0,1.968,.061,10).scale.z=.358
 for(let j=-1;j<2;j++)box(g,0xf5b86b,j*1.01,1.065,0,.24,.059,j?1.31:1.55)
 for(let s of [-1,1]){
 beam(g,cream,V(-1.59,1.091,s*.22),V(1.43,1.19,s*.38),.048)
 box(g,brass,1.53,1.213,s*.386,.56,.05,.164)
 }
 solid(bx,0,bz,4.2,1.12,1.55,-.19)
}
function miniDublin(g){
 // A Georgian terrace with a moving double-decker and a miniature spire.
 for(let j=0;j<5;j++){
 const h=[2.6,3.18,2.95,3.34,2.57][j],a=j*1.444-2.888
 const t=group(g,a,0,-.37)
 box(t,[0xab4736,0xc45c37,0x974536,0xc25c47,0x9c5035][j],0,h*.5,0,1.42,h,1.26)
 box(t,cream,0,h,0,1.49,.128,1.33);box(t,navy,0,h+.115,0,1.49,.13,1.33)
 box(t,0x99392a,.437,h+.29,-.19,.241,.782,.354)
 for(let i=0;i<3;i++)for(let d of [-1,1]){
 const u=d*.31,v=(i+.53)*(h-.22)/3
 if(!i&&d<0){
 box(t,[teal,red,brass,0x447bb9,0x315241][j],u,.37,.659,.431,.74,.071)
 cyl(t,cream,u,.735,.692,.219,.044,16).rotation.x=PI/2
 box(t,brass,u+.135,.31,.723,.062,.062,.048)
 }else{
 box(t,cream,u,v,.646,.414,.589,.053)
 const pane=box(t,basic(0x213748),u,v,.681,.342,.502,.029);windows.push(pane)
 box(t,cream,u,v,.71,.378,.037,.023)
 box(t,cream,u,v-.293,.702,.465,.064,.149)
 }
 }
 }
 cyl(g,0xabc4c3,-4.06,2.46,.11,.162,4.92,12,.026)
 box(g,0x555061,0,.077,.975,8.64,.15,1.31)
 for(let i=0;i<12;i++)box(g,cream,i*.71-3.85,.158,1.411,.325,.013,.052)
 let bus=group(scene,26,.76,26.37)
 box(bus,brass,0,.45,0,1.95,.75,.648);box(bus,0x2c8a83,0,.078,0,1.965,.253,.674)
 for(let s of [-1,1]){
 for(let k=0;k<2;k++){
 box(bus,0x223751,0,.355+.302*k,s*.33,1.82,.198,.022)
 box(bus,0x223751,s*.981,.34+.319*k,0,.037,.201,.592)
 }
 for(let n=-2;n<=2;n++)box(bus,brass,n*.32,.5,s*.344,.04,.62,.019)
 for(let a of [-1,1])cyl(bus,navy,a*.591,-.047,s*.335,.162,.09).rotation.x=PI/2
 }
 compact(bus)
 animations.push(t=>{bus.position.x=26+2.9*sin(.549*t)})
}
function palette(g){
 const swatches=[0xfc6481,0xf86f3e,0xffbd3f,0x84b848,0x1eb6aa,0x5883ea,0x925cda]
 for(let j=0;j<7;j++){
 let blade=group(g,-1.633,.131,.28-j*.087)
 blade.rotation.z=(3-j)*.285
 box(blade,cream,0,1.916,0,.916,3.924,.081)
 for(let k=0;k<4;k++){
 let tint=new T.Color(swatches[j]).lerp(new T.Color(cream),k*.173)
 box(blade,tint.getHex(),0,3.456-k*.71,.048,.783,.656,.047)
 }
 }
 cyl(g,ink,-1.633,.38,.35,.148,.161,16).rotation.x=PI/2
 box(g,navy,2.38,1.573,.669,3.694,2.494,.28)
 box(g,0xb7afbe,2.38,.29,1.335,3.735,.118,1.661)
 box(g,ink,2.38,.367,1.231,3.348,.045,1.068)
 for(let j=0;j<4;j++)for(let k=0;k<11;k++)box(g,0x6a6279,.946+.285*k,.401,.84+j*.249,.242,.029,.198)
 box(g,basic(0x372950),2.38,1.58,.824,3.413,2.216,.026)
 label(g,'Aa',1.64,1.743,.849,1.62,1.614)
 for(let j=0;j<3;j++)for(let k=0;k<3;k++)box(g,basic(swatches[(j+k*2)%7]),2.988+.34*k,1.261+j*.363,.856,.319,.336,.029)
 box(g,red,2.444,.692,.856,2.93,.105,.041)
}
function hive(g){
 for(let j=-2;j<=2;j++)for(let i=0;i<2;i++){
 const x=j*1.225,y=.788+i*1.423+(j%2===0?0:.712)
 cyl(g,i?brass:0xec8333,x,y,0,.806,1.135,6).rotation.set(PI/2,PI/6,0,'YXZ')
 cyl(g,navy,x,y,.593,.675,.073,6).rotation.set(PI/2,PI/6,0,'YXZ')
 const c=[0x3e9a98,0xe27570,0xb6b8f5,0x65babc,0xc383b1][j+2]
 cyl(g,c,x,y+.228,.661,.19,.09,14).rotation.x=PI/2
 cyl(g,c,x,y-.137,.661,.322,.09,12).scale.z=.45
 box(g,cream,x,y-.385,.64,.546,.051,.041)
 }
 for(let k=0;k<3;k++){
 const bee=group(scene,211,0,144.6)
 for(let j=-2;j<3;j++)cyl(bee,j%2?ink:brass,j*.097,0,0,.218-.03*abs(j),.105,9).rotation.z=PI/2
 for(let d of [-1,1])rock(bee,cream,0,.167,d*.168,.117,.165,.197)
 compact(bee)
 animations.push(t=>{let a=t*.95+TAU*k/3;bee.position.set(211+3.99*cos(a),16.7+.398*sin(3*a),144.9+1.462*sin(a));bee.rotation.y=-a-PI/2})
 }
}
function project(id,c,make,links){
 let {x,z,name}=stops[id]
 ;[x,z]=settle(x,z-5,11.6,4.4);z+=5
 const y=height(x,z-5)
 let g=group(batch,x,y,z-5)
 box(g,navy,0,.211,0,9.44,.469,3.98)
 box(g,cedar,0,.464,0,9.63,.118,4.112)
 for(let k=-1;k<=1;k+=2){
 box(g,wood,k*3.989,2.366,-1.427,.161,4.69,.2)
 box(g,brass,k*3.989,4.84,-1.427,.26,.26,.26)
 lamp(x+5.25*k,z-3.36,true)
 }
 box(g,c,0,4.954,-1.283,8.586,1.053,.218)
 label(g,name,0,4.952,-1.156,7.39,.993)
 for(let s of [-1,1])for(let n=0;n<3;n++)cyl(g,brass,s*(3.28+n*.27),4.97,-1.151,.064,.069,8).rotation.x=PI/2
 make(group(g,0,.522,0))
 solid(x,y,z-5,9.4,3.267,4)
 links.push({i:id,p:V(x,y+2.33,z-5),r:4.65,h:2.63})
}
function roadside(){
 // Blanket, wicker hamper, thermos, fruit, and two mugs.
 const g=group(batch,14,0,43)
 for(let j=0;j<9;j++)for(let k=0;k<7;k++)box(g,(j+k)%2?cream:j%2?0xff6859:0xba3e39,(j-4)*.391,.02,(k-3)*.391,.392,.03,.392)
 box(g,wood,-.998,.316,-.44,1.119,.6,.742)
 for(let j=0;j<5;j++)box(g,cedar,-.998,.087+j*.119,-.44,1.179,.065,.768)
 box(g,0xfbb760,-.998,.636,-.44,1.265,.087,.804)
 for(let a of [-1,1])box(g,0x794329,-.998+.346*a,.358,-.44,.087,.724,.845)
 cyl(g,teal,.167,.41,-.561,.184,.753);cyl(g,cream,.167,.834,-.561,.188,.113)
 for(let a of [-1,1]){cyl(g,cream,.36+a*.364,.174,.47,.136,.289);cyl(g,wood,.36+a*.364,.325,.47,.112,.017)}
 cyl(g,cream,1.08,.088,-.495,.417,.093,16)
 for(let i=0;i<3;i++)rock(g,i?red:brass,1.08+.189*cos(i*2.094),.259,-.49+.189*sin(i*2.094),.149)
 lamp(16,43.9,true)
 // Timber stalls and striped folding awnings at junctions.
 for(let [x,z] of [[26.6,46.6],[-29,36.3],[6.68,25.9],[40,11.4],[67,80],[80,120],[162,127],[130,70],[36,129]]){
 [x,z]=settle(x,z,3.5,2.4)
 let y=height(x,z)
 if(y<-.1)continue
 let t=group(batch,x,y,z)
 box(t,teal,0,.498,0,3.07,1.03,1.42)
 box(t,wood,0,1.043,0,3.293,.162,1.701)
 for(let s of [-1,1]){
 box(t,wood,1.445*s,1.48,-.48,.117,2.963,.132)
 cyl(t,ink,s*1.22,.362,.779,.381,.123).rotation.x=PI/2
 cyl(t,brass,s*1.22,.362,.849,.129,.094).rotation.x=PI/2
 }
 for(let i=-4;i<=4;i++){
 let col=i%2?cream:red
 box(t,col,i*.411,2.835,0,.414,.123,2.168).rotation.x=.204
 box(t,col,i*.411,2.471,1.021,.413,.321,.09)
 }
 for(let j=-1;j<=1;j++){
 box(t,cedar,j*.907,1.221,0,.864,.196,1.225)
 for(let i=0;i<8;i++)rock(t,[brass,0xde4439,0xa7c837][j+1],j*.907+(i%2-.5)*.352,1.397,(Math.floor(i/2)-1.5)*.297,.166)
 }
 label(t,'ORCHARD',0,.573,.723,1.861,.531)
 solid(x,y,z,3.13,2.41,1.58)
 }
}
export function turbine(x,z,size){
 [x,z]=settle(x,z,3.2*size,4.6*size)
 const y=height(x,z),g=group(batch,x,y,z)
 g.scale.setScalar(size)
 cyl(g,0xffe6bc,0,2.781,0,1.58,5.595,12,1.16)
 cyl(g,0xb73831,0,6.137,0,1.67,1.6,12,.132)
 cyl(g,ink,0,5.434,0,1.43,.228)
 box(g,teal,0,.859,1.469,.943,1.787,.284)
 box(g,0xf5af3e,.26,.841,1.646,.146,.119,.078)
 for(let j=0;j<3;j++){
 box(g,cedar,0,.198+j*.195,1.961-.196*j,1.417,.228,1.107-j*.223)
 box(g,navy,0,2.588+j*1.164,1.404-j*.091,.536,.659,.084)
 }
 let rot=group(scene,x,y+5.254*size,z+1.894*size)
 rot.scale.setScalar(size)
 for(let i=0;i<4;i++){
 let b=group(rot);b.rotation.z=i*PI/2
 box(b,wood,0,2,0,.134,4.059,.119)
 box(b,cream,.446,2.427,0,.78,3.126,.082)
 for(let j=0;j<7;j++)box(b,cedar,.416,1+j*.49,.064,.877,.052,.079)
 box(b,red,.421,3.85,.027,.884,.288,.129)
 }
 cyl(rot,ink,0,0,.155,.38,.378).rotation.x=PI/2
 cyl(rot,brass,0,0,.407,.221,.197).rotation.x=PI/2
 compact(rot);animations.push(t=>rot.rotation.z=.51+t*.328)
 solid(x,y,z,2.91*size,5.52*size,2.93*size)
}
function highlands(){
 for(let [x,z,r] of [[266,70.75,1.053],[251,129.56,.91],[137,112,.95],[9,90,.822],[56,20,.89]])turbine(x,z,r)
 // Trail markers, old stone cairns and log piles trace the mountain loop.
 for(let j=5;j<mountain.length-2;j+=13){
 let a=mountain[j],d=mountain[j+1].clone().sub(a).normalize(),k=(j%2?1:-1)*5.56
 let x=a.x-d.z*k,z=a.z+d.x*k,y=height(x,z)
 if(stops.some(q=>Math.hypot(x-q.x,z-q.z)<10)||y<0||approach(x,z)||distance(x,z)<4.03||roomFor(x,z,2.6,1.4)<.3)continue
 if(j%3===0){
 for(let i=0;i<5;i++)rock(batch,i===4?brass:pick([0x856151,0x76575b,0x624e5a,0x8e8179]),x+.09*sin(i*3),y+.21+i*.442,z,.99-.162*i,.344,.759-i*.097)
 solid(x,y,z,1.05,1.42,.97)
 }else if(j%3===1){
 for(let i=0;i<3;i++){
 let h=i===2?.948:.327,b=i===2?0:i?.36:-.36
 cyl(batch,wood,x,h+y,z+b,.341,2.489,9).rotation.z=PI/2
 for(let s of [-1,1])cyl(batch,0xffbc75,x+1.249*s,h+y,z+b,.267,.043,9).rotation.z=PI/2
 }
 solid(x,y,z,2.53,1.13,1.317)
 }else{
 box(batch,wood,x,y+.93,z,.185,2.13,.185)
 for(let i=0;i<2;i++)box(batch,i?teal:0xf9aa26,x,y+1.173+i*.656,z,2.343,.588,.228)
 label(batch,'COAST RD',x,y+1.829,z+.127,2.023,.383)
 label(batch,'HEATHER PASS',x,y+1.169,z+.127,2.104,.373,'#392529')
 solid(x,y,z,.235,2.13,.235)
 }
 }
 // Woolly hill sheep on the softer slopes.
 for(let [x,z] of [[145,57],[168,36],[195,50],[238,58],[255,82],[237,125],[226,146],[195,125],[171,113],[131,101],[80,100],[21,109],[39,61],[7,38]]){
 for(let i=0;i<3;i++){
 const a=x+i*1.92,b=z+sin(i*4+x)*2.12,h=height(a,b)
 if(distance(a,b)<4.49||roomFor(a,b,1.3,1.3)<.6||shore(a,b)<2||approach(a,b))continue
 const g=group(batch,a,h,b);g.rotation.y=sin(i*7+x)
 for(let s of [-1,1])for(let q of [-1,1])cyl(g,navy,s*.337,.149,q*.21,.086,.649,6)
 rock(g,cream,0,.711,0,.771,.49,.539)
 for(let s of [-1,1]){
 rock(g,0xfff9df,s*.268,.914,.058,.396,.351,.354)
 rock(g,navy,.633,.857,s*.276,.159,.079,.089)
 }
 rock(g,navy,.679,.716,0,.275,.293,.311)
 for(let s of [-1,1])rock(g,cream,.865,.786,s*.148,.041)
 solid(a,h,b,.96,.966,.79,g.rotation.y)
 }
 }
}
function slalom(){
 for(let [j,side] of [[17,1],[25,-1],[51,1],[62,-1],[86,1],[113,-1],[132,1],[159,-1],[181,1],[210,-1],[239,1],[270,-1],[291,1]]){
 let p=track[j],dir=track[j+1].clone().sub(p).normalize()
 for(let n=0;n<3;n++){
 // Corner markers stand behind the kerb and leave the whole racing line free.
 let k=side*(6.62+n*1.134),x=p.x-k*dir.z,z=p.z+k*dir.x
 if(!n||j%3===0){crate(x,z,1,true);continue}
 const g=group(scene,x,.575,z)
 for(let h of [-.35,0,.35]){
 cyl(g,h?navy:0xe5472c,0,h,0,.516,.336,16)
 cyl(g,0x4e3b42,0,h+.138,0,.519,.03,16)
 }
 cyl(g,0x131320,0,.526,0,.273,.022)
 compact(g);props.push([g,1.036,1.056,4.66,'tyres'])
 }
 }
}
export function exhibits(links){
 harbourProps()
 project(14,teal,miniDublin,links)
 project(15,0x62387d,palette,links)
 project(16,0x353048,hive,links)
 roadside();highlands();slalom()
}
