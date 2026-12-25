// Every vehicle in SI units: metres, kilograms, newton metres, radians.
// Power, torque, gearing, weights, sizes and drag are published figures. Tyre
// friction is set from measured stopping distances and skidpad results, which
// the performance test checks against (see performance-test.js).
// sheet: what the garage shows. The 0–100 km/h time is the one measured in this game.
// mass includes the driver and fuel. torque: [rpm, Nm] at full throttle. split: share of drive at the front axle.
// front: share of the weight on the front axle. grip: [braking, cornering] on dry
// asphalt. ride: [front, rear] spring frequency in Hz. travel: [bump, droop].
// belly: height of the hull over the road, between the wheels. lean: body roll in degrees at 1 g. bar: share of the roll stiffness in front.
import {roster} from './roster.js'
import {credits} from './credits.js'
const g63=[[800,300],[1000,420],[1500,620],[2000,790],[2500,850],[3500,850],[4500,800],[5500,740],[6000,684],[6500,610],[7000,500]]
export const cars={
 highland:{
  group:'suv',name:'Highland 19',kind:'Off-road SUV',about:'The house car. A V8 off-roader in the class of the AMG G 63, on taller all-terrain tyres.',
  sheet:{zero:4.6,power:519,weight:2540},
  mass:2620,front:.52,cg:.82,base:2.944,track:1.66,size:[4.8,2.12,2.0],belly:.44,tyre:.457,wheelInertia:2.6,
  torque:g63.map(([rpm,nm])=>[rpm,nm*.9]),idle:700,redline:6800,launch:2600,inertia:.28,spool:.22,lag:.35,
  gears:[5.35,3.24,2.25,1.64,1.21,1,.87,.72,.60],reverse:4.8,final:3.7,shift:.14,efficiency:.86,split:.42,converter:1,lock:.35,
  drag:1.72,lift:0,limit:220,grip:[1.0,.92],peak:[.11,.15],loose:1.14,brakes:1.35,bias:.62,
  ride:[1.5,1.6],damp:[.34,.56],travel:[.16,.17],lean:5.6,bar:.56,steer:.66
 },
 g63:{
  group:'suv',name:'Mercedes-AMG G 63',kind:'Performance SUV',about:'Twin-turbo 4.0 litre V8, 577 hp, all-wheel drive.',
  sheet:{zero:4.2,power:577,weight:2650},
  mass:2730,front:.54,cg:.80,base:2.89,track:1.638,paint:0x17191c,body:{smoke:true,chrome:0x7b8086,trim:1,rings:[2.128,.133,.612,.088],rim:0x2b2d30,caliper:0xb01218,tread:'sport',pipes:[[-.35,-.42,.98]]},size:[4.87,1.98,1.97],belly:.40,tyre:.396,wheelInertia:2.4,
  torque:g63,idle:700,redline:6800,launch:2600,inertia:.28,spool:.22,lag:.35,
  gears:[5.35,3.24,2.25,1.64,1.21,1,.87,.72,.60],reverse:4.8,final:3.27,shift:.12,efficiency:.87,split:.40,converter:1,lock:.35,
  drag:1.77,lift:0,limit:220,grip:[1.06,.96],peak:[.10,.135],loose:1,brakes:1.4,bias:.62,
  ride:[1.6,1.7],damp:[.36,.6],travel:[.11,.13],lean:4.9,bar:.57,steer:.52
 },
}
// The classes of the garage, in order.
export const groups={super:'Supercars',coupe:'Sports coupes',saloon:'Saloons',hatch:'Hatchbacks',suv:'SUVs',pickup:'Pickups'}
// The page offers a car of the wider garage once its body has been built. Tests see them all.
const built=typeof __BODIES__==='undefined'?null:new Set(__BODIES__)
for(const [id,c] of Object.entries(roster))if(!built||built.has(id))cars[id]=c
// The game's own touch on top of the road tests, the same for every car: tyres that bite harder
// under the brakes, hold a tighter line and follow more lock. Engines and gearing stay as published.
export const feel={halt:1.74,corner:1.564,lock:1.61}
for(const c of Object.values(cars)){c.grip=[c.grip[0],c.grip[1]*feel.corner];c.steer*=feel.lock;c.halt=feel.halt;c.brakes*=feel.halt}
for(const id in cars)if(credits[id])cars[id].credit=credits[id]
// What the garage offers. The Highland is only the stand-in when a body fails to load.
export const garage=Object.keys(cars).filter(id=>id!=='highland')
export const G=9.81
// The published road tests are met on the test pad, at 1. The roads of the game
// are fresh race asphalt with more bite. Slack widens the slip at which loose ground gives its best grip.
// Roll is the rolling resistance as a share of the weight.
export const surfaces={
 pad:{grip:1,slack:1,roll:.013},asphalt:{grip:1.16,slack:1,roll:.013},dirt:{grip:.82,slack:1.5,roll:.02},gravel:{grip:.74,slack:1.8,roll:.028},
 clay:{grip:.66,slack:1.6,roll:.035},grass:{grip:.67,slack:1.6,roll:.045},scrub:{grip:.56,slack:1.8,roll:.06},
 rocks:{grip:.8,slack:1.4,roll:.035},logs:{grip:.72,slack:1.4,roll:.035},water:{grip:.55,slack:1.6,roll:.05},
 mud:{grip:.48,slack:2.4,roll:.09},slush:{grip:.42,slack:2.6,roll:.1},sand:{grip:.55,slack:2.6,roll:.1},
 ash:{grip:.56,slack:2.2,roll:.07},snow:{grip:.38,slack:2,roll:.055},ice:{grip:.16,slack:1.3,roll:.012}
}
