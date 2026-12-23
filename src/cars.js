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
  mass:2730,front:.54,cg:.80,base:2.89,track:1.638,paint:0x17191c,body:{accent:0x17191c,rim:0x2b2d30,caliper:0xb01218,tread:'sport',pipes:[[-.35,-.42,.98]]},size:[4.87,1.98,1.97],belly:.40,tyre:.396,wheelInertia:2.4,
  torque:g63,idle:700,redline:6800,launch:2600,inertia:.28,spool:.22,lag:.35,
  gears:[5.35,3.24,2.25,1.64,1.21,1,.87,.72,.60],reverse:4.8,final:3.27,shift:.12,efficiency:.87,split:.40,converter:1,lock:.35,
  drag:1.77,lift:0,limit:220,grip:[1.06,.96],peak:[.10,.135],loose:1,brakes:1.4,bias:.62,
  ride:[1.6,1.7],damp:[.36,.6],travel:[.11,.13],lean:4.9,bar:.57,steer:.52
 },
 raptor:{
  group:'suv',name:'Ford F-150 Raptor',kind:'Pickup truck',about:'Twin-turbo 3.5 litre V6, 450 hp, long-travel desert suspension.',
  sheet:{zero:5.8,power:450,weight:2660},
  mass:2740,front:.57,cg:.80,base:3.693,track:1.869,paint:0x174a94,body:{rim:0x26282b,caliper:0xa3141a,tread:'terrain',pipes:[[-3.0,-.42,.72]]},size:[5.91,2.2,2.03],belly:.46,tyre:.436,wheelInertia:3.1,
  torque:[[800,280],[1000,350],[1500,500],[2000,610],[2500,670],[3000,691],[3500,685],[4000,665],[5000,610],[5850,548],[6200,470]],
  idle:650,redline:6050,launch:2400,inertia:.24,spool:.45,lag:.42,
  gears:[4.696,2.985,2.146,1.769,1.52,1.275,1,.854,.689,.636],reverse:4.866,final:4.10,shift:.18,efficiency:.87,split:.32,converter:1.75,lock:.3,
  drag:1.75,lift:0,limit:193,grip:[.755,.82],peak:[.13,.17],loose:1.2,brakes:1.15,bias:.62,
  ride:[1.25,1.35],damp:[.32,.52],travel:[.24,.2],lean:6.4,bar:.58,steer:.56
 },
 huracan:{
  group:'super',name:'Lamborghini Huracán EVO',kind:'Supercar',about:'Naturally aspirated 5.2 litre V10, 640 PS at 8,000 rpm, all-wheel drive.',
  sheet:{zero:2.8,power:631,weight:1560},
  mass:1640,front:.43,cg:.45,base:2.62,track:1.644,paint:0x5fa80e,body:{rim:0x1d1e20,tread:'sport',pipes:[[-2.05,-.42,.42]]},size:[4.52,1.93,1.17],belly:.25,tyre:.3455,wheelInertia:1.5,
  torque:[[1000,290],[2000,385],[3000,440],[4000,490],[5000,540],[6000,585],[6500,600],[7000,595],[8000,561],[8500,520],[8700,480]],
  idle:900,redline:8650,launch:4600,inertia:.16,spool:1,lag:.05,
  // Overall ratios of the DL800 gearbox: 15.332, 10.193, 7.40, 5.58, 4.39, 3.48, 2.57.
  gears:[15.332,10.193,7.404,5.579,4.394,3.482,2.572],reverse:14.2,final:1,shift:.05,efficiency:.89,split:.36,converter:1,lock:.45,
  drag:.84,lift:-.42,limit:325,grip:[1.27,1.2],peak:[.10,.10],loose:.8,brakes:1.8,bias:.56,
  ride:[2.3,2.5],damp:[.42,.7],travel:[.075,.07],lean:1.7,bar:.50,steer:.55
 },
 mini:{
  group:'hatch',name:'Mini Cooper S',kind:'Hot hatch',about:'Turbocharged 2.0 litre four, 189 hp, front-wheel drive.',
  sheet:{zero:6.9,power:189,weight:1250},
  mass:1330,front:.62,cg:.54,base:2.495,track:1.493,paint:0xc4161c,
  body:{accent:0xf2f0ea,pipes:[[-1.83,-.48,.055]],rim:0xc2c5c8,plates:[[-1.735,-.055,.5,.11,-.05,-1],[1.935,-.337,.44,.095,-.05,1]]},size:[3.85,1.73,1.41],belly:.29,tyre:.308,wheelInertia:.95,
  torque:[[800,130],[1000,185],[1250,280],[4600,280],[5000,269],[6000,224],[6500,185]],
  idle:750,redline:6400,launch:2200,inertia:.17,spool:.35,lag:.5,
  gears:[4.459,2.508,1.556,1.142,.851,.672],reverse:3.185,final:3.502,shift:.2,efficiency:.83,split:1,converter:1.12,lock:.18,
  drag:.66,lift:0,limit:233,grip:[1.2,1.08],peak:[.10,.115],loose:.88,brakes:1.5,bias:.68,
  ride:[1.9,2.0],damp:[.38,.62],travel:[.09,.1],lean:3.4,bar:.44,steer:.55
 }
}
// The classes of the garage, in order.
export const groups={hyper:'Hypercars',super:'Supercars',gt:'Grand tourers',sport:'Sports cars',muscle:'Muscle cars',hatch:'Hot hatches',suv:'SUVs and pickups'}
// The page offers a car of the wider garage once its body has been built. Tests see them all.
const built=typeof __BODIES__==='undefined'?null:new Set(__BODIES__)
for(const [id,c] of Object.entries(roster))if(!built||built.has(id))cars[id]=c
for(const id in cars)if(credits[id])cars[id].credit=credits[id]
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
