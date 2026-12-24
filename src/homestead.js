// Full-size homes for the settlements between the towns, in the manner of the country
// they stand in. Metres throughout; the front of every building faces +z.
import {Masonry,windowBay,door} from './village-models.js'
import {COAST,CANYON,DUNES,SNOW,JUNGLE,TROPIC,BLOOM,AUTUMN,SAVANNA} from './biomes.js'
const {hypot,atan2,cos,sin,abs,max,round}=Math
const PAINT=-1,RENDER=1,SLATE=2,STONE=3,LAMP=5,TIMBER=6,HEDGE=10,LIME=11,TILE=15,BRICK=17,SHEET=18
const stone=0x968d7b,oak=0x6b4a30,grey=0x7d7466,iron=0x2f3436,cream=0xd9d2c2,slate=0x4d565d,pantile=0xa8593a,tin=0x8b9092,rust=0x8a5b45
export const COTTAGE=0,FARM=1,BARN=2,CHALET=3,ADOBE=4,VILLA=5,BUNGALOW=6,RANCH=7,SHED=8
// Which homes belong to which country, and the paint they wear.
export const manner={
 [COAST]:[[COTTAGE,FARM,COTTAGE,FARM,BARN],[0xd8d1c0,0xc9c3b4,0xb9b7a6,0xcdb99a]],[BLOOM]:[[FARM,COTTAGE,VILLA,FARM,BARN],[0xddd3bd,0xd3bfa0,0xc7c6b8,0xcfae94]],
 [CANYON]:[[ADOBE,ADOBE,RANCH,ADOBE],[0xb98a66,0xc79f7a,0xa87859,0xd0b08c]],[DUNES]:[[ADOBE,ADOBE,VILLA,ADOBE],[0xd2b48c,0xc6a47c,0xddc7a3,0xbf9870]],
 [SNOW]:[[CHALET,CHALET,COTTAGE,CHALET],[0x7a5236,0x65452f,0x8a6244,0x594233]],[JUNGLE]:[[BUNGALOW,BUNGALOW,RANCH],[0x7f9a8c,0xa79a7d,0x8c6f55,0x6f8a94]],
 [TROPIC]:[[BUNGALOW,VILLA,BUNGALOW],[0xc9cfc4,0x8fb0ad,0xd5bd97,0xb7c3b2]],[AUTUMN]:[[FARM,COTTAGE,BARN,FARM],[0xcfc3ab,0xb49a7d,0xa9aba0,0xc4b59a]],
 [SAVANNA]:[[RANCH,ADOBE,RANCH,BARN],[0xb89f7b,0xa88a68,0xc9b593,0x9b8a72]]
}
function walls(g,w,d,y0,y1,t,c=PAINT){
 const h=y1-y0,x=w/2,z=d/2
 g.quad(c,t,[-x,y0,z],[x,y0,z],[x,y1,z],[-x,y1,z],w,h);g.quad(c,t,[x,y0,-z],[-x,y0,-z],[-x,y1,-z],[x,y1,-z],w,h)
 g.quad(c,t,[x,y0,z],[x,y0,-z],[x,y1,-z],[x,y1,z],d,h);g.quad(c,t,[-x,y0,-z],[-x,y0,z],[-x,y1,z],[-x,y1,-z],d,h)
}
const plinth=(g,w,d,top)=>g.box(stone,0,top/2-1.2,0,w+.18,top+2.4,d+.18,STONE)
// Pitched roof with its ridge along x. The verge boards, gutters and downpipes come with it.
function pitched(g,w,d,h,lift,{t=SLATE,c=slate,gable=RENDER,gc=PAINT,eave=.5,verge=.32,pipes=true}={}){
 const a=atan2(lift,d/2),len=hypot(d/2,lift)+eave
 for(const s of [-1,1]){
  g.quad(gc,gable,[s*w/2,h,s*d/2],[s*w/2,h,-s*d/2],[s*w/2,h+lift,0],null,d,lift,0,h)
  // Two skins: the covering on top and the boarded soffit under it.
  const z=s*(d/4+eave/2*cos(a)),y=h+lift/2-eave/2*sin(a)
  g.box(c,0,y+.10*cos(a),z+s*.10*sin(a),w+2*verge,.13,len,t,s*a);g.box(oak,0,y-.01,z,w+2*verge-.06,.09,len-.05,TIMBER,s*a)
  for(const e of [-1,1])g.box(grey,e*(w/2+verge),y+.02,z,.07,.24,len+.02,TIMBER,s*a)
  const ez=s*(d/2+eave*cos(a)+.05),ey=h-eave*sin(a)-.02;g.box(iron,0,ey,ez,w+2*verge+.06,.12,.13)
  if(pipes)for(const e of s>0?[-1]:[1]){g.box(iron,e*(w/2-.16),(ey-.2)/2,s*(d/2+.07),.085,ey-.2,.085);g.box(iron,e*(w/2-.16),ey-.18,s*(d/2+.07+(abs(ez)-d/2)/2),.08,.08,abs(ez)-d/2)}
 }
 g.box(t===TILE?0x9a5236:0x3b4146,0,h+lift+.12,0,w+2*verge,.16,.26,t===TILE?TILE:0)
}
function chimney(g,x,z,y0,y1,w=.86){
 g.box(0x86513c,x,(y0+y1)/2,z,w,y1-y0,.62,BRICK);g.box(0x9b948a,x,y1+.06,z,w+.16,.14,.78)
 for(const s of [-.2,.2])g.box(0xa7593c,x+s,y1+.32,z,.22,.42,.22)
}
function sides(g,f){for(const t of [1,-1]){g.turn=t;f(t)}g.turn=0}
function rear(g,x,y,z,w,h){
 g.quad(0x19262b,4,[x+w/2,y-h/2,-z-.03],[x-w/2,y-h/2,-z-.03],[x-w/2,y+h/2,-z-.03],[x+w/2,y+h/2,-z-.03])
 g.box(cream,x,y-h/2-.07,-z-.08,w+.24,.1,.2);g.box(cream,x,y+h/2+.05,-z-.04,w+.14,.1,.1);for(const s of [-1,1])g.box(cream,x+s*w/2,y,-z-.04,.08,h,.09);g.box(cream,x,y,-z-.04,.045,h,.06)
}
const lantern=(g,x,y,z)=>{g.box(iron,x,y+.17,z+.09,.05,.05,.2);g.box(0xffe2a4,x,y,z+.16,.13,.22,.13,LAMP);g.box(iron,x,y+.13,z+.16,.18,.05,.18)}
function steps(g,x,z,top,w=1.5){const n=max(1,round(top/.17));for(let i=0;i<n;i++)g.box(0x9c9486,x,(top-(i+.5)*top/n)-.06,z+.16+i*.29,w,top/n+.14,.32,STONE)}
function railing(g,x0,x1,y,z,c=oak){g.box(c,(x0+x1)/2,y+.95,z,x1-x0,.07,.09,TIMBER);g.box(c,(x0+x1)/2,y+.14,z,x1-x0,.06,.06,TIMBER);const n=round((x1-x0)/.14);for(let i=1;i<n;i++)g.box(c,x0+(x1-x0)*i/n,y+.54,z,.035,.78,.035)}
// A lean-to roof on posts along the front, with its deck.
function veranda(g,w,z,depth,floor,h,c,t){
 g.box(oak,0,floor-.07,z+depth/2,w,.14,depth,TIMBER);g.box(stone,0,floor/2-.9,z+depth/2,w-.1,floor+1.6,depth-.1,STONE)
 const a=.21,n=max(2,round(w/2.7));g.box(c,0,h-.02,z+depth/2+.08,w+.5,.09,depth+.5,t,a);g.box(oak,0,h-.34,z+depth-.12,w,.16,.12,TIMBER)
 for(let i=0;i<=n;i++){const x=-w/2+.12+(w-.24)*i/n;g.box(oak,x,(floor+h-.34)/2,z+depth-.12,.13,h-.34-floor,.13,TIMBER)}
 railing(g,-w/2+.12,-.85,floor,z+depth-.12);railing(g,.85,w/2-.12,floor,z+depth-.12)
}
function dormer(g,x,y,z,c,rc){
 const w=1.5,h=1.35;g.box(PAINT,x,y+h/2,z-.7,w,h,1.5,RENDER);windowBay(g,x,y+h/2-.04,z+.05,.86,.94,c)
 for(const s of [-1,1])g.box(rc,x+s*.42,y+h+.26,z-.72,1.06,.09,1.9,SLATE,0,-s*.62)
 g.quad(PAINT,RENDER,[x-w/2,y+h,z+.05],[x+w/2,y+h,z+.05],[x,y+h+.52,z+.05],null,w,.5)
}
const builders={
 [COTTAGE](g){
  const w=9,d=6.4,b=.4,h=3.25,l=3;plinth(g,w,d,b);walls(g,w,d,b,h,STONE,0xa89d88);pitched(g,w,d,h,l,{gable:STONE,gc:0xa89d88,eave:.38,verge:.18})
  door(g,0,b,d/2,0x3d5a4c);for(const x of [-2.9,2.9]){windowBay(g,x,1.95,d/2,1.15,1.25,cream);dormer(g,x,h+.42,d/2-.62,cream,slate)}
  for(const s of [-1,1])g.box(slate,s*.55,3.02,d/2+.62,1.25,.09,1.3,SLATE,0,-s*.5);for(const s of [-1,1])g.box(oak,s*.95,1.5,d/2+1.1,.12,2.4,.12,TIMBER)
  steps(g,0,d/2+.1,b);lantern(g,1.05,2.2,d/2);sides(g,()=>{windowBay(g,0,h+.95,w/2,.8,.95,cream);windowBay(g,1.3,1.95,w/2,.95,1.1,cream)});for(const x of [-2.6,0,2.6])rear(g,x,1.95,d/2,1,1.1)
  chimney(g,-w/2+.55,0,h+1.6,h+l+1.05);chimney(g,w/2-.55,0,h+1.6,h+l+1.05);return [w,d,h+l]
 },
 [FARM](g){
  const w=10.4,d=7,b=.42,h=5.8,l=2.7;plinth(g,w,d,b);walls(g,w,d,b,h,RENDER);pitched(g,w,d,h,l,{})
  door(g,0,b,d/2,0x2f4358);g.box(stone,0,2.92,d/2+.42,1.9,.12,.9,STONE);for(const s of [-1,1])g.box(cream,s*.8,1.65,d/2+.72,.13,2.45,.13)
  for(const x of [-3.7,-1.9,1.9,3.7])windowBay(g,x,2,d/2,.98,1.42,cream);for(const x of [-3.7,-1.9,0,1.9,3.7])windowBay(g,x,4.55,d/2,.92,1.28,cream)
  steps(g,0,d/2+.1,b,1.8);lantern(g,-1.15,2.3,d/2);sides(g,()=>{windowBay(g,-1.6,2,w/2,.92,1.3,cream);windowBay(g,1.6,4.55,w/2,.92,1.2,cream);windowBay(g,0,h+1,w/2,.62,.72,cream)})
  for(const x of [-3.6,-1.2,1.2,3.6]){rear(g,x,2,d/2,.95,1.3);rear(g,x,4.55,d/2,.9,1.2)}
  for(const x of [-w/2,w/2])for(let i=0;i<11;i++)for(const z of [d/2])g.box(0xaaa190,x-Math.sign(x)*(i%2?.17:.25),b+.24+i*.49,z+.012,i%2?.36:.52,.44,.05,STONE)
  chimney(g,-w/2+.6,0,h+1.5,h+l+1);chimney(g,w/2-.6,0,h+1.5,h+l+1);return [w,d,h+l]
 },
 [BARN](g){
  const w=11.4,d=8,b=.5,h=4.1,l=3.3;plinth(g,w,d,b);walls(g,w,d,b,h,TIMBER,0x6d4634);pitched(g,w,d,h,l,{t:SHEET,c:tin,gable:TIMBER,gc:0x6d4634,eave:.45})
  g.box(0x2a1c14,0,1.95,d/2+.02,3.7,3,.06);for(const s of [-1,1]){g.box(0x7b5440,s*1.35,1.95,d/2+.11,1.75,2.95,.08,TIMBER);g.box(cream,s*1.35,1.95,d/2+.16,2.9,.11,.03,TIMBER,0,s*.96);for(const y of [.62,3.3])g.box(cream,s*1.35,y,d/2+.16,1.7,.12,.035)}
  g.box(iron,0,3.55,d/2+.15,4.4,.09,.07);for(const x of [-4.2,4.2])windowBay(g,x,2.3,d/2,.9,.8,cream);lantern(g,2.4,3.3,d/2)
  sides(g,()=>{g.box(0x2a1c14,0,h+.95,w/2+.02,1.3,1.5,.05);g.box(0x7b5440,0,h+.95,w/2+.06,1.2,1.4,.06,TIMBER);g.box(oak,0,h+2.35,w/2+.55,.16,.18,1.2,TIMBER)});for(const x of [-3,3])rear(g,x,2.3,d/2,.9,.8);return [w,d,h+l]
 },
 [CHALET](g){
  const w=10.2,d=8.4,b=.35,f=2.85,h=5.5,l=2.5;plinth(g,w,d,b);walls(g,w,d,b,f,STONE,0xa19a8c);walls(g,w+.12,d+.12,f,h,TIMBER);pitched(g,w+.12,d+.12,h,l,{gable:TIMBER,eave:1.25,verge:.95,c:0x55524e,pipes:false})
  door(g,-2.6,b,d/2,0x4b2f1d);for(const x of [.2,2.9])windowBay(g,x,1.75,d/2,1.25,1.2,cream);for(const x of [-3.4,-1.1,1.2,3.5])windowBay(g,x,4.35,d/2+.06,1,1.3,cream,0x4f6a4c)
  g.box(oak,0,f+.02,d/2+.62,w+.1,.14,1.25,TIMBER);railing(g,-w/2,w/2,f+.05,d/2+1.18,0x5d3f28);for(const x of [-w/2+.1,-w/4,0,w/4,w/2-.1]){g.box(oak,x,f-.35,d/2+.42,.13,.13,1,TIMBER,.7);g.box(oak,x,f+1.55,d/2+1.18,.12,2.9,.12,TIMBER)}
  for(let i=-3;i<=3;i++)g.box(i%2?0xb3373c:0xd9828a,i*1.38,f+.78,d/2+1.3,1.1,.2,.2,HEDGE);steps(g,-2.6,d/2+.1,b);lantern(g,-1.6,2.1,d/2)
  sides(g,()=>{windowBay(g,-2,1.75,w/2,1,1.1,cream);windowBay(g,1.8,4.35,w/2+.06,1,1.2,cream);windowBay(g,0,h+.95,w/2+.06,.8,.9,cream)});for(const x of [-3,0,3])rear(g,x,4.35,d/2+.06,1,1.2)
  chimney(g,2.4,-1.2,h+.8,h+l+1.1,.95);return [w,d,h+l]
 },
 [ADOBE](g){
  const w=10.6,d=8,b=.25,h=3.6;plinth(g,w,d,b);walls(g,w,d,b,h+.45,LIME);g.quad(0xa98d70,LIME,[-w/2,h,d/2],[w/2,h,d/2],[w/2,h,-d/2],[-w/2,h,-d/2],w,d)
  for(const [x,z,a,c] of [[0,d/2-.17,w,.34],[0,-d/2+.17,w,.34],[w/2-.17,0,.34,d],[-w/2+.17,0,.34,d]])g.box(PAINT,x,h+.36,z,a+.06,.3,c+.06,LIME)
  // An upper room set back over one end, and the roof beams that carry it.
  g.box(PAINT,-2.6,h+1.45,-1,4.8,2.9,5.4,LIME);g.box(PAINT,-2.6,h+2.98,-1,5,.26,5.6,LIME);for(let i=0;i<8;i++)g.box(oak,-4.6+i*1.32,h-.35,d/2+.2,.2,.2,.62,TIMBER);for(let i=0;i<4;i++)g.box(oak,-4.4+i*1.2,h+2.5,1.85,.17,.17,.45,TIMBER)
  door(g,1.3,b,d/2,0x2f6473);for(const x of [-3.4,-1.1,3.9])windowBay(g,x,1.85,d/2,.95,1.1,0x3b6f7c,0x3b6f7c);windowBay(g,-2.6,h+1.5,1.72,.95,1.1,0x3b6f7c)
  for(const x of [.1,2.6,5]){g.box(oak,x,1.3,d/2+2.5,.17,2.9,.17,TIMBER)}g.box(oak,2.55,2.78,d/2+2.5,5.4,.18,.18,TIMBER);for(let i=0;i<12;i++)g.box(oak,.05+i*.455,2.93,d/2+1.3,.09,.12,2.9,TIMBER)
  lantern(g,.4,2.2,d/2);sides(g,()=>{windowBay(g,-1.7,1.85,w/2,.85,1,0x3b6f7c);windowBay(g,1.9,1.85,w/2,.85,1,0x3b6f7c)});for(const x of [-3,1,3.4])rear(g,x,1.85,d/2,.85,.95)
  for(const [x,s] of [[4.6,.5],[-.2,.38]]){g.box(0xa7573a,x,.22+s*.4,d/2+.6,s,s*.95,s);g.box(0x4c6a34,x,.3+s*1.15,d/2+.6,s*1.3,s*.95,s*1.3,HEDGE)}
  chimney(g,3.8,-2.4,h,h+1.7,.7);return [w,d,h+2.6]
 },
 [VILLA](g){
  const w=10.2,d=7.2,b=.35,h=5.9,l=1.65;plinth(g,w,d,b);walls(g,w,d,b,h,LIME);pitched(g,w,d,h,l,{t:TILE,c:pantile,gable:LIME,eave:.62})
  door(g,0,b,d/2,0x5a3a26);for(const x of [-3.3,3.3])windowBay(g,x,1.95,d/2,1.1,1.5,0x4e6b5b,0x4e6b5b);for(const x of [-3.3,0,3.3])windowBay(g,x,4.55,d/2,1,1.45,0x4e6b5b,0x4e6b5b)
  g.box(0xb8ad98,0,3.34,d/2+.03,w+.05,.16,.14);g.box(iron,0,3.62,d/2+.62,2.3,.06,1.2);railingIron(g,0,3.65,d/2+1.2,2.3)
  steps(g,0,d/2+.1,b,1.8);lantern(g,1.1,2.3,d/2);sides(g,()=>{windowBay(g,-1.6,1.95,w/2,.9,1.3,0x4e6b5b,0x4e6b5b);windowBay(g,1.6,4.55,w/2,.9,1.3,0x4e6b5b,0x4e6b5b)});for(const x of [-3,0,3]){rear(g,x,1.95,d/2,.9,1.25);rear(g,x,4.55,d/2,.9,1.25)}
  chimney(g,2.7,-.9,h+.6,h+l+.9,.8);return [w,d,h+l]
 },
 [BUNGALOW](g){
  const w=9.4,d=6.6,b=.95,h=4,l=2.5;for(const x of [-w/2+.3,-w/4,0,w/4,w/2-.3])for(const z of [-d/2+.3,0,d/2-.3])g.box(oak,x,-.4,z,.26,2.6,.26,TIMBER)
  g.box(oak,0,b-.1,0,w+.1,.2,d+.1,TIMBER);walls(g,w,d,b,h,TIMBER);pitched(g,w,d,h,l,{t:SHEET,c:rust,gable:TIMBER,eave:.6,pipes:false});veranda(g,w,d/2,2.1,b,3.55,rust,SHEET)
  door(g,0,b,d/2,0x4a6d5d);for(const x of [-2.9,2.9])windowBay(g,x,2.45,d/2,1.35,1.3,cream,0x4a6d5d);steps(g,0,d/2+2.1,b,1.6);lantern(g,1.05,2.8,d/2)
  sides(g,()=>{for(const z of [-1.5,1.5])windowBay(g,z,2.45,w/2,1,1.2,cream,0x4a6d5d)});for(const x of [-2.8,0,2.8])rear(g,x,2.45,d/2,1.05,1.15)
  for(const x of [-3.6,3.6]){g.box(oak,x,b+.42,d/2+1,.62,.07,.6,TIMBER);g.box(oak,x,b+.75,d/2+.72,.62,.62,.06,TIMBER,-.2);for(const s of [-.27,.27])g.box(oak,x+s,b+.21,d/2+1,.06,.42,.5,TIMBER)}
  return [w,d,h+l]
 },
 [RANCH](g){
  const w=12.4,d=6.4,b=.4,h=3.3,l=1.75;plinth(g,w,d,b);walls(g,w,d,b,h,TIMBER);pitched(g,w,d,h,l,{t:SHEET,c:tin,gable:TIMBER,eave:.4});veranda(g,w,d/2,2.2,b,2.95,tin,SHEET)
  door(g,0,b,d/2,0x6b3d2a);for(const x of [-4.6,-2.3,2.3,4.6])windowBay(g,x,1.85,d/2,1.1,1.2,cream);lantern(g,1.05,2.2,d/2);sides(g,()=>{for(const z of [-1.5,1.5])windowBay(g,z,1.85,w/2,.95,1.1,cream)});for(const x of [-4,-1.4,1.4,4])rear(g,x,1.85,d/2,1,1.05)
  chimney(g,-w/2+.3,-.6,-.6,h+l+.8,1.2);return [w,d,h+l]
 },
 [SHED](g){
  const w=3.4,d=2.7;plinth(g,w,d,.15);walls(g,w,d,.15,2.15,TIMBER,0x6f5a45);pitched(g,w,d,2.15,.85,{gable:TIMBER,gc:0x6f5a45,eave:.22,verge:.18,pipes:false,t:SHEET,c:tin});g.box(0x574434,-.6,1.08,d/2+.03,.9,1.85,.06,TIMBER);windowBay(g,.85,1.35,d/2,.6,.6,cream);return [w,d,3]
 }
}
function railingIron(g,x,y,z,w){g.box(iron,x,y+.95,z,w,.045,.05);for(let i=0;i<=16;i++)g.box(iron,x-w/2+w*i/16,y+.48,z,.022,.95,.022);for(const s of [-1,1]){g.box(iron,x+s*w/2,y+.95,z-.58,.045,.045,1.16);for(let i=1;i<8;i++)g.box(iron,x+s*w/2,y+.48,z-i*.145,.022,.95,.022)}}
// front: how far steps, porch or awning reach out before the front wall.
export const reach=(g,d)=>{let z=0;for(let i=2;i<g.pos.length;i+=3)z=max(z,g.pos[i]);return max(0,z-d/2)}
export function homestead(kind){const g=new Masonry(),[w,d,h]=builders[kind](g);return {id:'home'+kind,geometry:g.geometry(),w,d,h,front:reach(g,d)}}
// Yard pieces that stand around the houses.
export function yard(kind){
 const g=new Masonry()
 if(kind==='woodpile'){for(let i=0;i<9;i++)for(let j=0;j<5;j++)g.box([0x8a6a47,0x755436,0x9a7a55][(i*7+j*5)%3],-1+i*.245+(j%2)*.11,.14+j*.2,0,.2,.19,.85+.06*((i+j)%3),TIMBER,0,.4*((i*3+j)%4));for(const s of [-1,1])g.box(oak,s*1.26,.62,0,.1,1.3,.1,TIMBER);g.box(tin,0,1.3,0,2.8,.05,1.15,SHEET,.1)}
 else if(kind==='fence'){for(const x of [-1.2])g.box(0x7c6a55,x,.45,0,.11,1.25,.11,TIMBER);for(const y of [.38,.7,1])g.box(0x857361,0,y,.05,2.44,.095,.035,TIMBER)}
 else if(kind==='beds')for(const x of [-1.25,1.25]){g.box(oak,x,.14,0,2,.32,3.4,TIMBER);g.box(0x35261a,x,.3,0,1.88,.06,3.28,HEDGE);for(let i=0;i<4;i++)for(let j=0;j<8;j++)g.box([0x55762f,0x6d8a3a,0x3f6230][(i+(x>0))%3],x-.7+i*.46,.42,-1.4+j*.4,.24,.26+.05*((i*j)%3),.24,HEDGE,0,(i+j)*.7,.2)}
 return {id:kind,geometry:g.geometry()}
}
