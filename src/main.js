import {Guidance} from './guidance.js'
import {Career,threshold} from './career.js'
import {RearCamera,lens,preferences,clearView} from './chase.js'
import {Expedition,finishes} from './expedition.js'
import {preparePavement} from './pavement.js'
import {eventsMenu,eventCount,districtRace,cameras,SpeedTraps,km} from './events.js'
import {districts} from './mainland.js'
import {surroundings} from './backcountry.js'
import {visibleHeight,groundBelow,sampleLand} from './land.js'
import {prepareSky} from './sky.js'
import {prepareClimate} from './climate.js'
import {buildHorizon} from './horizon.js'
import {CoastalRenderer} from './render.js'
import {FrameBudget} from './detail.js'
import {raceMarkers} from './markers.js'
import {Pad,moveFocus} from './pad.js'
import {StageRun,stages,sector,trailStop,route,nearest,point,length,slug} from './trail.js'
import {flags} from './ridge.js'
import {Software} from './software.js'
import * as T from 'three'
import {scene,animations,buildCar} from './art.js'
import {Wardrobe,bodied} from './bodies.js'
import {Traffic} from './traffic.js'
import {roadLines,bounds,places} from './land.js'
import {landEdge,landNames,placeInfo} from './open.js'
import {route as planRoute} from './nav.js'
import {stops,V,track,mountain,bridges,clamp,sin,cos,PI,TAU,height,shore,distance,green,min,max,abs,hypot} from './land.js'
import {buildWorld,gates,links,floatBuoys} from './world.js'
import {ready,Motor,dt} from './motor.js'
import {cars} from './cars.js'
import {Dial,garageCards,savedCar,saveCar} from './garage.js'
import {Meadow,setDetail} from './nature.js'
import {Turf} from './turf.js'
import {Music} from './music.js'
import {Daylight,effects,contactShadows} from './effects.js'
import {stories} from './content.js'
import {Lap,clock} from './lap.js'
const $=s=>document.querySelector(s),cnv=$('#world'),panel=$('#panel'),prompt=$('#prompt'),race=$('#race'),load=$('#load')
let noteTimer
function note(msg){clearTimeout(noteTimer);$('#notice').textContent=msg;$('#notice').hidden=false;noteTimer=setTimeout(()=>$('#notice').hidden=true,2100)}
function show(title,html,wide=false,place=''){
 panel.classList.toggle('wide',wide)
 $('#back').hidden=wide
 $('section').innerHTML=(place?'<small>'+place+'</small>':'')+'<h1 id="heading">'+title+'</h1>'+html
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
 const first=panel.querySelector('[data-run],[data-trail],section button,section .btn')||$('#heading')
 if(first.id==='heading')first.tabIndex=-1
 first.focus({preventScroll:true})
}
const numbers=n=>String(n+1).padStart(2,'0')
function list(){
 return stops.map((s,i)=>'<div class="row"><button data-read="'+i+'"><b>'+numbers(i)+'</b>'+s.name+'</button><span class="pair"><button data-nav="'+i+'" aria-label="Navigate to '+s.place+'">Route</button><button data-go="'+i+'" aria-label="Drive to '+s.place+'">Go →</button></span></div>').join('')
}
function placeList(){
 return '<h3 class="plist">Places in the open world</h3><small>Tap a name for details, then go there or navigate.</small>'+places.map((p,i)=>'<div class="row"><button data-place="'+i+'"><b>•</b>'+p.name+'</button><button data-go-place="'+i+'" aria-label="Drive to '+p.name+'">Go →</button></div>').join('')
}
let dest=null,plan=null,backing,onPick=null,onPlace=null
const {minX:X0,maxX:X1,minZ:Z0,maxZ:Z1}=bounds
function makeBacking(){
 const b=backing=document.createElement('canvas')
 b.width=X1-X0;b.height=Z1-Z0
 const q=b.getContext('2d')
 const land=document.createElement('canvas')
 land.width=Math.ceil(b.width/3);land.height=Math.ceil(b.height/3)
 const ctx=land.getContext('2d'),im=ctx.createImageData(land.width,land.height)
 let i=0
 for(let y=0;y<land.height;y++)for(let x=0;x<land.width;x++){
  const a=X0+3*x,z=Z0+3*y,h=sampleLand(a,z)
  const c=h<-.5?(h<-2?0x16486a:0x267d8e):h<.06?0xc2b286:h>78?0xab9f87:h>57?0x8a8269:h>39?0x717653:h>22?0x50684b:h>12?0x537755:h>6?0x63865b:0x87a86c
  const shade=h>0?clamp(1+.075*(sampleLand(a+2,z+2)-h),.68,1.28):1
  im.data[i++]=(c>>16)*shade;im.data[i++]=(c>>8&255)*shade;im.data[i++]=(c&255)*shade;im.data[i++]=255
 }
 ctx.putImageData(im,0,0);q.drawImage(land,0,0,b.width,b.height)
 q.lineJoin=q.lineCap='round'
 for(const paved of [false,true]){
  q.beginPath()
  for(const {a,paved:sealed} of roadLines)if(sealed===paved){
   q.moveTo(a[0].x-X0,a[0].z-Z0)
   for(let j=1;j<a.length;j++)q.lineTo(a[j].x-X0,a[j].z-Z0)
  }
  q.strokeStyle=paved?'#243b42':'#805b43';q.lineWidth=paved?7:5;q.stroke()
  q.strokeStyle=paved?'#fff9e6':'#ecc083';q.lineWidth=paved?4.6:3.3;q.stroke()
 }
}
function chart(car){

 const c=$('#chart')
 c.height=Math.round(c.width*(Z1-Z0)/(X1-X0))
 const ctx=c.getContext('2d'),scale=c.width/(X1-X0)
 if(!backing)makeBacking()
 ctx.drawImage(backing,0,0,c.width,c.height)
 for(let [a,b,r] of bridges){
 ctx.save();ctx.translate((a-X0)*scale,(b-Z0)*scale);ctx.rotate(-r);ctx.fillStyle='#b46932';ctx.fillRect(-11,-4.5,22,9)
 ctx.fillStyle='#f6aa5f';for(let j=-5;j<=5;j++)ctx.fillRect(2*j-.8,-3.6,1.6,7.2)
 ctx.restore()
 }
 if(plan){
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath()
 plan.points.forEach(([x,z])=>ctx.lineTo((x-X0)*scale,(z-Z0)*scale))
 ctx.strokeStyle='#ffffff';ctx.lineWidth=7;ctx.stroke();ctx.strokeStyle='#1e88e5';ctx.lineWidth=4;ctx.stroke();ctx.restore()
 }
 let pdots=places.map((p,i)=>{
 const x=(p.x-X0)*scale,y=(p.z-Z0)*scale
 ctx.fillStyle=p.village?'#da7818':'#2f7d6b';ctx.strokeStyle='#fff9e6';ctx.lineWidth=2.5
 ctx.beginPath();ctx.arc(x,y,p.village?8:5.5,0,TAU);ctx.fill();ctx.stroke()
 if(p.village){
  ctx.font='800 16px Coast';ctx.lineWidth=4;ctx.textAlign='center'
  ctx.strokeStyle='#123035';ctx.fillStyle='#fff9dc'
  ctx.strokeText(p.name,x,y-14);ctx.fillText(p.name,x,y-14)
 }
 return {x,y,i}
 })
 let dots=stops.map((s,i)=>{
 let x=(s.x-X0)*scale,y=(s.z-Z0)*scale
 ctx.fillStyle=i===trailStop?'#b54611':i<5||i===7||i===8||(i>=14&&i<=16)?'#133239':'#983415';ctx.strokeStyle='#fff9e6';ctx.lineWidth=4
 ctx.beginPath();ctx.arc(x,y,10,0,TAU);ctx.fill();ctx.stroke()
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fffaee';ctx.font='800 12px Coast';ctx.fillText(i+1,x,y+1)
 return {x,y,i}
 })
 let v=V(1,0,0).applyQuaternion(car.quaternion)
 ctx.save();ctx.translate((car.position.x-X0)*scale,(car.position.z-Z0)*scale);ctx.rotate(Math.atan2(v.z,v.x));ctx.fillStyle='#ff572c';ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-8,7);ctx.lineTo(-4,0);ctx.lineTo(-8,-7);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()
 if(dest){
 const x=(dest.x-X0)*scale,y=(dest.z-Z0)*scale
 ctx.fillStyle='#e53935';ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,9,0,TAU);ctx.fill();ctx.stroke()
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,3.2,0,TAU);ctx.fill()
 }
 // Tap a numbered stop to read it, a green dot to navigate to that place, or anywhere on land to pin a destination.
 c.onclick=e=>{let b=c.getBoundingClientRect(),x=(e.clientX-b.left)*c.width/b.width,y=(e.clientY-b.top)*c.height/b.height
 let d=dots.map(p=>({...p,dist:hypot(p.x-x,p.y-y)})).sort((a,b)=>a.dist-b.dist)[0]
 if(d.dist<20)return $('[data-read="'+d.i+'"]').click()
 let q=pdots.map(p=>({...p,dist:hypot(p.x-x,p.y-y)})).sort((a,b)=>a.dist-b.dist)[0]
 if(q&&q.dist<18)return onPlace?.(q.i)
 const wx=x/scale+X0,wz=y/scale+Z0
 if(height(wx,wz)>-.2)onPick?.('Pinned spot',wx,wz)}
}
async function start(){
 const renderer=!cnv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'})?new Software(cnv):new T.WebGLRenderer({canvas:cnv,antialias:false,alpha:false,powerPreference:'high-performance'})
 const prefs=preferences(),rear=new RearCamera(),career=new Career(),trip=new Expedition(career),traps=new SpeedTraps()
 let view=prefs.view
 const handheld=matchMedia('(pointer:coarse) and (hover:none)').matches&&!matchMedia('(any-pointer:fine)').matches
 document.body.classList.toggle('handheld',handheld)
 const camera=new T.PerspectiveCamera(36,1,.24,5200)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 await Promise.all([ready,renderer.isWebGLRenderer?prepareSky():null,renderer.isWebGLRenderer?preparePavement():null,document.fonts.load('800 32px Coast')])
 setDetail(!!renderer.isWebGLRenderer)
 if(renderer.isWebGLRenderer)prepareClimate()
 buildWorld()
 const pad=new Pad(),run=new StageRun()
 let padState={},lastFlag=-2,practice=null
 let rig=buildCar(),motor=new Motor(savedCar(new URLSearchParams(location.search).get('car'))),meadow=renderer.isWebGLRenderer?new Turf():new Meadow(),light=new Daylight(rig),fx=effects(rig.car,!!renderer.isWebGLRenderer),sound=new Music(),lap=new Lap(),traffic=new Traffic(motor)
 // The first finish leaves each car in its own factory colour.
 const wardrobe=new Wardrobe(rig),repaint=()=>rig.extras.paint.color.set(trip.finish||!cars[motor.car].paint?finishes[trip.finish][1]:cars[motor.car].paint)
 const dress=async()=>{if(await wardrobe.wear(motor.car)){light.wear(rig);fx.wear(rig);repaint();rear.fit(cars[wardrobe.on].size)}}
 await dress()
 const markers=raceMarkers(scene)
 const cut=clearView(scene,camera,rig.car)
 renderer.car=rig.car;renderer.light=light
 if(renderer.isWebGLRenderer)buildHorizon(renderer,{value:rig.car.position})
 const graphics=renderer.isWebGLRenderer?new CoastalRenderer(renderer,scene,camera):null
 if(graphics)graphics.turf=meadow
 const dial=new Dial($);dial.fit(motor.spec)
 const draw=()=>graphics?graphics.draw():renderer.render(scene,camera)
 const budget=new FrameBudget()
 const options=new URLSearchParams(location.search)
 let mode=options.get('quality')
 try{mode??=localStorage.getItem('coastal.graphics.v1')}catch{}
 let ultra=mode==='ultra',quality=mode!=='low'
 const cycle=options.get('light')
 if(['day','dusk','night'].includes(cycle))light.mode=cycle
 let zoom=1,angle=0,elevation=.583,dist=38,wide=38,drive=31
 let baseFov=camera.fov,placeNear=-1
 function resize(){
 const scale=graphics&&!ultra?[1,.8,.625][budget.tier]:1
 let a=camera.aspect=innerWidth/innerHeight
 baseFov=camera.fov=view===1?lens(a):29+30*clamp((1.01-a)/.62,0,1)
 wide=clamp(54/a,32.5,43);drive=clamp(38/a,29.3,38)
 camera.updateProjectionMatrix();renderer.setPixelRatio(quality?min(ultra?2:1.45,devicePixelRatio,Math.sqrt((ultra?7200000:2850000)/(innerWidth*innerHeight)))*scale:.82);renderer.setSize(innerWidth,innerHeight,false)
 renderer.shadowMap.enabled=quality
 graphics?.resize(quality,ultra?0:budget.tier)
 }
 resize();addEventListener('resize',resize);dist=wide
 const follow=V(0,.35,-1.45),keys=new Set(),control={gas:0,turn:0,pedal:0,tilt:0},pointers=new Map()
 let stamp=performance.now(),acc=0,t=0,moved=false,near=0,snap=true,pressed=false,kick=0
 let tabNav=false,filteredZoom=1
 const any=(...k)=>k.some(x=>keys.has(x))
 const input=()=>({gas:control.pedal||control.gas||+any('KeyW','ArrowUp')-any('KeyS','ArrowDown')||padState.gas,turn:control.tilt||control.turn||+any('KeyA','ArrowLeft')-any('KeyD','ArrowRight')||padState.turn,brake:padState.brake||any('KeyB','ControlLeft'),boost:padState.boost||any('ShiftLeft','ShiftRight'),jump:pressed||any('Space')})
 function clear(){keys.clear();control.gas=control.turn=control.pedal=0;pressed=false;pointers.clear();for(const p of document.querySelectorAll('.pedal'))p.classList.remove('on');$('#stick i').style.transform='none'}
 function jump(i,timed=false){
 endRally();lastPlace=null
 clear();practice=null;acc=0;lap.stop();run.stop();motor.reset(i);career.reset();near=i;prompt.innerHTML='';meadow.prev=null;fx.clear();snap=true;moved=i!==0;angle=i===5?-.53:i===18?.44:0;elevation=.583;zoom=i===trailStop?1.12:1;kick=0
 if(timed){if(i===trailStop)run.start();else{motor.restoreProps();lap.start()}$('#notice').hidden=true}
 panel.close();cnv.focus({preventScroll:true});if(!timed)note(stops[i].place)
 }
 function trySection(i){
 jump(trailStop)
 practice=stages[i]
 motor.reset(trailStop,point(practice.m+3))
 angle=(practice.firmSide?-.57:.37)+practice.yaw;angle=Math.atan2(sin(angle),cos(angle))
 elevation=practice.firmSide?.83:.68;zoom=practice.firmSide?.95:.88;note(practice.name)
 }
 function garage(){
  return '<article><h2>Paint</h2><p>Earn new paint at levels 2, 4 and 7 or finish different rallies. Collect 52 stamps for Sea glass or all '+(places.length+stops.length)+' for Peregrine silver.</p><div class="switches">'+finishes.map(([name,color,level,stamps,rank],id)=>'<button data-paint="'+id+'" aria-pressed="'+(id===trip.finish)+'" '+(trip.unlocked(id)?'':'disabled')+'><i class="swatch" style="background:#'+color.toString(16).padStart(6,'0')+'"></i>'+name+(trip.unlocked(id)?'':' · '+(rank?'Level '+rank:stamps?stamps+' stamps':level+(level===1?' rally':' rallies')))+'</button>').join('')+'</div></article>'
 }
 function showGarage(){clear();show('Garage','<p>Every car has its own engine, gearbox, weight, suspension and tyres, set to published road tests.</p>'+garageCards(motor.car,bodied)+garage(),true,'Coastal Drive  /  Garage')}
 // Change cars where you stand, facing the same way.
 function chooseCar(id){
 const p=motor.body.translation(),f=V(1,0,0).applyQuaternion(motor.body.rotation()),stop=motor.last
 endRally();motor.setCar(id);dress();motor.reset(stop,{x:p.x,z:p.z,yaw:Math.atan2(-f.z,f.x)})
 saveCar(id);dial.fit(motor.spec);meadow.prev=null;fx.clear();snap=true;kick=0;clear();panel.close();note(cars[id].name)
 }
 function read(i){
 if(i>=stops.length)return readPlace(i-stops.length)
 if(i<0||!stories[i])return
 clear()
 show(stories[i][0],stories[i][1]+(i===15?garage():'')+(i===near||i===trailStop?'':'<button class="btn" data-go="'+i+'">Go to '+stops[i].place+' →</button>'),false,stops[i].place)
 if(i===trailStop){
 const rec=$('#ridgeTimes')
 rec.insertAdjacentHTML('afterend','<h2>Practise a section</h2><div class="switches">'+stages.slice(1).map(s=>'<button data-section="'+s.i+'">'+s.name+'</button>').join('')+'</div>')
 rec.textContent=(run.last?'Last run '+clock(run.last)+'  ·  ':'')+(isFinite(run.best)?'Best '+clock(run.best):'')
 }
 if(i===5&&isFinite(lap.best))$('#times').textContent='Best lap '+clock(lap.best)+(lap.last?'  ·  Last lap '+clock(lap.last):'')
 }
 function map(){clear();show('Coastal Drive','<div class="mapgrid"><div><button data-events>Rallies &amp; speed traps  →</button><button id="trial" data-read="19">Copper Ridge · Off-road trail →</button><canvas id="chart" width="1900" height="1400" aria-label="World map"></canvas><p>White roads are paved. Ochre tracks are unsealed. Gold markers show villages. Select a stop or tap the map to plan a drive.</p>'+(dest?'<button data-clear-dest class="plain">Clear destination</button>':'')+'</div><div>'+list()+placeList()+'</div></div>',true,'Highland Rally  /  World map');chart(rig.car)}
 function help(){
 clear()
 const rows=[['Drive and steer','WASD / arrows'],['Handbrake','B'],['Sport mode and launch control','Shift'],['Garage','G'],['Jump','Space'],['Read nearby stop','Enter'],['Map','M'],['Reset or recover','R'],['Settings','Esc'],['Play or pause music','N'],['Auxiliary roof lights','L · on / full beam / off'],['Horn','H'],['Chase and orbit','Drag · Scroll'],['Centre chase camera','C · R3'],['Save photo','P'],['Frame rate','F']]
 show('Settings','<h2>Camera</h2><div class="switches">'+['Orbit','Rear chase','Overview'].map((v,i)=>'<button data-view="'+i+'" aria-pressed="'+(view===i)+'">'+v+'</button>').join('')+'</div><h2>Graphics</h2><div class="switches">'+['ultra','adaptive','low'].map(q=>'<button data-quality="'+q+'" aria-pressed="'+(quality?(ultra?q==='ultra':q==='adaptive'):q==='low')+'">'+q.toUpperCase()+'</button>').join('')+'</div><h2>Light</h2><div class="switches">'+['auto','day','dusk','night'].map(v=>'<button data-mode="'+v+'" aria-pressed="'+(v===light.mode)+'">'+v[0].toUpperCase()+v.slice(1)+'</button>').join('')+'</div><p>Auto cycles through a full day in just over three minutes.</p>'+rows.map(a=>'<div class="row">'+a[0]+'<b>'+a[1]+'</b></div>').join('')+'<article><h2>Xbox &amp; PlayStation</h2><p>Connect a controller, then press any button. '+(pad.current?(pad.ps?'PlayStation':'Xbox-style')+' controller connected.':'Use a browser with standard gamepad support.')+'</p>'+
 [['Steer · Look','Left · Right stick'],['Accelerate','RT / R2'],['Brake then reverse','LT / L2'],['Handbrake · Back','B / ○'],['Select · Open stop','A / ×'],['Jump','X / □'],['Sport mode','RB / R1'],['Horn','LB / L1'],['Reset or recover','Y / △'],['Map','View / Share'],['Settings','Menu / Options'],['Music · Centre view','L3 · R3'],['Navigate menu','D-pad']].map(([a,b])=>'<div class="row padkey">'+a+'<b>'+b+'</b></div>').join('')+'</article><div class="switches"><button data-camera>Reset view</button><button data-home>Return home</button><button data-reset>Reset car</button><button data-restore>Restore world</button><button data-shot>Save photo</button></div><small>Coastal Drive · Highland Rally</small>')
 }
 function photo(){draw();cnv.toBlob(b=>{if(!b)return;let a=document.createElement('a');a.download='Coastal-Drive.png';a.href=URL.createObjectURL(b);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)})}
 function toggle(){
 let on=sound.toggle(),b=$('#sound')
 b.setAttribute('aria-label',on?'Pause music':'Play music')
 b.title=(on?'Pause':'Play')+' music (N)'
 b.setAttribute('aria-pressed',String(on))
 $('#wave').setAttribute('d',on?'M17 11v9m4-9v9':'M16 11l6 4.5-6 4.5z')
 }

 // ---- destination, route and mini-map ----
 const mini=$('#mini'),mctx=mini.getContext('2d'),destEl=$('#dest')
 const beacon=new T.Mesh(new T.CylinderGeometry(.8,.8,80,12,1,true),new T.MeshBasicMaterial({color:0xffc94a,transparent:true,opacity:.42,fog:false,depthWrite:false,side:T.DoubleSide}))
 beacon.visible=false;beacon.frustumCulled=false;scene.add(beacon)
 let planT=-9,miniZoom=0,destText=''
 const guide=new Guidance()
 let lastMap=-2,info=null,awardTimer
 function progress(){
  const {level,xp}=career
  $('#rank').textContent='LV '+level
  $('#xp').textContent=xp.toLocaleString()+' XP'
  $('#rankBar').style.transform='scaleX('+((xp-threshold(level))/(threshold(level+1)-threshold(level)))+')'
 }
 function driver(){
  clear()
  const records=Object.keys(trip.records).length
  const best=cameras.filter((c,i)=>traps.best[i]>=c.goal).length
  show('Driver level '+career.level,'<p>'+career.xp+' XP · '+(threshold(career.level+1)-career.xp)+' XP to level '+(career.level+1)+'</p><div class="row">Distance<b>'+(career.metres/1000).toFixed(2)+' km</b></div><div class="row">Discoveries<b>'+trip.visited.size+' / '+(places.length+stops.length)+'</b></div><div class="row">Rallies completed<b>'+records+' / '+eventCount+'</b></div><div class="row">Speed targets<b>'+best+' / '+cameras.length+'</b></div><h2>Driving skills</h2><p>Earn 50 XP for a new stop, 100 XP for each speed target and 200 XP for a finish or 250 XP for a rally personal best. Link clean jumps, power slides and 110 m sprints over 86 km/h for bonus XP.</p><button data-events>Race calendar →</button>'+garage())
 }
 $('#career').onclick=driver;$('#garage').onclick=showGarage
 career.onAward=(name,points,levelUp)=>{
  progress()
  const reward=levelUp&&finishes.find(f=>f[4]===career.level)
  const badge=$('#award')
  badge.textContent=(levelUp?'LEVEL '+career.level+'  ·  ':'')+name+'  +'+points+' XP'+(reward?' · '+reward[0]+' unlocked':'')
  badge.hidden=false;clearTimeout(awardTimer);awardTimer=setTimeout(()=>badge.hidden=true,2300)
 }
 progress()
 addEventListener('pagehide',()=>{career.save();rear.save()})
 trip.onStamp=()=>career.award('New discovery',50)
 traps.onTarget=i=>career.award('Speed target',100,'speed'+i)

 let lastPlace=null
 function endRally(){trip.stop();clearDest();markers.show(null)}
 function routeGate(){
  const {target:p,rally}=trip
  if(!p||!rally)return
  setDest(p.name,p.x,p.z,rally)
  markers.show(p)
 }
 trip.onFinish=(id,t,best)=>{career.award(best?'Personal best':'Rally finish',best?250:200);endRally();note((best?'Personal best · ':'Finished · ')+clock(t));pad.pulse(.55,210)}
 trip.onGate=()=>{routeGate();pad.pulse(.35,92)}
 function showEvents(){
  const stages=districts.map((d,i)=>{
   const id=districtRace(i)
   return '<button data-rally="'+id+'">'+d.name+'<small>'+km(d.line).toFixed(2)+' km · '+(trip.records[id]?clock(trip.records[id]):'Start rally')+'</small></button>'
  }).join('')
  const speeds=cameras.map((c,i)=>'<button data-trap="'+i+'">'+c.name+'<small>'+c.goal+' km/h · Best '+(traps.best[i]||'—')+'</small></button>').join('')
  show('Rally calendar',eventsMenu(trip.records,traps)+'<div class="events">'+stages+'</div><h2>Speed traps</h2><p>Select a trap for directions. Cross the blue posts at the target speed.</p><div class="events">'+speeds+'</div>',false,trip.visited.size+' / '+(places.length+stops.length)+' places discovered')
 }
 function rally(id){
  endRally()
  const p=trip.start(id)
  relocate(p);routeGate();note(trip.rally.name)
 }
 function recoverRally(){
  relocate(trip.recover());routeGate();note('Last checkpoint · +5 s')
 }
 function setDest(name,x,z,rally=null){
  const gate=rally&&rally.next+1<rally.checkpoints.length?rally.next+1:0
  dest={name,x,z,gate}
  plan=rally?.line?guide.stagePlan(rally):null
  info=null;lastMap=-2;planT=-9;destEl.hidden=false
  beacon.visible=!rally
  if(!rally){
   beacon.position.set(x,height(x,z)+38,z)
   note('Destination: '+name);panel.close()
  }
 }
 function clearDest(){dest=null;plan=null;info=null;lastMap=-2;beacon.visible=false;destEl.hidden=true;destText=''}
 onPick=(...args)=>{endRally();setDest(...args)}
 onPlace=readPlace
 destEl.onclick=endRally
 mini.onclick=()=>{miniZoom=(miniZoom+1)%3;lastMap=-2}
 function readPlace(i){
 const p=places[i];if(!p)return
 clear()
 show(p.name,'<p>'+(p.village?'Drive the high street through '+p.name+' in '+p.place+'. Follow the white roads to the next village or turn onto a gravel track.':p.about||placeInfo[p.type])+'</p><button class="btn" data-go-place="'+i+'">Go to '+p.name+' →</button><button class="btn" data-nav-place="'+i+'">Navigate there</button>',false,landNames[p.land]||'Open world')
 }
 function placeYaw(p){const r=planRoute(p.x,p.z,0,2).points,n=r[1]||[p.x+1,p.z];return Math.atan2(-(n[1]-p.z),n[0]-p.x)}
 function jumpTo(p){endRally();lastPlace=p;relocate(p)}
 function relocate(p){
 career.reset()
 clear();practice=null;acc=0;lap.stop();run.stop();motor.reset(motor.last,{x:p.x,z:p.z,yaw:p.yaw??placeYaw(p)})
 meadow.prev=null;fx.clear();snap=true;moved=true;angle=0;elevation=.583;zoom=1;kick=0
 panel.close();cnv.focus({preventScroll:true});note(p.name)
 }
 function updateNav(pos,time){
  mini.hidden=!backing||run.active||panel.open
  if(mini.hidden||time-lastMap<.048)return
  lastMap=time
  if(dest){
   if(!trip.rally&&hypot(dest.x-pos.x,dest.z-pos.z)<8){note('Arrived at '+dest.name);clearDest()}
   else if(!plan||(!trip.rally?.line&&time-planT>.66&&(!plan.connected||info?.offset>10))){
    plan=planRoute(pos.x,pos.z,dest.x,dest.z);planT=time
   }
  }
  info=guide.draw(mctx,pos,rig.car,backing,plan,dest,miniZoom,abs(motor.speed))
  if(!dest)return
  const metres=Math.round(info.remaining)
  const text=dest.name+' · '+(metres>=1000?(metres/1000).toFixed(1)+' km':metres+' m')+(plan.connected?'':' · off-road')
  if(text!==destText){destText=text;destEl.textContent=text+'  ×'}
 }
 makeBacking()
 const AUX=['Auxiliary lights: on','Auxiliary lights: full beam','Auxiliary lights: off']
 function cycleAux(){const n=((light.auxState||0)+1)%3;light.setAux(n);note(AUX[n]);$('#aux').dataset.state=n}
 $('#aux').onclick=cycleAux
 $('#help').onclick=help;$('#sound').onclick=toggle;$('#map').onclick=$('#back').onclick=map;$('#close').onclick=()=>panel.close();prompt.onclick=()=>{if(near>=0)read(near);else if(placeNear>=0)readPlace(placeNear)}
 panel.onclose=()=>{clear();tabNav=false;cnv.focus({preventScroll:true})}
 panel.onclick=async e=>{
 const b=e.target.closest('button')
 if(!b){if(e.target===panel)panel.close();return}
 let d=b.dataset
 if('events'in d)showEvents()
 if('garage'in d)showGarage()
 if('car'in d)chooseCar(d.car)
 if('rally'in d)rally(+d.rally)
 if('trap'in d){const p=cameras[+d.trap];onPick(p.name+' · '+p.goal+' km/h',p.x,p.z)}
 if('view'in d){view=+d.view;prefs.save(view);snap=true;zoom=1;elevation=.583;resize();panel.close()}
 if('read'in d)read(+d.read)
 if('go'in d)jump(+d.go)
 if('nav'in d){const s=stops[+d.nav];onPick(s.place,s.x,s.z)}
 if('place'in d)readPlace(+d.place)
 if('navPlace'in d){const p=places[+d.navPlace];onPick(p.name,p.x,p.z)}
 if('goPlace'in d)jumpTo(places[+d.goPlace])
 if('clearDest'in d){endRally();panel.close()}
 if('run'in d)jump(5,true)
 if('trail'in d)jump(trailStop,true)
 if('section'in d)trySection(+d.section)
 if('mode'in d){light.mode=d.mode;panel.close()}
 if('home'in d)jump(0)
 if('reset'in d){panel.close();resetCar()}
 if('restore'in d){motor.restoreProps();meadow.restore();jump(motor.last)}
 if('camera'in d){rear.reset();rear.save();snap=true;angle=0;elevation=.583;zoom=1;panel.close()}
 if('quality'in d){quality=d.quality!=='low';ultra=d.quality==='ultra';try{localStorage.setItem('coastal.graphics.v1',d.quality)}catch{}resize();panel.close()}
 if('paint'in d&&trip.unlocked(+d.paint)){trip.repaint(+d.paint);repaint();panel.close();note(finishes[trip.finish][0])}
 if('shot'in d)photo()
 }
 function recover(){
 if(!run.active)return
 const p=run.recover();motor.reset(trailStop,p);meadow.prev=null;fx.clear();snap=true;kick=0;clear()
 note('Back at '+p.name+'  +5s')
 }
 const recovery=$('#recovery'),sink=$('#sink')
 function resetCar(){
 career.reset()
 if(trip.rally)return recoverRally()
 if(lastPlace&&!run.active&&!lap.active)return jumpTo(lastPlace)
 if(run.active)return recover()
 if(motor.stuck){
 const p=motor.body.translation(),q=nearest(p.x,p.z)
 if(q)return trySection(sector(q.m).i)
 }
 if(practice&&motor.last===trailStop)trySection(practice.i)
 else jump(lap.active?5:motor.last,lap.active)
 }
 recovery.onclick=resetCar
 let nextCrash=0
 motor.impacts.onBreak=type=>{
  if(motor.clock>=nextCrash){
   nextCrash=motor.clock+.38
   pad.pulse(.28,65)
   if(['crate','tyres','cone'].includes(type))career.award('Smash',10)
  }
 }
 motor.onStuck=()=>{pad.pulse(.8,285);kick=.048}
 race.onclick=()=>{if(trip.rally){endRally();note('Rally ended');return}note(run.active?'Trail run ended':'Lap ended');lap.stop();run.stop()}
 run.onGate=()=>{kick=.019;pad.pulse(.22,88)}
 run.onFinish=()=>{career.award('Copper Ridge',200);pad.pulse(.6,260);read(trailStop)}
 motor.onRough=v=>{if(v>.033)pad.pulse(min(.48,v*2.35),55)}
 lap.onGate=()=>{kick=.019}
 lap.onFinish=v=>{career.award('West Head',200);read(5)}
 motor.onRescue=()=>{career.reset();if(trip.rally)return recoverRally();if(lastPlace)return jumpTo(lastPlace);if(run.active){recover();return}if(practice&&motor.last===trailStop){trySection(practice.i);return}lap.stop();snap=true;fx.clear();note('Back on the road')}
 motor.onSplash=(p,v)=>{fx.splash(p,v);pad.pulse(.25,135)}
 motor.onJump=()=>{kick=.045}
 motor.impact=v=>{pad.pulse(min(.78,v*.066),82);kick=max(kick,min(.18,v*.015))}
 // Capture Return before a stale HUD button or the newly focused dialog
 // can receive its native click. Tab navigation keeps its normal semantics.
 addEventListener('pointerdown',()=>{tabNav=false},true)
 addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
 const k=e.code||e.key,enter=e.key==='Enter'||k==='Enter'||k==='NumpadEnter'||e.key==='Return'
 if(k==='Tab'){tabNav=true;return}
 if(panel.open){
 if(k==='KeyM'&&!e.repeat){e.preventDefault();panel.close()}
 if(enter&&e.repeat)e.preventDefault()
 return
 }
 if(tabNav&&(enter||k==='Space')&&e.target?.closest?.('button'))return
 if(enter){
 e.preventDefault();e.stopPropagation()
 if(!e.repeat&&motor.stuck)resetCar()
 else if(!e.repeat&&!lap.active&&!run.active&&!trip.rally&&(near>=0||placeNear>=0))prompt.click()
 return
 }
 if(k.startsWith('Arrow')||k==='Space'||k.startsWith('Key')){
 tabNav=false
 if(document.activeElement!==cnv)cnv.focus({preventScroll:true})
 }
 if(k.startsWith('Arrow')||k==='Space')e.preventDefault()
 keys.add(k);if(e.repeat)return
 if(k==='Space')pressed=true
 if(k==='KeyR')resetCar()
 if(k==='KeyC'&&view===1){rear.reset();rear.save();snap=true}
 if(k==='KeyM')map()
 if(k==='KeyG'&&!e.repeat){e.preventDefault();showGarage()}
 if(k==='KeyN')toggle()
 if(k==='KeyL')cycleAux()
 if(k==='KeyH')sound.horn()
 if(k==='KeyP')photo()
 if(k==='KeyF'){stats.hidden=!stats.hidden;frameCount=0;elapsed=0}
 if(k==='Escape'||k==='Slash'){e.preventDefault();help()}
 },true)
  addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',clear)
 document.addEventListener('visibilitychange',()=>{clear();if(sound.active){if(document.hidden)sound.c.suspend();else sound.c.resume()}})
 let stick=$('#stick')
 stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
 stick.onpointermove=e=>{if(!stick.hasPointerCapture(e.pointerId))return
 let r=stick.getBoundingClientRect(),x=(r.left+r.width/2-e.clientX)/35,y=(r.top+r.height/2-e.clientY)/35,k=max(1,hypot(x,y))
 control.gas=abs(y)<.17?0:clamp(y,-1,1);control.turn=abs(x)<.14?0:clamp(x,-1,1);$('#stick i').style.transform='translate('+(-35*x/k)+'px,'+(-35*y/k)+'px)'}
 stick.onlostpointercapture=()=>{control.turn=control.gas=0;$('#stick i').style.transform='none'}
 for(let b of document.querySelectorAll('[data-code]')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.code);if(b.dataset.code==='Space')pressed=true}
 b.onlostpointercapture=()=>keys.delete(b.dataset.code)
 }
 // Right pedal accelerates (pressing higher gives more throttle), left pedal brakes then reverses.
 const pedals={gas:$('#gas'),brake:$('#brake')},held=new Map()
 const pedalValue=()=>{let v=0;for(const [el,y] of held)v+=el===pedals.gas?y:-1;return clamp(v,-1,1)}
 for(const el of Object.values(pedals)){
 const press=e=>{
 const r=el.getBoundingClientRect()
 held.set(el,el===pedals.gas?clamp(.5+.5*(r.bottom-e.clientY)/r.height*1.25,.5,1):1)
 control.pedal=pedalValue();el.classList.add('on')
 }
 el.onpointerdown=e=>{try{el.setPointerCapture(e.pointerId)}catch{}press(e);askTilt()}
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))press(e)}
 el.onlostpointercapture=()=>{held.delete(el);control.pedal=pedalValue();el.classList.remove('on')}
 }
 // Tilt the phone like a steering wheel. The gravity direction on the screen gives the angle,
 // so it works in either landscape direction and in portrait.
 const tilt=$('#tilt');let tiltOn=false,tiltSeen=false,tiltAsked=false
 // The joystick only appears when the gyroscope is switched off, denied or missing.
 let tiltWaited=false
 const syncStick=()=>document.body.classList.toggle('nogyro',handheld&&(!tiltOn||(!tiltSeen&&tiltWaited)))
 const waitForTilt=()=>setTimeout(()=>{tiltWaited=true;syncStick()},2500)
 const setTilt=on=>{tiltOn=on;tilt?.setAttribute('aria-pressed',on);if(!on)control.tilt=0;syncStick()}
 const onOrient=e=>{
 if(e.beta==null||e.gamma==null)return
 if(!tiltSeen){tiltSeen=true;syncStick()}
 if(!tiltOn)return
 const b=e.beta*PI/180,g=e.gamma*PI/180,a=(screen.orientation?.angle??window.orientation??0)*PI/180
 const dx=cos(b)*sin(g),dy=-sin(b)
 const roll=Math.asin(clamp(dx*cos(a)-dy*sin(a),-1,1))
 const t=-roll/(PI/180*28)
 control.tilt=abs(t)<.09?0:clamp(t*abs(t)*.35+t*.65,-1,1)
 }
 function askTilt(){
 if(tiltAsked||!tiltOn)return
 tiltAsked=true
 const R=window.DeviceOrientationEvent?.requestPermission
 if(R)R.call(DeviceOrientationEvent).then(v=>{if(v!=='granted')setTilt(false);else waitForTilt()}).catch(()=>setTilt(false))
 }
 addEventListener('deviceorientation',onOrient)
 if(tilt)tilt.onclick=()=>{setTilt(!tiltOn);tiltAsked=false;if(tiltOn)askTilt()}
 if(handheld)setTilt(true)
 if(!window.DeviceOrientationEvent?.requestPermission)waitForTilt()
 const span=()=>{let [a,b]=[...pointers.values()];return max(1,hypot(a.x-b.x,a.y-b.y))}
 function hit(x,y){
 for(let q of links){
 let p=q.p.clone().project(camera)
 if(p.z>1||p.z<0)continue
 let scale=innerHeight/(2*Math.tan(camera.fov*PI/360)*q.p.distanceTo(camera.position))
 if(abs((p.x+1)*innerWidth/2-x)<q.r*scale&&abs((1-p.y)*innerHeight/2-y)<max(10,q.h*scale))return q.i
 }
 return -1
 }
 cnv.onpointerdown=e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,move:0});cnv.setPointerCapture(e.pointerId)}
 cnv.onpointermove=e=>{
 let p=pointers.get(e.pointerId)
 if(!p){cnv.style.cursor=hit(e.clientX,e.clientY)<0?'grab':'pointer';return}
 let dx=e.clientX-p.x,dy=e.clientY-p.y,old=pointers.size>1?span():0
 p.move+=abs(dx)+abs(dy);p.x=e.clientX;p.y=e.clientY
 if(view===1){
  if(old){for(const q of pointers.values())q.move=20;rear.adjust(0,0,old/max(1,span()))}
  else rear.adjust(-dx*.007,dy*.004)
  return
 }
 if(view!==0)return
 if(old){for(let q of pointers.values())q.move=20;zoom=clamp(zoom*old/span(),.47,1.63)}
 else {angle-=dx*.007;elevation=clamp(elevation+dy*.004,.31,1.24)}
 }
 cnv.onpointerup=e=>{let p=pointers.get(e.pointerId);pointers.delete(e.pointerId);if(view===1&&p?.move>=5)rear.save();if(p&&p.move<5)read(hit(p.x,p.y))}
 cnv.onpointercancel=e=>pointers.delete(e.pointerId)
 let wheelTimer
 cnv.onwheel=e=>{e.preventDefault();if(view===1){
  rear.adjust(0,0,Math.exp(e.deltaY*.001))
  clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>rear.save(),250);return
 }
 if(view!==0)return;zoom=clamp(zoom*Math.exp(e.deltaY*.001),.47,1.63)}
 function padAction(action){
 if(action==='connected'){note('Controller connected');document.body.classList.add('pad');return}
 if(action==='disconnected'){clear();document.body.classList.remove('pad');note('Controller disconnected');return}
 document.body.classList.add('pad')
 if(panel.open){
 if(['up','down','left','right'].includes(action))moveFocus(panel,action)
 if(action==='accept'&&panel.contains(document.activeElement))document.activeElement.click()
 if(['back','menu','map'].includes(action))panel.close()
 return
 }
 if(action==='menu')help()
 if(action==='map')map()
 if(action==='accept'&&motor.stuck)return resetCar()
 if(action==='accept'&&near>=0&&!run.active&&!lap.active)read(near)
 if(action==='jump')pressed=true
 if(action==='horn')sound.horn()
 if(action==='music')toggle()
 if(action==='reset')resetCar()
 if(view===1&&action==='centre'){rear.reset();rear.save();snap=true}
 if(view===0&&action==='centre'){elevation=.583;angle=0;zoom=1}
 }
 for(const evt of ['keydown','pointerdown'])addEventListener(evt,()=>document.body.classList.remove('pad'))
 function navigate(pos,surface,gate){
 const c=$('#navigator').getContext('2d')
 c.clearRect(0,0,300,152)
 c.save();c.translate(150,76);c.rotate(angle);c.scale(4.2,4.2);c.translate(-pos.x,-pos.z)
 c.lineJoin='round';c.lineCap='round'
 const here=nearest(pos.x,pos.z)
 const mid=here?Math.floor(here.m):Math.floor(run.progress)
 c.beginPath()
 for(let i=mid-52;i<mid+53;i++){
 const p=route[(i+length)%length];c.lineTo(p.x,p.z)
 }
 c.strokeStyle='#7d7961';c.lineWidth=7;c.stroke()
 // Draw the same safe shoulder on the local map as the roadside reflectors.
 for(const s of stages)if(s.firmSide&&mid>=s.m-52&&mid<stages[s.i+1].m+52){
 c.beginPath()
 for(let j=s.m+5;j<stages[s.i+1].m-5;j+=2){
 const pt=point(j,s.firmSide*2.35)
 c.lineTo(pt.x,pt.z)
 }
 c.strokeStyle='#56f2ad';c.lineWidth=.97;c.stroke()
 }
 c.strokeStyle='#ffcb6b';c.lineWidth=.85;c.setLineDash([1.2,1.3]);c.stroke();c.setLineDash([])
 c.beginPath();c.arc(gate.x,gate.z,2.1,0,TAU);c.fillStyle='#ffb331';c.fill()
 const f=V(1,0,0).applyQuaternion(rig.car.quaternion)
 c.translate(pos.x,pos.z);c.rotate(Math.atan2(f.z,f.x))
 c.beginPath();c.moveTo(3.14,0);c.lineTo(-2,1.83);c.lineTo(-1.2,0);c.lineTo(-2,-1.83);c.closePath()
 c.strokeStyle='#132526';c.lineWidth=1.1;c.stroke();c.fillStyle='#fff9d6';c.fill();c.restore()
 $('#terrain').textContent=surface+' · '+Math.ceil(length-run.progress)+' m'
 }

 // ?at=x,z[,yaw] starts the drive at a world position, handy for sharing a spot.
 const at=new URLSearchParams(location.search).get('at')
 if(at){const [x,z,yaw=0]=at.split(',').map(Number);if(isFinite(x)&&isFinite(z)&&isFinite(yaw)&&x>X0&&x<X1&&z>Z0&&z<Z1){motor.reset(0,{x,z,yaw});snap=true;moved=true;angle=0}}
 // ?view=x,y,z,tx,ty,tz[,fov] holds the camera at a viewpoint, for photographs.
 const vista=options.get('view')?.split(',').map(Number)
 // ?ground measures both heights of the view from the land below them.
 if(vista&&options.has('ground')){vista[1]+=visibleHeight(vista[0],vista[2]);vista[4]+=visibleHeight(vista[3],vista[5])}
 const stats=$('#fps')
 stats.hidden=!options.has('fps')
 let frameCount=0,elapsed=0
 function frame(now){
 if(!stats.hidden&&!panel.open&&!document.hidden&&now>stamp){
  elapsed+=now-stamp
  frameCount++
  if(elapsed>=1000){
   const value=Math.round(1000*frameCount/elapsed)
   stats.textContent=value+' FPS · '+(graphics?(quality?(ultra?'Ultra':'Adaptive '+[100,80,63][budget.tier]+'%'):'Low'):'Software')
   frameCount=0;elapsed=0
  }
 }
 let delta=min(renderer instanceof Software?.27:.1,max(0,(now-stamp)*.001));stamp=now
 padState=document.hidden||!document.hasFocus()?{gas:0,turn:0,look:0,tilt:0}:pad.poll(now)
 for(const event of padState.events||[])padAction(event)
 if(view===1&&!panel.open&&!document.hidden&&(padState.look||padState.tilt)){
  rear.adjust(-padState.look*delta*2.6,padState.tilt*delta*1.41)
  clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>rear.save(),350)
 }
 if(view===0&&!panel.open&&!document.hidden){
 angle-=padState.look*delta*2.6
 elevation=clamp(elevation+padState.tilt*delta*1.41,.31,1.24)
 }
 const state=input()
 if(panel.open||document.hidden){requestAnimationFrame(frame);return}
 if(quality&&!ultra&&graphics&&budget.observe(delta*1000))resize()
 acc+=delta
 while(acc>=dt){traffic.step(dt);motor.step(state);career.step(motor,dt);pressed=false;acc-=dt;lap.update(motor.body.translation(),motor.body.linvel(),dt);run.update(motor.body.translation(),motor.body.linvel(),dt);trip.update(motor.body.translation(),motor.body.linvel(),dt,motor.ground&&!motor.water)
 const trap=traps.sample(motor.body.translation(),abs(motor.speed)*3.6,motor.ground&&!motor.water)
 if(trap)note(trap)
 if(panel.open)break}
 t=motor.clock
 if(state.gas||state.jump)moved=true
 const braking=motor.brakeAmt>.2
 motor.draw(rig,braking,snap?1:acc/dt)
 traffic.draw(vista?V(vista[0],0,vista[2]):rig.car.position,camera)
 contactShadows(rig,motor.road)
 let pos=rig.car.position,v=motor.body.linvel()
 updateNav(pos,t)
 const speed=hypot(v.x,v.z),under=(x,z)=>groundBelow(x,z,pos.y),h=max(0,under(pos.x,pos.z))

 dial.draw(speed,motor)

 if(view===1){
  angle=rear.update(camera,follow,rig.car,under,delta,snap)
  kick=0;snap=false
 }else if(view===2){
  follow.copy(pos);camera.position.copy(pos).add(V(0,43,23));angle=0;camera.lookAt(follow);snap=false
 }else{
 let offset=moved?0:2.55
 follow.lerp(V(pos.x+v.x*.106,h+.31+max(0,pos.y-h-.79)*.35,pos.z+v.z*.106-offset),snap?1:1-Math.exp(-7.23*delta))
 dist+=((moved?drive:wide)*(1+min(speed,40)*.006)-dist)*(snap?1:1-Math.exp(-3.85*delta))
 filteredZoom+=(zoom-filteredZoom)*(snap?1:1-Math.exp(-14*delta))
 // Lift the camera on steep negative grades before the bank covers the truck.
 const trail=pos.z>175&&landEdge(pos.x,pos.z)<0
 const pitch=trail?Math.max(elevation,.656):elevation
 let d=dist*filteredZoom;snap=false;kick*=Math.exp(-12*delta)
 camera.position.set(sin(angle)*cos(pitch)*d,d*sin(pitch)+kick*sin(t*53),cos(angle)*cos(pitch)*d).add(follow)
 // Clear the hillside along the entire orbit arm on a switchback.
 for(let i=1;i<=12;i++){
  const u=i/12
  const x=follow.x+(camera.position.x-follow.x)*u,z=follow.z+(camera.position.z-follow.z)*u
  camera.position.y=max(camera.position.y,follow.y+(under(x,z)+.46-follow.y)/u)
 }
 const fov=baseFov+min(speed,40)*.1+(state.boost&&state.gas>0?1.4:0)
 camera.fov+=(fov-camera.fov)*(1-Math.exp(-4*delta));camera.updateProjectionMatrix()
 camera.lookAt(follow)
 }
 if(vista){camera.position.set(vista[0],vista[1],vista[2]);camera.fov=vista[6]||48;camera.updateProjectionMatrix();camera.lookAt(vista[3],vista[4],vista[5])}
 cut(view===1);surroundings(vista?V(vista[0],0,vista[2]):pos)
 let hits=0,previous=meadow.prev,len=previous?previous.distanceTo(pos):0
 if(len>1.3&&len<10&&motor.ground&&!motor.water){
 for(let q=1.3;q<len;q+=1.3)hits+=meadow.tick({position:previous.clone().lerp(pos,q/len),quaternion:rig.car.quaternion},true,t)
 }
 hits+=meadow.tick(rig.car,motor.ground&&!motor.water,t);meadow.prev=pos.clone()
 floatBuoys(rig.car,t,delta);fx.update(motor,delta,t,hits,state,camera)
 renderer.t=t;light.step(t,follow,braking,pos)
 for(let fn of animations)fn(t,delta)
 let next=-1,closest=7.45
 stops.forEach((s,i)=>{let r=hypot(s.x-pos.x,s.z-pos.z);if(r<closest){closest=r;next=i}})
 if(next>=0&&motor.ground&&!motor.water){motor.last=next;lastPlace=null}
 let pn=-1
 if(next<0){let best=9;places.forEach((p,i)=>{const r=hypot(p.x-pos.x,p.z-pos.z);if(r<best){best=r;pn=i}})}
 if(pn>=0&&motor.ground&&!motor.water)lastPlace=places[pn]
 if(next!==near||pn!==placeNear||next>=0&&!prompt.textContent){near=next;placeNear=pn;prompt.innerHTML=near>=0?(near===0?'Harbour green':stops[near].name):pn>=0?places[pn].name:''}
 prompt.hidden=(near<0&&placeNear<0)||lap.active||run.active||!!trip.rally||speed>9
 race.hidden=!lap.active&&!run.active&&!trip.rally
 if(trip.rally){
  const q=trip.target
  race.title='End rally'
  $('#timer').textContent=trip.running?(trip.rally.next+1)+' / '+trip.rally.checkpoints.length+'  ·  '+clock(trip.time):'Accelerate to start'
  $('#bearing').style.transform='rotate('+(Math.atan2(q.x-pos.x,pos.z-q.z)+angle)+'rad)'
 }
 $('#ridgeNav').hidden=!run.active
 sink.hidden=motor.stuck||motor.bog<.065
 if(!sink.hidden)sink.style.setProperty('--fill',motor.bog)
 recovery.hidden=!motor.stuck&&(!sink.hidden||!run.active||(!run.off&&(!run.running||speed>2.5)))
 if(!recovery.hidden){
 const label=motor.stuck?'Bogged down · Reset'+(run.active?' +5s':''):'Recover +5s'
 if(recovery.textContent!==label)recovery.textContent=label
 recovery.classList.toggle('bogged',motor.stuck)
 }
 let target=run.active?run.next%stages.length:-1
 if(lastFlag!==target){
 flags.forEach((v,i)=>v.forEach(o=>o.visible=i===target))
 lastFlag=target
 }
 if(run.active){
 const q=stages[target],phase=stages[run.next-1]
 race.title='End trail run'
 $('#timer').textContent=run.missed?'Missed gate · Turn back':run.off?'Off trail · Rejoin the route':phase.name+'   '+run.next+'/17   '+clock(run.time)
 const aim=point(run.missed?(q.m||length)-3:run.progress+(run.off?0:7))
 $('#bearing').style.transform='rotate('+(Math.atan2(aim.x-pos.x,pos.z-aim.z)+angle)+'rad)'
 navigate(pos,motor.surface,q)
 }
 if(lap.active){
 race.title='End lap'
 let q=gates[lap.next].pos
 $('#timer').textContent=!lap.running?'Accelerate to start':(lap.next?'Gate '+lap.next+'/8':'Finish')+'  '+clock(lap.time)
 $('#bearing').style.transform='rotate('+(Math.atan2(q.x-pos.x,pos.z-q.z)+angle)+'rad)'
 }
 if(renderer instanceof Software){
 let fast=speed>1||!!state.gas||pointers.size>0
 if(fast!==!!renderer.fast){renderer.fast=fast;renderer.setSize(innerWidth,innerHeight)}
 }
 draw();requestAnimationFrame(frame)
 }
 const target=new URLSearchParams(location.search).get('trail')
 const part=stages.find(s=>slug(s)===target)
 if(target==='run')jump(trailStop,true)
 else if(part?.i)trySection(part.i)
 else if(target)jump(trailStop)
 frame(performance.now());load.hidden=true
}
start().catch(e=>{
 console.error(e);load.hidden=true;$('#hud').hidden=true;cnv.hidden=true
 document.body.style.overflow='auto'
 let div=document.createElement('div');div.textContent='Coastal Drive could not start. Enable WebGL and reload.';document.body.appendChild(div);div.style='padding:32px;margin:auto;max-width:680px;background:#fff8e6;min-height:100vh'
})
