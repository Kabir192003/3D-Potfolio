// The wider garage. Same units and fields as cars.js. Engine output, weight, size,
// gearing and limits are the makers' figures; tyre friction and drag are set so the
// performance test meets published road tests. A car joins the garage once its body
// is in models/ (see cars.js).
// Chassis settings shared by cars of one kind, before a car's own figures.
const kinds={
 super:{group:'super',cg:.45,belly:.25,wheelInertia:1.5,inertia:.15,spool:.5,lag:.18,shift:.05,efficiency:.89,converter:1,lock:.42,peak:[.1,.1],loose:.8,brakes:1.8,bias:.56,ride:[2.3,2.5],damp:[.42,.7],travel:[.075,.07],lean:1.6,bar:.5,steer:.55},
 hatch:{group:'hatch',cg:.53,belly:.28,wheelInertia:1.05,inertia:.17,spool:.4,lag:.34,shift:.17,efficiency:.86,converter:1,lock:.32,peak:[.1,.112],loose:.88,brakes:1.5,bias:.67,ride:[1.95,2.05],damp:[.38,.62],travel:[.09,.095],lean:3,bar:.44,steer:.55},
 saloon:{group:'saloon',cg:.55,belly:.27,wheelInertia:2,inertia:.3,spool:.45,lag:.26,shift:.11,efficiency:.87,converter:1.3,lock:.36,peak:[.1,.112],loose:.86,brakes:1.5,bias:.6,ride:[1.5,1.6],damp:[.4,.64],travel:[.1,.1],lean:3.2,bar:.54,steer:.6},
 suv:{group:'suv',cg:.76,belly:.4,wheelInertia:2.4,inertia:.26,spool:.5,lag:.24,shift:.13,efficiency:.87,converter:1.4,lock:.32,peak:[.105,.14],loose:1,brakes:1.35,bias:.62,ride:[1.5,1.6],damp:[.36,.58],travel:[.12,.14],lean:4.8,bar:.56,steer:.53}
}
// The torque curve runs a little past the limiter, so the gearbox sees the engine reach it.
const car=(own,kind='suv')=>{const [rpm,nm]=own.torque.at(-1),end=own.redline*1.03;return {lift:0,reverse:own.gears[0]*(own.electric?1:.9),...kinds[kind],...own,torque:rpm<end?[...own.torque,[end,nm*.85]]:own.torque}}
// Toyota's six-speed and 2.8 diesel, Ford's ten-speed and 3.0 V6 diesel.
const ac60=[3.6,2.09,1.488,1,.687,.58],r80=[4.696,2.985,2.146,1.769,1.52,1.275,1,.854,.689,.636]
const tnga=[[800,240],[1200,380],[1600,500],[2800,500],[3000,477],[3400,421],[3900,330],[4200,250]],lion=[[800,290],[1300,470],[1750,600],[2250,600],[2700,585],[3250,540],[3800,440],[4300,330],[4500,270]]
export const roster={
 fortuner:car({
  name:'Toyota Fortuner 2.8',kind:'Diesel SUV',about:'2.8 litre turbo diesel four, 201 hp and 500 Nm, four-wheel drive on a ladder frame.',
  sheet:{power:201,weight:2180},mass:2260,front:.54,base:2.745,track:1.55,paint:0x8d9196,body:{rim:0xd3d5d6,shine:.36,caliper:0x55585b,tread:'road',pipes:[[-2.2,-.42,.5]],plates:[[2.377,-.19,.47,.115,0,1],[-2.352,.262,.47,.13,.187,-1]]},size:[4.795,1.855,1.835],tyre:.389,cg:.78,belly:.41,
  torque:tnga,idle:750,redline:4200,launch:1900,converter:1.5,spool:.55,lag:.3,shift:.2,inertia:.34,
  gears:ac60,final:3.909,split:.4,drag:1.24,limit:180,grip:[.83,.8],hook:.9,efficiency:.845,travel:[.17,.2],ride:[1.4,1.5],lean:5.6,loose:1.1,brakes:1.2
 }),
 hilux:car({group:'pickup',
  name:'Toyota Hilux Revo Prerunner',kind:'Pickup truck',about:'The Fortuner’s 2.8 litre diesel in a rear-wheel drive pickup: 201 hp and 500 Nm.',
  sheet:{power:201,weight:1990},mass:2070,front:.58,base:3.085,track:1.54,paint:0x2a2b2e,body:{rim:0xd0d2d4,shine:.32,caliper:0x55585b,tread:'road',pipes:[[-2.4,-.42,.5]]},size:[5.325,1.855,1.815],tyre:.3845,cg:.76,belly:.42,
  torque:tnga,idle:750,redline:4200,launch:1900,converter:1.5,spool:.55,lag:.3,shift:.2,inertia:.34,
  gears:ac60,final:3.583,split:0,drag:1.12,limit:195,grip:[.82,.78],hook:.92,efficiency:.89,travel:[.17,.21],ride:[1.45,1.55],lean:5.4,loose:1.08,brakes:1.2
 }),
 everest:car({
  name:'Ford Everest Sport',kind:'Diesel SUV',about:'3.0 litre V6 turbo diesel, 247 hp and 600 Nm, ten gears and four-wheel drive.',
  sheet:{power:247,weight:2454},mass:2535,front:.52,base:2.9,track:1.62,paint:0x1d4f9e,body:{rim:0x26282b,shine:.34,caliper:0x3a3c3f,tread:'road',pipes:[[-2.2,-.42,.5]],plates:[[2.392,-.24,.47,.115,0,1],[-2.566,.1,.47,.12,0,-1]]},size:[4.914,1.923,1.842],tyre:.394,cg:.79,belly:.42,
  torque:lion,idle:700,redline:4500,launch:1900,converter:1.4,spool:.55,lag:.26,shift:.17,inertia:.34,
  gears:r80,final:3.73,split:.42,drag:1.22,limit:180,grip:[.85,.82],hook:.9,efficiency:.825,travel:[.16,.19],ride:[1.45,1.55],lean:5.2,loose:1.1,brakes:1.25
 }),
 ranger:car({group:'pickup',
  name:'Ford Ranger Sport V6',kind:'Pickup truck',about:'3.0 litre V6 turbo diesel, 247 hp and 600 Nm, ten gears and four-wheel drive.',
  sheet:{power:247,weight:2346},mass:2425,front:.56,base:3.27,track:1.62,paint:0x122a63,body:{rim:0xd0d2d4,shine:.3,satin:0x8b8f93,tread:'terrain',pipes:[[-2.4,-.42,.5]],plates:[[2.586,-.25,.47,.115,0,1],[-2.752,-.152,.47,.12,0,-1]]},size:[5.37,1.918,1.884],tyre:.3944,cg:.78,belly:.43,
  torque:lion,idle:700,redline:4500,launch:1900,converter:1.4,spool:.55,lag:.26,shift:.17,inertia:.34,
  gears:r80,final:3.73,split:.42,drag:1.22,limit:180,grip:[.83,.8],hook:.9,efficiency:.8,travel:[.17,.21],ride:[1.45,1.55],lean:5.4,loose:1.1,brakes:1.25
 }),
 // 113 kW from 3,400 rpm up; one gear, and the motor drives the rear wheels.
 hondae:car({
  name:'Honda e Advance',kind:'Electric city car',about:'Electric motor in the back, 152 hp and 315 Nm, one gear, rear-wheel drive.',electric:true,
  sheet:{power:152,weight:1543},mass:1620,front:.5,cg:.5,base:2.538,track:1.505,paint:0xf1f2ef,body:{roof:0x0b0c0e,rim:0x141516,shine:.4,tread:'road',pipes:[]},size:[3.894,1.752,1.512],tyre:.3155,
  torque:[[0,315],[3425,315],[4500,240],[6000,180],[8000,135],[10000,108],[12000,90]],idle:60,redline:12400,launch:60,spool:1,lag:.02,shift:.05,inertia:.05,
  gears:[9.54],final:1,split:0,drag:.68,limit:145,grip:[1.02,.95],hook:1.1,efficiency:.87,steer:.68,lean:3.6
 },'hatch'),
 // Output, weight, size and 0-100 km/h are Mercedes-Benz figures; the quarter mile is that of road tests.
 gls:car({
  name:'Mercedes-Benz GLS 580',kind:'Luxury SUV',about:'4.0 litre twin-turbo V8, 483 hp and 700 Nm, nine gears, all-wheel drive and three rows of seats.',
  sheet:{power:483,weight:2505},mass:2585,front:.52,cg:.74,base:3.135,track:1.68,paint:0xe4e5e3,body:{rim:0x9da0a4,shine:.3,caliper:0x55585b,tread:'road',pipes:[[-2.6,-.45,.62],[-2.6,-.45,-.62]],plates:[[2.52,-.257,.506,.122,.407,1],[-2.655,.1,.47,.115,0,-1]]},size:[5.21,1.956,1.823],tyre:.407,belly:.36,
  torque:[[800,320],[1200,520],[2000,700],[4000,700],[5000,672],[5500,626],[6000,540],[6400,450]],idle:680,redline:6300,launch:2500,
  gears:[5.35,3.24,2.25,1.64,1.21,1,.87,.72,.60],final:3.27,split:.42,drag:.6,limit:250,grip:[.98,.9],hook:.94,efficiency:.86,lean:4.2,brakes:1.35
 }),
 s65:car({
  name:'Mercedes-AMG S 65',kind:'Luxury saloon',about:'6.0 litre twin-turbo V12, 621 hp and 1,000 Nm, seven gears, rear-wheel drive.',
  sheet:{power:621,weight:2250},mass:2330,front:.53,base:3.165,track:1.63,paint:0x0b0c0f,body:{rim:0xa3a6aa,shine:.28,caliper:0x9d1016,tread:'sport',pipes:[[-2.75,-.45,.54],[-2.75,-.45,-.54]]},size:[5.29,1.905,1.49],tyre:.356,
  torque:[[800,420],[1400,760],[2300,1000],[4300,1000],[4800,930],[5400,815],[6000,690],[6400,560]],idle:650,redline:6300,launch:2300,
  gears:[4.38,2.86,1.92,1.37,1,.82,.73],final:2.65,split:0,drag:.42,limit:300,grip:[1.06,.95],hook:1.3,efficiency:.87
 },'saloon'),
 // Weight, output, 0-100 and 0-200 km/h, top speed and braking are McLaren's figures. The front wheels are an inch smaller.
 mclaren:car({
  name:'McLaren 765LT',kind:'Supercar',about:'4.0 litre twin-turbo V8, 755 hp and 800 Nm in a carbon tub, seven gears, rear-wheel drive.',
  sheet:{power:755,weight:1339},mass:1415,front:.42,base:2.67,track:1.59,paint:0xe0530a,body:{roof:0x0d0e10,rim:0x2c2e31,shine:.3,caliper:0xd8480a,tread:'sport',front:.948,halo:.42,pipes:[[-2.2,-.1,.12]]},size:[4.6,1.93,1.16],tyre:.345,
  torque:[[1000,330],[2000,520],[3000,680],[4000,765],[5500,800],[6500,775],[7500,717],[8200,630],[8500,540]],idle:900,redline:8450,launch:4300,
  gears:[3.98,2.61,1.91,1.48,1.16,.91,.69],final:3.6,split:0,drag:.58,lift:-.9,limit:330,grip:[1.29,1.2],hook:1.09,efficiency:.85
 },'super')
}
