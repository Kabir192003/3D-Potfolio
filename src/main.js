import {Guidance} from './guidance.js'
import {Career} from './career.js'
import {RearCamera,lens,preferences,clearView} from './chase.js'
import {Expedition,finishes} from './expedition.js'
import {preparePavement} from './pavement.js'
import {preparePalms} from './palms.js'
import {prepareScans} from './scans.js'
import {prepareFoliage} from './foliage.js'
import {prepareBark} from './bark.js'
import {eventRoute,eventCount} from './events.js'
import {surroundings,comings} from './backcountry.js'
import {visibleHeight,groundBelow} from './land.js'
import {prepareSky,air} from './sky.js'
import {prepareClimate} from './climate.js'
import {buildHorizon} from './horizon.js'
import {CoastalRenderer} from './render.js'
import {FrameBudget,sight,streamed,arrange} from './detail.js'
import {Pace,Meter,Auto} from './pace.js'
import {studio} from './materials.js'
import {Warmer} from './warm.js'
import {openVault,settle as store,places as standing} from './vault.js'
import {groups as blocks} from './metrokit.js'
import {flowerPatches} from './wildflowers.js'
import {raceMarkers} from './markers.js'
import {Pad,moveFocus,label} from './pad.js'
import {StageRun,stages,sector,trailStop,route,nearest,point,length,slug} from './trail.js'
import {flags} from './ridge.js'
import {Software} from './software.js'
import * as T from 'three'
import {scene,animations,buildCar} from './art.js'
import {Wardrobe,bodied} from './bodies.js'
import {Traffic} from './traffic.js'
import {Crowd} from './crowd.js'
import {lightPlates} from './plates.js'
import {parkedCars} from './villages.js'
import {bounds,places} from './land.js'
import {landEdge,landNames,placeInfo} from './open.js'
import {inPlay} from './surfaces.js'
import {metroShore} from './metromap.js'
import {onKerb} from './circuitmap.js'
import {passing} from './monorail.js'
import {route as planRoute} from './nav.js'
import {strip,atStrip} from './strip.js'
import {DragTimes,marks as dragMarks,seconds} from './dragtimes.js'
import {stops,V,clamp,sin,cos,PI,TAU,height,min,max,abs,hypot} from './land.js'
import {buildWorld,gates,links} from './world.js'
import {ready,Motor,dt} from './motor.js'
import {cars} from './cars.js'
import {savedCar,saveCar} from './garage.js'
import {Meadow,setDetail} from './nature.js'
import {Turf} from './turf.js'
import {Music} from './music.js'
import {Daylight,effects,contactShadows} from './effects.js'
import {driven,streets} from './people.js'
import {metroLife} from './metro.js'
import {stories} from './content.js'
import {Lap,clock} from './lap.js'
import {Hud} from './hud.js'
import {Menu} from './menu.js'
import {Play,prize} from './play.js'
import {Showroom,applyLook,worn} from './showroom.js'
import {snap as pose,picture} from './pictures.js'
import {races,startOf} from './series.js'
import {stunts} from './stunts.js'
import {paintMap,nearRoad,onRoad,runUp} from './atlas.js'
import {Quick} from './quick.js'
import {Lighting,beams} from './beams.js'
const $=s=>document.querySelector(s),cnv=$('#world'),panel=$('#panel'),load=$('#load')
const hud=new Hud($('#hud')),prompt=$('#prompt'),race=$('#race')
const {minX:X0,maxX:X1,minZ:Z0,maxZ:Z1}=bounds
let noteTimer
function note(msg){clearTimeout(noteTimer);$('#notice').textContent=msg;$('#notice').hidden=false;noteTimer=setTimeout(()=>$('#notice').hidden=true,2100)}
function show(title,html,place=''){
 $('#panel section').innerHTML=(place?'<small>'+place+'</small>':'')+'<h1 id="heading">'+title+'</h1>'+html
 if(!panel.open)panel.showModal()
 panel.scrollTop=0
 const first=panel.querySelector('[data-run],[data-trail],section button')||$('#close');first.focus({preventScroll:true})
}
// Where the game opens: the kerb of a lit avenue in the city.
const HOME={x:248,z:1436.4,yaw:0}
async function start(){
 const gl=cnv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'}),stored=gl&&openVault(gl)
 const renderer=!gl?new Software(cnv):new T.WebGLRenderer({canvas:cnv,antialias:false,alpha:false,powerPreference:'high-performance'})
 const rich=!!renderer.isWebGLRenderer,options=new URLSearchParams(location.search)
 const prefs=preferences(),rear=new RearCamera(),career=new Career(),trip=new Expedition(career)
 let view=prefs.view
 const camera=new T.PerspectiveCamera(36,1,.24,5200)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 await Promise.all([ready,rich?prepareSky():null,rich?preparePavement():null,rich?prepareScans():null,rich?preparePalms():null,rich?prepareFoliage():null,rich?prepareBark():null,document.fonts.load('800 32px Coast'),document.fonts.load('italic 800 32px Coast'),document.fonts.load('600 16px Text')])
 setDetail(rich)
 if(rich)prepareClimate()
 buildWorld()
 const pad=new Pad(),run=new StageRun()
 let padState={},lastFlag=-2,practice=null
 const rig=buildCar(),motor=new Motor(savedCar(options.get('car'))),meadow=rich?new Turf():new Meadow(),light=new Daylight(rig),fx=effects(rig.car,rich),music=new Music(),lap=new Lap(),drag=new DragTimes(),traffic=new Traffic(motor),crowd=rich?new Crowd():null
 const wardrobe=new Wardrobe(rig),play=new Play({motor,career,hud,wardrobe,traffic,light,rich,crowd}),{garage,sound}=play
 // The first finish leaves each car in its own factory colour.
 const factory=()=>trip.finish||!cars[motor.car].paint?finishes[trip.finish][1]:cars[motor.car].paint
 const repaint=()=>applyLook(rig,motor.car,garage.look[motor.car],factory())
 const dress=async()=>{await wardrobe.wear(motor.car,()=>{light.wear(rig);fx.wear(rig);rear.fit(cars[wardrobe.on].size);repaint()});repaint()}
 motor.setCar(motor.car,false,garage.spec(motor.car));await dress()
 const markers=raceMarkers(scene)
 const cut=clearView(scene,camera,rig.car)
 renderer.carBox=()=>({long:motor.spec.size[0],wide:motor.spec.size[1],high:motor.spec.size[2],rest:motor.rest});renderer.car=rig.car;renderer.light=light
 if(rich)buildHorizon(renderer,{value:rig.car.position})
 const graphics=rich?new CoastalRenderer(renderer,scene,camera):null
 if(graphics)graphics.turf=meadow
 renderer.movers=()=>crowd?.movers()
 // Program errors only show with ?shaders: asking for them makes the page wait for every program.
 renderer.debug&&(renderer.debug.checkShaderErrors=options.has('shaders'))
 const warmer=graphics?new Warmer(graphics):null
 const draw=()=>graphics?graphics.draw():renderer.render(scene,camera)
 const budget=new FrameBudget(),pace=new Pace(),auto=new Auto(),MAX=[1,.9,.8],SMOOTH=[.67,.6,.54,.48,.42]
 let mode=options.get('quality')
 try{mode??=localStorage.getItem('coastal.graphics.v1')}catch{}
 // Max shows every pixel of the screen at an even 60, or at 120 where the view is light enough. Drawing fewer pixels
 // saves little there, since much of the work does not depend on them. Smooth goes for the rate instead.
 // Max: every pixel of the screen, a longer view and the whole world loaded first. The Mac app starts with it.
 if(!mode&&globalThis.driveApp)mode='max'
 // Rapid: the same view and loading, with as many pixels as leave 120 pictures a second.
 let rapid,top,ultra,quality
 const level=v=>{quality=v!=='low';rapid=v==='rapid';top=rapid||v==='max';ultra=top||v==='ultra';budget.tier=0;budget.wait=180}
 // The frame rate is a choice of its own, and no graphics level has a rate of its own. By itself it follows what the
 // computer can do: the full rate of the screen when the pictures are ready in time, otherwise an even 60 at Max and
 // whatever it reaches with lighter graphics.
 const rate=()=>{const f=play.options.fps;return f==='auto'?globalThis.driveApp&&!top?'max':'auto':f}
 const goal=()=>{const f=rate(),r=pace.refresh||1000/60;return f==='max'?max(r,1000/120):f==='auto'?1000/60:max(r,1000/+f)}
 const screenKey=()=>[innerWidth,innerHeight,devicePixelRatio,play.options.fps].join()
 // Auto is the choice of everybody who has not made one: it measures what the computer can do.
 mode??='auto';if(!['auto','max','rapid','ultra','adaptive','low'].includes(mode)||!rich)mode=mode==='low'?'low':'adaptive'
 auto.on=mode==='auto';if(auto.on&&!auto.recall(screenKey()))auto.at='adaptive'
 level(auto.on?auto.at:mode);streets.none=!play.options.people
 const look=()=>{sight.k=top?1.45:1;const s=top?4096:2048;for(const l of [renderer.light?.sun,renderer.light?.far])if(l&&l.shadow.mapSize.x!==s){l.shadow.mapSize.set(s,s);l.shadow.map?.dispose();l.shadow.map=null}}
 const cycle=options.get('light')
 if(['day','dusk','night'].includes(cycle))play.options.light=cycle
 light.mode=play.options.light;air.wetRoads.value=+play.options.wet
 let meter=null,beat=0
 let zoom=1,angle=0,elevation=.583,orbitArm=1e3,dist=38,wide=38,drive=31
 let baseFov=camera.fov,placeNear=-1
 const setPace=()=>{const f=rate();pace.free=f!=='auto';pace.limit=+f?1000/f:0}
 function resize(){
  // Balanced draws about as many pixels as a full HD screen and rebuilds the full picture from them, like Smooth.
  const light_=quality&&!ultra&&!!graphics?.temporal,scale=graphics?(top||light_?[1,1,1]:ultra?[1,.86,.74]:[1,.8,.625])[budget.tier]:1,few=[.82,.7,.58][budget.tier]
  const a=camera.aspect=innerWidth/innerHeight
  baseFov=camera.fov=view===1?lens(a):29+30*clamp((1.01-a)/.62,0,1)
  wide=clamp(54/a,32.5,43);drive=clamp(38/a,29.3,38)
  camera.updateProjectionMatrix();renderer.setPixelRatio(quality?min(ultra||light_?2:1.45,devicePixelRatio,Math.sqrt((top?1e9:ultra?7200000:light_?5e6:2850000)/(innerWidth*innerHeight)))*scale:few);renderer.setSize(innerWidth,innerHeight,false)
  renderer.shadowMap.enabled=quality;look()
  // Upscaled from these shares of the screen's width; see temporal.js.
  if(graphics){const px=renderer.domElement.width*renderer.domElement.height,most=min(1,Math.sqrt(2.4e6/px)),list=light_?[1,.87,.75,.64,.54].map(k=>+(k*most).toFixed(3)):top&&graphics.temporal?rapid?SMOOTH:MAX:null;pace.last=(list?.length||5)-1;pace.sharp=top&&!rapid;setPace();pace.reset();graphics.share=0;graphics.meter=list?meter??=new Meter(renderer.getContext()):null;if(String(list)!==String(graphics.wanted??null))graphics.shares(list)}
  graphics?.resize(quality,ultra?0:light_?1:budget.tier)
  const full=quality;if(wardrobe.full!==full){wardrobe.full=full;dress()}
  if(menu?.atlas){menu.atlas.size();menu.atlas.draw()}
 }
 const levelName=()=>quality?rapid?'rapid':top?'max':ultra?'ultra':'adaptive':'low'
 let menu=null
 resize();addEventListener('resize',resize);dist=wide
 const follow=V(0,.35,-1.45),keys=new Set(),pointers=new Map()
 let stamp=performance.now(),acc=0,t=0,idle=0,moved=false,near=0,snap=true,kick=0
 let tabNav=false,filteredZoom=1,blend=null,shift=0
 const any=(...k)=>k.some(x=>keys.has(x))
 // both: how far accelerator and brake are pressed together.
 const input=()=>({both:any('KeyW','ArrowUp')&&any('KeyS','ArrowDown')?1:padState.both||0,gas:+any('KeyW','ArrowUp')-any('KeyS','ArrowDown')||padState.gas,turn:+any('KeyA','ArrowLeft')-any('KeyD','ArrowRight')||padState.turn,brake:padState.brake||any('Space','KeyB','ControlLeft'),boost:padState.boost||any('ShiftLeft','ShiftRight')})
 function clear(){keys.clear();pointers.clear()}
 // Fresh start for everything that remembers the last few moments of the drive.
 function settle(){career.reset();play.skills.reset();clear();practice=null;acc=0;lap.stop();run.stop();drag.reset();meadow.prev=null;fx.clear();snap=true;kick=0;blend=null}
 function jump(i,timed=false){
  leaveAll();lastPlace=null;settle();motor.reset(i);near=i;prompt.innerHTML='';moved=i!==0;angle=i===5?-.53:i===18?.44:0;elevation=.583;zoom=i===trailStop?1.12:1
  if(timed){if(i===trailStop)run.start();else{motor.restoreProps();lap.start()}$('#notice').hidden=true}
  toRoad();if(!timed)note(stops[i].place)
 }
 function trySection(i){
  jump(trailStop)
  practice=stages[i]
  motor.reset(trailStop,point(practice.m+3))
  angle=(practice.firmSide?-.57:.37)+practice.yaw;angle=Math.atan2(sin(angle),cos(angle))
  elevation=practice.firmSide?.83:.68;zoom=practice.firmSide?.95:.88;note(practice.name)
 }
 function toRoad(){if(panel.open)panel.close();menu.hide();cnv.focus({preventScroll:true})}
 const stand=()=>{const p=motor.body.translation(),f=V(1,0,0).applyQuaternion(motor.body.rotation());return {x:p.x,z:p.z,y:p.y-motor.rest,yaw:Math.atan2(-f.z,f.x)}}
 // Puts the chosen set-up on the road, where the car stands.
 function applyCar(id=motor.car){
  const p=stand(),last=motor.last;motor.setCar(id,false,garage.spec(id));motor.reset(last,p);saveCar(id);hud.fit(motor.spec);sound.car(id);play.skills.reset();meadow.prev=null;fx.clear();snap=true;kick=0
 }
 function read(i){
  if(i>=stops.length)return readPlace(i-stops.length)
  if(i<0||!stories[i])return
  clear()
  show(stories[i][0],stories[i][1]+(i===near||i===trailStop?'':'<button class="btn" data-go="'+i+'">Go to '+stops[i].place+'</button>'),stops[i].place)
  if(i===trailStop){
   const rec=$('#ridgeTimes')
   rec.insertAdjacentHTML('afterend','<h2>Practise a section</h2><div class="switches">'+stages.slice(1).map(s=>'<button data-section="'+s.i+'">'+s.name+'</button>').join('')+'</div>')
   rec.textContent=(run.last?'Last run '+clock(run.last)+'. ':'')+(isFinite(run.best)?'Best '+clock(run.best):'')
  }
  if(i===5&&isFinite(lap.best))$('#times').textContent='Best lap '+clock(lap.best)+(lap.last?', last lap '+clock(lap.last):'')
 }
 // The leaderboard of the drag strip, sorted by one of its four times.
 let dragBy='quarter'
 const dragId=()=>{const s=garage.setup[motor.car];return motor.car+(s&&[...Object.values(s.parts),...Object.values(s.tune)].some(Boolean)?'+':'')}
 function dragBoard(by=dragBy){
  dragBy=by;clear();const list=drag.board(by),me=dragId(),rest=drag.board('sixty').filter(r=>!r.b[by])
  const cell=(r,k)=>{const b=r.b[k];return '<td'+(k===by?' class="by"':'')+'>'+(b?seconds(b[0])+(k==='sixty'?'':'<small>'+Math.round(b[1])+' km/h</small>'):'–')+'</td>'}
  show('Leaderboard','<p>Stop anywhere on the strip and pull away. Every start is timed by itself, and the best of each car is kept.</p>'+(list.length+rest.length?'<table class="drag"><thead><tr><th></th><th>Car</th>'+dragMarks.map(([k,n])=>'<th><button data-drag="'+k+'" aria-pressed="'+(k===by)+'">'+n+'</button></th>').join('')+'</tr></thead><tbody>'+[...list,...rest].map((r,i)=>'<tr'+(r.id===me?' class="me"':'')+'><td>'+(r.b[by]?i+1:'')+'</td><td>'+(cars[r.car]?.name||r.car)+(r.upgraded?'<small>Upgraded</small>':'')+'</td>'+dragMarks.map(([k])=>cell(r,k)).join('')+'</tr>').join('')+'</tbody></table>':'<p><b>No times yet.</b> Yours will be the first.</p>'),strip.name)
  panel.querySelector('[data-drag="'+by+'"]')?.focus({preventScroll:true})
 }
 function readPlace(i){
  const p=places[i];if(!p)return
  clear()
  show(p.name,'<p>'+(p.village?'Drive the high street through '+p.name+' in '+p.place+'. Follow the white roads to the next village or turn onto a gravel track.':p.about||placeInfo[p.type])+'</p><button class="btn" data-go-place="'+i+'">Go there</button>'+'<button class="btn" data-nav-place="'+i+'">Set a route</button>'+(p.name===strip.name?'<button class="btn" data-drag="'+dragBy+'">Leaderboard</button>':''),landNames[p.land]||'Open world')
 }
 function photo(){draw();cnv.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.download='Downtown-Drive.png';a.href=URL.createObjectURL(b);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)})}
 function toggle(){
  const on=music.toggle(),b=$('#sound');if(music.out)music.out.gain.value=music.out.gain.value
  b.setAttribute('aria-label',on?'Pause music':'Play music');b.title=(on?'Pause':'Play')+' music (N)';b.setAttribute('aria-pressed',String(on));b.style.color=on?'var(--sun)':''
 }

 // ---- destination, route and mini-map ----
 let dest=null,plan=null
 const backing=paintMap(),mini=$('#mini'),mctx=mini.getContext('2d'),destEl=$('#dest')
 const beacon=new T.Mesh(new T.CylinderGeometry(.8,.8,80,12,1,true),new T.MeshBasicMaterial({color:0xffc23c,transparent:true,opacity:.42,fog:false,depthWrite:false,side:T.DoubleSide}))
 beacon.visible=false;beacon.frustumCulled=false;scene.add(beacon)
 let planT=-9,miniZoom=0,miniTurn=0,destText='',lastMap=-2,info=null,lastPlace=null
 const guide=new Guidance()
 career.onAward=(...a)=>play.awarded(...a)
 addEventListener('pagehide',()=>{career.save();rear.save();garage.save()})
 trip.onStamp=p=>{career.award('Discovered '+(p.name||p.place),50);play.pay(500)}
 function endRally(){trip.stop();clearDest();markers.show(null)}
 function leaveAll(){endRally();play.leave();lap.stop();run.stop()}
 function routeGate(){
  const {target:p,rally}=trip
  if(!p||!rally)return
  setDest(p.name,p.x,p.z,rally);markers.show(p)
 }
 trip.onFinish=(id,t,best)=>{career.award(best?'Personal best':'Time trial',best?250:200);play.pay(best?3000:1500);endRally();hud.show(clock(t),best?'Personal best':'Finished',3200);sound.bank();pad.pulse(.55,210)}
 trip.onGate=()=>{routeGate();sound.gate();pad.pulse(.35,92)}
 play.onPulse=(a,b)=>pad.pulse(a,b)
 function rally(id){leaveAll();relocate(trip.start(id));routeGate();hud.show(trip.rally.name,'Accelerate to start the clock',2600)}
 function setDest(name,x,z,rally=null){
  const gate=rally&&rally.next+1<rally.checkpoints.length?rally.next+1:0
  dest={name,x,z,gate}
  plan=rally?.line?guide.stagePlan(rally):null
  info=null;lastMap=-2;planT=-9;destEl.hidden=false
  beacon.visible=!rally
  if(!rally)beacon.position.set(x,height(x,z)+38,z)
 }
 function clearDest(){dest=null;plan=null;info=null;lastMap=-2;beacon.visible=false;destEl.hidden=true;destText=''}
 function aim(name,x,z){endRally();setDest(name,x,z);note('Route set to '+name);toRoad()}
 destEl.onclick=endRally
 mini.onwheel=e=>{e.preventDefault();const now=performance.now();if(now-miniTurn<250)return;miniTurn=now;miniZoom=clamp(miniZoom+Math.sign(e.deltaY),0,2);lastMap=-2}
 const placeYaw=p=>{const r=planRoute(p.x,p.z,0,2).points,n=r[1]||[p.x+1,p.z];return Math.atan2(-(n[1]-p.z),n[0]-p.x)}
 function jumpTo(p){leaveAll();lastPlace=p;relocate(p)}
 // Where to set the car down for a spot chosen on the map: on the road when one is close or the
 // spot is among buildings, else on the nearest dry, level and clear ground.
 function landing(x,z){
  const {line,i,d}=nearRoad(x,z),road=()=>onRoad(x,z),town=metroShore(x,z)>0||hypot(x-749,z+394)<210
  if(d<9||town)return road()
  for(let r=0;r<44;r+=4)for(let k=0,n=max(1,r*1.5|0);k<n;k++){
   const u=x+r*Math.cos(k/n*2*Math.PI),v=z+r*Math.sin(k/n*2*Math.PI),h=height(u,v)
   if(h<.35||!inPlay(u,v)||abs(height(u+2.6,v)-height(u-2.6,v))>1.3||abs(height(u,v+2.6)-height(u,v-2.6))>1.3)continue
   const q=line.a[i],yaw=Math.atan2(-(q.z-v),q.x-u);if(motor.free(u,v,yaw))return {x:u,z:v,yaw}
  }
  return road()
 }
 function relocate(p){settle();warmer?.around(p);motor.reset(motor.last,{x:p.x,z:p.z,y:p.y,yaw:p.yaw??placeYaw(p)});moved=true;angle=0;elevation=.583;zoom=1;toRoad()}
 function updateNav(pos,time){
  const r=play.race;mini.hidden=run.active
  if(mini.hidden||time-lastMap<.048)return
  lastMap=time
  if(dest){
   if(!trip.rally&&hypot(dest.x-pos.x,dest.z-pos.z)<10){note('You have arrived at '+dest.name);clearDest()}
   else if(!plan||(!trip.rally?.line&&time-planT>.66&&(!plan.connected||info?.offset>10))){plan=planRoute(pos.x,pos.z,dest.x,dest.z);planT=time}
  }
  const hex=c=>'#'+c.toString(16).padStart(6,'0')
  info=guide.draw(mctx,pos,rig.car,backing,plan,dest,miniZoom,abs(motor.speed),r.active?{bare:hud.bare,track:r.track,i:r.player.i,gate:r.finished?null:r.gate,cars:r.rivals.map(q=>({x:q.pose.x,z:q.pose.z,colour:hex(q.colour)}))}:{icons:play.icons,bare:hud.bare})
  if(!dest)return
  const metres=Math.round(info.remaining),text=dest.name+', '+(metres>=1000?(metres/1000).toFixed(1)+' km':metres+' m')+(plan.connected?'':', off-road')
  if(text!==destText){destText=text;destEl.textContent=text+'  ×'}
 }
 let ticking=false
 const setBeam=v=>{play.options.beam=light.beam=v;play.save()}
 light.beam=beams.some(b=>b[0]===play.options.beam)?play.options.beam:'normal'
 // Blinkers: 1 left, -1 right, 2 hazards. The same one again switches it off.
 const blinking=()=>motor.hazard?2:motor.blink||0
 const signal=k=>{const on=blinking()!==k;motor.hazard=on&&k===2;motor.blink=on&&k!==2?k:0;motor.swung=0;motor.phase=0}
 const setBlink=v=>{if(v!==blinking())signal(v||blinking());lighting.draw()}
 motor.auto=!play.options.byHand
 pad.rumble.level=+(play.options.rumble??1)
 const lighting=new Lighting($('#hud'),{get:()=>light.beam,set:setBeam,click:()=>sound.move(),blinking,signal})

 // ---- gearbox and display ----
 const setManual=v=>{motor.byHand(v);play.options.manual=!!v;play.save()}
 const setSlim=v=>{hud.slim(!!v);play.options.slim=!!v;lastMap=-2;play.save()}
 motor.byHand(play.options.manual);hud.slim(!!play.options.slim)
 $('#lean').onclick=()=>{setSlim(!hud.bare);sound.move();document.activeElement?.blur?.()}
 function gearbox(){
  setManual(!motor.manual);sound.move()
  note(!motor.manual?'Automatic gearbox':motor.spec.gears.length<2?'Manual gearbox. This car has a single gear':'Manual gearbox. '+(document.body.classList.contains('pad')?label('A')+' shifts up, '+label('X')+' down':'E shifts up, X down'))
 }
 // A refused gear is felt in the hand rather than read.
 function changeGear(way){if(motor.manual&&motor.spec.gears.length>1)motor.drive.change(way)}

 // ---- quick controls ----
 const daytimes=[['Cycle','auto'],['Day','day'],['Dusk','dusk'],['Night','night']],volumes=[['Off',0],['Quiet',.4],['Normal',.75],['Loud',1]]
 const quick=new Quick($('#hud'),[
  {name:'Time of day',list:()=>daytimes,get:()=>play.options.light,set:v=>game.set('light',v),off:()=>play.race.active&&'Set by the race'},
  {name:'Camera',list:()=>[['Chase',1],['Orbit',0],['Overview',2]],get:()=>view,set:v=>game.set('view',v)},
  {name:'Driving line',list:()=>[['Full','full'],['Braking','braking'],['Off','off']],get:()=>play.options.line,set:v=>game.set('line',v)},
  {name:'Gearbox',list:()=>[['Automatic',''],['Manual','1']],get:()=>motor.manual?'1':'',set:setManual},
  {name:'Display',list:()=>[['Full',''],['Minimal','1']],get:()=>hud.bare?'1':'',set:setSlim},
  {name:'Engine',list:()=>volumes,get:()=>volumes.reduce((a,b)=>abs(b[1]-sound.level.engine)<abs(a[1]-sound.level.engine)?b:a)[1],set:v=>{sound.level.engine=v;sound.save()}},
  {name:'Music',list:()=>[['Off',false],['On',true]],get:()=>!!music.active,set:()=>toggle()},
  {name:'Headlamps',list:()=>beams.map(b=>[b[1],b[0]]),get:()=>light.beam,set:setBeam},
  {name:'Indicators',list:()=>[['Off',0],['Left',1],['Right',-1],['Hazards',2]],get:blinking,set:setBlink},
  {name:'Speed',list:()=>[['km/h',''],['mph','1']],get:()=>play.options.miles?'1':'',set:v=>game.set('miles',v)},
  {name:'All settings',list:()=>[['Open','1']],get:()=>'1',set:()=>open('settings')}
 ],{click:()=>sound.move()})

 // ---- races ----
 const fade=document.createElement('div');fade.style.cssText='position:fixed;inset:0;z-index:9;background:#0a0f14;opacity:0;pointer-events:none;transition:opacity .28s';document.body.append(fade)
 const dark=async work=>{fade.style.opacity=1;await new Promise(r=>setTimeout(r,300));try{return await work()}finally{setTimeout(()=>fade.style.opacity=0,120)}}
 let starting=false
 async function startRace(id){
  if(starting)return;starting=true
  try{await dark(async()=>{
   menu.hide();leaveAll();settle();if(dirty)freshen()
   const p=await play.grid(id);relocate(p);await warmer?.surfaces();const e=play.race.event;hud.show(e.name,e.place+(e.laps>1?', '+e.laps+' laps':''),2100)
  })}finally{starting=false}
 }
 function results(){menu.last=play.settle();clear();snap=true;menu.show('result')}

 // ---- menus ----
 let dirty=false,homeTurn=0,room=null
 // The menus show the car as it is painted now.
 const portray=()=>{const id=motor.car;if(room?.now)pose(room,renderer,id,garage.look[id]).then(changed=>{if(changed)for(const o of $('#menu').querySelectorAll('[data-pic='+id+']'))o.src=picture(id)}).catch(()=>{})}
 const freshen=()=>{dirty=false;applyCar()}
 const enter=k=>k.split('=').map((v,i)=>i?+v:v)
 const game={
  career,garage,book:play.book,trip,stunts:play.stunts,stuntList:stunts,options:play.options,bodied,sound,prize,span:()=>play.span(),
  get car(){return motor.car},get skin(){return rig.skin||{}},get race(){return play.race},get dest(){return dest},
  bestChain:()=>play.options.chain,pad:()=>!!pad.current,unquick:()=>{quick.toggle(false);lighting.toggle(false)},view:()=>view,beam:()=>light.beam,music:()=>!!music.active,quality:()=>auto.on?'auto':levelName(),level:()=>levelName(),refresh:()=>Math.round(1000/(pace.refresh||1000/60)),light:()=>play.options.light,
  where(){const p=motor.body.translation();let best=stops[0].place,d=1e9;for(const [n,q] of [...places.map(p=>[p.name,p]),...stops.map(s=>[s.place,s])]){const k=hypot(q.x-p.x,q.z-p.z);if(k<d){d=k;best=n}}return best},
  scene(tab){
   if(tab!=='garage'&&room?.on){portray();room.close();rig.car.visible=true;if(tab!==null&&dirty)freshen()}
   if(tab===null){clear();if(dirty)freshen();shift=0;camera.clearViewOffset();if(menu.first){blend={p:camera.position.clone(),q:camera.quaternion.clone(),f:camera.fov,t:0};light.mode=play.options.light}else snap=true;return}
   if(tab==='garage'&&graphics){if(play.race.active)play.leave();room??=new Showroom(light);if(!room.on){room.open(renderer,rig);setTimeout(()=>room.on&&portray(),700)}menu.aim()}
   if(tab==='home')homeTurn=0
  },
  shot:n=>room?.look(n),
  fit(part,level){const ok=garage.fit(motor.car,part,level);if(ok){dirty=true;play.wallet()}return ok},
  tune(k,v){garage.set(motor.car,k,v);dirty=true},untune(list){if(list)for(const k of list)garage.set(motor.car,k,0);else garage.clearTune(motor.car);dirty=true},
  async choose(id){portray();const p=stand();motor.setCar(id,false,garage.spec(id));motor.reset(motor.last,p);dirty=true;await dress()},
  look(k,v){garage.look[motor.car][k]=isNaN(v)?v:+v;garage.save();repaint()},wear(l){garage.look[motor.car]={...l};garage.save();repaint()},
  worn:()=>worn(motor.car,garage.look[motor.car],factory()),factory:()=>worn(motor.car,{},factory()),portray:()=>portray(),
  colours:()=>finishes.map(([name,colour,rallies,stamps,rank],i)=>{const ok=trip.unlocked(i);return {name,colour,ok,why:ok?name:name+': '+[rallies&&rallies+' time trials',stamps&&stamps+' places found',rank&&'level '+rank].filter(Boolean).join(', ')}}),
  trials:()=>Array.from({length:eventCount},(_,i)=>{let r;try{r=eventRoute(i,stops)}catch{}return r?'<button class="card" style="--c:#9fb3bf;min-height:104px" data-do="trial:'+i+'"><h3>'+r.name.replace(' rally','')+'</h3><p>'+(trip.records[i]?'Best '+clock(trip.records[i]):'No time yet')+'</p></button>':''}).join('')+'<button class="card" style="--c:#9fb3bf;min-height:104px" data-do="lap:5"><h3>West Head lap</h3><p>'+(isFinite(lap.best)?'Best '+clock(lap.best):'No time yet')+'</p></button><button class="card" style="--c:#9fb3bf;min-height:104px" data-do="lap:'+trailStop+'"><h3>Copper Ridge trail</h3><p>'+(isFinite(run.best)?'Best '+clock(run.best):'No time yet')+'</p></button>',
  chart(){const p=stand();return {backing,starts:races.map(r=>({race:r,...startOf(r.id)})),stunts,car:{x:p.x,z:p.z,turn:-p.yaw},dest,plan,stars:s=>play.stunts.stars(s),won:id=>play.book.best[id]?.place}},
  set(k,v){
   if(k==='level')play.options.level=+v
   if(k==='line')play.options.line=v
   if(k==='miles'){play.options.miles=!!v;hud.miles=!!v;$('#unit').textContent=v?'mph':'km/h'}
   if(k==='manual')setManual(v)
   if(k==='slim')setSlim(v)
   if(k==='blur'){play.options.blur=v==='on';play.save()}
   if(k==='wet'){play.options.wet=v==='on';air.wetRoads.value=+play.options.wet;play.save()}
   if(k==='rumble'){play.options.rumble=v;pad.rumble.level=+v;play.save();pad.pulse(.6,180)}
   if(k==='beam')setBeam(v)
   if(k==='byHand'){play.options.byHand=v;motor.auto=!v;play.save()}
   if(k==='music'&&!!v!==!!music.active)toggle()
   if(k==='light'){play.options.light=v;if(!play.race.active)light.mode=v}
   if(k==='view'){view=+v;prefs.save(view);snap=true;zoom=1;elevation=.583;resize()}
   if(k==='quality'){auto.on=v==='auto';if(auto.on)auto.recall(screenKey());level(auto.on?auto.at:v);try{localStorage.setItem('coastal.graphics.v1',v)}catch{}resize()}
   if(k==='fps'){play.options.fps=v;budget.tier=0;budget.wait=180;if(auto.on){auto.recall(screenKey());level(auto.at)}resize()}
   if(k==='people'){play.options.people=v==='on';streets.none=v!=='on'}
   if(k==='cars'){play.options.cars=v==='on';traffic.none=v!=='on'}
   play.save()
  },
  drive(){toRoad()},start:startRace,trial:id=>rally(+id),lap:i=>jump(+i,true),again(){startRace(play.race.event.id)},quit(){play.leave();relocate(onRoad(...(p=>[p.x,p.z,p.y,p.yaw])(stand())));menu.show('home')},
  route(id){const s=startOf(id);aim(races.find(r=>r.id===id).name,s.x,s.z)},routeStunt(id){const s=stunts.find(s=>s.id===id);aim(s.name,s.x,s.z)},
  travel(id){const s=stunts.find(s=>s.id===id);dark(async()=>{jumpTo(runUp(s,s.type==='trap'?230:90));setDest(s.name,s.x,s.z);hud.show(s.name,'Follow the route to the posts',2400)})},
  visit(k){const [type,i]=enter(k);dark(async()=>{if(type==='stop')jump(i);else{jumpTo(places[i]);note(places[i].name)}})},
  read(k){const [type,i]=enter(k);if(type==='stop')read(i);else readPlace(i)},
  // Straight to whatever was chosen on the map, or a route to it.
  go(m){
   if(m.type==='stunt')return this.travel(m.id)
   if(m.type==='stop'||m.type==='place')return this.visit(m.type+'='+m.i)
   dark(async()=>{if(m.type==='race'){const s=startOf(m.id);jumpTo(onRoad(s.x,s.z,s.y,s.yaw))}else jumpTo(landing(m.x,m.z));note(m.name)})
  },
  pin(m){const p=m.type==='pin'?landing(m.x,m.z):m,at=motor.body.translation();motor.grid.sync(at.x,at.z);aim(m.name,p.x,p.z)},
  near(m){let best,d=1e9;for(const [n,q] of [...places.map(p=>[p.name,p]),...stops.map(s=>[s.place,s])]){const k=hypot(q.x-m.x,q.z-m.z);if(k<d){d=k;best=n}}return d<70?best:'Near '+best},
  strip:strip.name,board:()=>dragBoard(),
  away(m){const p=stand(),r=planRoute(p.x,p.z,m.x,m.z);return r.connected?r.length:hypot(m.x-p.x,m.z-p.z)},
  clear(){endRally();menu.show('map')},
  photo(){toRoad();setTimeout(photo,60)},restore(){motor.restoreProps();meadow.restore();note('The world is back in one piece');toRoad()},centre(){rear.reset();rear.save();snap=true;angle=0;elevation=.583;zoom=1;toRoad()}
 }
 menu=new Menu($('#menu'),game)
 const open=(tab,opt)=>{if(starting||play.race.countdown>0&&play.race.active&&tab!=='home')return;clear();menu.show(tab,opt)}
 // Drag anywhere beside the panels to turn the car in the garage.
 let grab=null
 $('#menu').addEventListener('pointerdown',e=>{if(menu.tab==='garage'&&!e.target.closest('button,input,a,.panel,.sheet,.strip')){grab=[e.clientX,e.clientY];$('#menu').setPointerCapture(e.pointerId)}})
 $('#menu').addEventListener('pointermove',e=>{if(!grab)return;room?.drag(e.clientX-grab[0],e.clientY-grab[1]);grab=[e.clientX,e.clientY]})
 for(const k of ['pointerup','pointercancel'])$('#menu').addEventListener(k,()=>grab=null)
 $('#menu').addEventListener('wheel',e=>{if(menu.tab==='garage'&&room&&!e.target.closest('.panel,.strip'))room.zoom=clamp(room.zoom*Math.exp(e.deltaY*.0008),.62,1.35)},{passive:true})
 $('#career').onclick=()=>open('driver');$('#garage').onclick=()=>open('garage');$('#help').onclick=()=>open('home');$('#settings').onclick=()=>open('settings');$('#sound').onclick=toggle;mini.onclick=()=>open('map')
 const enterPrompt=()=>{if(play.here)menu.tab='',open('races',{kind:play.here.kind,race:play.here.id});else if(near>=0)read(near);else if(atStrip(motor.body.translation().x))dragBoard();else if(placeNear>=0)readPlace(placeNear)}
 $('#close').onclick=()=>panel.close();prompt.onclick=enterPrompt
 panel.onclose=()=>{clear();tabNav=false;if(menu.open)menu.focus();else cnv.focus({preventScroll:true})}
 panel.onclick=e=>{
  const b=e.target.closest('button')
  if(!b){if(e.target===panel)panel.close();return}
  const d=b.dataset
  if('drag'in d)return dragBoard(d.drag)
  if('go'in d)jump(+d.go)
  if('navPlace'in d){const p=places[+d.navPlace];aim(p.name,p.x,p.z)}
  if('goPlace'in d)jumpTo(places[+d.goPlace])
  if('run'in d)jump(5,true)
  if('trail'in d)jump(trailStop,true)
  if('section'in d)trySection(+d.section)
 }
 const recovery=$('#recovery'),sink=$('#sink')
 // Back on the road, or to the last gate when the clock is running.
 function resetCar(){
  if(play.race.active){if(play.race.finished||play.race.countdown>0)return;const p=play.race.recover();play.skills.reset();clear();motor.reset(motor.last,p);snap=true;return}
  if(trip.rally){relocate(trip.recover());routeGate();note('Last checkpoint, 5 seconds added');return}
  if(run.active){const p=run.recover();clear();motor.reset(trailStop,p);meadow.prev=null;fx.clear();snap=true;kick=0;note('Back at '+p.name+', 5 seconds added');return}
  if(lap.active)return jump(5,true)
  const p=motor.body.translation(),q=nearest(p.x,p.z)
  if(q&&(motor.stuck||practice))return trySection(practice?practice.i:sector(q.m).i)
  const s=stand();relocate(onRoad(p.x,p.z,s.y,s.yaw))
 }
 recovery.onclick=resetCar
 let nextCrash=0
 motor.impacts.onBreak=type=>{
  if(motor.clock>=nextCrash){
   nextCrash=motor.clock+.38
   pad.pulse(.28,65)
   if(['crate','tyres','cone'].includes(type))play.skills.add('Smash',40)
  }
 }
 motor.onStuck=()=>{pad.pulse(.8,285);kick=.048}
 race.onclick=()=>{note(trip.rally?'Time trial ended':run.active?'Trail run ended':'Lap ended');endRally();lap.stop();run.stop()}
 run.onGate=()=>{kick=.019;sound.gate();pad.pulse(.22,88)}
 run.onFinish=()=>{career.award('Copper Ridge',200);pad.pulse(.6,260);read(trailStop)}
 drag.onMark=(k,t,v,best,old)=>{sound.gate();if(k==='sixty')return;const n=dragMarks.find(m=>m[0]===k)[1];hud.show(seconds(t),n+(best?old?', new best':', first time':''),2200);if(best&&k==='mile')sound.bank()}
 lap.onGate=()=>{kick=.019;sound.gate()}
 lap.onFinish=()=>{career.award('West Head',200);read(5)}
 motor.onRescue=()=>{const s=play.race.active&&!play.race.finished||trip.rally||run.active||lap.active;snap=true;fx.clear();if(s)return resetCar();if(lastPlace)return jumpTo(lastPlace);if(practice&&motor.last===trailStop)return trySection(practice.i);const p=motor.body.translation();relocate(onRoad(p.x,p.z,null));note('Back on the road')}
 motor.onSplash=(p,v)=>{fx.splash(p,v);pad.pulse(.25,135)}
 motor.impact=v=>{pad.pulse(min(.78,v*.066),82);kick=max(kick,min(.18,v*.015))}
 addEventListener('pointerdown',()=>{tabNav=false;sound.start()},true)
 // Capture Return before a stale button or the newly focused dialog can
 // receive its native click. Tab navigation keeps its normal semantics.
 addEventListener('keydown',e=>{
  if(e.target.dataset?.code&&e.target.type!=='range')return // a colour code is being typed
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
  sound.start()
  const k=e.code||e.key,enterKey=e.key==='Enter'||k==='Enter'||k==='NumpadEnter'||e.key==='Return'
  if(k==='Tab'){tabNav=true;document.body.classList.add('keys');return}
  if(panel.open){if(enterKey&&e.repeat)e.preventDefault();return}
  if(menu.open){
   const dir={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right'}[k]
   if(dir){e.preventDefault();menu.step(dir)}
   else if(k==='KeyQ'||k==='KeyE'){e.preventDefault();menu.turn(k==='KeyQ'?-1:1)}
   else if(k==='BracketLeft'||k==='BracketRight'){e.preventDefault();menu.side(k==='BracketLeft'?-1:1)}
   else if(k==='KeyZ')menu.undo()
   else if(k==='Escape'||k==='Backspace'||k==='KeyM'&&menu.tab==='map'||k==='KeyG'&&menu.tab==='garage'||k==='KeyT'&&menu.tab==='settings'){e.preventDefault();if(!e.repeat)menu.back()}
   else if(enterKey&&e.repeat)e.preventDefault()
   else if(enterKey&&!menu.el.contains(document.activeElement)){e.preventDefault();if(menu.tab==='garage')toRoad();else menu.focus()}
   return
  }
  if(tabNav&&(enterKey||k==='Space')&&e.target?.closest?.('button'))return
  if(enterKey){
   e.preventDefault();e.stopPropagation()
   if(!e.repeat&&motor.stuck)resetCar()
   else if(!e.repeat&&!prompt.hidden)enterPrompt()
   return
  }
  if(k.startsWith('Arrow')||k==='Space'||k.startsWith('Key')){
   tabNav=false
   if(document.activeElement!==cnv)cnv.focus({preventScroll:true})
  }
  if(k.startsWith('Arrow')||k==='Space')e.preventDefault()
  keys.add(k);if(e.repeat)return
  if(quick.key(k))return
  if(k==='KeyQ')gearbox()
  if(k==='KeyE'||k==='Period')changeGear(1)
  if(k==='KeyX'||k==='Comma')changeGear(-1)
  if(k==='KeyU')setSlim(!hud.bare)
  if(k==='KeyR')resetCar()
  if(k==='KeyC'&&view===1){rear.reset();rear.save();snap=true}
  if(k==='KeyM')open('map')
  if(k==='KeyG'){e.preventDefault();open('garage')}
  if(k==='KeyT')open('settings')
  if(k==='KeyN')toggle()
  if(k==='KeyL'){quick.toggle(false);lighting.press()}
  if(k==='KeyH')music.horn()
  if(k==='BracketLeft'||k==='BracketRight'||k==='KeyJ'){signal(k==='KeyJ'?2:k==='BracketLeft'?1:-1);lighting.draw()}
  if(k==='KeyP')photo()
  if(k==='KeyF'){stats.hidden=!stats.hidden;frameCount=0;elapsed=0}
  if(k==='Escape'){e.preventDefault();if(quick.open||lighting.open){quick.toggle(false);lighting.toggle(false)}else open('home')}
 },true)
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',clear)
 document.addEventListener('visibilitychange',()=>{clear();if(music.active){if(document.hidden)music.c.suspend();else music.c.resume()}})
 const span=()=>{const [a,b]=[...pointers.values()];return max(1,hypot(a.x-b.x,a.y-b.y))}
 function hit(x,y){
  for(const q of links){
   const p=q.p.clone().project(camera)
   if(p.z>1||p.z<0)continue
   const scale=innerHeight/(2*Math.tan(camera.fov*PI/360)*q.p.distanceTo(camera.position))
   if(abs((p.x+1)*innerWidth/2-x)<q.r*scale&&abs((1-p.y)*innerHeight/2-y)<max(10,q.h*scale))return q.i
  }
  return -1
 }
 cnv.onpointerdown=e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,move:0});cnv.setPointerCapture(e.pointerId)}
 cnv.onpointermove=e=>{
  const p=pointers.get(e.pointerId)
  if(!p){cnv.style.cursor=hit(e.clientX,e.clientY)<0?'grab':'pointer';return}
  const dx=e.clientX-p.x,dy=e.clientY-p.y,old=pointers.size>1?span():0
  p.move+=abs(dx)+abs(dy);p.x=e.clientX;p.y=e.clientY
  if(view===1){
   if(old){for(const q of pointers.values())q.move=20;rear.adjust(0,0,old/max(1,span()))}
   else rear.adjust(-dx*.007,dy*.004)
   return
  }
  if(view!==0)return
  if(old){for(const q of pointers.values())q.move=20;zoom=clamp(zoom*old/span(),.47,1.63)}
  else{angle-=dx*.007;elevation=clamp(elevation+dy*.004,.31,1.24)}
 }
 cnv.onpointerup=e=>{const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);if(view===1&&p?.move>=5)rear.save();if(p&&p.move<5&&!play.race.active)read(hit(p.x,p.y))}
 cnv.onpointercancel=e=>pointers.delete(e.pointerId)
 let wheelTimer
 cnv.onwheel=e=>{
  e.preventDefault()
  if(view===1){rear.adjust(0,0,Math.exp(e.deltaY*.001));clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>rear.save(),250);return}
  if(view===0)zoom=clamp(zoom*Math.exp(e.deltaY*.001),.47,1.63)
 }
 function padAction(action){
  if(action==='unknown')return note('This browser cannot read this controller. Try Chrome or Edge')
  if(action==='connected'){note((pad.ps?'PlayStation c':'C')+'ontroller connected');document.body.classList.add('pad');if(menu.open)menu.render(true);return}
  if(action==='disconnected'){clear();document.body.classList.remove('pad');note('Controller disconnected');return}
  document.body.classList.add('pad');sound.start()
  const way=['up','down','left','right'].includes(action)
  if(panel.open){
   if(way)moveFocus(panel,action)
   if(action==='accept'&&panel.contains(document.activeElement))document.activeElement.click()
   if(['back','menu','map'].includes(action))panel.close()
   return
  }
  if(menu.open){
   if(way)menu.step(action)
   if(action==='accept'){if(menu.el.contains(document.activeElement)&&document.activeElement!==menu.el)document.activeElement.click();else menu.focus()}
   if(action==='horn'||action==='boost')menu.turn(action==='horn'?-1:1)
   if(action==='prev'||action==='next')menu.side(action==='prev'?-1:1)
   if(action==='lower')menu.undo()
   if(action==='back'||action==='menu')menu.back()
   return
  }
  if(action==='down'&&!quick.open)return music.horn()
  if(action==='reset')return quick.open?undefined:resetCar()
  if(!quick.open&&['left','right','hazard'].includes(action)){signal(action==='hazard'?2:action==='left'?1:-1);lighting.draw();return}
  if(action==='hazard')return
  if(action==='quick'){lighting.toggle(false);return quick.toggle(true)}
  if(action==='up'&&!quick.open)return lighting.press()
  if(way)return quick.pad(action)
  if(action==='menu')open('home')
  if(action==='map')open('map')
  if(action==='accept'&&motor.stuck)return resetCar()
  // By hand A shifts up and X down. The prompt then waits until the car has all but stopped, so an
  // upshift never opens a menu. B only ever goes back: on the road it closes a small panel.
  if(action==='accept')return prompt.hidden?changeGear(1):enterPrompt()
  if(action==='lower')changeGear(-1)
  if(action==='gearbox')gearbox()
  if(action==='back'){quick.toggle(false);lighting.toggle(false)}
  if(action==='music')toggle()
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


 hud.fit(motor.spec);hud.miles=play.options.miles;$('#unit').textContent=hud.miles?'mph':'km/h';sound.car(motor.car)
 // ?at=x,z[,yaw] starts the drive at a world position, handy for sharing a spot.
 const at=options.get('at'),spot=at?.split(',').map(Number)
 motor.reset(0,HOME)
 if(spot&&spot.slice(0,2).every(isFinite)&&spot[0]>X0&&spot[0]<X1&&spot[1]>Z0&&spot[1]<Z1){motor.reset(0,{x:spot[0],z:spot[1],yaw:spot[2]||0,y:spot[3]});moved=true}
 // ?view=x,y,z,tx,ty,tz[,fov] holds the camera at a viewpoint, for photographs.
 const vista=options.get('view')?.split(',').map(Number)
 // ?ground measures both heights of the view from the land below them.
 if(vista&&options.has('ground')){vista[1]+=visibleHeight(vista[0],vista[2]);vista[4]+=visibleHeight(vista[3],vista[5])}
 const stats=$('#fps')
 let frameCount=0,elapsed=0
 // The home screen looks along the car, with the car clear of the title and the tiles.
 function homeView(delta,pos,under){
  homeTurn+=delta;const f=V(1,0,0).applyQuaternion(rig.car.quaternion),a=Math.atan2(f.z,f.x)+.62+sin(homeTurn*.13)*.42,L=motor.spec.size[0],d=3.9+L*.78,h=1.32+sin(homeTurn*.09)*.3
  const x=pos.x+cos(a)*d,z=pos.z+sin(a)*d;camera.position.set(x,max(under(x,z)+.45,pos.y-motor.rest+h),z)
  // Not through a wall when the car stands in a narrow street.
  rear.inside(camera,follow.set(pos.x,pos.y+.6,pos.z),(a,b,far)=>motor.room(a,b,far),delta)
  camera.fov=38;camera.setViewOffset(innerWidth,innerHeight,-innerWidth*.17,innerHeight*.1,innerWidth,innerHeight);camera.lookAt(follow.set(pos.x,pos.y+.15,pos.z));camera.updateProjectionMatrix();shift=1
 }
 function frame(now){
  requestAnimationFrame(frame)
  // An even rhythm at the Max and Smooth settings; see pace.js.
  if(graphics){pace.beat(now-beat);beat=now;if((graphics.sets.length||pace.limit)&&pace.skip(now-stamp,now))return}
  const delta=min(rich?.1:.27,max(0,(now-stamp)*.001))
  if(!document.hidden&&now>stamp){
   elapsed+=now-stamp;frameCount++
   if(elapsed>=1000){stats.textContent=Math.round(1000*frameCount/elapsed)+' FPS'+(!options.has('fps')?'':', '+(auto.on?'Auto: ':'')+(graphics?(quality?(top?(rapid?'Smooth ':'Max ')+Math.round((graphics.wanted?.[graphics.share]??1)*100)+'%':ultra?'Ultra':'Balanced '+Math.round((graphics.wanted?.[graphics.share]??1)*100)+'%'):'Low'):'Software'));frameCount=0;elapsed=0}
  }
  stamp=now
  const atlas=menu.open&&!panel.open&&!!menu.atlas&&document.activeElement?.id==='atlas'
  pad.glide=atlas||!menu.open&&!panel.open;pad.road=!menu.open&&!panel.open&&!quick.open
  padState=document.hidden||!document.hasFocus()?{gas:0,turn:0,x:0,y:0,look:0,tilt:0}:pad.poll(now)
  for(const event of padState.events||[])padAction(event)
  const home=menu.open&&menu.tab==='home'&&!play.race.active,alive=home&&menu.first
  if(document.hidden||panel.open||menu.open&&!home){
   document.hidden?pad.still():pad.rest(delta,now)
   sound.draw(motor,{muted:true})
   if(!document.hidden&&atlas)menu.atlas.glide(padState.x,padState.y,padState.gas-padState.tilt,delta)
   if(!document.hidden&&menu.open&&menu.tab==='garage'&&room?.on){
    if(padState.look||padState.tilt)room.drag(padState.look*9,padState.tilt*6)
    Object.assign(room,menu.gap);room.update(delta,garage.spec(motor.car),innerWidth,innerHeight);graphics.drawRoom(room,room.camera)
   }
   return
  }
  const {race:event}=play,go=!menu.open
  if(go&&(padState.look||padState.tilt)){
   if(view===1){rear.adjust(-padState.look*delta*2.6,padState.tilt*delta*1.41);clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>rear.save(),350)}
   if(view===0){angle-=padState.look*delta*2.6;elevation=clamp(elevation+padState.tilt*delta*1.41,.31,1.24)}
  }
  const state=input(),free=go&&!trip.rally&&!lap.active&&!run.active
  // The car is held on the grid, and brought to a stop after the flag.
  if(!go||event.active&&(event.countdown>0||event.finished)){const v=motor.speed;if(!(go&&event.countdown>0))state.both=0;state.turn=event.finished?state.turn*.5:0;state.gas=event.finished&&v>2.5?-1:0;state.brake=!event.finished||v<=2.5;state.boost=false}
  if(graphics?.sets.length){pace.cost=graphics.meter.ms;if(pace.observe(delta*1000,graphics.wanted))graphics.share=pace.tier}
  else if(graphics&&budget.observe(delta*1000,goal()))resize()
  if(auto.on&&graphics){const s=graphics.sets.length>0,k=s?pace.tier:budget.tier;if(auto.observe(delta*1000,goal(),k>=(s?pace.last:2),k===0)){level(auto.at);resize()}}
  motor.racing=!free
  if(go||alive){
   acc+=delta
   while(acc>=dt){
    traffic.step(dt);motor.step(state);acc-=dt
    const p=motor.body.translation(),v=motor.body.linvel()
    if(go){lap.update(p,v,dt);run.update(p,v,dt);trip.update(p,v,dt,motor.ground&&!motor.water);play.step(dt,free);if(free)drag.update(p,motor.speed,dt,dragId(),motor.ground)}
    if(panel.open||menu.open!==!go)break
   }
  }else idle+=delta
  if(event.active&&event.finished&&!(play.ending>0)&&go){results();return}
  // The world moves with every picture, not with the steps of the physics.
  t=motor.clock-(snap?0:dt*(1-min(1,acc/dt)))
  if(state.gas)moved=true
  // Where this frame lies between the last two physics steps: the same for every car.
  const braking=motor.brakeAmt>.2,part=snap?1:min(1,acc/dt)
  motor.draw(rig,braking,part)
  const pos=rig.car.position,v=motor.body.linvel()
  contactShadows(rig);{const q=rig.car.quaternion;driven.yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z))};Object.assign(driven,{x:pos.x,z:pos.z,v:motor.speed,l:motor.spec.size[0]/2,w:motor.spec.size[1]/2})
  if(go)updateNav(pos,t+idle)
  const speed=hypot(v.x,v.z),under=(x,z)=>groundBelow(x,z,pos.y),h=max(0,under(pos.x,pos.z))
  const nose=V(1,0,0).applyQuaternion(rig.car.quaternion),heading=Math.atan2(-nose.z,nose.x)
  play.look(pos,heading)
  const lamps=!!motor.signal&&!motor.stuck&&motor.phase<.335
  hud.drive(motor,speed,{hand:state.brake&&go&&!(event.active&&event.countdown>0),high:light.beam==='high',left:lamps&&motor.signal!==-1,right:lamps&&motor.signal!==1})
  // Only a blinker the driver set ticks: one that follows the wheel would click in every bend.
  const tick=lamps&&!!blinking();if(tick!==ticking){ticking=tick;if(go&&(tick||blinking()))sound.relay(tick)}
  sound.draw(motor,{muted:!go&&!alive,pack:play.loud})
  if(go){const c=cos(heading),n=sin(heading),l=motor.spec.size[0]*.33,w=motor.spec.size[1]*.42,kerb=pos.x<-330&&pos.z>1180&&[[l,w],[l,-w],[-l,w],[-l,-w]].some(([a,b])=>onKerb(pos.x+a*c+b*n,pos.z-a*n+b*c));pad.feel(motor,{kerb},delta,now)}else pad.still()
  if(home){homeView(delta,pos,under);snap=true}
  else if(view===1||event.active){
   // Swings round the grid before the start and round the car after the finish.
   const lead=event.active&&event.countdown>1.3?(event.countdown-1.3)/2.9:0,out=event.active&&event.finished?min(1,event.after/2.6):0,yaw=rear.yaw,tilt=rear.tilt,reach=rear.zoom
   if(lead){rear.yaw+=lead*lead*2.5;rear.tilt-=lead*.07;rear.zoom*=1-.22*lead}
   if(out){const k=out*out*(3-2*out);rear.yaw+=k*2.3;rear.zoom*=1-.2*k}
   angle=rear.update(camera,follow,rig.car,under,delta,snap,motor)
   rear.yaw=yaw;rear.tilt=tilt;rear.zoom=reach
   rear.inside(camera,follow,(a,b,far)=>motor.room(a,b,far),delta,snap)
   // The view opens up with speed. Only a real knock moves the camera.
   const fast=clamp((speed-5)/62,0,1)**.8,fov=lens(camera.aspect)+fast*21+clamp(motor.ax,-9,9)*.32+(state.boost&&state.gas>0?1.6:0);camera.fov+=(fov-camera.fov)*(snap?1:1-Math.exp(-4.2*delta))
   const shake=kick*.6;camera.position.y+=sin(t*61)*shake;camera.position.x+=sin(t*47+1)*shake*.7
   camera.updateProjectionMatrix();kick*=Math.exp(-9*delta);snap=false
  }else if(view===2){
   follow.copy(pos);camera.position.copy(pos).add(V(0,43,23));angle=0;camera.lookAt(follow);snap=false
  }else{
   const offset=moved?0:2.55
   follow.lerp(V(pos.x+v.x*.106,h+.31+max(0,pos.y-h-.79)*.35,pos.z+v.z*.106-offset),snap?1:1-Math.exp(-7.23*delta))
   dist+=((moved?drive:wide)*(1+min(speed,40)*.006)-dist)*(snap?1:1-Math.exp(-3.85*delta))
   filteredZoom+=(zoom-filteredZoom)*(snap?1:1-Math.exp(-14*delta))
   // Lift the camera on steep negative grades before the bank covers the truck.
   const trail=pos.z>175&&landEdge(pos.x,pos.z)<0
   const pitch=trail?Math.max(elevation,.656):elevation
   const d=dist*filteredZoom,was=snap;snap=false;kick*=Math.exp(-12*delta)
   camera.position.set(sin(angle)*cos(pitch)*d,d*sin(pitch)+kick*sin(t*53),cos(angle)*cos(pitch)*d).add(follow)
   // Clear the hillside along the entire orbit arm on a switchback.
   for(let i=1;i<=12;i++){
    const u=i/12,x=follow.x+(camera.position.x-follow.x)*u,z=follow.z+(camera.position.z-follow.z)*u
    camera.position.y=max(camera.position.y,follow.y+(under(x,z)+.46-follow.y)/u)
   }
   // Come in front of a building that would stand between the camera and the car.
   const arm=camera.position.clone().sub(follow),full=arm.length(),open=motor.sight(follow,arm.divideScalar(full),full)
   orbitArm+=(open-orbitArm)*(orbitArm>full||was?1:1-Math.exp(-(open<orbitArm?14:2.5)*delta));if(orbitArm<full)camera.position.copy(follow).addScaledVector(arm,orbitArm)
   const fov=baseFov+min(speed,40)*.1+(state.boost&&state.gas>0?1.4:0)
   camera.fov+=(fov-camera.fov)*(1-Math.exp(-4*delta));camera.updateProjectionMatrix()
   camera.lookAt(follow)
  }
  // From the home screen the camera glides round behind the car.
  if(blend&&!home){
   blend.t+=delta/1.5;if(blend.t>=1)blend=null
   else{const k=blend.t*blend.t*(3-2*blend.t);camera.position.lerpVectors(blend.p,camera.position.clone(),k);camera.quaternion.slerpQuaternions(blend.q,camera.quaternion.clone(),k);camera.position.y=max(camera.position.y,under(camera.position.x,camera.position.z)+.5)}
  }
  if(vista){camera.clearViewOffset();camera.position.set(vista[0],vista[1],vista[2]);camera.fov=vista[6]||48;camera.updateProjectionMatrix();camera.lookAt(vista[3],vista[4],vista[5])}
  cut(view===1||home,home);{const eye=vista?V(vista[0],0,vista[2]):pos;surroundings(eye);if(eye.z>400)metroLife(eye)}
  let hits=0;const previous=meadow.prev,len=previous?previous.distanceTo(pos):0
  if(len>1.3&&len<10&&motor.ground&&!motor.water)for(let q=1.3;q<len;q+=1.3)hits+=meadow.tick({position:previous.clone().lerp(pos,q/len),quaternion:rig.car.quaternion},true,t)
  hits+=meadow.tick(rig.car,motor.ground&&!motor.water,t);meadow.prev=pos.clone()
  fx.update(motor,delta,t,hits,state,camera)
  // Speed blur, from about 60 km/h, full at 160.
  graphics?.rush.copy(v).multiplyScalar(view===1&&!home&&go&&!vista&&play.options.blur!==false?clamp((speed-15)/30,0,1)*.0075:0)
  renderer.t=t;light.step(t,follow,braking,pos);studio.value.z=0;if(home)light.flatter(pos,camera.position,V(0,0,1).applyQuaternion(rig.car.quaternion).setY(0).normalize())
  for(const fn of animations)fn(t+idle,delta)
  const eye=vista?V(vista[0],0,vista[2]):pos
  lightPlates(air.moonlight.value);crowd?.begin(eye,camera,air.moonlight.value);if(crowd){traffic.draw(crowd,eye,camera,part);parkedCars(crowd,eye)}
  play.draw(pos,t+idle,speed,rig.extras,air.moonlight.value,free,part);crowd?.end()
  let next=-1,closest=7.45
  stops.forEach((s,i)=>{const r=hypot(s.x-pos.x,s.z-pos.z);if(r<closest){closest=r;next=i}})
  if(next>=0&&motor.ground&&!motor.water&&!event.active){motor.last=next;lastPlace=null}
  let pn=-1
  if(next<0){let best=9;places.forEach((p,i)=>{const r=hypot(p.x-pos.x,p.z-pos.z);if(r<best){best=r;pn=i}})}
  if(pn>=0&&motor.ground&&!motor.water&&!event.active)lastPlace=places[pn]
  near=next;placeNear=pn
  const say=play.here?'Race: '+play.here.name:near>=0?stops[near].name:atStrip(pos.x)?'Leaderboard':pn>=0?places[pn].name:'',button=document.body.classList.contains('pad')?label('A'):'Enter'
  if(prompt.dataset.say!==say+button){prompt.dataset.say=say+button;prompt.innerHTML='<kbd>'+button+'</kbd>';prompt.append(say)}
  prompt.hidden=!say||!free||event.active||abs(speed)>(motor.manual&&document.body.classList.contains('pad')?2:9)
  // The time slip: what this run has done so far, or the car's best while it waits at the line.
  if(free&&atStrip(pos.x)&&drag.id){const r=drag.state==='run',b=drag.best[drag.id]||{},old=drag.state==='ready'&&!Object.keys(drag.shown||{}).length;hud.slip(r?seconds(drag.time):drag.state==='ready'?old?'Ready':'Your run':drag.state==='done'?'Your run':'Stop to start',dragMarks.map(([k,n])=>[n,seconds(old?b[k]?.[0]:drag.times[k]),!!drag.fresh[k]]))}else hud.slip('')
  race.hidden=!lap.active&&!run.active&&!trip.rally
  if(trip.rally){
   const q=trip.target
   race.title='End the time trial'
   $('#timer').textContent=trip.running?(trip.rally.next+1)+' / '+trip.rally.checkpoints.length+'   '+clock(trip.time):'Accelerate to start'
   $('#bearing').style.transform='rotate('+(Math.atan2(q.x-pos.x,pos.z-q.z)+angle)+'rad)'
  }
  $('#ridgeNav').hidden=!run.active
  sink.hidden=motor.stuck||motor.bog<.065
  if(!sink.hidden)sink.style.setProperty('--fill',motor.bog)
  recovery.hidden=!motor.stuck&&(!sink.hidden||!run.active||(!run.off&&(!run.running||speed>2.5)))
  if(!recovery.hidden){
   const label=motor.stuck?'Stuck. Press R to reset'+(run.active?' (+5 s)':''):'Recover (+5 s)'
   if(recovery.textContent!==label)recovery.textContent=label
   recovery.classList.toggle('bogged',motor.stuck)
  }
  const target=run.active?run.next%stages.length:-1
  if(lastFlag!==target){flags.forEach((v,i)=>v.forEach(o=>o.visible=i===target));lastFlag=target}
  if(run.active){
   const q=stages[target],phase=stages[run.next-1]
   race.title='End the trail run'
   $('#timer').textContent=run.missed?'Missed gate. Turn back':run.off?'Off the trail. Rejoin the route':phase.name+'   '+run.next+'/17   '+clock(run.time)
   const to=point(run.missed?(q.m||length)-3:run.progress+(run.off?0:7))
   $('#bearing').style.transform='rotate('+(Math.atan2(to.x-pos.x,pos.z-to.z)+angle)+'rad)'
   navigate(pos,motor.surface,q)
  }
  if(lap.active){
   race.title='End the lap'
   const q=gates[lap.next].pos
   $('#timer').textContent=!lap.running?'Accelerate to start':(lap.next?'Gate '+lap.next+'/8':'Finish')+'  '+clock(lap.time)
   $('#bearing').style.transform='rotate('+(Math.atan2(q.x-pos.x,pos.z-q.z)+angle)+'rad)'
  }
  if(go)warmer?.step(pos)
  if(!rich){const fast=speed>1||!!state.gas||pointers.size>0;if(fast!==!!renderer.fast){renderer.fast=fast;renderer.setSize(innerWidth,innerHeight)}}
  draw()
 }
 const target=options.get('trail'),part=stages.find(s=>slug(s)===target)
 if(target==='run')jump(trailStop,true)
 else if(part?.i)trySection(part.i)
 else if(target)jump(trailStop)
 // Links with a place, a view or a race go straight there. Everybody else starts at the home screen.
 if(options.get('race')){menu.first=false;await startRace(options.get('race'))}
 else if(options.get('menu')){menu.first=options.get('menu')==='home';if(menu.first)light.mode=cycle||'dusk';open(options.get('menu'),{bay:options.get('bay')||'cars'})}
 else if(!at&&!vista&&!target){light.mode=cycle||'dusk';open('home')}
 else menu.first=false
 sound.trains=passing
 if(options.has('debug'))window.game={auto,stored,pace,budget,drag,sound,vista,sight,warmer,crowd,play,motor,menu,game,hud,camera,light,rear,traffic,keys,renderer,graphics,scene,rig,room:()=>room,state:()=>({speed:motor.speed*3.6})}
 if(warmer){
  // Everything the drive can show is prepared now, behind the loading screen.
  arrange();const at=motor.body.translation(),groups=[...comings(),...blocks.map(q=>q.group).filter(Boolean)],solid=[];for(const o of [...streamed,...groups])o.traverse(m=>{if(m.isMesh&&!m.isSkinnedMesh&&m.geometry){store(m.geometry);solid.push(m)}});for(const g of groups)g.traverse(m=>{if(m.isInstancedMesh)standing(m)})
  await crowd.load();draw();for(const g of groups){cut.prepare(g);g.updateMatrixWorld()}
  const flowers=flowerPatches();warmer.plot([...solid,...flowers])
  await warmer.surfaces(...groups,...flowers.slice(0,1));warmer.around(at)
  // The first start with automatic graphics times a few pictures at each level, waiting for the graphics card.
  if(auto.on&&!auto.known){
   const gl=renderer.getContext(),px=new Uint8Array(4)
   level(await auto.measure(goal(),async l=>{level(l);resize();const t=[];// Several in a row, as a graphics card with little to do runs slowly to save power.
    for(let i=0;i<4;i++){const a=performance.now();for(let k=0;k<5;k++)draw();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);t.push((performance.now()-a)/5);await new Promise(requestAnimationFrame)}return min(...t.slice(1))}));resize()
  }
  if(top){const bar=$('#load .run');bar.className='run part';await warmer.everything(p=>bar.style.setProperty('--p',p))
   // Let the graphics card finish all of that before the first picture is shown.
   const gl=renderer.getContext();for(let i=0;i<8;i++){draw();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));await new Promise(requestAnimationFrame)}}
 }
 frame(performance.now());load.hidden=true
}
start().catch(e=>{
 console.error(e);load.hidden=true;$('#hud').hidden=true;$('#menu').hidden=true;cnv.hidden=true
 document.body.style.overflow='auto'
 const div=document.createElement('div');div.textContent='Downtown Drive could not start. '+(document.createElement('canvas').getContext('webgl2')?'Something in the game went wrong: '+(e?.message||e):'Turn on hardware acceleration (WebGL) in your browser settings and reload.');document.body.appendChild(div);div.style='padding:32px;margin:auto;max-width:680px'
})
