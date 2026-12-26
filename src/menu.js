// Menus: home, races, garage, map, driver and settings, and the screens before
// and after a race. Works with mouse, keyboard and gamepad.
import {label} from './pad.js'
import {cars,garage as choices} from './cars.js'
import {peakPower,changes,feel,partsOf,sliders,setups,simulate,rating,classOf,bars,fitted,tuned} from './tuning.js'
import {races,kinds,track,lengthOf} from './series.js'
import {types} from './stunts.js'
import {levels} from './race.js'
import {clock} from './lap.js'
import {credits,stars,nth,symbol} from './hud.js'
import {WorldMap} from './worldmap.js'
import {palette,rims,tints,trims} from './showroom.js'
import {picture} from './pictures.js'
import {coats,sheen} from './materials.js'
import {Color} from 'three'
import {icons} from './signs.js'
import {beams} from './beams.js'
const {round,min,max,abs,hypot,floor}=Math,hex=c=>'#'+c.toString(16).padStart(6,'0')
// Colours as hue 0 to 360, depth and brightness 0 to 100, and back.
export const toHsv=c=>{const r=c>>16&255,g=c>>8&255,b=c&255,v=max(r,g,b),d=v-min(r,g,b),h=!d?0:v===r?(g-b)/d+(g<b?6:0):v===g?(b-r)/d+2:(r-g)/d+4;return [h*60,v?d/v*100:0,v/2.55]}
export const fromHsv=(h,s,v)=>{const f=n=>{const k=(n+h/60)%6;return round((v-v*s/100*max(0,min(k,4-k,1)))*2.55)};return f(5)<<16|f(3)<<8|f(1)}
const tabs=[['home','Home'],['races','Festival'],['garage','Garage'],['map','Map'],['driver','Driver'],['settings','Settings']]
const tone={D:'#3f7fc4',C:'#2a9d5c',B:'#d08a12',A:'#d5482b',S:'#8d3fd1',X:'#d61f6e'}
export const badge=pi=>'<span class="badge" style="--c:'+tone[classOf(pi)]+'"><b>'+classOf(pi)+'</b><span>'+pi+'</span></span>'
// Where the camera stands for each part of the paint shop and each group of upgrades and sliders.
const paints=[['body','Body','all'],['roof','Roof','top'],['wheels','Wheels','wheel'],['calipers','Calipers','wheel'],['trim','Trim','nose'],['glass','Glass','glass']]
const views={Power:'nose',Grip:'wheel',Handling:'low',Drivetrain:'rear',Tyres:'wheel',Gearing:'rear',Alignment:'wheel','Anti-roll bars':'low',Springs:'wheel',Damping:'wheel',Brakes:'wheel',Differential:'rear',Aero:'rear'}
const closer={engine:'nose',intake:'rear',boost:'nose',tyres:'wheel',brakes:'wheel',suspension:'wheel',bars:'low',weight:'side',gearbox:'low',differential:'rear',drive:'low',aero:'rear'}
const bays=[['cars','Cars'],['upgrades','Upgrades'],['tuning','Tuning'],['paint','Paint']]
const draw={engine:'M4 9h3l2-2h6v3h3l2-2v9l-2-1h-3l-2 2H9l-2-2H4zM9 4h5M11.5 4v3',intake:'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a2.5 2.5 0 1 1-2.5 2.5',boost:'M12 7a6 6 0 1 0 6 6V4h3M12 11a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',tyres:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',brakes:'M12 5a8 8 0 1 0 8 8M12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM15 3a9 9 0 0 1 6 6l-3.5 1.2a5.5 5.5 0 0 0-3.7-3.7z',suspension:'M12 2v3M12 19v3M7 5h10M7 19h10M8 8l8 2.4-8 2.6 8 2.6',bars:'M4 7v6a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7M2 7h4M18 7h4',weight:'M7 9h10l3 11H4zM9.5 9a2.5 2.5 0 1 1 5 0',gearbox:'M5 4v16M12 4v16M19 4v8H5',differential:'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',drive:'M6 4v5M6 15v5M18 4v5M18 15v5M6 12h12M6 9v6M18 9v6',aero:'M3 7h18l-2 4H5zM7 11v6M17 11v6M5 17h14'}
// Torque is known in steps, so its peak is a little off the published power. Show that, and what parts add to it.
const hp=(id,v)=>round(v*(cars[id].sheet?.power||peakPower(cars[id]))/peakPower(cars[id]))
const driven=c=>c.split===1?'Front':c.split===0?'Rear':'All wheels'
const known=new Map()
// Figures for a set-up, kept because working them out takes a few milliseconds.
const moved=list=>list.map(([n,d,k])=>'<b class="'+(d>0?'up':'down')+'">'+n+' '+(d>0?'+':'−')+abs(d).toFixed(k)+'</b>').join('')
export function figures(spec){const k=JSON.stringify(spec);if(!known.has(k)){const r=simulate(spec);r.pi=rating(r);known.set(k,r);if(known.size>400)known.delete(known.keys().next().value)}return known.get(k)}
export function outline(id,cls='outline'){
 const p=track(id).line,x=p.map(a=>a.x),z=p.map(a=>a.z),x0=min(...x),x1=max(...x),z0=min(...z),z1=max(...z),k=min(116/(x1-x0||1),66/(z1-z0||1)),step=max(1,floor(p.length/110)),at=a=>((a.x-(x0+x1)/2)*k+60).toFixed(1)+' '+((a.z-(z0+z1)/2)*k+35).toFixed(1)
 const pts=p.filter((_,i)=>i%step===0);if(!track(id).closed)pts.push(p.at(-1))
 return '<svg class="'+cls+'" viewBox="-3 -3 126 76" aria-hidden="true"><path d="M'+pts.map(at).join('L')+(track(id).closed?'Z':'')+'"/><circle cx="'+at(p[0]).split(' ')[0]+'" cy="'+at(p[0]).split(' ')[1]+'" r="3.4" fill="currentColor" stroke="none"/></svg>'
}
const shades=(h,s,v)=>'--h:'+h.toFixed(1)+';--s:'+s.toFixed(1)+'%;--v:'+v.toFixed(1)+'%;--full:'+hex(fromHsv(h,100,100))+';--now:'+hex(fromHsv(h,s,v))+';--pale:'+hex(fromHsv(h,0,v))+';--deep:'+hex(fromHsv(h,100,v))+';--lit:'+hex(fromHsv(h,s,100))
const km=m=>m>=950?(m/1000).toFixed(1)+' km':round(m)+' m'
const fact=(a,b)=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>'
const press=(on)=>' aria-pressed="'+!!on+'"'
const icon={go:'M8 5l11 7-11 7z',again:'M5 12a7 7 0 1 0 2-5M5 4v4h4',leave:'M10 4H5v16h5M14 8l5 4-5 4M19 12H9',driver:'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7',settings:'M10.4 5.1L10.6 2.5L13.4 2.5L13.6 5.1L15.8 6.0L17.7 4.3L19.7 6.3L18.0 8.2L18.9 10.4L21.5 10.6L21.5 13.4L18.9 13.6L18.0 15.8L19.7 17.7L17.7 19.7L15.8 18.0L13.6 18.9L13.4 21.5L10.6 21.5L10.4 18.9L8.2 18.0L6.3 19.7L4.3 17.7L6.0 15.8L5.1 13.6L2.5 13.4L2.5 10.6L5.1 10.4L6.0 8.2L4.3 6.3L6.3 4.3L8.2 6.0zM12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',map:'M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3zM8 2v17m8 3V5',garage:'M3 21V9l9-5 9 5v12M7 21v-8h10v8M7 17h10'}
// A key, with the gamepad's button for the same thing shown instead while one is in use.
const keycap=(k,p)=>'<kbd class="key">'+k+'</kbd>'+(p?'<kbd class="btn">'+label(p)+'</kbd>':'')
// The maker and the model of a car, for names in two sizes.
const split=n=>/^(Land Rover|\S+) (.+)$/.exec(n).slice(1)
const sections=[['drive','Driving'],['screen','Display'],['sound','Sound'],['controls','Controls']]
const drivingLine='The coloured line on the road that shows where to drive and where to brake.'
export class Menu{
 constructor(el,game){
  this.el=el;this.game=game;this.tab='home';this.kind='road';this.race='';this.bay='cars';this.part=null;this.group={upgrades:'Power',tuning:'Tyres',paint:'body'};this.past=[];this.gap={left:0,rise:0,free:1,tall:1};this.filter={races:true,stunts:true,places:true};this.first=true;this.from='home';this.section='drive';this.last_={}
  el.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(!b||b.disabled||b.type==='range')return;const [f,...a]=b.dataset.do.split(':');this.act(f,a.join(':'),!e.detail,+(e.target.closest('[data-way]')?.dataset.way||1))})
  el.addEventListener('input',e=>{const b=e.target;if(b.type!=='range')return;b.style.setProperty('--at',(b.value-b.min)/(b.max-b.min)*100+'%');const [f,a]=b.dataset.do.split(':');this.slide(f,a,+b.value,b)})
  const hint=e=>{const b=e.target.closest?.('[data-peek]');if(b)this.peek(b.dataset.peek);if(e.type==='focusin')this.focused(e.target);this.name(e.target.closest?.('[data-name]')?.dataset.name)};el.addEventListener('focusin',hint);el.addEventListener('pointerover',hint)
  el.addEventListener('pointerdown',e=>{
   document.body.classList.remove('keys')
   // Dragging over the colour field picks how deep and how bright the paint is.
   const f=e.target.closest('.field');if(!f||e.button)return
   const pick=q=>{const r=f.getBoundingClientRect();this.mix(f.dataset.field,{s:max(0,min(1,(q.clientX-r.left)/r.width))*100,v:100-max(0,min(1,(q.clientY-r.top)/r.height))*100})},end=()=>{f.removeEventListener('pointermove',pick);this.mixed_()}
   e.preventDefault();f.setPointerCapture(e.pointerId);f.addEventListener('pointermove',pick);f.addEventListener('pointerup',end,{once:true});f.addEventListener('pointercancel',end,{once:true});pick(e)
  })
  el.addEventListener('change',e=>{if(e.target.dataset.do?.startsWith('mix:'))this.mixed_()})
  // A colour code typed or pasted in is used as soon as it is whole. Its letters are not shortcuts.
  el.addEventListener('input',e=>{const b=e.target;if(!b.dataset.code)return;const m=/^#?([0-9a-f]{6})$/i.exec(b.value.trim());b.classList.toggle('wrong',!m&&b.value.trim().length>6);if(m)this.mix(b.dataset.code,null,parseInt(m[1],16))})
  el.addEventListener('keydown',e=>{const b=e.target;if(!b.dataset?.code||b.type==='range')return;if(e.key==='Enter'||e.key==='Escape'){b.blur();this.mixed_();this.focus('[data-do^="mix:"]');e.preventDefault()}e.stopPropagation()})
  el.addEventListener('focusout',e=>{if(e.target.dataset?.code)this.mixed_()})
  // The mouse, the keys and the gamepad all move the same highlight.
  el.addEventListener('pointermove',e=>{if(!e.movementX&&!e.movementY)return;document.body.classList.remove('keys');const b=e.target.closest('[data-card],[data-opt]');if(b&&!e.buttons&&!b.contains(document.activeElement))(b.matches('label')?b.querySelector('input'):b).focus({preventScroll:true})})
  el.addEventListener('wheel',e=>{const o=e.target.closest('.strip');if(o&&!e.deltaX)o.scrollLeft+=e.deltaY},{passive:true})
  addEventListener('resize',()=>{this.scale();this.measure()});this.scale()
 }
 get open(){return !this.el.hidden}
 // Everything is laid out for a window of 1440 by 810 and grows or shrinks with it.
 scale(){this.el.style.setProperty('--z',min(2.4,max(.84,min(innerWidth/1440,innerHeight/810))).toFixed(3))}
 // The part of the window that the menu leaves for the car: its middle, from the middle of the window in half windows, and its size.
 measure(){const r=this.el.querySelector('.gap')?.getBoundingClientRect(),g=this.gap;if(!r?.width)return;g.left=(r.left+r.right)/innerWidth-1;g.rise=1-(r.top+r.bottom)/innerHeight;g.free=r.width/innerWidth;g.tall=r.height/innerHeight}
 // A race can be paused, not left halfway for the garage.
 get tabs(){return this.game.race.active?tabs.filter(t=>t[0]==='home'||t[0]==='settings'):tabs}
 // Pages slide in from the side they lie on. A page opened from the road closes back to the road.
 show(tab=this.tab,opt={}){
  const was=this.open?this.tab:null,at=t=>tabs.findIndex(q=>q[0]===t)
  if(was===null){this.from=tab==='home'?'home':'road';this.game.unquick?.()}else this.keep()
  this.tab=tab;Object.assign(this,opt);this.el.hidden=false;document.body.classList.add('quiet')
  this.el.style.setProperty('--dir',was===null||was===tab?0:Math.sign(at(tab)-at(was))||0);this.fresh=was!==tab;this.opening=was===null
  this.game.scene(tab);this.render();if(was!==tab)this.focus(was===null?null:this.last_[tab]);this.fresh=this.opening=false
 }
 // Remembers what was chosen on a page for the next visit.
 keep(){const o=document.activeElement?.dataset?.do;if(o&&this.el.contains(document.activeElement)&&!o.startsWith('tab:'+this.tab))this.last_[this.tab]=(document.activeElement.closest('.page')?'.page ':'')+'[data-do="'+o+'"]'}
 hide(){if(!this.open)return;this.settle();this.el.hidden=true;document.body.classList.remove('quiet');this.first=false;this.atlas=null;this.last_={};this.sure=null;this.game.scene(null)}
 focus(sel){const b=(sel&&this.el.querySelector(sel))||this.el.querySelector('[data-first]')||this.el.querySelector('.page [data-do]:not(:disabled)');b?.focus({preventScroll:true});if(b)this.focused(b);b?.closest('.list,.cards,.kinds')&&b.scrollIntoView({block:'nearest'})}
 // Where the back button leads from here.
 get exit(){const road=this.game.race.active?'Back to the race':'Back to the road';return this.tab==='home'?this.first?'':road:this.tab==='garage'&&this.part||this.from==='home'?'Back':road}
 render(keep){
  const g=this.game,{career,garage}=g,own=keep&&document.activeElement?.dataset?.do,scroll=keep?[...this.el.querySelectorAll('.page,.list,.cards,.strip')].map(o=>[o.scrollTop,o.scrollLeft]):null
  this.hints=null
  const result=this.tab==='result',page=this[this.tab](),hints=this.hints||[['↑ ↓ ← →','Move','Stick'],['Enter','Select','A']]
  this.el.className='menu '+({home:'view',garage:'garage',map:'chart'}[this.tab]||'')+(this.fresh?' fresh':'')+(this.opening?' opening':'')
  const say=([k,t,p,f])=>{const inner=keycap(k,p||k)+t,none=p===''?' class="nopad"':'';return f?'<button data-do="'+f+'" tabindex="-1"'+none+'>'+inner+'</button>':'<span'+none+'>'+inner+'</span>'}
  this.el.innerHTML='<header><div class="brand">Downtown <i>Drive</i></div>'+(result?'':'<nav aria-label="Menu">'+keycap('Q','LB')+this.tabs.map(([k,n])=>'<button class="tab" data-do="tab:'+k+'"'+(k===this.tab?' aria-current="page"':'')+' tabindex="-1">'+n+'</button>').join('')+keycap('E','RB')+'</nav>')+'<div class="money"><span class="chip">Level '+career.level+'</span><span class="chip"><em>'+credits(garage.credits)+'</em></span></div></header><div class="page">'+page+'</div><footer>'+[...hints,...(result?[]:[['Q E','Next page','LB RB'],['Esc',this.exit,'B','back']])].filter(h=>h[1]).map(say).join('')+'</footer>'
  for(const r of this.el.querySelectorAll('input[type=range]'))r.style.setProperty('--at',(r.value-r.min)/(r.max-r.min)*100+'%')
  if(keep){[...this.el.querySelectorAll('.page,.list,.cards,.strip')].forEach((o,i)=>{if(scroll[i]?.[0])o.scrollTop=scroll[i][0];if(scroll[i]?.[1])o.scrollLeft=scroll[i][1]});if(own)(this.el.querySelector('.page [data-do="'+own+'"]')||this.el.querySelector('[data-do="'+own+'"]'))?.focus({preventScroll:true})}
  const strip=this.el.querySelector('.strip'),on=strip?.querySelector('[aria-pressed=true]')
  if(on&&!strip.scrollLeft)strip.scrollLeft=on.offsetLeft-strip.offsetLeft-(strip.clientWidth-on.offsetWidth)/2
  if(this.tab==='map')this.openAtlas()
  this.measure()
 }
 // What the page shows for the control that now has the highlight.
 focused(o){
  const d=o.closest?.('[data-do],[data-opt]')?.dataset;if(!d)return
  if(this.sure&&d.do!==this.sure){this.sure=null;const q=this.el.querySelector('[data-do=quit] small');if(q)q.textContent='Nothing is saved'}
  if(d.card){const c=this.el.querySelector('.live');if(c&&c.dataset.of!==d.card){c.dataset.of=d.card;c.innerHTML=this.card(d.card)}}
  const opt=o.closest('[data-opt]')?.dataset.opt;if(opt){this.opt=opt;const q=this.el.querySelector('.says');if(q)q.innerHTML=this.says(opt)}
  if(!document.body.classList.contains('keys'))return
  const [f,a]=(d.do||'').split(':')
  if(f==='car'){const q=this.el.querySelector('.hero section');if(q)q.innerHTML=this.about(a)}
  if((f==='race'||f==='stunt')&&this[f]!==a){this[f]=a;for(const c of this.el.querySelectorAll('.cards [aria-pressed]'))c.setAttribute('aria-pressed',c===o);const q=this.el.querySelector('.split .info');if(q)q.outerHTML=f==='race'?this.raceInfo():this.stuntInfo()}
 }
 // ---- pages ----
 // The start screen, the pause screen and the pause in a race are one list with a card for the chosen line.
 home(){
  const g=this.game,race=g.race,next=this.next
  const list=race.active?[['drive','go','Continue',race.running?'Place '+race.place+' of '+race.count:'On the grid','race'],['again','again','Restart','Back to the grid','race'],['tab:settings','settings','Settings','Graphics, sound and controls','settings'],['quit','leave','Leave the race',this.sure==='quit'?'Press again to leave':'Nothing is saved','race']]
   :[['drive','go',this.first?'Drive':'Continue',this.first?'Out on the road in '+g.where():'Back to '+g.where(),'car'],['event:'+next.id,'flag','Next race',next.name,'next'],['tab:races','star','Festival',g.book.wins+' of '+races.length+' races won','races'],['tab:garage','garage','Garage',cars[g.car].name,'garage'],['tab:map','map','Map',g.dest?'Route to '+g.dest.name:g.trip.visited.size+' places found','map'],['tab:driver','driver','Driver','Level '+g.career.level,'driver'],['tab:settings','settings','Settings','Graphics, sound and controls','settings']]
  const art={...icon,flag:kinds.road.icon,star:kinds.tour.icon},of=list[0][4]
  return '<div class="hub"><section><p class="kicker">'+(race.active?'Race paused':this.first?'Open world driving':'Paused')+'</p><h1'+(race.active||!this.first?' class="small"':'')+'>'+(race.active?race.event.name:this.first?'Downtown<br><i>Drive</i>':g.where())+'</h1><div class="rows">'+list.map(([f,a,n,t,c],i)=>'<button class="row" style="--i:'+i+'" data-do="'+f+'" data-card="'+c+'"'+(i?'':' data-first')+'>'+symbol(art[a])+'<b>'+n+'</b><small>'+t+'</small></button>').join('')+'</div></section><aside class="live" data-of="'+of+'">'+this.card(of)+'</aside></div>'
 }
 get next(){return races.find(r=>this.game.book.best[r.id]?.place!==1)||races[0]}
 card(k){
  const g=this.game,head=(a,b)=>'<p>'+a+'</p><h2>'+b+'</h2>',f=figures(g.garage.spec(g.car)),bar=(a,b)=>'<div class="meter"><i style="width:'+(100*a/b).toFixed(1)+'%"></i></div>'
  if(k==='car'||k==='garage')return (k==='car'?'':'<img data-pic="'+g.car+'" src="'+picture(g.car)+'" alt="">')+head(k==='car'?'Your car':choices.length+' cars in the garage',cars[g.car].name)+'<dl class="facts three">'+fact('Class',badge(f.pi))+fact('Power',hp(g.car,f.power)+' hp')+fact('0 to 100',f.zero.toFixed(1)+' s')+'</dl>'
  if(k==='next'){const e=this.next;return '<div style="color:'+kinds[e.kind].colour+'">'+outline(e.id)+'</div>'+head(kinds[e.kind].name+' race',e.name)+'<dl class="facts three">'+fact('Distance',km(lengthOf(e)))+fact('Laps',e.laps)+fact('For the win',credits(e.pay*levels[g.options.level][2]))+'</dl>'}
  if(k==='races')return head('Festival',g.book.wins+' of '+races.length+' won')+this.series()
  if(k==='map')return head('Map',g.dest?'Route to '+g.dest.name:g.where())+'<p>Choose any spot on the map and drive there or go straight to it.</p><dl class="facts">'+fact('Places found',g.trip.visited.size)+fact('Stunt stars',g.stunts.total+' of '+g.stuntList.length*3)+'</dl>'
  if(k==='driver'){const [lo,hi]=g.span();return head('Driver','Level '+g.career.level)+bar(g.career.xp-lo,hi-lo)+'<p>'+(hi-g.career.xp).toLocaleString('en-GB')+' XP to the next level</p><dl class="facts">'+fact('Driven',(g.career.metres/1000).toFixed(1)+' km')+fact('Credits',credits(g.garage.credits))+'</dl>'}
  if(k==='settings'){const all=this.options(),now=n=>{const o=all[n];return o.list.find(l=>String(l[1])===String(o.now))?.[0]||''};return head('Settings','As it is now')+'<dl class="facts">'+['quality','light','level','manual','view','line'].map(n=>fact(all[n].name,now(n))).join('')+'</dl>'}
  const r=g.race;return head(r.event.laps>1?'Lap '+min(r.event.laps,floor(r.player.gate/r.track.gates.length)+1)+' of '+r.event.laps:kinds[r.event.kind].name+' race',r.event.name)+'<dl class="facts">'+fact('Place',r.running?r.place+' of '+r.count:'On the grid')+fact('Your car',badge(f.pi))+'</dl>'
 }
 // How far each kind of race has been won.
 series(){const g=this.game;return '<div class="bars">'+Object.entries(kinds).map(([id,v])=>{const all=races.filter(r=>r.kind===id),won=all.filter(r=>g.book.best[r.id]?.place===1).length;return '<div><span>'+v.name+'</span><b>'+won+' of '+all.length+'</b><i style="--a:0%;--b:'+100*won/all.length+'%;--d:'+v.colour+'"></i></div>'}).join('')+'</div>'}
 races(){
  const g=this.game,k=this.kind,list=[...Object.entries(kinds).map(([id,v])=>[id,v.name,v.icon,v.colour,races.filter(r=>r.kind===id).filter(r=>g.book.best[r.id]?.place===1).length+'/'+races.filter(r=>r.kind===id).length]),...Object.entries(types).map(([id,v])=>[id,v.name+'s',icons[id],v.colour,g.stuntList.filter(s=>s.type===id).reduce((a,s)=>a+g.stunts.stars(s),0)+'/'+g.stuntList.filter(s=>s.type===id).length*3]),['trial','Time trials','M12 7v6l4 2M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM9 2h6','#9fb3bf',Object.keys(g.trip.records).length+'']]
  let cards='',info=''
  if(kinds[k]){
   const set=races.filter(r=>r.kind===k),e=set.find(r=>r.id===this.race)||set[0];this.race=e.id
   cards=set.map(r=>{const b=g.book.best[r.id];return '<button class="card" style="--c:'+kinds[k].colour+'" data-do="race:'+r.id+'"'+press(r===e)+'>'+outline(r.id)+(b?'<span class="won">'+nth(b.place)+'</span>':'')+'<h3>'+r.name+'</h3><p>'+r.place+', '+km(lengthOf(r))+'</p></button>'}).join('')
   info=this.raceInfo()
  }else if(types[k]){
   const set=g.stuntList.filter(s=>s.type===k),e=set.find(s=>s.id===this.stunt)||set[0];this.stunt=e.id;const u=k==='drift'?'':' km/h'
   cards=set.map(s=>'<button class="card" style="--c:'+types[k].colour+';min-height:104px" data-do="stunt:'+s.id+'"'+press(s===e)+'>'+stars(g.stunts.stars(s))+'<h3>'+s.name+'</h3><p>'+(g.stunts.best[s.id]?'Best '+g.stunts.best[s.id].toLocaleString('en-GB')+u:'Not tried yet')+'</p></button>').join('')
   info=this.stuntInfo()
  }else{cards=g.trials();info='<div class="info"><h2>Time trials</h2><p>You against the clock, with no rivals on the road. Drive through the gates in order. Your best time is saved.</p></div>'}
  this.hints=[['↑ ↓ ← →','Move','Stick'],['Enter','Select','A'],['[ ]','Next kind','LT RT']]
  return '<div class="split"><div class="kinds">'+list.map(([id,n,p,c,s])=>'<button data-do="kind:'+id+'" style="--c:'+c+'"'+press(id===k)+'>'+symbol(p)+'<span>'+n+'</span><small>'+s+'</small></button>').join('')+'</div><div class="cards">'+cards+'</div>'+info+'</div>'
 }
 raceInfo(){
  const g=this.game,e=races.find(r=>r.id===this.race),b=g.book.best[e.id],f=figures(g.garage.spec(g.car))
  return '<div class="info" style="--c:'+kinds[e.kind].colour+'">'+outline(e.id)+'<h2>'+e.name+'</h2><p>'+kinds[e.kind].about+'. '+(e.field??7)+' rivals in cars matched to yours.</p><dl class="facts">'+fact('Distance',km(lengthOf(e)))+fact('Laps',e.laps)+fact('Best place',b?nth(b.place):'Not raced')+fact('Best time',b?clock(b.time):'Not raced')+fact('For the win',credits(e.pay*levels[g.options.level][2]))+fact('Your car',badge(f.pi))+'</dl><div class="pick" role="group" aria-label="Rival skill">'+levels.map((l,i)=>'<button data-do="level:'+i+'"'+press(i===g.options.level)+'>'+l[0]+'</button>').join('')+'</div><button class="act main" data-do="start:'+e.id+'" data-first>Race</button><button class="act" data-do="route:'+e.id+'">Set a route to the start</button></div>'
 }
 stuntInfo(){
  const g=this.game,e=g.stuntList.find(s=>s.id===this.stunt),k=e.type,v=g.stunts.best[e.id],u=k==='drift'?'':' km/h'
  return '<div class="info" style="--c:'+types[k].colour+'"><h2>'+e.name+'</h2><p>'+({trap:'Cross the line between the posts as fast as you can.',zone:'Keep your average speed high from the first posts to the last.',drift:'Slide from the first posts to the last. Bigger angles at higher speed score more.'})[k]+'</p><dl class="facts">'+e.goals.map((q,i)=>fact(stars(i+1),q.toLocaleString('en-GB')+u)).join('')+fact('Your best',v?v.toLocaleString('en-GB')+u:'None yet')+'</dl><button class="act main" data-do="travel:'+e.id+'" data-first>Go there</button><button class="act" data-do="routeStunt:'+e.id+'">Set a route</button></div>'
 }
// The garage: four rooms along the top, what can be done on the left, the car in the space that is left.
 garage(){
  const b=this.bay,own=[['↑ ↓ ← →','Move','Stick'],['Enter',b==='cars'?'Choose, then drive':b==='tuning'?'':'Select','A'],...(b==='tuning'?[['← →','Change','Stick']]:[]),...(b==='paint'?[['Z','Undo','X']]:[]),['[ ]','Next room','LT RT'],['Drag','Turn the car','Right stick']]
  this.hints=own
  return '<div class="bay '+b+'"><div class="subbar"><div class="sub" role="tablist" aria-label="Garage">'+keycap('[','LT')+bays.map(([k,n])=>'<button role="tab" data-do="bay:'+k+'" aria-selected="'+(k===b)+'">'+n+'</button>').join('')+keycap(']','RT')+'</div><button class="act" data-do="rev">Rev the engine</button><button class="act main" data-do="drive">Drive</button></div>'+this[b]()+'</div>'
 }
 crumbs(...list){return '<p class="crumbs">'+['Garage',...list].map((c,i,a)=>typeof c==='string'?'<span>'+c+'</span>':'<button data-do="'+c[1]+'">'+c[0]+'</button>').join('<i>›</i>')+'</p>'}
 // Buttons for the groups of a room, all the same size.
 heads(list,on,cols=3){return '<div class="heads" style="--n:'+cols+'">'+list.map(([k,n,small,dot])=>'<button data-do="group:'+k+'"'+press(k===on)+'>'+(dot?'<i class="dot" style="'+dot+'"></i>':'')+'<span>'+n+'</span>'+(small?'<small>'+small+'</small>':'')+'</button>').join('')+'</div>'}
 // The car in words and bars, against the one that is out.
 about(id){const g=this.game,c=cars[id],f=figures(g.garage.spec(id)),[maker,model]=split(c.name),other=id!==g.car;return this.crumbs('Cars')+'<small>'+maker+'</small><h2>'+model+'</h2><p>'+badge(f.pi)+c.kind+'</p><p>'+c.about+'</p>'+this.meters(other?figures(g.garage.spec(g.car)):f,f)+(other?'<p>Compared with your '+cars[g.car].name+'</p>':c.credit&&g.bodied.has(id)?'<p class="credit">3D model: '+c.credit+'</p>':'')}
 cars(){
  const g=this.game,{garage}=g,id=g.car
  const card=({k,v,f})=>{const cost=garage.cost(k),on=k===id,[m,n]=split(v.name);return '<button class="car" data-do="car:'+k+'" style="--c:'+tone[classOf(f.pi)]+'"'+press(on)+(on?' data-first':'')+(this.fetching===k?' aria-busy="true"':'')+'><img data-pic="'+k+'" src="'+picture(k)+'" alt="" draggable="false">'+badge(f.pi)+'<span class="state '+(cost?'locked':on?'on':'')+'">'+(this.fetching===k?'Fetching':cost?symbol('M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3')+credits(cost):on?'In use':'Owned')+'</span><small>'+m+'</small><h3>'+n+'</h3><dl>'+fact('Power',hp(k,f.power)+' hp')+fact('Top speed',round(f.top)+' km/h')+fact('0 to 100',f.zero.toFixed(1)+' s')+fact('Drive',driven(garage.spec(k)))+'</dl></button>'}
  return '<div class="hero"><section>'+this.about(id)+'</section><div class="gap"></div></div><div class="strip'+(choices.length>6?' many':'')+'" style="--n:'+min(7,choices.length)+'">'+choices.map(k=>({k,v:cars[k],f:figures(garage.spec(k))})).sort((x,y)=>x.f.pi-y.f.pi).map(card).join('')+'</div>'
 }
 upgrades(){
  const g=this.game,{garage}=g,id=g.car,spec=garage.spec(id),now=garage.setup[id].parts,parts=partsOf(cars[id]),pips=(l,n)=>'<span class="pips">'+Array.from({length:n},(_,i)=>'<i'+(i<l?' class="on"':'')+'></i>').join('')+'</span>'
  let list,head
  if(this.part){
   const p=parts[this.part],on=now[this.part]|0,base=figures(spec)
   head=this.crumbs(['Upgrades','part:'],p.name)+'<h2>'+p.name+'</h2><p>'+p.about+'</p>'
   list=[['Factory',0,,'As it left the factory.'],...p.levels].map(([n,,,says],i)=>{const cost=garage.price(id,this.part,i),moves=changes(base,figures(garage.preview(id,this.part,i))),short=cost>garage.credits;if(p.has?.(cars[id],i)&&i!==on)return '';return '<button class="line'+(short?' short':'')+'" data-peek="'+this.part+'.'+i+'" data-do="fit:'+i+'"'+press(i===on)+(i===on?' data-first':'')+'><h3>'+n+'</h3><span class="cost">'+(i===on?'Fitted':cost?credits(cost):i?'Owned':'Free')+'</span><p>'+(says||'')+(i===on?'':'<span class="moves">'+(moved(moves)||'<b>No change</b>')+'</span>')+(short?' You need '+credits(cost-garage.credits)+' more.':'')+'</p></button>'}).join('')
  }else{
   const names=[...new Set(Object.values(parts).map(p=>p.group))],k=names.includes(this.group.upgrades)?this.group.upgrades:names[0]
   head=this.crumbs('Upgrades')+'<h2>Upgrades</h2><p>New parts. What you buy stays with this car.</p>'+this.heads(names.map(n=>[n,n]),k,4)
   list=Object.entries(parts).filter(([,p])=>p.group===k).map(([q,p],i)=>{const l=now[q]|0;return '<button class="line part" data-do="part:'+q+'"'+(i?'':' data-first')+'>'+symbol(draw[q])+'<h3>'+p.name+'</h3><span class="cost">'+(l?p.levels[l-1][0]:'Factory')+(p.choice?'':pips(l,p.levels.length))+'</span><p>'+p.about+'</p></button>'}).join('')
  }
  return '<div class="work"><div class="panel">'+head+'<div class="list">'+list+'</div></div><div class="gap"></div><div class="sheet">'+this.sheet(spec)+'</div></div>'
 }
 tuning(){
  const g=this.game,{garage}=g,id=g.car,base=fitted(id,garage.setup[id]),t=garage.setup[id].tune,all=sliders.filter(s=>!s.when||s.when(base)),names=[...new Set(all.map(s=>s.group))],k=names.includes(this.group.tuning)?this.group.tuning:names[0],moved=n=>all.some(s=>s.group===n&&t[s.id])
  const list=all.filter(s=>s.group===k).map((s,i)=>{const v=t[s.id]||0;return '<label class="slider"><span>'+s.name+'</span><b data-value="'+s.id+'">'+s.unit(v,base)+'</b><input type="range" min="-1" max="1" step=".05" value="'+v+'" data-do="tune:'+s.id+'" aria-label="'+s.name+'"'+(i?'':' data-first')+'>'+(s.low?'<small>'+s.low+'</small><small>'+s.high+'</small>':'<small>Lower</small><small>Higher</small>')+'<p>'+s.hint+'</p><span class="moves" data-moves="'+s.id+'">'+this.does(s.id)+'</span></label>'}).join('')
  return '<div class="work"><div class="panel">'+this.crumbs('Tuning',k)+'<h2>'+k+'</h2><p>'+setups[k]+'</p>'+this.heads(names.map(n=>[n,n,'',moved(n)?'--c:var(--sun)':'']),k)+'<div class="list">'+list+'<div class="pair"><button class="act" data-do="untune:'+k+'"'+(moved(k)?'':' disabled')+'>Reset '+k.toLowerCase()+'</button><button class="act" data-do="untune:"'+(names.some(moved)?'':' disabled')+'>Reset everything</button></div></div></div><div class="gap"></div><div class="sheet">'+this.setup()+'</div></div>'
 }
 paint(){
  const g=this.game,w=g.worn(),was=g.factory(),k=this.group.paint,also=(list,v)=>list.some(q=>q[1]===v)?list:[['Factory',v],...list],name=(list,v)=>list.find(q=>q[1]===v)?.[0]||'Own colour',more=g.colours().filter(c=>!palette.some(p=>p[1]===c.colour)),every=[...also(palette,was.paint),...more.map(c=>[c.name,c.colour])]
  // Colours to choose from. Those still to be earned carry a lock, and say what they take.
  const swatches=(key,list,cur,extra='')=>'<div class="swatches" style="--n:'+(list.length>21?8:list.length>10?7:5)+'">'+list.map(([n,v])=>'<button style="--c:'+hex(v)+'" aria-label="'+n+'" data-name="'+n+'" data-do="look:'+key+'='+v+'"'+press(v===cur)+(v===cur?' data-first':'')+'></button>').join('')+extra+'</div>'
  const earned=(key,cur)=>more.map(c=>'<button style="--c:'+hex(c.colour)+'" aria-label="'+c.why+'" data-name="'+c.why+'" data-do="'+(c.ok?'look:'+key+'='+c.colour:'locked')+'"'+press(c.colour===cur)+(c.ok?'':' class="locked"')+'>'+(c.ok?'':symbol('M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3'))+'</button>').join('')
  // Any colour at all: a field of depth and brightness, a slider for each, and the code of the colour.
  const mixer=(key,cur)=>{
   const [h,s,v]=this.hsv(key,cur),bar=(k,n,x,top,unit)=>'<label class="mix"><span>'+n+'</span><input type="range" min="0" max="'+top+'" step="1" value="'+round(x)+'" data-do="mix:'+key+'.'+k+'" aria-label="'+n+'" class="'+k+'"><b data-value="'+k+'">'+round(x)+unit+'</b></label>'
   return '<div class="group">Mix your own</div><div class="mixer" style="'+shades(h,s,v)+'"><div class="field" data-field="'+key+'"><i></i></div><div>'+bar('h','Hue',h,360,'°')+bar('s','Depth',s,100,'%')+bar('v','Brightness',v,100,'%')+'<label class="mix code"><span>Code</span><input type="text" maxlength="7" spellcheck="false" autocomplete="off" data-code="'+key+'" value="'+hex(cur).toUpperCase()+'" aria-label="Colour code"><i class="dot"></i></label></div></div>'
  }
  const balls=(key,colour,cur,first)=>'<div class="group">Finish</div><div class="balls" style="--n:'+(first.length+6)+'">'+[...first,...Object.entries(coats).map(([k,v])=>[v.name,k,k])].map(([n,v,cls])=>'<button data-do="look:'+key+'='+v+'"'+press(v===cur)+'><i class="ball '+cls+'" style="--c:'+hex(colour)+';--d:#'+sheen(new Color(colour)).getHexString()+'"></i>'+n+'</button>').join('')+'</div>'
  const roof=w.roof==='body'?w.paint:w.roof,skin=g.skin,has={body:1,roof:skin.roof,wheels:skin.rim,calipers:skin.caliper,trim:skin.chrome,glass:skin.glass?.transparent}
  const about={body:[name(every,w.paint)+', '+coats[w.finish].name.toLowerCase(),w.paint],roof:[w.roof==='body'?'Same as body':name(w.roof===was.roof?[['Factory',was.roof]]:every,w.roof),roof],wheels:[name(also(rims,was.rim),w.rim),w.rim],calipers:[name(also(palette,was.caliper),w.caliper),w.caliper],trim:[trims[w.trim][0],trims[w.trim][1]],glass:[tints.find(t=>t[1]===w.tint)?.[0]||'',0x5d7078]}
  const part=has[k]?k:'body',list={
   body:()=>swatches('paint',also(palette,was.paint),w.paint,earned('paint',w.paint))+mixer('paint',w.paint)+balls('finish',w.paint,w.finish,[]),
   roof:()=>'<button class="line same" data-do="look:roof=body"'+press(w.roof==='body')+(w.roof==='body'?' data-first':'')+'><i class="dot" style="--c:'+hex(w.paint)+'"></i><h3>Same as body</h3></button>'+swatches('roof',was.roof==='body'?palette:also(palette,was.roof),w.roof)+mixer('roof',roof)+balls('roofFinish',roof,w.roofFinish,[['As body','body',w.finish]]),
   wheels:()=>swatches('rim',also(rims,was.rim),w.rim)+mixer('rim',w.rim),calipers:()=>swatches('caliper',also(palette,was.caliper),w.caliper)+mixer('caliper',w.caliper),
   trim:()=>'<div class="balls">'+trims.map(([n,c],i)=>'<button data-do="look:trim='+i+'"'+press(i===w.trim)+(i===w.trim?' data-first':'')+'><i class="ball chrome" style="--c:'+hex(c)+'"></i>'+n+'</button>').join('')+'</div>',
   glass:()=>'<div class="balls">'+tints.map(([n,v])=>'<button data-do="look:tint='+v+'"'+press(v===w.tint)+(v===w.tint?' data-first':'')+'><i class="pane" style="--o:'+v+'"></i>'+n+'</button>').join('')+'</div>'
  }[part]()
  this.said=about[part][0];const title=paints.find(p=>p[0]===part)[1]
  return '<div class="work wide"><div class="panel">'+this.crumbs('Paint',title)+'<h2>'+title+'</h2><p class="said">'+this.said+'</p>'+this.heads(paints.filter(p=>has[p[0]]).map(([q,n])=>[q,n,about[q][0],'--c:'+hex(about[q][1])]),part)+'<div class="list">'+list+'</div><div class="pair three"><button class="act" data-do="undo"'+(this.past.length?'':' disabled')+'>Undo</button><button class="act" data-do="cancel"'+(this.past.length?'':' disabled')+'>Undo all</button><button class="act" data-do="factory">Factory look</button></div><p class="note">Paint is free, and every change is kept.</p></div><div class="gap"></div></div>'
 }
 // Four bars from 0 to 10. With a second set of figures the difference is coloured.
 meters(a,b=a,one=bars(a),two=bars(b)){return '<div class="bars">'+two.map(([n,v],i)=>{const u=one[i][1],lo=min(u,v)*10,hi=max(u,v)*10;return '<div><span>'+n+'</span><b>'+v.toFixed(1)+'</b><i style="--a:'+lo.toFixed(1)+'%;--b:'+hi.toFixed(1)+'%;--d:'+(v>=u?'var(--mint)':'var(--hot)')+'"></i></div>'}).join('')+'</div>'}
 // The figures of a set-up, and beside them what a change would make of them.
 sheet(spec,next,was='Now',will='After',tune=false){
  const a=figures(spec),b=next?figures(next):a,say=(v,digits)=>v.toFixed(digits).replace(/\B(?=(\d{3})+(?!\d))/g,',')
  const row=(name,x,y,unit,digits=0,less=false)=>{const p=say(x,digits),q=say(y,digits),d=p===q?'':(y>x)!==less?'up':'down';return '<tr><th>'+name+'<small>'+unit+'</small></th>'+(next?'<td>'+p+'</td>':'')+'<td class="'+d+'">'+q+(d?'<i>'+(y>x?'▲':'▼')+'</i>':'')+'</td></tr>'}
  const da=driven(spec),db=driven(next||spec)
  return '<div class="top"><h3>'+cars[this.game.car].name+'</h3><p>'+(a.pi!==b.pi?badge(a.pi)+'<i>›</i>':'')+badge(b.pi)+'</p></div>'+this.meters(a,b)+(tune?this.meters(a,b,feel(spec),feel(next||spec)):'')+'<table class="figures"><thead><tr><th></th>'+(next?'<td>'+was+'</td><td>'+will+'</td>':'<td>'+was+'</td>')+'</tr></thead><tbody>'+(tune?'':row('Power',hp(this.game.car,a.power),hp(this.game.car,b.power),'hp')+row('Torque',a.torque,b.torque,'Nm')+row('Weight',spec.mass,(next||spec).mass,'kg',0,true))+row('Top speed',a.top,b.top,'km/h')+row('0 to 100',a.zero,b.zero,'s',1,true)+row('100 to 0',a.stop,b.stop,'m',1,true)+row('Cornering',a.lateral,b.lateral,'g',2)+(tune?'</tbody></table>':'<tr><th>Drive</th>'+(next?'<td>'+da+'</td>':'')+'<td'+(da!==db?' class="up"':'')+'>'+db+'</td></tr></tbody></table>')
 }
 // What one slider does to this car, against the same set-up with that slider in the middle.
 does(k){
  const {garage,car}=this.game,s=garage.setup[car];if(!s.tune[k])return '<b>Move it to see what changes</b>'
  const of=tune=>{const c=tuned(car,{parts:s.parts,tune});return {...figures(c),feel:feel(c)}};return moved(changes(of({...s.tune,[k]:0}),of(s.tune)))||'<b>A small change, too small to show</b>'
 }
 // The sliders against the factory settings of the same parts.
 setup(){const g=this.game,id=g.car,s=g.garage.setup[id],spec=g.garage.spec(id);return Object.values(s.tune).some(v=>v)?this.sheet(fitted(id,s),spec,'Factory','Yours',true):this.sheet(spec,null,'Factory','',true)}
 peek(key){if(this.tab!=='garage'||!this.part||key===this.peeked)return;this.peeked=key;const [p,l]=key.split('.'),g=this.game,s=this.el.querySelector('.sheet');if(s)s.innerHTML=(g.garage.setup[g.car].parts[p]|0)===+l?this.sheet(g.garage.spec(g.car)):this.sheet(g.garage.spec(g.car),g.garage.preview(g.car,p,+l))}
 // Hue, depth and brightness of a colour. What was mixed is remembered, since grey and black have no hue of their own.
 hsv(key,c){const m=this.mixing;return m&&m.key===key&&m.colour===c?[m.h,m.s,m.v]:toHsv(c)}
 // Puts a mixed colour on the car at once. A whole drag is one step for Undo.
 mix(key,part,code){
  const g=this.game,w=g.worn(),now=key==='roof'&&w.roof==='body'?w.paint:w[key],[h,s,v]=part?this.hsv(key,now):toHsv(code),m={key,h,s,v,...part};m.colour=code??fromHsv(m.h,m.s,m.v)
  if(!this.held){this.past.push({...g.garage.look[g.car]});if(this.past.length>60)this.past.splice(1,1);this.held=true}
  this.mixing=m;g.look(key,m.colour)
  const o=this.el.querySelector('.mixer');if(!o)return;o.style.cssText=shades(m.h,m.s,m.v)
  for(const [k,x,unit] of [['h',m.h,'°'],['s',m.s,'%'],['v',m.v,'%']]){const r=o.querySelector('input.'+k);if(document.activeElement!==r||!part)r.value=round(x);o.querySelector('[data-value="'+k+'"]').textContent=round(x)+unit}
  const c=o.querySelector('[data-code]');if(document.activeElement!==c)c.value=hex(m.colour).toUpperCase()
 }
 mixed_(){if(!this.held)return;this.held=false;if(this.tab==='garage'&&this.bay==='paint'){const f=document.activeElement;this.render(true);if(f?.dataset?.code)this.el.querySelector('[data-code]')?.focus({preventScroll:true})}}
 // The name of the colour under the pointer or the focus.
 name(n){const o=this.el.querySelector('.said');if(o&&o.textContent!==(n||this.said))o.textContent=n||this.said}
 // The map fills the screen. What was clicked opens in a card beside it.
 map(){
  const f=this.filter,held=this.game.dest;this.hints=[['Drag','Move','Stick'],['Scroll','Zoom','LT RT'],['Click','Choose any spot','A']]
  return '<canvas id="atlas" aria-label="World map. Arrow keys move it, Enter chooses the spot in the middle." tabindex="0" data-first></canvas><div class="over pick">'+[['races','Races'],['stunts','Stunts'],['places','Places']].map(([k,n])=>'<button data-do="filter:'+k+'"'+press(f[k])+'>'+n+'</button>').join('')+(held?'<button class="end" data-do="clear">End the route to '+held.name+'</button>':'')+'</div><div id="spot" class="spot" hidden></div>'
 }
 spot(m){
  const g=this.game,go=g.reach(m)?'<div class="pair"><button class="act main" data-do="go">Go there</button><button class="act" data-do="pin">Drive there</button></div>':'<button class="act main" data-do="go">Go there</button><p>No road leads across the water.</p>',far='<p>'+km(g.away(m))+' away</p>'
  if(m.type==='race'){const r=races.find(r=>r.id===m.id);return '<div class="info" style="--c:'+kinds[r.kind].colour+'"><h2>'+r.name+'</h2><p>'+kinds[r.kind].name+' race, '+km(lengthOf(r))+'</p>'+go+'<button class="act" data-do="event:'+r.id+'">See the race</button></div>'}
  if(m.type==='stunt'){const s=g.stuntList.find(s=>s.id===m.id);return '<div class="info" style="--c:'+types[s.type].colour+'"><h2>'+s.name+'</h2><p>'+types[s.type].name+' '+stars(g.stunts.stars(s))+'</p>'+go+'</div>'}
  return '<div class="info"><h2>'+m.name+'</h2>'+far+go+(m.type==='pin'?'':'<button class="act" data-do="read:'+m.type+'='+m.i+'">About this place</button>')+(m.name===g.strip?'<button class="act" data-do="board">Leaderboard</button>':'')+'</div>'
 }
 openAtlas(){
  const g=this.game,c=this.el.querySelector('#atlas'),box=this.el.querySelector('#spot'),old=this.atlas,map=this.atlas=new WorldMap(c,{...g.chart(),filter:this.filter})
  if(old){map.x=old.x;map.z=old.z;map.scale=old.scale}
  // Keep the card next to its spot, on whichever side has room.
  map.onDraw=()=>{
   if(box.hidden)return
   const [x,y]=map.at(map.mark.x,map.mark.z),w=box.offsetWidth,h=box.offsetHeight,left=x+30+w>map.w-20?x-30-w:x+30
   box.style.transform='translate('+round(max(20,min(map.w-w-20,left)))+'px,'+round(max(84,min(map.h-h-70,y-h/2)))+'px)'
  }
  map.onPick=m=>{
   if(m.type==='pin')m.name=g.near(m)
   this.mark=m;box.innerHTML=this.spot(m);box.hidden=false;g.sound.move()
   if(document.body.classList.contains('keys'))box.querySelector('.act').focus({preventScroll:true})
  }
  if(this.mark)map.pick(this.mark);else map.draw()
 }
 // Closes the card and hands the arrow keys back to the map.
 unpick(){if(!this.mark)return false;this.mark=this.atlas.mark=null;const box=this.el.querySelector('#spot');box.hidden=true;box.innerHTML='';this.el.querySelector('#atlas').focus({preventScroll:true});this.atlas.draw();return true}
 driver(){
  const g=this.game,{career}=g,[lo,hi]=g.span()
  this.hints=[]
  return '<div class="driver"><section><p class="kicker">Driver</p><h1 class="small">Level '+career.level+'</h1><div class="meter"><i style="width:'+((career.xp-lo)/(hi-lo)*100).toFixed(1)+'%"></i></div><p>'+(hi-career.xp).toLocaleString('en-GB')+' XP to level '+(career.level+1)+', worth '+credits(g.prize(career.level+1))+'</p><div class="stat">'+[[g.book.wins+' / '+races.length,'Races won'],[g.stunts.total+' / '+g.stuntList.length*3,'Stunt stars'],[(career.metres/1000).toFixed(1)+' km','Driven'],[g.trip.visited.size,'Places found'],[Object.keys(g.trip.records).length,'Time trials finished'],[g.bestChain().toLocaleString('en-GB'),'Best skill chain']].map(([a,b])=>'<div><b>'+a+'</b><span>'+b+'</span></div>').join('')+'</div></section><section class="live">'+this.card('garage')+'<h3>Races won</h3>'+this.series()+'</section></div>'
 }
 // Every option with its choices: [name, value, what it does].
 options(){
  const g=this.game,o=g.options
  return {
   level:{name:'Rival skill',about:'How fast the other drivers are. Faster rivals pay more.',now:o.level,list:levels.map((l,i)=>[l[0],i,'Pays '+round(l[2]*100)+'% of the prize.'])},
   line:{name:'Driving line',about:drivingLine,now:o.line,list:[['Full','full','Shown all the way round.'],['Braking only','braking','Shown only where you need to slow down.'],['Off','off','Never shown.']]},
   manual:{name:'Gearbox',about:'Who changes gear. You can also switch on the road with Q, or Y on a controller.',now:o.manual?'1':'',list:[['Automatic','','The car changes gear by itself.'],['Manual','1','You change gear with E and X, or A and X on a controller.']]},
   beam:{name:'Headlamps',about:'The lamps at the front. L changes them on the road.',now:g.beam(),list:beams.map(b=>[b[1],b[0],{drl:'Only the daytime running lights.',normal:'Dipped beam, for driving with others on the road.',high:'Reaches far ahead on dark roads.'}[b[0]]])},
   byHand:{name:'Indicators',about:'The blinkers of your car. A blinker you set yourself goes off after the bend.',now:o.byHand?'1':'',list:[['Follow the wheel','','They blink when you steer. You can still set one yourself.'],['By hand','1','They blink only when you set them, with [ and ], or left and right on the D-pad.']]},
   blur:{name:'Speed blur',about:'The roadside streaks past at high speed. The car and the distance stay sharp.',now:o.blur===false?'off':'on',list:[['Off','off','Always sharp.'],['On','on','From about 60 km/h, stronger the faster you go.']]},
   wet:{name:'Wet roads',about:'City streets after a shower, with the lights mirrored in them.',now:o.wet?'on':'off',list:[['Off','off','Dry roads by day and by night.'],['At night','on','Wet streets after dark. Needs a little more from the graphics card.']]},
   rumble:{name:'Vibration',about:'Loose ground, drifts and knocks in the grips. Sudden acceleration, the rev limit and hard braking in the triggers.'+(!globalThis.driveApp&&/mac/i.test(navigator.platform||'')?' On a Mac, an Xbox controller on a cable only vibrates in the Mac app.':''),now:String(o.rumble??1),list:[['Full','1','Everything as strong as it comes.'],['Light','0.5','The same at half strength.'],['Off','0','The controller stays still.']]},
   view:{name:'Camera',about:'Where you watch the car from.',now:g.view(),list:[['Chase',1,'Follows behind the car. Drag, or use the right stick, to look around.'],['Orbit',0,'From further away. Drag to turn round the car.'],['Overview',2,'From high above.']]},
   quality:{name:'Graphics',about:'How full the picture is.'+((this.wanted??g.quality())==='auto'?' Auto has chosen '+{max:'Max',rapid:'Smooth',ultra:'Ultra',adaptive:'Balanced',low:'Low'}[g.level()]+' for this computer.':''),now:this.wanted??g.quality(),list:[['Auto','auto','Tries out what this computer can do, then lowers the picture by itself when needed to hold the frame rate below.'],['Max','max','Full resolution and every effect. For strong computers.'],['Smooth','rapid','Every effect on a lighter picture that is sharpened again, for the highest frame rate.'],['Ultra','ultra','Every effect at a high resolution, lowered a little when the frame rate drops.'],['Balanced','adaptive','A shorter view and a resolution that changes by itself. For most laptops.'],['Low','low','No shadows or extra effects. For older computers.']]},
   fps:{name:'Frame rate',about:'How many pictures a second to aim for. 60 is smooth; more is smoother still on a fast screen. This screen shows up to '+g.refresh()+'.',now:o.fps,list:[['Auto','auto',globalThis.driveApp?'A steady rate at Max, and as high as it goes with lighter graphics.':'At least 60 a second.'],['60','60','Steady, and the easiest on the battery.'],['90','90','Needs a screen faster than 60 Hz.'],['120','120','Needs a screen of 120 Hz or more.'],['Highest','max','As fast as the computer and the screen can go.']]},
   people:{name:'People',about:'People on the pavements of the city. Without them there is less to draw.',now:o.people?'on':'off',list:[['Off','off','Empty pavements.'],['On','on','People walk, wait and step aside.']]},
   cars:{name:'Traffic',about:'Other cars on the roads. Races keep their rivals.',now:o.cars?'on':'off',list:[['Off','off','The roads are yours. Parked cars stay.'],['On','on','Cars drive in the city and in the countryside.']]},
   light:{name:'Time of day',about:'Races set their own time.',now:g.light(),list:[['Cycle','auto','Day turns into dusk and night as you drive.'],['Day','day','Always daylight.'],['Dusk','dusk','Always just after sunset.'],['Night','night','Always dark, with the city lit up.']]},
   slim:{name:'Driving display',about:'What is on the screen while you drive. U switches it on the road.',now:o.slim?'1':'',list:[['Full','','Map, rev counter and speed.'],['Minimal','1','Only a small map, the speed and a thin rev bar.']]},
   miles:{name:'Speed',about:'The unit of the speedometer.',now:o.miles?'1':'',list:[['km/h','','Kilometres per hour.'],['mph','1','Miles per hour.']]},
   music:{name:'Music',about:'N switches it on the road.',now:g.music()?'1':'',list:[['Off','','Only the car and the road.'],['On','1','The game plays its own music.']]}
  }
 }
 says(k){
  const v={master:['Overall','All the sound of the game together.'],engine:['Engine','Your car: engine, exhaust and gearbox.'],effects:['Road and effects','Tyres, wind, rain, bumps and the world around you.']}[k]
  if(v)return '<h2>'+v[0]+'</h2><p>'+v[1]+'</p>'
  const o=this.options()[k];if(!o)return ''
  return '<h2>'+o.name+'</h2><p>'+o.about+'</p><ul>'+o.list.map(([n,v,t])=>'<li'+(String(v)===String(o.now)?' class="on"':'')+'><b>'+n+'</b><span>'+t+'</span></li>').join('')+'</ul>'
 }
 settings(){
  const all=this.options(),k=this.section,vol=(n,k,i)=>{const v=this.game.sound.level[k];return '<label class="opt vol" data-opt="'+k+'"><span>'+n+'</span><input type="range" min="0" max="1" step=".05" value="'+v+'" data-do="volume:'+k+'" aria-label="'+n+'"'+(i?'':' data-first')+'><b data-value="'+k+'">'+round(v*100)+'%</b></label>'}
  const row=(n,i)=>{const o=all[n],at=max(0,o.list.findIndex(l=>String(l[1])===String(o.now)));return '<button class="opt" data-opt="'+n+'" data-do="next:'+n+'"'+(i?'':' data-first')+'><span>'+o.name+'</span><i data-way="-1">‹</i><b>'+o.list[at][0]+'<small>'+o.list.map((_,j)=>'<u'+(j===at?' class="on"':'')+'></u>').join('')+'</small></b><i data-way="1">›</i></button>'}
  const rows={drive:['level','line','manual','beam','byHand','rumble','view'],screen:['quality','fps','people','cars','light','blur','wet','slim','miles']}[k]
  const first=rows?rows[0]:'master';if(!(rows||['master','engine','effects','music']).includes(this.opt))this.opt=first
  this.hints=k==='controls'?[['[ ]','Next section','LT RT']]:[['↑ ↓','Move','Stick'],['← →','Change','Stick'],['[ ]','Next section','LT RT']]
  const list=k==='controls'?this.controls():'<div class="opts">'+(rows?rows.map(row).join(''):vol('Overall','master',0)+vol('Engine','engine',1)+vol('Road and effects','effects',2)+row('music',3))+(k==='drive'?'<div class="pick"><button data-do="centre">Reset the camera</button><button data-do="restore">Restore the world</button><button data-do="photo">Save a photo</button></div>':'')+'</div><aside class="says">'+this.says(this.opt)+'</aside>'
  return '<div class="set"><div class="subbar"><div class="sub" role="tablist" aria-label="Settings">'+keycap('[','LT')+sections.map(([q,n])=>'<button role="tab" data-do="section:'+q+'" aria-selected="'+(q===k)+'">'+n+'</button>').join('')+keycap(']','RT')+'</div></div><div class="setting '+k+'">'+list+'</div></div>'
 }
 controls(){
  const pad=this.game.pad(),box=(name,keys)=>'<section><h3>'+name+'</h3><div class="keys">'+keys.map(([a,b,c])=>'<span>'+a+'</span><span>'+b.split(', ').map(k=>'<kbd>'+k+'</kbd>').join(' ')+'</span><span>'+(c?c.split(', ').map(k=>'<kbd>'+label(k)+'</kbd>').join(' '):'')+'</span>').join('')+'</div></section>'
  return box('Driving',[['Accelerate, brake','W S, ↑ ↓','RT, LT'],['Steer','A D, ← →','Left stick'],['Handbrake','Space','RB'],['Launch: hold both, let go of the brake','W S','RT, LT'],['Burnout: hold both','Space W','RB, RT'],['Donuts: full lock, full throttle','W A, W D','RT, Left stick'],['Sport mode','Shift','LB'],['Automatic or manual','Q','Y'],['Shift up, down','E, X','A, X'],['Lights','L','D-pad up'],['Left, right blinker','[, ]','D-pad left, D-pad right'],['Hazard lights','J','Hold D-pad right'],['Horn','H','D-pad down'],['Back to the road','R','Hold D-pad left']])+
   box('On the road',[['Menu','Esc','Menu'],['Map','M','View'],['Garage','G',''],['Settings','T',''],['Quick controls','O','Hold D-pad up'],['Select, start a race','Enter','A'],['Look around','Drag','Right stick'],['Centre the camera','C','R3'],['Small display','U',''],['Music','N','L3'],['Photo, frame rate','P, F','']])+
   box('In the menus',[['Move, change','↑ ↓ ← →','Stick'],['Select','Enter','A'],['Back','Esc','B'],['Next page','Q, E','LB, RB'],['Next section','[, ]','LT, RT'],['Undo paint','Z','X']])+'<p>'+(pad?'Controller connected.':'Connect an Xbox or PlayStation controller and press any button to use it.')+'</p>'
 }
 // The graphics change only once the choice has settled, so stepping past one does not rebuild the picture.
 change(k,way){
  const g=this.game,o=this.options()[k],at=o.list.findIndex(l=>String(l[1])===String(o.now)),v=o.list[(at+way+o.list.length)%o.list.length][1]
  if(k==='quality'){this.wanted=v;clearTimeout(this.soon);this.soon=setTimeout(()=>this.settle(),650)}else g.set(k,v)
  g.sound.move();this.render(true)
 }
 settle(){clearTimeout(this.soon);const v=this.wanted;this.wanted=null;if(v!=null&&v!==this.game.quality())this.game.set('quality',v)}
 result(){
  const r=this.last,e=r.event;this.hints=[['↑ ↓ ← →','Move','Stick'],['Enter','Select','A']]
  return '<div class="result"><div><p>'+e.name+'</p><div class="place">'+nth(r.place)+'</div><div class="pay"><div><b>'+clock(r.time)+'</b><p>'+(r.faster?(r.first?'First finish':'Your best time'):'Your time')+'</p></div><div><b>+'+credits(r.pay)+'</b><p>'+levels[r.level][0]+' rivals</p></div><div><b>+'+r.xp+' XP</b><p>Level '+this.game.career.level+'</p></div></div><div class="pick"><button class="act main" data-do="drive" data-first>Continue</button><button class="act" data-do="start:'+e.id+'">Race again</button><button class="act" data-do="tab:races">All races</button></div></div><table class="table"><tbody>'+r.rows.map((q,i)=>'<tr class="'+(q.you?'you':'')+'" style="--c:'+hex(q.colour??0xff5427)+'"><td>'+(i+1)+'</td><td>'+q.name+'</td><td>'+(q.you?cars[this.game.car].name:cars[q.car].name)+'</td><td>'+clock(q.time)+'</td></tr>').join('')+'</tbody></table></div>'
 }
 // ---- actions ----
 // keyed: chosen with the keyboard or gamepad instead of the mouse.
 act(f,a,keyed,way=1){
  const g=this.game,s=g.sound;this.peeked=null
  if(f==='back')return this.back()
  if(f==='next')return this.change(a,way)
  if(f==='section'){this.section=a;s.move();this.render(true);if(keyed)this.focus('[data-do="section:'+a+'"]');return}
  // A race is only left on the second press.
  if(f==='quit'&&this.sure!==f){this.sure=f;s.back();this.render(true);return}
  if(f==='tab'){this.part=null;this.past=[];if(a==='map')this.mark=null;s.move();if(a===this.tab)return;return this.show(a)}
  if(f==='kind'){this.kind=a;s.move();this.render(true);this.el.querySelector('.cards').scrollTop=0;return}
  if(f==='race'){this.race=a;s.move();this.render(true);if(keyed)this.focus('.info .main');return}
  if(f==='stunt'){this.stunt=a;s.move();this.render(true);if(keyed)this.focus('.info .main');return}
  if(f==='event'){s.accept();this.kind=races.find(r=>r.id===a).kind;this.race=a;return this.show('races')}
  if(f==='level'){g.set('level',+a);s.move();this.render(true);return}
  if(f==='bay'){if(this.bay==='paint')g.portray();this.bay=a;this.part=null;this.past=[];s.move();this.aim();this.render(true);if(keyed)this.focus('[data-do="bay:'+a+'"]');return}
  if(f==='group'){this.group[this.bay]=a;s.move();this.aim();this.render(true);return}
  if(f==='part'){const old=this.part;this.part=a||null;s.move();this.aim();this.render();this.focus(a?null:'[data-do="part:'+old+'"]');return}
  if(f==='fit'){const l=+a,cost=g.garage.price(g.car,this.part,l),ok=g.fit(this.part,l);if(!ok)s.back();else if(cost)s.buy();else s.accept();this.render(true);return}
  if(f==='rev'){s.listen(g.car);return}
  // Enter chooses a car. Enter again takes it out on the road, from where the last one stood.
  if(f==='car'){
   if(this.fetching)return
   if(a===g.car){if(keyed){s.accept();g.drive()}return}
   const cost=g.garage.cost(a);if(cost&&!g.garage.buy(a))return s.back()
   if(cost)s.buy();else s.accept()
   this.fetching=a;this.render(true);g.choose(a).then(()=>s.listen(a)).finally(()=>{this.fetching=null;if(this.open&&this.tab==='garage')this.render(true)});return
  }
  if(f==='untune'){g.untune(a?sliders.filter(q=>q.group===a).map(q=>q.id):null);s.accept();this.render(true);return}
  if(f==='look'||f==='factory'){this.past.push({...g.garage.look[g.car]});if(this.past.length>60)this.past.splice(1,1);if(f==='look')g.look(...a.split('='));else g.wear({});s.move();this.render(true);return}
  if(f==='undo'||f==='cancel'){if(!this.past.length)return s.back();g.wear(f==='undo'?this.past.pop():this.past[0]);if(f==='cancel')this.past=[];s.back();this.render(true);if(!this.el.contains(document.activeElement))this.focus();return}
  if(f==='locked')return s.back()
  if(f==='filter'){this.filter[a]=!this.filter[a];s.move();this.render(true);return}
  if(f==='set'){const [k,v]=a.split('=');g.set(k,v);s.move();this.render(true);return}
  if(f==='board'){s.accept();return g.board()}
  if(f==='go'){s.accept();return g.go(this.mark)}
  if(f==='pin'){s.accept();return g.pin(this.mark)}
  s.accept();g[f]?.(a)
 }
 slide(f,k,v,el){
  const g=this.game,out=this.el.querySelector('[data-value="'+k+'"]')
  if(f==='volume'){g.sound.level[k]=v;g.sound.save();if(out)out.textContent=round(v*100)+'%';return}
  if(f==='mix'){const [key,p]=k.split('.');return this.mix(key,{[p]:v})}
  g.tune(k,v);if(out)out.textContent=sliders.find(s=>s.id===k).unit(v,fitted(g.car,g.garage.setup[g.car]))
  clearTimeout(this.later);this.later=setTimeout(()=>{const s=this.el.querySelector('.sheet');if(s)s.innerHTML=this.setup();for(const o of this.el.querySelectorAll('[data-moves]'))o.innerHTML=this.does(o.dataset.moves);for(const b of this.el.querySelectorAll('[data-do^="untune"]'))b.disabled=false},60)
 }
 // Turns the camera to what is being worked on.
 aim(){const b=this.bay;this.game.shot(this.part?closer[this.part]:b==='paint'?paints.find(p=>p[0]===this.group.paint)[2]:b==='cars'?'all':views[this.group[b]])}
 // Moves to the nearest control in that direction.
 step(dir){
  document.body.classList.add('keys')
  const now=document.activeElement,all=[...this.el.querySelectorAll('.page [data-do]:not(:disabled)')].filter(o=>o.getClientRects().length)
  if(!this.el.contains(now)||now===this.el||!all.includes(now)){if(now?.id==='atlas'&&this.atlas){this.atlas.pan(dir==='left'?-1:dir==='right'?1:0,dir==='up'?-1:dir==='down'?1:0);return}return this.focus()}
  if(now.matches('.opt')&&(dir==='left'||dir==='right'))return this.change(now.dataset.opt,dir==='left'?-1:1)
  if(now.type==='range'&&(dir==='left'||dir==='right')){now.value=+now.value+(dir==='left'?-1:1)*+now.step;now.dispatchEvent(new Event('input',{bubbles:true}));if(now.dataset.do.startsWith('mix:'))now.dispatchEvent(new Event('change',{bubbles:true}));return}
  const a=now.getBoundingClientRect(),ax=(a.left+a.right)/2,ay=(a.top+a.bottom)/2;let best=null,score=Infinity
  for(const o of all){
   // Left and right stay in the row of buttons at the top, or out of it.
   if(o===now||(dir==='left'||dir==='right')&&!o.closest('.subbar')!==!now.closest('.subbar'))continue;const b=o.getBoundingClientRect(),dx=dir==='left'?a.left-b.right:dir==='right'?b.left-a.right:0,dy=dir==='up'?a.top-b.bottom:dir==='down'?b.top-a.bottom:0,main=dx||dy
   const over=dir==='left'||dir==='right'?dx:dy;if(over<-3)continue
   const side=dir==='left'||dir==='right'?max(0,b.top-a.bottom,a.top-b.bottom)*3+abs((b.top+b.bottom)/2-ay)*.3:max(0,b.left-a.right,a.left-b.right)*3+abs((b.left+b.right)/2-ax)*.3
   const d=max(0,over)+side;if(d<score){score=d;best=o}
  }
  if(best){best.focus({preventScroll:true});this.focused(best);best.scrollIntoView(best.matches('.car')?{block:'nearest',inline:'center',behavior:'smooth'}:{block:'nearest'});this.game.sound.move()}
 }
 turn(n){if(this.tab==='result')return;const {tabs}=this,i=tabs.findIndex(t=>t[0]===this.tab);this.act('tab',tabs[(i+n+tabs.length)%tabs.length][0])}
 // The rooms of the garage, and the pages of the festival.
 side(n){
  const go=(list,now,f,then)=>{const i=list.indexOf(now);this.act(f,list[(i+n+list.length)%list.length]);this.focus(then)}
  if(this.tab==='settings')return go(sections.map(q=>q[0]),this.section,'section')
  if(this.tab==='races')return go([...Object.keys(kinds),...Object.keys(types),'trial'],this.kind,'kind','.cards button')
  if(this.tab!=='garage')return
  const i=bays.findIndex(b=>b[0]===this.bay);this.act('bay',bays[(i+n+bays.length)%bays.length][0]);this.focus()}
 undo(){if(this.tab==='garage'&&this.bay==='paint')this.act('undo')}
 back(){
  if(this.tab==='garage'&&this.part)return this.act('part','')
  if(this.tab==='map'&&this.unpick())return this.game.sound.back()
  this.game.sound.back();const at=this.tab
  if(at!=='home'&&at!=='result'&&this.from==='home'){this.show('home');return this.focus('.page [data-do="tab:'+at+'"]')}
  if(at==='result'||!this.first)return this.game.drive()
 }
}
