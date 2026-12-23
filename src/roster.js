// The wider garage. Same units and fields as cars.js. Engine output, weight, size,
// gearing and limits are the makers' figures; tyre friction and drag are set so the
// performance test meets published road tests. A car joins the garage once its body
// is in models/ (see cars.js).
// Chassis settings shared by all of them, before a car's own figures.
const suv={group:'suv',cg:.76,belly:.4,wheelInertia:2.4,inertia:.26,spool:.5,lag:.24,shift:.13,efficiency:.87,converter:1.4,lock:.32,peak:[.105,.14],loose:1,brakes:1.35,bias:.62,ride:[1.5,1.6],damp:[.36,.58],travel:[.12,.14],lean:4.8,bar:.56,steer:.53}
// The torque curve runs a little past the limiter, so the gearbox sees the engine reach it.
const car=own=>{const [rpm,nm]=own.torque.at(-1),end=own.redline*1.03;return {lift:0,reverse:own.gears[0]*.9,...suv,...own,torque:rpm<end?[...own.torque,[end,nm*.85]]:own.torque}}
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
  sheet:{power:247,weight:2454},mass:2535,front:.52,base:2.9,track:1.62,paint:0x1d4f9e,body:{rim:0x26282b,shine:.34,caliper:0x3a3c3f,tread:'road',pipes:[[-2.2,-.42,.5]]},size:[4.914,1.923,1.842],tyre:.394,cg:.79,belly:.42,
  torque:lion,idle:700,redline:4500,launch:1900,converter:1.4,spool:.55,lag:.26,shift:.17,inertia:.34,
  gears:r80,final:3.73,split:.42,drag:1.22,limit:180,grip:[.85,.82],hook:.9,efficiency:.825,travel:[.16,.19],ride:[1.45,1.55],lean:5.2,loose:1.1,brakes:1.25
 }),
 ranger:car({group:'pickup',
  name:'Ford Ranger Sport V6',kind:'Pickup truck',about:'3.0 litre V6 turbo diesel, 247 hp and 600 Nm, ten gears and four-wheel drive.',
  sheet:{power:247,weight:2346},mass:2425,front:.56,base:3.27,track:1.62,paint:0x122a63,body:{rim:0xd0d2d4,shine:.3,satin:0x8b8f93,tread:'terrain',pipes:[[-2.4,-.42,.5]]},size:[5.37,1.918,1.884],tyre:.3944,cg:.78,belly:.43,
  torque:lion,idle:700,redline:4500,launch:1900,converter:1.4,spool:.55,lag:.26,shift:.17,inertia:.34,
  gears:r80,final:3.73,split:.42,drag:1.22,limit:180,grip:[.83,.8],hook:.9,efficiency:.8,travel:[.17,.21],ride:[1.45,1.55],lean:5.4,loose:1.1,brakes:1.25
 })
}
