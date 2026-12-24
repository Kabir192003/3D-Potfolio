import {ridge} from './ridge.js'
import {surveyValley,scenerySeed,PI,cos,sin,abs,solid,track,bridges} from './land.js'
import {scene,batch,box,cyl,group,ink,basic,bake} from './art.js'
import {ground,flora,leaves,blossomWind,detailed} from './nature.js'
import {country} from './backcountry.js'
import {finish} from './materials.js'
import {valleyObstacles} from './openworld.js'
export const gates=[],links=[]
// The timber bridges of the old valley. Everything else that stood round the first start line is
// gone: the valley is open country like the land around it.
function crossings(){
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
}
// The time trial round West Head: gates of light that only show while the clock runs.
function trial(){
 for(let j=0;j<9;j++){
  const i=Math.floor(310*j/9),p=track[i],n=track[i+1].clone().sub(p).normalize()
  const light=box(scene,basic(0xffdd46),p.x,4.176,p.z,.639,.216,13.27,Math.atan2(-n.z,n.x));light.visible=false;gates.push({pos:p,n,light})
 }
}
export function buildWorld(){ground();surveyValley(true);crossings();trial();scenerySeed(1521132895);flora();surveyValley(false);scenerySeed(2210085708);ridge(links);valleyObstacles();country(links,detailed);leaves();blossomWind();bake()}
