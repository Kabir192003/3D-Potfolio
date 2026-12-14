import {Software} from './software.js'
import * as T from 'three'
import {scene,animations,buildCar} from './art.js'
import {stops,V,track,mountain,bridges,clamp,sin,cos,PI,TAU,height,shore,distance,green,min,max,abs,hypot} from './land.js'
import {buildWorld,gates,links,floatBuoys} from './world.js'
import {ready,Motor,dt} from './motor.js'
import {Meadow} from './nature.js'
import {Music} from './music.js'
import {Daylight,effects} from './effects.js'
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
 const first=panel.querySelector('[data-run],section button,section .btn')||$('#heading')
 if(first.id==='heading')first.tabIndex=-1
 first.focus({preventScroll:true})
}
const numbers=n=>String(n+1).padStart(2,'0')
function list(){
 return stops.map((s,i)=>'<div class="row"><button data-read="'+i+'"><b>'+numbers(i)+'</b>'+s.name+'</button><button data-go="'+i+'" aria-label="Drive to '+s.place+'">Go →</button></div>').join('')
}
let backing
function chart(car){

 let c=$('#chart'),ctx=c.getContext('2d'),scale=2.5
 if(!backing){
 let b=backing=document.createElement('canvas');b.width=832;b.height=432;let q=b.getContext('2d')
 for(let y=0;y<216;y++)for(let x=0;x<416;x++){
 let a=x-116,z=y-32,s=shore(a,z),h=height(a,z),d=distance(a,z)
 q.fillStyle=h<-.5?(h<-2?'#165878':'#34afaf'):d<3.6?'#ffcd87':s<1.6?'#eeb270':h>6?'#6a8e44':green(a,z)>.48?'#95b447':'#eec37a'
 q.fillRect(2*x,2*y,2,2)
 }
 for(let [path,clr,w] of [[track,'#fff2d6',23],[track,'#493945',19],[mountain,'#ffcb8f',9]]){
 q.strokeStyle=clr;q.lineWidth=w;q.lineJoin='round';q.beginPath()
 path.forEach(p=>q.lineTo((p.x+116)*2,(p.z+32)*2));q.stroke()
 }
 }
 ctx.drawImage(backing,0,0,c.width,c.height)
 for(let [a,b,r] of bridges){
 ctx.save();ctx.translate((a+116)*scale,(b+32)*scale);ctx.rotate(-r);ctx.fillStyle='#b46932';ctx.fillRect(-23,-9,46,18)
 ctx.fillStyle='#f6aa5f';for(let j=-5;j<=5;j++)ctx.fillRect(4*j-1.6,-7.3,3.2,14.6)
 ctx.restore()
 }
 let dots=stops.map((s,i)=>{
 let x=(s.x+116)*scale,y=(s.z+32)*scale
 ctx.fillStyle=i<5||i===7||i===8||(i>=14&&i<=16)?'#133239':'#983415';ctx.strokeStyle='#fff9e6';ctx.lineWidth=4
 ctx.beginPath();ctx.arc(x,y,15,0,TAU);ctx.fill();ctx.stroke()
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fffaee';ctx.font='800 18px Coast';ctx.fillText(i+1,x,y+1)
 return {x,y,i}
 })
 let v=V(1,0,0).applyQuaternion(car.quaternion)
 ctx.save();ctx.translate((car.position.x+116)*scale,(car.position.z+32)*scale);ctx.rotate(Math.atan2(v.z,v.x));ctx.fillStyle='#ff572c';ctx.beginPath();ctx.moveTo(20,0);ctx.lineTo(-12,10);ctx.lineTo(-6,0);ctx.lineTo(-12,-10);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()
 c.onclick=e=>{let b=c.getBoundingClientRect(),x=(e.clientX-b.left)*c.width/b.width,y=(e.clientY-b.top)*c.height/b.height
 let d=dots.map(p=>({...p,dist:hypot(p.x-x,p.y-y)})).sort((a,b)=>a.dist-b.dist)[0]
 if(d.dist<36)$('[data-read="'+d.i+'"]').click()}
}
async function start(){
 const renderer=!cnv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})?new Software(cnv):new T.WebGLRenderer({canvas:cnv,antialias:true,alpha:false,powerPreference:'high-performance'})
 const camera=new T.PerspectiveCamera(29,1,.21,166)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 await Promise.all([ready,document.fonts.load('800 32px Coast')])
 buildWorld()
 let rig=buildCar(),motor=new Motor(),meadow=new Meadow(),light=new Daylight(rig),fx=effects(rig.car),sound=new Music(),lap=new Lap()
 renderer.car=rig.car;renderer.light=light;let zoom=1,angle=0,elevation=.583,dist=38,wide=38,drive=31,quality=true
 function resize(){
 let a=camera.aspect=innerWidth/innerHeight
 camera.fov=29+30*clamp((1.01-a)/.62,0,1)
 wide=clamp(54/a,32.5,43);drive=clamp(38/a,29.3,38)
 camera.updateProjectionMatrix();renderer.setPixelRatio(quality?min(1.5,devicePixelRatio):.82);renderer.setSize(innerWidth,innerHeight,false)
 renderer.shadowMap.enabled=quality
 }
 resize();addEventListener('resize',resize);dist=wide
 const follow=V(0,.35,-1.45),keys=new Set(),control={gas:0,turn:0},pointers=new Map()
 let stamp=performance.now(),acc=0,t=0,moved=false,near=0,snap=true,pressed=false,kick=0
 let tabNav=false,filteredZoom=1
 const any=(...k)=>k.some(x=>keys.has(x))
 const input=()=>({gas:control.gas||+any('KeyW','ArrowUp')-any('KeyS','ArrowDown'),turn:control.turn||+any('KeyA','ArrowLeft')-any('KeyD','ArrowRight'),brake:any('KeyB','ControlLeft'),boost:any('ShiftLeft','ShiftRight'),jump:pressed||any('Space')})
 function clear(){keys.clear();control.gas=control.turn=0;pressed=false;pointers.clear();$('#stick i').style.transform='none'}
 function jump(i,run=false){
 clear();acc=0;lap.stop();motor.reset(i);near=i;prompt.innerHTML='';meadow.prev=null;fx.clear();snap=true;moved=i!==0;angle=i===5?-.53:i===18?.44:0;elevation=.583;zoom=1;kick=0
 if(run){motor.restoreProps();lap.start();$('#notice').hidden=true}
 panel.close();cnv.focus({preventScroll:true});if(!run)note(stops[i].place)
 }
 function read(i){
 if(i<0||!stories[i])return
 clear()
 show(stories[i][0],stories[i][1]+(i===near?'':'<button class="btn" data-go="'+i+'">Go to '+stops[i].place+' →</button>'),false,stops[i].place)
 if(i===5&&isFinite(lap.best))$('#times').textContent='Best lap '+clock(lap.best)+(lap.last?'  ·  Last lap '+clock(lap.last):'')
 }
 function map(){clear();show('Coastal Drive','<div class="mapgrid"><div><canvas id="chart" width="1040" height="540" aria-label="Island map"></canvas><p>Choose a stop to read about it, or use Go to take the car there.</p></div><div>'+list()+'</div></div>',true,'Kabir Sharma  /  Island map');chart(rig.car)}
 function help(){
 clear()
 const rows=[['Drive and steer','WASD / arrows'],['Brake and slide','B'],['Boost','Shift'],['Jump','Space'],['Read nearby stop','Enter'],['Map','M'],['Reset car','R'],['Play or pause music','L'],['Horn','H'],['Orbit · Zoom','Drag · Scroll'],['Save photo','P']]
 show('Controls','<h2>Light</h2><div class="switches">'+['auto','day','dusk','night'].map(v=>'<button data-mode="'+v+'" aria-pressed="'+(v===light.mode)+'">'+v[0].toUpperCase()+v.slice(1)+'</button>').join('')+'</div><p>Auto cycles through a full day in just over three minutes.</p>'+rows.map(a=>'<div class="row">'+a[0]+'<b>'+a[1]+'</b></div>').join('')+'<div class="switches"><button data-camera>Reset view</button><button data-home>Return home</button><button data-reset>Reset car</button><button data-restore>Restore world</button><button data-quality>'+(quality?'Use low graphics':'Use full graphics')+'</button><button data-shot>Save photo</button></div><small>Coastal Drive · Blossom edition · 03</small>')
 }
 function photo(){renderer.render(scene,camera);cnv.toBlob(b=>{if(!b)return;let a=document.createElement('a');a.download='Coastal-Drive.png';a.href=URL.createObjectURL(b);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)})}
 function toggle(){
 let on=sound.toggle(),b=$('#sound')
 b.setAttribute('aria-label',on?'Pause music':'Play music')
 b.title=(on?'Pause':'Play')+' music (L)'
 b.setAttribute('aria-pressed',String(on))
 $('#wave').setAttribute('d',on?'M17 11v9m4-9v9':'M16 11l6 4.5-6 4.5z')
 }
 $('#help').onclick=help;$('#sound').onclick=toggle;$('#map').onclick=$('#back').onclick=map;$('#close').onclick=()=>panel.close();prompt.onclick=()=>read(near)
 panel.onclose=()=>{clear();tabNav=false;cnv.focus({preventScroll:true})}
 panel.onclick=async e=>{
 const b=e.target.closest('button')
 if(!b){if(e.target===panel)panel.close();return}
 let d=b.dataset
 if('read'in d)read(+d.read)
 if('go'in d)jump(+d.go)
 if('run'in d)jump(5,true)
 if('mode'in d){light.mode=d.mode;panel.close()}
 if('home'in d)jump(0)
 if('reset'in d)jump(motor.last)
 if('restore'in d){motor.restoreProps();meadow.restore();jump(motor.last)}
 if('camera'in d){angle=0;elevation=.583;zoom=1;panel.close()}
 if('quality'in d){quality=!quality;resize();panel.close()}
 if('shot'in d)photo()
 if(b.id==='copyMail'){try{await navigator.clipboard.writeText('kabiroscope@gmail.com');b.textContent='Copied'}catch{b.textContent='kabiroscope@gmail.com'}}
 }
 race.onclick=()=>{lap.stop();note('Lap ended')}
 lap.onGate=()=>{kick=.019}
 lap.onFinish=v=>{read(5)}
 motor.onRescue=()=>{lap.stop();snap=true;fx.clear();note('Back on the road')}
 motor.onSplash=(p,v)=>{fx.splash(p,v)}
 motor.onJump=()=>{kick=.045}
 motor.impact=v=>{kick=max(kick,min(.18,v*.015))}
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
 if(!e.repeat&&!lap.active&&near>=0)prompt.click()
 return
 }
 if(k.startsWith('Arrow')||k==='Space'||k.startsWith('Key')){
 tabNav=false
 if(document.activeElement!==cnv)cnv.focus({preventScroll:true})
 }
 if(k.startsWith('Arrow')||k==='Space')e.preventDefault()
 keys.add(k);if(e.repeat)return
 if(k==='Space')pressed=true
 if(k==='KeyR')jump(lap.active?5:motor.last,lap.active)
 if(k==='KeyM')map()
 if(k==='KeyL')toggle()
 if(k==='KeyH')sound.horn()
 if(k==='KeyP')photo()
 if(k==='Escape'||k==='Slash')help()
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
 if(old){for(let q of pointers.values())q.move=20;zoom=clamp(zoom*old/span(),.47,1.63)}
 else {angle-=dx*.007;elevation=clamp(elevation+dy*.004,.31,1.24)}
 }
 cnv.onpointerup=e=>{let p=pointers.get(e.pointerId);pointers.delete(e.pointerId);if(p&&p.move<5)read(hit(p.x,p.y))}
 cnv.onpointercancel=e=>pointers.delete(e.pointerId)
 cnv.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.001),.47,1.63)}
 $('#ticks').innerHTML=Array.from({length:37},(_,i)=>'<path d="M60 7V'+(i%4?12:17)+'" stroke="'+(i>28?'#ff643c':'#fff8df')+'" stroke-width="'+(i%4?1.35:2.4)+'" transform="rotate('+(i*7.5-135)+' 60 60)"/>').join('')
 function frame(now){
 let delta=min(renderer instanceof Software?.27:.1,max(0,(now-stamp)*.001));stamp=now
 const state=input()
 if(panel.open||document.hidden){requestAnimationFrame(frame);return}
 acc+=delta
 while(acc>=dt){motor.step(state);pressed=false;acc-=dt;lap.update(motor.body.translation(),motor.body.linvel(),dt)}
 t=motor.clock
 if(state.gas||state.jump)moved=true
 const braking=state.brake||state.gas*motor.speed<0
 motor.draw(rig,braking,snap?1:acc/dt)
 let pos=rig.car.position,v=motor.body.linvel()
 const speed=hypot(v.x,v.z),h=max(0,height(pos.x,pos.z))

 const digits=$('#digits'),kph=String(Math.round(speed*3.6))
 if(digits.textContent!==kph)digits.textContent=kph
 $('#needle').setAttribute('transform','rotate('+(min(270,speed*9.72)-135)+' 60 60)')
 $('#actions').style.opacity=moved&&speed>3?'0':'1'
 let offset=moved?0:2.55
 follow.lerp(V(pos.x+v.x*.106,h+.31+max(0,pos.y-h-.79)*.35,pos.z+v.z*.106-offset),snap?1:1-Math.exp(-7.23*delta))
 dist+=((moved?drive:wide)*(1+min(speed,27)*.006)-dist)*(snap?1:1-Math.exp(-3.85*delta))
 filteredZoom+=(zoom-filteredZoom)*(snap?1:1-Math.exp(-14*delta))
 let d=dist*filteredZoom;snap=false;kick*=Math.exp(-12*delta)
 camera.position.set(sin(angle)*cos(elevation)*d,d*sin(elevation)+kick*sin(t*53),cos(angle)*cos(elevation)*d).add(follow)
 camera.lookAt(follow)
 let hits=0,previous=meadow.prev,len=previous?previous.distanceTo(pos):0
 if(len>1.3&&len<10&&motor.ground&&!motor.water){
 for(let q=1.3;q<len;q+=1.3)hits+=meadow.tick({position:previous.clone().lerp(pos,q/len),quaternion:rig.car.quaternion},true,t)
 }
 hits+=meadow.tick(rig.car,motor.ground&&!motor.water,t);meadow.prev=pos.clone()
 floatBuoys(rig.car,t,delta);fx.update(motor,delta,t,hits,state)
 renderer.t=t;light.step(t,follow,braking,pos)
 for(let fn of animations)fn(t,delta)
 let next=-1,closest=7.45
 stops.forEach((s,i)=>{let r=hypot(s.x-pos.x,s.z-pos.z);if(r<closest){closest=r;next=i}})
 if(next>=0&&motor.ground&&!motor.water)motor.last=next
 if(next!==near||next>=0&&!prompt.textContent){near=next;prompt.innerHTML=near<0?'':(near===0?'About Kabir':stops[near].name)+' <kbd>Enter ↵</kbd>'}
 prompt.hidden=near<0||lap.active||speed>9
 race.hidden=!lap.active
 if(lap.active){
 let q=gates[lap.next].pos
 $('#timer').textContent=!lap.running?'Accelerate to start':(lap.next?'Gate '+lap.next+'/8':'Finish')+'  '+clock(lap.time)
 $('#bearing').style.transform='rotate('+(Math.atan2(q.x-pos.x,pos.z-q.z)+angle)+'rad)'
 }
 if(renderer instanceof Software){
 let fast=speed>1||!!state.gas||pointers.size>0
 if(fast!==!!renderer.fast){renderer.fast=fast;renderer.setSize(innerWidth,innerHeight)}
 }
 renderer.render(scene,camera);requestAnimationFrame(frame)
 }
 frame(performance.now());load.hidden=true
}
start().catch(e=>{
 console.error(e);load.hidden=true;$('#hud').hidden=true;cnv.hidden=true
 document.body.style.overflow='auto'
 let div=document.createElement('div');div.style='padding:32px;margin:auto;max-width:680px;background:#fff8e6;min-height:100vh'
 div.innerHTML='<small>Kabir Sharma · Product Design Engineer</small><h1>Coastal Drive</h1><p>The 3D drive couldn’t start. You can still explore my work here.</p>'+stories.slice(0,5).concat(stories.slice(7,9)).map(([t,d],i)=>'<h1 id="part'+i+'">'+t+'</h1>'+d).join('')
 document.body.appendChild(div);div.querySelectorAll('[data-shot],[data-go],#copyMail').forEach(b=>b.remove());div.querySelectorAll('[data-read]').forEach(b=>b.onclick=()=>$('#part'+b.dataset.read).scrollIntoView())
})
