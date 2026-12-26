// Upgrades and set-up. Every part and slider changes the same SI figures the
// physics runs on (see cars.js), so a change in the garage is a change on the road.
import {cars,surfaces,G} from './cars.js'
import {Drivetrain} from './drivetrain.js'
const {min,max,abs,round,sqrt,PI}=Math,clamp=(v,a,b)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t
const scale=(list,k)=>list.map(v=>v*k)

// Parts. Each level lists its name, price in credits, what it does to the car and, where it is a choice, what it is for.
const torque=(c,f)=>{c.torque=c.torque.map(([rpm,nm])=>[rpm,nm*f(rpm/c.redline)])}
export const parts={
 engine:{name:'Engine',group:'Power',about:'Forged internals, camshafts and valves. More torque and a higher rev limit.',levels:[
  ['Street cams',9000,c=>rev(c,1.03,1.07)],['Sport internals',21000,c=>rev(c,1.06,1.15)],['Race build',42000,c=>rev(c,1.1,1.25)]],
  ev:{name:'Motor',about:'More current and stronger magnets. More torque and a higher top speed of the motor.',levels:['Street map','Sport inverter','Race windings']}},
 intake:{name:'Intake and exhaust',group:'Power',when:c=>!c.electric,about:'Moves more air at high revs and saves a little weight.',levels:[
  ['Street',5000,c=>{torque(c,r=>1+.05*r);c.mass-=6}],['Sport',12000,c=>{torque(c,r=>1.01+.09*r);c.mass-=11}],['Race',24000,c=>{torque(c,r=>1.02+.14*r);c.mass-=18}]]},
 boost:{name:'Turbocharger',group:'Power',when:c=>!c.electric,about:'A bigger compressor. Strong in the mid range, slower to build pressure.',levels:[
  ['Stage 1',15000,c=>boost(c,.12,.05)],['Stage 2',32000,c=>boost(c,.24,.12)],['Stage 3',60000,c=>boost(c,.4,.22)]]},
 tyres:{name:'Tyre compound',group:'Grip',about:'The biggest change to grip. Choose for the surface you race on.',choice:true,levels:[
  ['Sport',8000,c=>rubber(c,1.06,.94),'More grip on asphalt, the same as before on dirt.'],['Semi-slick',19000,c=>rubber(c,1.13,.78),'Strong on asphalt, weaker on gravel.'],['Slick',38000,c=>rubber(c,1.22,.6),'The most grip on asphalt. Poor on gravel and grass.'],
  ['Rally',12000,c=>rubber(c,.95,1.32),'Holds on gravel and dirt, and gives up a little on asphalt.'],['Off-road',12000,c=>rubber(c,.88,1.55),'Digs into sand, mud and grass. Less grip on asphalt.']]},
 brakes:{name:'Brakes',group:'Grip',about:'Larger discs and harder pads. Shorter stops, lighter wheels.',levels:[
  ['Street pads',4000,c=>bite(c,1.07,1.03)],['Sport discs',10000,c=>bite(c,1.15,1.065)],['Carbon ceramic',26000,c=>{bite(c,1.25,1.11);c.mass-=20;c.wheelInertia*=.9}]]},
 suspension:{name:'Suspension',group:'Handling',about:'Springs and dampers. Lower and stiffer for asphalt, or long travel for rough ground.',choice:true,levels:[
  ['Sport',7000,c=>springs(c,1.14,.8,.018,1.015,.94,.97),'A little lower and firmer, for the road.'],['Race',20000,c=>springs(c,1.32,.6,.034,1.035,.85,.92),'Low and stiff, for smooth asphalt.'],['Rally',18000,c=>springs(c,1.05,.95,-.02,.985,1.3,1.1),'More travel, for gravel and jumps.'],['Off-road',14000,c=>springs(c,.9,1.15,-.05,.96,1.7,1.16),'High and soft, for rocks and ruts.']]},
 bars:{name:'Anti-roll bars',group:'Handling',about:'Less body roll, so the tyres stay flat on the road in corners. On rough ground the wheels follow a little less well.',levels:[
  ['Sport',4000,c=>{c.lean*=.84;c.grip[1]*=1.015;c.loose*=.98}],['Race',10000,c=>{c.lean*=.68;c.grip[1]*=1.032;c.loose*=.955}]]},
 weight:{name:'Weight reduction',group:'Handling',about:'A stripped cabin and lighter panels help everywhere.',levels:[
  ['Street',7000,c=>lighten(c,.96)],['Sport',18000,c=>lighten(c,.915)],['Race',40000,c=>lighten(c,.86)]]},
 gearbox:{name:'Gearbox',group:'Drivetrain',about:'Quicker shifts and less loss on the way to the wheels.',levels:[
  ['Street',5000,c=>{c.shift*=.75;c.efficiency+=.012}],['Sport',12000,c=>{c.shift*=.5;c.efficiency+=.025}],['Race',27000,c=>{c.shift=min(.05,c.shift*.3);c.efficiency+=.042}]],
  ev:{name:'Reduction gear',about:'Less loss on the way from the motor to the wheels.'}},
 differential:{name:'Differential',group:'Drivetrain',about:'Sends drive to the wheel that can use it. Pulls harder out of corners and on loose ground.',levels:[
  ['Sport',6000,c=>{c.lock=mix(c.lock,.95,.35);c.hook=(c.hook||1)*1.02}],['Race',14000,c=>{c.lock=mix(c.lock,.95,.7);c.hook=(c.hook||1)*1.045}]]},
 drive:{name:'Drive conversion',has:(c,l)=>l===1?c.split===0:c.split>0&&c.split<1,group:'Drivetrain',about:'Change which wheels are driven.',choice:true,levels:[
  ['Rear-wheel drive',30000,c=>{c.mass-=45;c.efficiency+=.02;c.steer*=1.04;c.split=0},'Lighter and livelier, with less lost on the way to the wheels. Harder to get off the line.'],['All-wheel drive',36000,c=>{c.mass+=48;c.efficiency-=.015;c.split=.38},'Better starts and more pull on loose ground, for some extra weight.']]},
 aero:{name:'Aerodynamics',group:'Handling',about:'Splitter and rear wing. Grip that grows with speed, at a small cost in top speed.',levels:[
  ['Street kit',8000,c=>wing(c,.34,.03),'A small splitter and spoiler.'],['Race kit',22000,c=>wing(c,.8,.075),'A deep splitter and a tall wing.']]}
}
// The parts a car can take, with the words that suit it.
export const partsOf=c=>Object.fromEntries(Object.entries(parts).filter(([,p])=>!p.when||p.when(c)).map(([k,p])=>[k,c.electric&&p.ev?{...p,...p.ev,levels:p.levels.map((l,i)=>[p.ev.levels?.[i]??l[0],...l.slice(1)])}:p]))
function rev(c,redline,power){c.redline*=redline;c.torque=c.torque.map(([rpm,nm],i,a)=>[rpm*mix(1,redline,i/(a.length-1)),nm*mix(1,power,(i/(a.length-1))**.8)])}
function boost(c,gain,lag){torque(c,r=>1+gain*sqrt(clamp((r-.12)/.4,0,1)));c.lag=c.lag+lag;c.spool=max(.25,min(c.spool,.8)-gain*.2);c.mass+=12}
// Harder pads and bigger discs work the tyre closer to its limit, but only while braking.
function bite(c,force,grip){c.brakes*=force;c.halt=(c.halt||1)*grip}
// The brakes are set up to use what the tyres can hold.
function rubber(c,road,loose){c.grip=scale(c.grip,road);c.brakes*=max(1,road);c.loose*=loose;c.peak=road>1.1?scale(c.peak,.94):c.peak}
function springs(c,ride,lean,lower,grip,travel=1,loose=1){c.ride=scale(c.ride,ride);c.lean*=lean;c.lower=(c.lower||0)+lower;c.grip[1]*=grip;c.travel=scale(c.travel,travel);c.loose*=loose;c.cg-=lower}
// Lightly loaded rubber holds better for its load, so a lighter car also stops and corners harder.
function lighten(c,k){c.mass*=k;c.cg*=mix(1,k,.35);c.grip=scale(c.grip,k**-.28);c.brakes*=k**-.28}
function wing(c,force,drag){c.lift-=force;c.drag+=drag;c.limit*=1-drag*.35}

// Sliders: value from -1 to 1 (0 is how the car left the factory), except where a unit is given.
export const sliders=[
 {id:'pressF',group:'Tyres',name:'Front pressure',unit:v=>(2.2+.7*v).toFixed(2)+' bar',hint:'Lower grips better on loose ground. Higher rolls easier. Too far either way costs grip on the road.'},
 {id:'pressR',group:'Tyres',name:'Rear pressure',unit:v=>(2.2+.7*v).toFixed(2)+' bar',hint:'The same for the rear tyres.'},
 {id:'final',group:'Gearing',name:'Final drive',unit:(v,c)=>(c.final*(1+.35*v)).toFixed(2),low:'Top speed',high:'Acceleration',hint:'Shorter gearing accelerates harder and tops out sooner.'},
 {id:'spread',group:'Gearing',name:'Gear spacing',unit:v=>v===0?'Standard':(v>0?'+':'')+round(v*100)+'%',low:'Close',high:'Wide',when:c=>c.gears.length>1,hint:'Close gears keep the engine pulling. Wide gears change less often.'},
 {id:'camberF',group:'Alignment',name:'Front camber',unit:v=>(-1.2-1.8*v).toFixed(1)+'°',hint:'A little more negative camber helps mid-corner. Too much costs braking.'},
 {id:'camberR',group:'Alignment',name:'Rear camber',unit:v=>(-1.0-1.8*v).toFixed(1)+'°',hint:'The same for the rear wheels. It steadies the tail in corners.'},
 {id:'toe',group:'Alignment',name:'Front toe',unit:v=>(-.3*v).toFixed(2)+'°',low:'Stable',high:'Quick turn-in',hint:'Quick turn-in reacts sooner. Stable runs straighter.'},
 {id:'barF',group:'Anti-roll bars',name:'Front bar',unit:v=>round(20+16*v)+' N/mm',low:'Soft',high:'Stiff',hint:'A stiffer front bar understeers, a stiffer rear bar oversteers.'},
 {id:'barR',group:'Anti-roll bars',name:'Rear bar',unit:v=>round(20+16*v)+' N/mm',low:'Soft',high:'Stiff',hint:'Stiffer lets the tail slide sooner. Softer holds it.'},
 {id:'springF',group:'Springs',name:'Front springs',unit:(v,c)=>(c.ride[0]*(1+.3*v)).toFixed(2)+' Hz',low:'Soft',high:'Stiff',hint:'Stiffer keeps the nose up under braking. Softer soaks up bumps.'},
 {id:'springR',group:'Springs',name:'Rear springs',unit:(v,c)=>(c.ride[1]*(1+.3*v)).toFixed(2)+' Hz',low:'Soft',high:'Stiff',hint:'Stiffer stops the tail sinking when you accelerate.'},
 {id:'height',group:'Springs',name:'Ride height',unit:v=>(v>0?'+':'')+round(v*45)+' mm',low:'Low',high:'High',hint:'Lower corners flatter. Higher clears rocks and kerbs.'},
 {id:'bump',group:'Damping',name:'Bump',unit:v=>round(50+40*v)+'%',low:'Soft',high:'Stiff',hint:'How firmly the car resists when a wheel is pushed up. Stiff reacts at once on a smooth road, soft follows a rough one.'},
 {id:'rebound',group:'Damping',name:'Rebound',unit:v=>round(50+40*v)+'%',low:'Soft',high:'Stiff',hint:'How quickly it settles again afterwards.'},
 {id:'balance',group:'Brakes',name:'Brake balance',unit:(v,c)=>round((c.bias+.12*v)*100)+'% front',low:'Rear',high:'Front',hint:'More to the front stops straighter. More to the rear helps the car turn in.'},
 {id:'pressure',group:'Brakes',name:'Brake pressure',unit:v=>round(100+30*v)+'%',low:'Light',high:'Strong',hint:'How hard the brakes bite when you press them.'},
 {id:'lock',group:'Differential',name:'Lock',unit:(v,c)=>round(clamp(c.lock+.3*v,.05,.95)*100)+'%',low:'Open',high:'Locked',hint:'More lock drives harder out of corners and slides more easily.'},
 {id:'split',group:'Differential',name:'Drive to the front',unit:(v,c)=>round(clamp(c.split+.28*v,.08,.7)*100)+'%',low:'Rear',high:'Front',when:c=>c.split>0&&c.split<1,hint:'More to the front pulls you out of corners. More to the rear lets the tail move.'},
 {id:'wing',group:'Aero',name:'Downforce',unit:(v,c)=>round(-(c.lift*(1+.6*v))*.5*1.2*55.6**2/G)+' kg at 200 km/h',low:'Speed',high:'Grip',when:c=>c.lift<-.1,hint:'More grip in fast corners, for a little top speed.'}
]
// What each group of sliders is about.
export const setups={Tyres:'Air pressure decides how the rubber sits on the ground.',Gearing:'Trade top speed for acceleration.',Alignment:'The angle of the wheels, for grip in corners.','Anti-roll bars':'They hold the body level and decide which end slides first.',Springs:'How stiff the car is and how high it stands.',Damping:'How the car settles after a bump.',Brakes:'How hard they bite, and which end does more of the work.',Differential:'How the drive is shared between the wheels.',Aero:'Air that presses the car onto the road at speed.'}
const copy=c=>({...c,torque:c.torque.map(t=>[...t]),gears:[...c.gears],grip:[...c.grip],peak:[...c.peak],ride:[...c.ride],damp:[...c.damp],travel:[...c.travel]})
export const empty=()=>({parts:{},tune:{}})
export function fitted(id,{parts:has={}}=empty()){
 const c=copy(cars[id])
 for(const [k,p] of Object.entries(parts)){const l=has[k]|0;if(l>0&&p.levels[l-1]&&(!p.when||p.when(c))&&!p.has?.(c,l))p.levels[l-1][2](c)}
 c.limit=c.torque===cars[id].torque?c.limit:c.limit*(1+clamp((peakPower(c)/peakPower(cars[id])-1)*.42,0,.3))
 return c
}
// The car as the physics sees it: factory figures, then parts, then sliders.
export function tuned(id,setup=empty()){
 const c=fitted(id,setup),t=k=>clamp(+setup.tune?.[k]||0,-1,1)
 if(!Object.values(setup.tune||{}).some(v=>v))return c
 // hold: grip of the rear and the front axle across the road. Every slider reaches the tyres or the springs.
 const hold=[1,1]
 // Pressure: a gentle optimum near the factory figure on the road, lower on loose ground.
 for(const [i,k] of [[1,'pressF'],[0,'pressR']]){const p=t(k);hold[i]*=1+.015*p-.045*p*p;c.loose*=1-.06*p;c.drag*=1-.012*p}
 for(const [i,k] of [[1,'camberF'],[0,'camberR']]){const a=t(k);hold[i]*=1+.035*a-.045*a*a;c.grip[0]*=1-.018*max(0,a)}
 c.steer*=1+.14*t('toe');hold[1]*=1+.02*t('toe');hold[0]*=1-.012*t('toe')
 c.final*=1+.35*t('final')
 const g=c.gears,mid=(g.length-1)/2||1;c.gears=g.map((r,i)=>r*(1-.3*t('spread')*(i-mid)/mid));c.shift*=1+.4*t('spread')
 // The stiffer end carries more of the weight in a bend and slides first; the other end gains. Stiff on both
 // ends keeps the tyres flat on a smooth road and lets them skip on a rough one.
 for(const [i,bar,spring] of [[1,'barF','springF'],[0,'barR','springR']]){
  const b=t(bar),s=t(spring);hold[i]*=1-.022*b-.012*s;hold[1-i]*=1+.03*b+.018*s;c.lean*=(1-.16*b)*(1-.08*s);c.loose*=(1-.03*b)*(1-.03*s);c.ride[1-i]*=1+.3*s
 }
 c.bar=clamp(c.bar+.13*(t('barF')-t('barR')),.15,.85)
 c.lower=(c.lower||0)-.045*t('height');c.cg+=.045*t('height')
 // Firm dampers settle the car at once on a smooth road. Soft ones let the wheels follow a rough one.
 const bump=t('bump'),back=t('rebound');c.damp[0]*=1+.5*bump;c.damp[1]*=1+.4*back
 for(const i of [0,1])hold[i]*=(1+.008*bump-.014*bump*bump)*(1+.01*back-.014*back*back);c.loose*=(1-.045*bump)*(1-.035*back)
 c.bias=clamp(c.bias+.12*t('balance'),.4,.85);c.brakes*=1+.3*t('pressure');c.halt=(c.halt||1)*(1+.03*t('pressure'))
 c.lock=clamp(c.lock+.3*t('lock'),.05,.95);if(c.split>0&&c.split<1)c.split=clamp(c.split+.28*t('split'),.08,.7)
 if(c.lift<-.1){const w=t('wing');c.drag*=1+.07*w;c.lift*=1+.6*w}
 c.hold=hold;return c
}
// How the car feels at the wheel, from 0 to 10: how sharply it turns in, how calm the tail stays, and how well it
// takes bumps. These are what most of the sliders are for.
export function feel(c){
 const h=c.hold||[1,1],lift=max(0,-c.lift||0),reach=(c.travel[0]+c.travel[1]-(c.lower||0))/sqrt(c.ride[0]*c.ride[1])
 return [
  ['Turn-in',1.6+11*(c.steer-.45)+.42*(6-c.lean)+30*(h[1]-1)-5*(c.bar-.5)+3*(c.damp[0]-.38)+1.6*(c.damp[1]-.6)+.7*(c.ride[1]-1.6)-3*(c.cg-.6)-2.2*(c.bias-.6)-1.4*(c.lock-.35)-1.5*max(0,c.split-.4)],
  ['Stability',4.6+34*(h[0]-1)-16*(h[1]-1)+7*(c.bar-.5)+7*(c.bias-.6)-8*(c.steer-.58)-3*(c.lock-.35)+3.4*c.split+1.6*lift+3.2*(c.damp[1]-.6)-.8*(c.ride[0]-1.6)-3*(c.cg-.6)-1.1*(c.brakes-1.4)],
  ['Bumps',2.6+13*reach-2.4*(c.damp[0]-.38)*3-1.6*(c.damp[1]-.6)*2-.35*(5-c.lean)+6*(c.belly-(c.lower||0)-.3)]
 ].map(([n,v])=>[n,10/(1+Math.exp((5-v)/2.8))])
}
export const peakPower=c=>max(...c.torque.map(([rpm,nm])=>rpm*PI/30*nm))/745.7
export const peakTorque=c=>max(...c.torque.map(t=>t[1]))

// Predicts the figures of a set-up with the same drivetrain model on a flat, dry road.
// Driven on the test pad, tyres give 88 percent of their best grip along the road.
export function simulate(c,kind='asphalt'){
 const d=new Drivetrain(c),h=1/90,r={},s=surfaces[kind],grip=s.grip<1?min(1,s.grip*c.loose):s.grip
 let v=0,x=0,ax=0;d.reset(0)
 const loads=()=>{
  const lift=-.5*1.2*c.lift*v*v,shift=c.mass*ax*c.cg/c.base
  return [1-c.front,c.front].map((w,f)=>max(0,(c.mass*G+lift)*w+(f?-shift:shift))/2)
 }
 for(let i=0;i<90*70;i++){
  const w=loads(),wheels=[0,1,2,3].map(k=>({load:w[k%2],vx:v,vy:0,kind,grip:grip*.88}))
  const f=d.step(h,wheels,{gas:1,sport:true,speed:v}).reduce((a,o)=>a+o.fx,0)-.5*1.2*c.drag*v*v-c.mass*G*s.roll
  ax+=(f/c.mass-ax)*.3;const was=v,at=x;v=max(0,v+f/c.mass*h);x+=v*h
  // Between two steps, so that a small gain is seen too.
  if(!r.zero&&v>=100/3.6)r.zero=(i+(100/3.6-was)/(v-was))*h
  if(!r.quarter&&x>=402.34){r.quarter=(i+(402.34-at)/(x-at))*h;r.trap=v*3.6}
  if(i%450===0){if(r.quarter&&v-(r.was??-9)<.12)break;r.was=v}
 }
 r.top=v*3.6;delete r.was
 // 100 km/h to rest, and the steady corner speed on a 60 m radius.
 // Each axle stops as hard as its brakes or its tyres allow, with the weight thrown onto the front.
 const hold=c.grip[0]*(c.halt||1)*grip*.867;let stop=hold;for(let i=0;i<20;i++){const over=stop*c.cg/c.base;stop=(stop+min(c.brakes*c.bias,hold*(c.front+over))+min(c.brakes*(1-c.bias),hold*max(0,1-c.front-over)))/2}
 r.stop=(100/3.6)**2/(2*stop*G)
 r.lateral=cornering(c,sqrt(60*G*c.grip[1]),kind)
 // Through a fast bend, where the air presses the car down.
 r.fast=cornering(c,50,kind)
 // Out of a bend: 40 to 90 km/h with six tenths of the grip already spent on turning and the inner wheels light.
 const tilt=min(.85,1.2*c.grip[1]*grip*c.cg/c.track)
 r.exit=pull(c,kind,grip*.8,11.1,25,tilt)
 // From rest to 50 km/h, and to 60 km/h on gravel that carries one side of the car better than the other.
 r.launch=pull(c,kind,grip*.88,0,50/3.6,0)
 const soft=min(1,surfaces.gravel.grip*c.loose)
 r.dirt=pull(c,'gravel',soft*.88,0,60/3.6,.4);r.slide=cornering(c,14,'gravel')
 r.reach=(c.travel[0]+c.travel[1]-(c.lower||0))/sqrt(c.ride[0]*c.ride[1]);r.clear=c.belly-(c.lower||0)
 r.power=peakPower(c);r.torque=peakTorque(c);return r
}
// Seconds from one speed to another at full throttle. tilt: how far the load leans on the wheels of one side.
function pull(c,kind,grip,from,to,tilt){
 const d=new Drivetrain(c),h=1/90,roll=surfaces[kind].roll;let v=from,ax=0;d.reset(from)
 for(let i=0;i<90*25;i++){
  const lift=-.6*c.lift*v*v,shift=c.mass*ax*c.cg/c.base,w=[1-c.front,c.front].map((q,f)=>max(0,(c.mass*G+lift)*q+(f?-shift:shift))/2)
  const f=d.step(h,[0,1,2,3].map(k=>({load:w[k%2]*(k<2?1-tilt:1+tilt),vx:v,vy:0,kind,grip})),{gas:1,sport:true,speed:v}).reduce((a,o)=>a+o.fx,0)-.6*c.drag*v*v-c.mass*G*roll
  ax+=(f/c.mass-ax)*.3;const was=v;v=max(0,v+f/c.mass*h);if(v>=to)return (i+(to-was)/(v-was))*h
 }
 return 25
}
// Sideways grip in g at a speed in m/s, with the weight that moves to the outside wheels.
export function cornering(c,v=20,kind='asphalt'){
 const s=surfaces[kind],grip=s.grip<1?min(1,s.grip*c.loose):s.grip,hold=c.hold?(c.hold[0]+c.hold[1])/2-abs(c.hold[0]-c.hold[1])*.35:1
 const base=c.grip[1]*grip*hold,moved=min(1,base*2*c.cg/c.track)
 return base*(1-.09*moved*moved)*(1-.5*1.2*c.lift*v*v/(c.mass*G))
}
export const classes=[['D',0],['C',420],['B',520],['A',630],['S',740],['X',860]]
export const classOf=pi=>classes.findLast(k=>pi>=k[1])[0]
// One number for how fast a car is, from acceleration, top speed, braking and cornering.
// There is no ceiling, so a part on the fastest car counts as much as on a slow one.
export function rating(r){
 const launch=(11-r.zero)/9,speed=(r.top-140)/300,grip=((r.lateral+r.fast)/2-.7)/1.15,stop=(62-r.stop)/40,quarter=(17-r.quarter)/9,exit=Math.log(11/r.exit)/Math.log(11)
 return max(100,round(65+1000*(.13*launch+.22*quarter+.2*speed+.23*grip+.16*stop+.1*exit)))
}
// What the bars in the garage show, each from 0 to 10. Set so that the slowest car as it left the works stands
// near 1 and the fastest with every part near 10. Times count by their ratio: a tenth means more to a fast car.
const quick=(t,slow,best)=>10*Math.log(slow/t)/Math.log(slow/best),far=(v,low,high)=>10*(v-low)/(high-low)
export const bars=r=>[
 ['Speed',far(r.top,120,450)],['Acceleration',.6*quick(r.zero,14,1.5)+.4*quick(r.quarter,20,7.4)],['Launch',quick(r.launch,5,.75)],['Braking',far(r.stop,31,11.5)],
 ['Handling',.8*far((r.lateral+r.fast)/2,1,3.5)+.2*quick(r.exit,11,1)],
 ['Off-road',.36*quick(r.dirt,13,1.5)+.3*far(r.slide,.5,1.55)+.24*far(r.reach,0,.6)+.1*far(r.clear,.2,.5)]].map(([n,v])=>[n,clamp(v,0,10)])
// What changes between two set-ups: [name, difference, digits], the performance number first.
const apart=(a,b)=>b.map(([n,v],i)=>[n,round((v-a[i][1])*10)/10,1])
export const changes=(a,b)=>[['Performance',b.pi-a.pi,0],...apart(bars(a),bars(b)),...a.feel&&b.feel?apart(a.feel,b.feel):[]].filter(c=>c[1])

// Saved garage: parts, sliders and looks per car, plus the credits to spend.
const key='coastal.garage.v1'
export class Garage{
 constructor(){
  this.credits=60000;this.mine=new Set();this.own={};this.setup={};this.look={}
  try{
   const d=JSON.parse(localStorage.getItem(key))||{}
   if(Number.isFinite(d.credits)&&d.credits>=0)this.credits=round(d.credits)
   if(Array.isArray(d.mine))this.mine=new Set(d.mine.filter(id=>cars[id]))
   for(const id of Object.keys(cars)){
    const s=d.setup?.[id],p={},t={}
    for(const k of Object.keys(parts)){const v=s?.parts?.[k];if(Number.isInteger(v)&&v>=0&&v<=parts[k].levels.length)p[k]=v}
    for(const {id:k} of sliders){const v=s?.tune?.[k];if(Number.isFinite(v))t[k]=clamp(v,-1,1)}
    this.setup[id]={parts:p,tune:t}
    this.own[id]=new Set(Array.isArray(d.own?.[id])?d.own[id].filter(v=>/^\w+\.\d$/.test(v)):[])
    if(d.look?.[id]&&typeof d.look[id]==='object')this.look[id]=d.look[id]
   }
  }catch{}
  for(const id of Object.keys(cars)){this.setup[id]??=empty();this.own[id]??=new Set();this.look[id]??={}}
 }
 save(){try{localStorage.setItem(key,JSON.stringify({credits:this.credits,mine:[...this.mine],own:Object.fromEntries(Object.entries(this.own).map(([k,v])=>[k,[...v]])),setup:this.setup,look:this.look}))}catch{}}
 earn(n){this.credits+=round(n);this.save()}
 spec(id){return tuned(id,this.setup[id])}
 // A car with a price in cars.js has to be bought first. None has one so far.
 cost(id){return cars[id].price&&!this.mine.has(id)?cars[id].price:0}
 buy(id){const n=this.cost(id);if(n>this.credits)return false;if(n){this.credits-=n;this.mine.add(id);this.save()}return true}
 price(id,part,level){return !level||this.own[id].has(part+'.'+level)?0:parts[part].levels[level-1][1]}
 // Buys the part when it is new, then fits it. Level 0 refits the factory part.
 fit(id,part,level){
  const cost=this.price(id,part,level);if(cost>this.credits)return false
  this.credits-=cost;if(level)this.own[id].add(part+'.'+level)
  this.setup[id].parts[part]=level;this.save();return true
 }
 preview(id,part,level){const s=this.setup[id];return tuned(id,{parts:{...s.parts,[part]:level},tune:s.tune})}
 set(id,slider,v){this.setup[id].tune[slider]=clamp(round(v*100)/100,-1,1);this.save()}
 clearTune(id){this.setup[id].tune={};this.save()}
}
