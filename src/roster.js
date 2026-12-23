// The wider garage. Same units and fields as cars.js. Engine output, weight, size,
// gearing and limits are the makers' figures; tyre friction and drag are set so the
// performance test meets published road tests. A car joins the garage once its body
// is in models/ (see cars.js).
// hook: how much harder the driven tyres grip at a launch than the car brakes, from wider
// rear tyres and launch control.
// Chassis settings shared by cars of one kind, before a car's own figures.
const kinds={
 hyper:{group:'hyper',cg:.44,belly:.24,wheelInertia:1.5,inertia:.15,spool:.62,lag:.16,shift:.05,efficiency:.9,converter:1,lock:.45,peak:[.1,.098],loose:.78,brakes:1.9,bias:.56,ride:[2.5,2.7],damp:[.44,.74],travel:[.07,.065],lean:1.4,bar:.5,steer:.55},
 super:{group:'super',cg:.45,belly:.25,wheelInertia:1.5,inertia:.16,spool:.5,lag:.2,shift:.06,efficiency:.89,converter:1,lock:.42,peak:[.1,.1],loose:.8,brakes:1.8,bias:.56,ride:[2.3,2.5],damp:[.42,.7],travel:[.075,.07],lean:1.7,bar:.5,steer:.55},
 gt:{group:'gt',cg:.49,belly:.27,wheelInertia:1.7,inertia:.2,spool:.42,lag:.26,shift:.09,efficiency:.88,converter:1,lock:.36,peak:[.1,.108],loose:.84,brakes:1.6,bias:.6,ride:[1.95,2.05],damp:[.4,.64],travel:[.085,.08],lean:2.3,bar:.53,steer:.55},
 sport:{group:'sport',cg:.5,belly:.27,wheelInertia:1.2,inertia:.16,spool:.5,lag:.24,shift:.12,efficiency:.88,converter:1,lock:.36,peak:[.1,.108],loose:.86,brakes:1.6,bias:.6,ride:[2,2.1],damp:[.4,.66],travel:[.085,.085],lean:2.4,bar:.52,steer:.56},
 muscle:{group:'muscle',cg:.54,belly:.28,wheelInertia:1.8,inertia:.24,spool:.8,lag:.1,shift:.12,efficiency:.86,converter:1.3,lock:.34,peak:[.105,.12],loose:.88,brakes:1.45,bias:.62,ride:[1.65,1.7],damp:[.36,.6],travel:[.1,.1],lean:3.4,bar:.56,steer:.55},
 hatch:{group:'hatch',cg:.53,belly:.28,wheelInertia:1.05,inertia:.17,spool:.4,lag:.34,shift:.17,efficiency:.86,split:1,converter:1,lock:.32,peak:[.1,.112],loose:.88,brakes:1.5,bias:.67,ride:[1.95,2.05],damp:[.38,.62],travel:[.09,.095],lean:3,bar:.44,steer:.55},
 suv:{group:'suv',cg:.76,belly:.4,wheelInertia:2.4,inertia:.26,spool:.5,lag:.24,shift:.13,efficiency:.87,converter:1.4,lock:.32,peak:[.105,.14],loose:1,brakes:1.35,bias:.62,ride:[1.5,1.6],damp:[.36,.58],travel:[.12,.14],lean:4.8,bar:.56,steer:.53}
}
// The torque curve runs a little past the limiter, so the gearbox sees the engine reach it.
const car=(kind,own)=>{const [rpm,nm]=own.torque.at(-1),end=own.redline*1.03;return {lift:0,reverse:own.gears[0]*.9,...kinds[kind],...own,torque:rpm<end?[...own.torque,[end,nm*.85]]:own.torque}}
// Gearboxes used by more than one of the cars.
const zf8=[4.714,3.143,2.106,1.667,1.285,1,.839,.667],ssg=[3.98,2.61,1.91,1.48,1.16,.91,.69],isr=[3.909,2.438,1.81,1.458,1.185,.967,.844]
const dl800=[15.332,10.193,7.404,5.579,4.394,3.482,2.572],mct9=[5.35,3.24,2.25,1.64,1.21,1,.87,.72,.6]
export const roster={
 spyder918:car('hyper',{
  name:'Porsche 918 Spyder',kind:'Hybrid hypercar',about:'4.6 litre V8 with an electric motor on each axle, 887 hp together, all-wheel drive.',
  sheet:{power:887,weight:1674},mass:1755,front:.43,base:2.73,track:1.638,size:[4.64,1.94,1.17],tyre:.356,
  torque:[[800,690],[1500,790],[3000,865],[5000,880],[6500,880],[7500,815],[8500,743],[9150,660]],idle:850,redline:9100,launch:4200,spool:.95,lag:.05,
  gears:[3.91,2.29,1.58,1.19,.97,.83,.67],final:3.09,split:.36,drag:0.7,lift:-.75,limit:345,grip:[1.36,1.27],hook:1.068,efficiency:0.815
 }),
 p1:car('hyper',{
  name:'McLaren P1',kind:'Hybrid hypercar',about:'3.8 litre twin-turbo V8 and an electric motor, 903 hp together, rear-wheel drive.',
  sheet:{power:903,weight:1490},mass:1570,front:.43,base:2.67,track:1.631,size:[4.588,1.946,1.188],tyre:.3485,
  torque:[[1000,480],[2000,760],[3000,880],[4000,900],[5500,900],[7000,888],[7500,860],[8250,740]],idle:900,redline:8250,launch:4200,spool:.78,lag:.1,
  gears:ssg,final:3.31,split:0,drag:0.7,lift:-1.1,limit:350,grip:[1.36,1.3],hook:1.105,efficiency:0.805
 }),
 senna:car('hyper',{
  name:'McLaren Senna',kind:'Track hypercar',about:'4.0 litre twin-turbo V8, 789 hp in 1,345 kg, and 800 kg of downforce at 250 km/h.',
  sheet:{power:789,weight:1345},mass:1425,front:.425,base:2.67,track:1.631,size:[4.744,1.958,1.229],tyre:.3485,
  torque:[[1000,330],[2000,520],[3000,680],[4000,745],[5500,800],[6700,800],[7250,775],[8000,690],[8500,600]],idle:900,redline:8450,launch:4400,
  gears:ssg,final:3.31,split:0,drag:0.95,lift:-2.6,limit:335,grip:[1.257,1.36],hook:1.125,efficiency:0.855
 }),
 sian:car('hyper',{
  name:'Lamborghini Sián FKP 37',kind:'Hybrid hypercar',about:'6.5 litre V12 with a supercapacitor boost, 807 hp, all-wheel drive.',
  sheet:{power:807,weight:1595},mass:1760,front:.43,base:2.7,track:1.71,size:[4.98,2.101,1.133],tyre:.355,
  torque:[[1000,380],[2000,490],[3000,570],[4000,630],[5000,675],[5500,695],[6750,720],[7500,705],[8500,676],[8700,640]],idle:950,redline:8650,launch:4800,spool:1,lag:.05,
  gears:isr,final:2.867,split:.38,drag:0.783,lift:-.8,limit:350,grip:[1.33,1.26],hook:0.885,efficiency:0.9
 }),
 centenario:car('hyper',{
  name:'Lamborghini Centenario',kind:'V12 hypercar',about:'6.5 litre V12 at 8,500 rpm, 759 hp, all-wheel drive. Forty were made.',
  sheet:{power:759,weight:1520},mass:1690,front:.43,base:2.7,track:1.71,size:[4.924,2.062,1.143],tyre:.355,
  torque:[[1000,370],[2000,470],[3000,550],[4000,620],[5000,675],[5500,690],[6750,685],[7500,668],[8500,636],[8700,600]],idle:950,redline:8650,launch:4800,spool:1,lag:.05,
  gears:isr,final:2.867,split:.38,drag:0.785,lift:-.7,limit:350,grip:[1.33,1.25],hook:0.88,efficiency:0.9
 }),
 lykan:car('hyper',{
  name:'W Motors Lykan HyperSport',kind:'Hypercar',about:'3.7 litre twin-turbo flat six, 780 hp and 960 Nm, rear-wheel drive. Seven were made.',
  sheet:{power:770,weight:1380},mass:1465,front:.41,base:2.625,track:1.6,size:[4.48,1.944,1.17],tyre:.36,
  torque:[[1000,330],[2000,560],[3000,830],[4000,960],[5000,940],[6000,860],[7100,743],[7600,620]],idle:900,redline:7550,launch:4300,spool:.45,lag:.26,
  gears:[3.15,1.89,1.36,1.06,.85,.67],final:3.44,split:0,drag:0.6,lift:-.35,limit:385,grip:[1.34,1.24],hook:1.073,efficiency:0.9,shift:.08
 }),
 f8:car('super',{
  name:'Ferrari F8 Tributo',kind:'Supercar',about:'3.9 litre twin-turbo V8, 710 hp at 8,000 rpm, rear-wheel drive.',
  sheet:{power:710,weight:1435},mass:1520,front:.415,base:2.65,track:1.662,size:[4.611,1.979,1.206],tyre:.3455,
  torque:[[1000,340],[2000,610],[3000,755],[3250,770],[5000,760],[6000,740],[7000,690],[8000,632],[8250,560]],idle:900,redline:8150,launch:4200,
  gears:[3.08,2.19,1.63,1.29,1.03,.84,.69],final:4.44,split:0,drag:0.8,lift:-.7,limit:340,grip:[1.209,1.191],hook:1.138,efficiency:0.827
 }),
 m570s:car('super',{
  name:'McLaren 570S',kind:'Supercar',about:'3.8 litre twin-turbo V8, 562 hp in a carbon tub, rear-wheel drive.',
  sheet:{power:562,weight:1440},mass:1525,front:.42,base:2.67,track:1.645,size:[4.53,1.915,1.202],tyre:.354,
  torque:[[1000,260],[2000,420],[3000,510],[4000,570],[5000,600],[6500,600],[7500,534],[8200,440]],idle:900,redline:8150,launch:4300,
  gears:ssg,final:3.31,split:0,drag:0.7,lift:-.35,limit:328,grip:[1.116,1.18],hook:1.365,efficiency:0.875
 }),
 r8:car('super',{
  name:'Audi R8 V10 plus',kind:'Supercar',about:'Naturally aspirated 5.2 litre V10, 602 hp at 8,250 rpm, all-wheel drive.',
  sheet:{power:602,weight:1620},mass:1700,front:.43,base:2.65,track:1.618,size:[4.426,1.94,1.24],tyre:.3455,
  torque:[[1000,280],[2000,375],[3000,430],[4000,480],[5000,520],[6000,550],[6500,560],[7500,545],[8250,520],[8700,470]],idle:900,redline:8700,launch:4600,spool:1,lag:.05,
  gears:dl800,reverse:14.2,final:1,split:.36,drag:0.64,lift:-.3,limit:330,grip:[1.24,1.17],hook:1.044,efficiency:0.821
 }),
 turbos:car('super',{
  name:'Porsche 911 Turbo S',kind:'Supercar',about:'3.7 litre twin-turbo flat six behind the rear axle, 640 hp, all-wheel drive.',
  sheet:{power:640,weight:1640},mass:1725,front:.39,base:2.45,track:1.592,size:[4.535,1.9,1.303],tyre:.361,cg:.46,
  torque:[[1000,360],[1700,620],[2500,800],[4000,800],[5000,775],[6000,725],[6750,677],[7200,600]],idle:800,redline:7150,launch:4800,spool:.6,lag:.14,
  gears:[4.89,3.17,2.15,1.56,1.18,.94,.76,.61],final:3.02,split:.3,drag:0.72,lift:-.4,limit:330,grip:[1.157,1.242],hook:1.439,efficiency:0.933
 }),
 amggt:car('gt',{
  name:'Mercedes-AMG GT S',kind:'Grand tourer',about:'4.0 litre twin-turbo V8 behind the front axle, 503 hp, rear-wheel drive.',
  sheet:{power:503,weight:1645},mass:1725,front:.47,base:2.63,track:1.665,size:[4.546,1.939,1.287],tyre:.3425,
  torque:[[1000,380],[1750,650],[4750,650],[5500,630],[6250,573],[7000,480]],idle:750,redline:7000,launch:3600,
  gears:[3.4,2.19,1.63,1.29,1.03,.84,.63],final:3.67,split:0,drag:0.74,lift:-.1,limit:310,grip:[1.223,1.15],hook:1.073,efficiency:0.931
 }),
 vantage:car('gt',{
  name:'Aston Martin Vantage',kind:'Grand tourer',about:'4.0 litre twin-turbo V8, 503 hp, rear-wheel drive with an electronic differential.',
  sheet:{power:503,weight:1680},mass:1760,front:.5,base:2.704,track:1.66,size:[4.465,1.942,1.273],tyre:.352,
  torque:[[1000,400],[2000,685],[5000,685],[5500,650],[6000,597],[6800,490]],idle:750,redline:6800,launch:3200,converter:1.35,
  gears:zf8,final:2.93,split:0,drag:0.701,lift:-.1,limit:314,grip:[1.2,1.13],hook:1.207,efficiency:0.811
 }),
 granturismo:car('gt',{
  name:'Maserati GranTurismo S',kind:'Grand tourer',about:'Naturally aspirated 4.7 litre V8 with a cross-plane growl, 433 hp, rear-wheel drive.',
  sheet:{power:433,weight:1880},mass:1960,front:.48,base:2.942,track:1.588,size:[4.881,1.915,1.353],tyre:.354,
  torque:[[1000,300],[2000,400],[3000,450],[4000,480],[4750,490],[6000,475],[7000,440],[7500,380]],idle:800,redline:7500,launch:3600,spool:1,lag:.05,
  gears:[3.21,2.05,1.43,1.11,.9,.74],final:4.18,shift:.12,split:0,drag:0.72,limit:295,grip:[1.1,1.03],hook:0.974,efficiency:0.95
 }),
 sl63:car('gt',{
  name:'Mercedes-AMG SL 63',kind:'Grand tourer',about:'4.0 litre twin-turbo V8, 577 hp, all-wheel drive, four seats and a folding roof.',
  sheet:{power:577,weight:1970},mass:2050,front:.53,base:2.7,track:1.647,size:[4.705,1.915,1.359],tyre:.36,
  torque:[[1000,430],[1700,650],[2500,800],[5000,800],[5500,747],[6500,632],[7000,520]],idle:700,redline:7000,launch:3800,spool:.5,lag:.18,
  gears:mct9,final:3.06,split:.35,drag:0.72,lift:-.1,limit:315,grip:[1.083,1.172],hook:1.014,efficiency:0.899
 }),
 polestar1:car('gt',{
  name:'Polestar 1',kind:'Hybrid grand tourer',about:'Supercharged and turbocharged four in front, two electric motors behind, 619 hp together.',
  sheet:{power:619,weight:2345},mass:2425,front:.48,base:2.742,track:1.65,size:[4.585,1.958,1.352],tyre:.355,cg:.5,
  torque:[[800,700],[1500,900],[2600,930],[4200,900],[5500,790],[6000,735],[6500,640]],idle:800,redline:6400,launch:2500,spool:.8,lag:.1,shift:.12,
  gears:[5.25,3.03,1.95,1.46,1.22,1,.81,.67],final:3.2,split:.5,drag:0.68,limit:250,grip:[1.13,1.06],hook:0.88,efficiency:0.872
 }),
 m3e46:car('sport',{
  name:'BMW M3 (E46)',kind:'Sports car',about:'Naturally aspirated 3.2 litre straight six to 8,000 rpm, 333 hp, rear-wheel drive.',
  sheet:{power:333,weight:1549},mass:1630,front:.5,base:2.731,track:1.517,size:[4.492,1.78,1.372],tyre:.3306,
  torque:[[1000,230],[2000,290],[3000,325],[4000,350],[4900,365],[6000,352],[7000,336],[7900,302],[8100,260]],idle:850,redline:8000,launch:4200,spool:1,lag:.05,shift:.18,
  gears:[4.227,2.528,1.669,1.226,1,.828],final:3.62,split:0,drag:0.67,limit:250,grip:[1.072,0.996],hook:1.025,efficiency:0.886
 }),
 m4:car('sport',{
  name:'BMW M4 (F82)',kind:'Sports car',about:'3.0 litre twin-turbo straight six, 425 hp, rear-wheel drive.',
  sheet:{power:425,weight:1626},mass:1705,front:.52,base:2.812,track:1.591,size:[4.671,1.87,1.383],tyre:.338,
  torque:[[1000,330],[1850,550],[5500,550],[6000,503],[7300,415],[7600,360]],idle:750,redline:7550,launch:3200,shift:.07,
  gears:[4.806,2.593,1.701,1.277,1,.844,.671],final:3.462,split:0,drag:0.72,limit:250,grip:[1.18,1.09],hook:1.089,efficiency:0.888
 }),
 rx7:car('sport',{
  name:'Mazda RX-7 (FD)',kind:'Sports car',about:'Twin-turbo 1.3 litre rotary, 255 hp in 1,270 kg, rear-wheel drive.',
  sheet:{power:255,weight:1270},mass:1350,front:.5,cg:.45,base:2.425,track:1.46,size:[4.295,1.75,1.23],tyre:.3157,wheelInertia:.9,inertia:.1,
  torque:[[1000,140],[2000,220],[3000,275],[4000,282],[5000,294],[6000,290],[6500,279],[7500,225],[8000,180]],idle:900,redline:7900,launch:4600,shift:.18,
  gears:[3.483,2.015,1.391,1,.719],final:4.1,split:0,drag:0.57,limit:251,grip:[1.12,1.04],hook:0.936,efficiency:0.842
 }),
 gt500:car('muscle',{
  name:'Ford Mustang Shelby GT500',kind:'Muscle car',about:'Supercharged 5.2 litre V8, 760 hp, dual-clutch gearbox, rear-wheel drive.',
  sheet:{power:760,weight:1892},mass:1975,front:.56,base:2.72,track:1.615,size:[4.81,1.948,1.38],tyre:.3485,cg:.51,
  torque:[[1000,560],[2000,740],[3000,800],[4000,835],[5000,847],[6000,820],[7300,741],[7550,620]],idle:850,redline:7500,launch:3300,converter:1,shift:.07,
  gears:[3.14,2.05,1.43,1.1,.86,.68,.56],final:3.73,split:0,drag:0.88,lift:-.6,limit:290,grip:[1.224,1.325],hook:1.215,efficiency:0.846,brakes:1.6,lean:2.4,ride:[1.9,2]
 }),
 hellcat:car('muscle',{
  name:'Dodge Challenger SRT Hellcat',kind:'Muscle car',about:'Supercharged 6.2 litre HEMI V8, 707 hp and 881 Nm, rear-wheel drive.',
  sheet:{power:707,weight:2018},mass:2100,front:.57,base:2.946,track:1.61,size:[5.02,1.923,1.45],tyre:.364,
  torque:[[1000,560],[2000,720],[3000,810],[4000,870],[4800,881],[5500,870],[6000,839],[6200,790]],idle:700,redline:6200,launch:2300,
  gears:zf8,final:2.62,split:0,drag:0.9,limit:320,grip:[1.023,1.039],hook:1.425,efficiency:0.923
 }),
 charger:car('muscle',{
  name:'Dodge Charger SRT',kind:'Muscle saloon',about:'6.4 litre HEMI V8, 485 hp, four doors, rear-wheel drive.',
  sheet:{power:485,weight:1975},mass:2055,front:.54,base:3.052,track:1.61,size:[5.1,1.905,1.48],tyre:.364,
  torque:[[1000,420],[2000,520],[3000,580],[4200,644],[5000,625],[6000,576],[6400,500]],idle:700,redline:6400,launch:2200,spool:1,lag:.05,
  gears:zf8,final:3.09,split:0,drag:0.86,limit:282,grip:[1.076,0.975],hook:1.252,efficiency:0.815
 }),
 typer:car('hatch',{
  name:'Honda Civic Type R',kind:'Hot hatch',about:'Turbocharged 2.0 litre four, 306 hp, front-wheel drive with a limited-slip differential.',
  sheet:{power:306,weight:1411},mass:1490,front:.62,base:2.7,track:1.596,size:[4.557,1.877,1.434],tyre:.3275,
  torque:[[1000,190],[1800,330],[2500,400],[4500,400],[5500,382],[6500,335],[7000,280]],idle:800,redline:7000,launch:3200,shift:.18,
  gears:[3.625,2.115,1.529,1.125,.911,.734],final:4.11,drag:0.646,lift:-.12,limit:272,grip:[1.192,1.15],hook:1.101,efficiency:0.86
 }),
 astra:car('hatch',{
  name:'Opel Astra GTC OPC',kind:'Hot hatch',about:'Turbocharged 2.0 litre four, 276 hp and 400 Nm, front-wheel drive.',
  sheet:{power:276,weight:1550},mass:1630,front:.62,base:2.695,track:1.586,size:[4.466,1.84,1.482],tyre:.34,
  torque:[[1000,190],[1800,330],[2400,400],[4800,400],[5500,357],[6000,310],[6600,240]],idle:800,redline:6600,launch:2900,shift:.2,
  gears:[3.82,2.16,1.48,1.07,.88,.74],final:3.82,drag:0.631,limit:250,grip:[1.11,1.07],hook:0.963,efficiency:0.86
 }),
 cooper68:car('hatch',{
  name:'Mini Cooper S (1968)',kind:'Classic hot hatch',about:'The 1,275 cc original, 75 hp in 698 kg, front-wheel drive on ten-inch wheels.',
  sheet:{power:75,weight:698},mass:775,front:.62,cg:.5,base:2.036,track:1.185,size:[3.05,1.41,1.35],belly:.2,tyre:.247,wheelInertia:.35,inertia:.09,
  torque:[[800,75],[1500,96],[3000,107],[4000,104],[5000,99],[5900,90],[6500,74]],idle:800,redline:6500,launch:2800,spool:1,lag:.05,shift:.3,
  gears:[3.2,1.916,1.357,1],final:3.444,lock:.12,drag:0.597,limit:156,grip:[0.88,0.84],hook:0.9,efficiency:0.8,brakes:1.05,bias:.7,ride:[2.4,2.5],lean:3.6
 }),
 rrsport:car('suv',{
  name:'Range Rover Sport Supercharged',kind:'Performance SUV',about:'Supercharged 5.0 litre V8, 510 hp, all-wheel drive on air springs.',
  sheet:{power:510,weight:2310},mass:2395,front:.52,base:2.923,track:1.688,size:[4.85,2.073,1.78],tyre:.3905,cg:.72,
  torque:[[1000,430],[2000,590],[2500,625],[5500,625],[6000,595],[6500,559],[6700,480]],idle:650,redline:6650,launch:2000,converter:1.15,spool:.85,lag:.1,
  gears:zf8,final:3.31,split:.42,drag:1.08,limit:250,grip:[1.02,0.92],hook:0.88,efficiency:0.79
 }),
 defender:car('suv',{
  name:'Land Rover Defender 110',kind:'Off-road SUV',about:'3.0 litre straight six with a turbo and an electric supercharger, 395 hp, all-wheel drive.',
  sheet:{power:395,weight:2527},mass:2610,front:.5,base:3.022,track:1.702,size:[4.758,1.996,1.967],tyre:.407,cg:.82,belly:.44,
  torque:[[1000,330],[1500,470],[2000,550],[5000,550],[5500,511],[6000,440],[6500,360]],idle:650,redline:6500,launch:2300,spool:.6,lag:.22,shift:.16,
  gears:[5,3.2,2.143,1.72,1.314,1,.822,.64],final:3.73,split:.45,drag:1.3,limit:191,grip:[0.797,0.804],hook:0.88,efficiency:0.812,travel:[.17,.19],ride:[1.35,1.45],lean:5.8,loose:1.12
 }),
 plaid:car('sport',{
  name:'Tesla Model S Plaid',kind:'Electric saloon',about:'Three electric motors, 1,020 hp, one gear, all-wheel drive.',electric:true,
  sheet:{power:1020,weight:2196},mass:2275,front:.48,cg:.45,base:2.96,track:1.692,size:[4.97,1.964,1.445],tyre:.357,wheelInertia:1.8,inertia:.05,
  torque:[[0,1600],[4540,1600],[5400,1345],[6500,1117],[8000,908],[10000,726],[12000,605],[14000,519],[16000,430],[18000,350],[20000,280]],idle:60,redline:19900,launch:60,spool:1,lag:.02,shift:.05,
  gears:[7.56],reverse:7.56,final:1,split:.42,drag:0.5,limit:262,grip:[1.097,1.193],hook:1.473,efficiency:0.897,lean:2.6
 })
}
