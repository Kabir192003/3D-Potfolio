// Menus: home, races, garage, map, driver and settings, and the screens before
// and after a race. Works with mouse, keyboard and gamepad.
import {label} from './pad.js'
import {cars,groups,garage as choices} from './cars.js'
import {partsOf,sliders,simulate,rating,classOf,classes,bars,fitted,empty} from './tuning.js'
import {races,kinds,track,lengthOf} from './series.js'
import {types} from './stunts.js'
import {levels} from './race.js'
import {clock} from './lap.js'
import {credits,stars,nth,symbol} from './hud.js'
import {WorldMap} from './worldmap.js'
import {palette,rims,tints,worn} from './showroom.js'
import {coats} from './materials.js'
import {icons} from './signs.js'
const {round,min,max,abs,hypot,floor}=Math,hex=c=>'#'+c.toString(16).padStart(6,'0')
const tabs=[['home','Home'],['races','Festival'],['garage','Garage'],['map','Map'],['driver','Driver'],['settings','Settings']]
const tone={D:'#3f7fc4',C:'#2a9d5c',B:'#d08a12',A:'#d5482b',S:'#8d3fd1',X:'#d61f6e'}
export const badge=pi=>'<span class="badge" style="--c:'+tone[classOf(pi)]+'"><b>'+classOf(pi)+'</b><span>'+pi+'</span></span>'
const known=new Map()
// Figures for a set-up, kept because working them out takes a few milliseconds.
export function figures(spec){const k=JSON.stringify(spec);if(!known.has(k)){const r=simulate(spec);r.pi=rating(r);known.set(k,r);if(known.size>400)known.delete(known.keys().next().value)}return known.get(k)}
export function outline(id,cls='outline'){
 const p=track(id).line,x=p.map(a=>a.x),z=p.map(a=>a.z),x0=min(...x),x1=max(...x),z0=min(...z),z1=max(...z),k=min(116/(x1-x0||1),66/(z1-z0||1)),step=max(1,floor(p.length/110)),at=a=>((a.x-(x0+x1)/2)*k+60).toFixed(1)+' '+((a.z-(z0+z1)/2)*k+35).toFixed(1)
 const pts=p.filter((_,i)=>i%step===0);if(!track(id).closed)pts.push(p.at(-1))
 return '<svg class="'+cls+'" viewBox="-3 -3 126 76" aria-hidden="true"><path d="M'+pts.map(at).join('L')+(track(id).closed?'Z':'')+'"/><circle cx="'+at(p[0]).split(' ')[0]+'" cy="'+at(p[0]).split(' ')[1]+'" r="3.4" fill="currentColor" stroke="none"/></svg>'
}
const km=m=>m>=950?(m/1000).toFixed(1)+' km':round(m)+' m'
const fact=(a,b)=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>'
const press=(on)=>' aria-pressed="'+!!on+'"'
const icon={home:'M3 11l9-8 9 8M5 10v10h14V10',map:'M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3zM8 2v17m8 3V5',garage:'M3 21V9l9-5 9 5v12M7 21v-8h10v8M7 17h10'}
// A key, with the gamepad's button for the same thing shown instead while one is in use.
const keycap=(k,p)=>'<kbd class="key">'+k+'</kbd>'+(p?'<kbd class="btn">'+label(p)+'</kbd>':'')
export class Menu{
 constructor(el,game){
  this.el=el;this.game=game;this.tab='home';this.kind='road';this.race='rowan';this.bay='cars';this.part=null;this.filter={races:true,stunts:true,places:true};this.first=true
  el.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(!b||b.disabled||b.type==='range')return;const [f,...a]=b.dataset.do.split(':');this.act(f,a.join(':'),!e.detail)})
  el.addEventListener('input',e=>{const b=e.target;if(b.type!=='range')return;b.style.setProperty('--at',(b.value-b.min)/(b.max-b.min)*100+'%');const [f,a]=b.dataset.do.split(':');this.slide(f,a,+b.value,b)})
  const hint=e=>{const b=e.target.closest?.('[data-peek]');if(b)this.peek(b.dataset.peek)};el.addEventListener('focusin',hint);el.addEventListener('pointerover',hint)
  el.addEventListener('pointerdown',()=>document.body.classList.remove('keys'))
 }
 get open(){return !this.el.hidden}
 // A race can be paused, not left halfway for the garage.
 get tabs(){return this.game.race.active?tabs.filter(t=>t[0]==='home'||t[0]==='settings'):tabs}
 show(tab=this.tab,opt={}){
  const was=this.open?this.tab:null;this.tab=tab;if(!was)this.game.unquick?.();Object.assign(this,opt);this.el.hidden=false;document.body.classList.add('quiet')
  this.game.scene(tab);this.render();if(was!==tab)this.focus()
 }
 hide(){if(!this.open)return;this.el.hidden=true;document.body.classList.remove('quiet');this.first=false;this.atlas=null;this.game.scene(null)}
 focus(sel){const b=(sel&&this.el.querySelector(sel))||this.el.querySelector('[data-first]')||this.el.querySelector('.page [data-do]:not(:disabled)');b?.focus({preventScroll:true})}
 render(keep){
  const g=this.game,{career,garage}=g,own=keep&&document.activeElement?.dataset?.do,scroll=keep?[...this.el.querySelectorAll('.page,.shelf,.cards,.side')].map(o=>o.scrollTop):null
  this.el.className='menu '+({home:'view',garage:'garage',map:'chart'}[this.tab]||'')
  const result=this.tab==='result'
  this.el.innerHTML='<header><div class="brand">Coastal <i>Drive</i></div>'+(result?'':'<nav aria-label="Menu">'+keycap('Q','LB')+this.tabs.map(([k,n])=>'<button class="tab" data-do="tab:'+k+'"'+(k===this.tab?' aria-current="page"':'')+' tabindex="-1">'+n+'</button>').join('')+keycap('E','RB')+'</nav>')+'<div class="money"><span class="chip">Level '+career.level+'</span><span class="chip"><em>'+credits(garage.credits)+'</em></span></div></header><div class="page">'+this[this.tab]()+'</div><footer>'+(this.hints||[['↑↓←→','Move','Stick'],['Enter','Select','A'],['Esc',this.first?'':'Back to the road','B']]).filter(h=>h[1]).map(([k,t,p])=>'<span>'+keycap(k,p)+t+'</span>').join('')+'</footer>'
  for(const r of this.el.querySelectorAll('input[type=range]'))r.style.setProperty('--at',(r.value-r.min)/(r.max-r.min)*100+'%')
  if(keep){[...this.el.querySelectorAll('.page,.shelf,.cards,.side')].forEach((o,i)=>{if(scroll[i])o.scrollTop=scroll[i]});if(own)this.el.querySelector('[data-do="'+own+'"]')?.focus({preventScroll:true})}
  if(this.tab==='map')this.openAtlas()
 }
 // ---- pages ----
 home(){
  if(this.game.race.active){const r=this.game.race;return '<div class="home"><h1 style="font-size:clamp(3rem,6.4vw,6.2rem)">'+r.event.name+'</h1><div class="tiles" style="grid-template-columns:1.2fr 1fr 1fr 1.4fr"><button class="tile go" data-do="drive" data-first><h2>Continue</h2><p>'+(r.running?'Place '+r.place+' of '+r.count:'On the grid')+'</p></button><button class="tile" data-do="again"><h2>Restart</h2><p>Back to the grid</p></button><button class="tile" data-do="quit"><h2>Leave the race</h2><p>Nothing is saved</p></button></div></div>'}
  const g=this.game,next=races.find(r=>g.book.best[r.id]?.place!==1)||races[0],spec=g.garage.spec(g.car),f=figures(spec),won=g.book.wins
  return '<div class="home"><h1>Coastal<br><i>Drive</i></h1><div class="tiles"><button class="tile go" data-do="drive" data-first><h2>'+(this.first?'Drive':'Continue')+'</h2><p>'+(this.first?'Out on the road in Hoshimi City':'Back to '+g.where())+'</p></button>'+
   '<button class="tile" data-do="event:'+next.id+'">'+outline(next.id)+'<h2>Next race</h2><p>'+next.name+'</p></button>'+
   '<button class="tile" data-do="tab:garage">'+symbol(icon.garage,'sym')+'<h2>Garage</h2><p>'+cars[g.car].name+' '+badge(f.pi)+'</p></button>'+
   '<button class="tile" data-do="tab:races">'+symbol(kinds.tour.icon,'sym')+'<h2>Festival</h2><p>'+won+' of '+races.length+' won, '+g.stunts.total+' of '+g.stuntList.length*3+' stars</p></button>'+
   '<button class="tile" data-do="tab:map">'+symbol(icon.map,'sym')+'<h2>Map</h2><p>'+g.trip.visited.size+' places found</p></button></div></div>'
 }
 races(){
  const g=this.game,k=this.kind,list=[...Object.entries(kinds).map(([id,v])=>[id,v.name,v.icon,v.colour,races.filter(r=>r.kind===id).filter(r=>g.book.best[r.id]?.place===1).length+'/'+races.filter(r=>r.kind===id).length]),...Object.entries(types).map(([id,v])=>[id,v.name+'s',icons[id],v.colour,g.stuntList.filter(s=>s.type===id).reduce((a,s)=>a+g.stunts.stars(s),0)+'/'+g.stuntList.filter(s=>s.type===id).length*3]),['trial','Time trials','M12 7v6l4 2M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM9 2h6','#9fb3bf',Object.keys(g.trip.records).length+'']]
  let cards='',info=''
  if(kinds[k]){
   const set=races.filter(r=>r.kind===k),e=set.find(r=>r.id===this.race)||set[0];this.race=e.id
   cards=set.map(r=>{const b=g.book.best[r.id];return '<button class="card" style="--c:'+kinds[k].colour+'" data-do="race:'+r.id+'"'+press(r===e)+'>'+outline(r.id)+(b?'<span class="won">'+nth(b.place)+'</span>':'')+'<h3>'+r.name+'</h3><p>'+r.place+', '+km(lengthOf(r))+'</p></button>'}).join('')
   const b=g.book.best[e.id],f=figures(g.garage.spec(g.car))
   info='<div class="info" style="--c:'+kinds[k].colour+'">'+outline(e.id)+'<h2>'+e.name+'</h2><p>'+kinds[k].about+'. '+(e.field??7)+' rivals in cars matched to yours.</p><dl class="facts">'+fact('Distance',km(lengthOf(e)))+fact('Laps',e.laps)+fact('Best place',b?nth(b.place):'Not raced')+fact('Best time',b?clock(b.time):'Not raced')+fact('For the win',credits(e.pay*levels[g.options.level][2]))+fact('Your car',badge(f.pi))+'</dl><div class="pick" role="group" aria-label="Rival skill">'+levels.map((l,i)=>'<button data-do="level:'+i+'"'+press(i===g.options.level)+'>'+l[0]+'</button>').join('')+'</div><button class="act main" data-do="start:'+e.id+'" data-first>Race</button><button class="act" data-do="route:'+e.id+'">Set a route to the start</button></div>'
  }else if(types[k]){
   const set=g.stuntList.filter(s=>s.type===k),e=set.find(s=>s.id===this.stunt)||set[0];this.stunt=e.id;const v=g.stunts.best[e.id],u=k==='drift'?'':' km/h'
   cards=set.map(s=>'<button class="card" style="--c:'+types[k].colour+';min-height:104px" data-do="stunt:'+s.id+'"'+press(s===e)+'>'+stars(g.stunts.stars(s))+'<h3>'+s.name+'</h3><p>'+(g.stunts.best[s.id]?'Best '+g.stunts.best[s.id].toLocaleString('en-GB')+u:'Not tried yet')+'</p></button>').join('')
   info='<div class="info" style="--c:'+types[k].colour+'"><h2>'+e.name+'</h2><p>'+({trap:'Cross the line between the posts as fast as you can.',zone:'Keep your average speed high from the first posts to the last.',drift:'Slide from the first posts to the last. Bigger angles at higher speed score more.'})[k]+'</p><dl class="facts">'+e.goals.map((q,i)=>fact(stars(i+1),q.toLocaleString('en-GB')+u)).join('')+fact('Your best',v?v.toLocaleString('en-GB')+u:'None yet')+'</dl><button class="act main" data-do="travel:'+e.id+'" data-first>Go there</button><button class="act" data-do="routeStunt:'+e.id+'">Set a route</button></div>'
  }else{cards=g.trials();info='<div class="info"><h2>Time trials</h2><p>You against the clock, with no rivals on the road. Drive through the gates in order. Your best time is saved.</p></div>'}
  return '<div class="split"><div class="kinds">'+list.map(([id,n,p,c,s])=>'<button data-do="kind:'+id+'" style="--c:'+c+'"'+press(id===k)+'>'+symbol(p)+'<span>'+n+'</span><small>'+s+'</small></button>').join('')+'</div><div class="cards">'+cards+'</div>'+info+'</div>'
 }
 garage(){
  const g=this.game,{garage}=g,id=g.car,c=cars[id],spec=garage.spec(id),b=this.bay;let shelf=''
  if(b==='cars'){
   // Sorted by class, slowest first. The chips show one class at a time.
   const all=choices.map(k=>({k,v:cars[k],f:figures(garage.spec(k))})),have=Object.keys(groups).filter(q=>all.some(o=>o.v.group===q));if(!have.includes(this.group))this.group=null
   if(have.length>1)shelf='<div class="pick">'+[['','All'],...have.map(q=>[q,groups[q]])].map(([q,n])=>'<button data-do="group:'+q+'"'+press((this.group||'')===q)+'>'+n+'</button>').join('')+'</div>'
   for(const q of have)if(!this.group||this.group===q)shelf+=(this.group?'':'<div class="group">'+groups[q]+'</div>')+all.filter(o=>o.v.group===q).sort((x,y)=>x.f.pi-y.f.pi).map(({k,v,f})=>'<button class="line" data-do="car:'+k+'"'+press(k===id)+(k===id?' data-first':'')+'><h3>'+v.name+'</h3>'+badge(f.pi)+'<p>'+v.kind+', '+round(f.power)+' hp'+'</p></button>').join('')
  }
  if(b==='upgrades'){
   const now=garage.setup[id].parts,parts=partsOf(cars[id])
   if(this.part){
    const p=parts[this.part],on=now[this.part]|0,base=figures(spec).pi
    shelf='<button class="line" data-do="part:"><h3>← '+p.name+'</h3><p>'+p.about+'</p></button>'+[['Factory',0],...p.levels].map(([n],i)=>{const cost=garage.price(id,this.part,i),pi=figures(garage.preview(id,this.part,i)).pi,d=pi-base;return '<button class="line" data-peek="'+this.part+'.'+i+'" data-do="fit:'+i+'"'+press(i===on)+(i===on?' data-first':'')+'><h3>'+n+'</h3><span class="cost">'+(i===on?'Fitted':cost?credits(cost):'Owned')+'</span><p>'+(i===on?'On the car now':'<span class="'+(d>0?'up':d<0?'down':'')+'">'+(d>0?'+':'')+d+' performance</span>'+(cost>garage.credits?', not enough credits':''))+'</p></button>'}).join('')
   }else{let last='';for(const [k,p] of Object.entries(parts)){if(p.group!==last){last=p.group;shelf+='<div class="group">'+last+'</div>'}const l=now[k]|0;shelf+='<button class="line" data-do="part:'+k+'"><h3>'+p.name+'</h3><span class="cost">'+(l?p.levels[l-1][0]:'Factory')+'</span></button>'}}
  }
  if(b==='tuning'){
   const base=fitted(id,garage.setup[id]),t=garage.setup[id].tune;let last=''
   for(const s of sliders){if(s.when&&!s.when(base))continue;if(s.group!==last){last=s.group;shelf+='<div class="group">'+last+'</div>'}const v=t[s.id]||0;shelf+='<label class="slider"><span>'+s.name+'</span><b data-value="'+s.id+'">'+s.unit(v,base)+'</b><input type="range" min="-1" max="1" step=".05" value="'+v+'" data-do="tune:'+s.id+'" aria-label="'+s.name+'">'+(s.low?'<small>'+s.low+'</small><small>'+s.high+'</small>':'')+(s.hint?'<p>'+s.hint+'</p>':'')+'</label>'}
   shelf+='<button class="act" data-do="untune">Back to factory settings</button>'
  }
  if(b==='paint'){
   const l=garage.look[id],row=(key,list,cur)=>'<div class="pick">'+list.map(([n,v])=>'<button data-do="look:'+key+'='+v+'"'+press(v===cur)+'>'+n+'</button>').join('')+'</div>',sw=(key,list,cur)=>'<div class="swatches">'+list.map(([n,v])=>'<button style="--c:'+hex(v)+'" title="'+n+'" aria-label="'+n+'" data-do="look:'+key+'='+v+'"'+press(v===cur)+'></button>').join('')+'</div>',b0=c.body||{},w=worn(id,l,c.paint)
   shelf='<div class="group">Colour</div>'+sw('paint',palette,l.paint??c.paint??0xe43415)+'<div class="group">Finish</div>'+row('finish',Object.entries(coats).map(([k,v])=>[v.name,k]),l.finish||'gloss')+
    (g.skin.roof?'<div class="group">Roof</div>'+row('roof',[['Same as body','body']],w.roof)+sw('roof',palette,w.roof):'')+'<div class="group">Wheels</div>'+sw('rim',rims,l.rim??b0.rim??0x939698)+(g.skin.caliper?'<div class="group">Brake calipers</div>'+sw('caliper',palette,l.caliper??b0.caliper??0xb01218):'')+(g.skin.glass?.transparent?'<div class="group">Window tint</div>'+row('tint',tints,l.tint??.5):'')+'<div class="group">Earned colours</div>'+g.finishes()+'<button class="act" data-do="look:reset=1">Factory look</button>'
  }
  this.hints=[['↑↓','Move','Stick'],['Enter',b==='cars'?'Choose, then drive':'Select','A'],['Drag','Turn the car','Right stick'],['Esc',b==='upgrades'&&this.part?'Back':'Close','B']]
  return '<div class="work"><div class="shelf"><div class="sub" role="tablist">'+[['cars','Cars'],['upgrades','Upgrades'],['tuning','Tuning'],['paint','Paint']].map(([k,n])=>'<button data-do="bay:'+k+'"'+press(k===b)+'>'+n+'</button>').join('')+'</div>'+shelf+'</div><div></div><div class="sheet">'+this.sheet(spec)+'</div></div>'
 }
 sheet(spec,next){
  const g=this.game,c=cars[g.car],a=figures(spec),b=next?figures(next):a,one=bars(a),two=bars(b)
  const change=(x,y,unit,digits=0,less=false)=>{const d=y-x,p=y.toFixed(digits).replace(/\B(?=(\d{3})+(?!\d))/g,',');return p+unit+(abs(d)>=.5*10**-digits?' <span class="'+((d>0)!==less?'up':'down')+'" style="color:'+((d>0)!==less?'var(--mint)':'#ff8d70')+'">'+(d>0?'▲':'▼')+'</span>':'')}
  return '<div><h2>'+c.name+'</h2><p>'+badge(b.pi)+'</p></div><div class="bars">'+two.map(([n,v],i)=>{const u=one[i][1],lo=min(u,v)*10,hi=max(u,v)*10;return '<div><span>'+n+'</span><b>'+v.toFixed(1)+'</b><i style="--a:'+lo.toFixed(1)+'%;--b:'+hi.toFixed(1)+'%;--d:'+(v>=u?'var(--mint)':'var(--hot)')+'"></i></div>'}).join('')+'</div><dl class="facts">'+fact('Power',change(a.power,b.power,' hp'))+fact('Torque',change(a.torque,b.torque,' Nm'))+fact('Weight',change(spec.mass,(next||spec).mass,' kg',0,true))+fact('Top speed',change(a.top,b.top,' km/h'))+fact('0 to 100',change(a.zero,b.zero,' s',1,true))+fact('100 to 0',change(a.stop,b.stop,' m',1,true))+fact('Cornering',change(a.lateral,b.lateral,' g',2))+fact('Drive',(next||spec).split===1?'Front':(next||spec).split===0?'Rear':'All wheels')+'</dl><button class="act main" data-do="drive">Drive</button><button class="act" data-do="rev">Rev the engine</button>'+(c.credit&&g.bodied.has(g.car)?'<p class="credit">3D model: '+c.credit+'</p>':'')
 }
 peek(key){if(this.tab!=='garage'||!this.part||key===this.peeked)return;this.peeked=key;const [p,l]=key.split('.'),g=this.game,s=this.el.querySelector('.sheet');if(s)s.innerHTML=this.sheet(g.garage.spec(g.car),g.garage.preview(g.car,p,+l))}
 // The map fills the screen. What was clicked opens in a card beside it.
 map(){
  const f=this.filter,held=this.game.dest;this.hints=[['Drag','Move','Stick'],['Scroll','Zoom','LT RT'],['Click','Choose any spot','A'],['Esc','Close','B']]
  return '<canvas id="atlas" aria-label="World map. Arrow keys move it, Enter chooses the spot in the middle." tabindex="0" data-first></canvas><div class="over pick">'+[['races','Races'],['stunts','Stunts'],['places','Places']].map(([k,n])=>'<button data-do="filter:'+k+'"'+press(f[k])+'>'+n+'</button>').join('')+(held?'<button class="end" data-do="clear">End the route to '+held.name+'</button>':'')+'</div><div id="spot" class="spot" hidden></div>'
 }
 spot(m){
  const g=this.game,go='<div class="pair"><button class="act main" data-do="go">Go there</button><button class="act" data-do="pin">Drive there</button></div>',far='<p>'+km(g.away(m))+' away</p>'
  if(m.type==='race'){const r=races.find(r=>r.id===m.id);return '<div class="info" style="--c:'+kinds[r.kind].colour+'"><h2>'+r.name+'</h2><p>'+kinds[r.kind].name+' race, '+km(lengthOf(r))+'</p>'+go+'<button class="act" data-do="event:'+r.id+'">See the race</button></div>'}
  if(m.type==='stunt'){const s=g.stuntList.find(s=>s.id===m.id);return '<div class="info" style="--c:'+types[s.type].colour+'"><h2>'+s.name+'</h2><p>'+types[s.type].name+' '+stars(g.stunts.stars(s))+'</p>'+go+'</div>'}
  return '<div class="info"><h2>'+m.name+'</h2>'+far+go+(m.type==='pin'?'':'<button class="act" data-do="read:'+m.type+'='+m.i+'">About this place</button>')+'</div>'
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
  return '<h2 style="font-size:2.6rem;margin-bottom:12px">Level '+career.level+'</h2><div class="meter" style="max-width:640px"><i style="width:'+((career.xp-lo)/(hi-lo)*100).toFixed(1)+'%"></i></div><p style="margin:9px 0 24px">'+(hi-career.xp).toLocaleString('en-GB')+' XP to level '+(career.level+1)+', worth '+credits(g.prize(career.level+1))+'</p><div class="stat">'+[[g.book.wins+' / '+races.length,'Races won'],[g.stunts.total+' / '+g.stuntList.length*3,'Stunt stars'],[(career.metres/1000).toFixed(1)+' km','Driven'],[g.trip.visited.size,'Places found'],[Object.keys(g.trip.records).length,'Time trials finished'],[g.bestChain().toLocaleString('en-GB'),'Best skill chain']].map(([a,b])=>'<div><b>'+a+'</b><span>'+b+'</span></div>').join('')+'</div>'
 }
 settings(){
  const o=this.game.options,row=(name,key,list,cur)=>'<h3>'+name+'</h3><div class="pick">'+list.map(([n,v])=>'<button data-do="set:'+key+'='+v+'"'+press(String(v)===String(cur))+'>'+n+'</button>').join('')+'</div>',vol=(n,k)=>'<label class="slider"><span>'+n+'</span><b data-value="'+k+'">'+round(this.game.sound.level[k]*100)+'%</b><input type="range" min="0" max="1" step=".05" value="'+this.game.sound.level[k]+'" data-do="volume:'+k+'" aria-label="'+n+'"></label>'
  const pad=this.game.pad(),keys=[['Accelerate, brake','W S or ↑ ↓','RT, LT'],['Steer','A D or ← →','Left stick'],['Handbrake','Space','B'],['Rewind (hold)','T','Y'],['Sport mode','Shift','RB'],['Select, start a race','Enter','A'],['Jump','J','X'],['Reset the car','R',''],['Menu','Esc','Menu'],['Map','M','View'],['Garage','G',''],['Quick controls','Q','D-pad up'],['Roof lights','L',''],['Horn, music','H, N','LB, L3'],['Look around, centre','Drag, C','Right stick'],['Photo, frame rate','P, F','']]
  return '<div class="sets"><section>'+row('Rival skill','level',levels.map((l,i)=>[l[0],i]),o.level)+row('Driving line','line',[['Full','full'],['Braking only','braking'],['Off','off']],o.line)+row('Speed','miles',[['km/h',''],['mph','1']],o.miles?'1':'')+row('Camera','view',[['Chase',1],['Orbit',0],['Overview',2]],this.game.view())+'</section><section>'+row('Graphics','quality',[['Ultra','ultra'],['Adaptive','adaptive'],['Low','low']],this.game.quality())+row('Time of day','light',[['Cycle','auto'],['Day','day'],['Dusk','dusk'],['Night','night']],this.game.light())+'<h3>Sound</h3>'+vol('Overall','master')+vol('Engine','engine')+vol('Road and effects','effects')+'</section><section><h3>Controls</h3><div class="keys">'+keys.map(([a,b,c])=>'<span>'+a+'</span><span>'+[b,pad&&label(c)].filter(Boolean).map(k=>'<kbd>'+k+'</kbd>').join(' ')+'</span>').join('')+'</div><p>'+(pad?'Controller connected.':'Connect an Xbox or PlayStation controller and press any button to use it.')+'</p><div class="pick"><button data-do="photo">Save a photo</button><button data-do="restore">Restore the world</button><button data-do="centre">Reset the camera</button></div></section></div>'
 }
 result(){
  const r=this.last,e=r.event;this.hints=[['Enter','Continue','A']]
  return '<div class="result"><div><p>'+e.name+'</p><div class="place">'+nth(r.place)+'</div><div class="pay"><div><b>'+clock(r.time)+'</b><p>'+(r.faster?(r.first?'First finish':'Your best time'):'Your time')+'</p></div><div><b>+'+credits(r.pay)+'</b><p>'+levels[r.level][0]+' rivals</p></div><div><b>+'+r.xp+' XP</b><p>Level '+this.game.career.level+'</p></div></div><div class="pick"><button class="act main" data-do="drive" data-first>Continue</button><button class="act" data-do="start:'+e.id+'">Race again</button><button class="act" data-do="tab:races">All races</button></div></div><table class="table"><tbody>'+r.rows.map((q,i)=>'<tr class="'+(q.you?'you':'')+'" style="--c:'+hex(q.colour??0xff5427)+'"><td>'+(i+1)+'</td><td>'+q.name+'</td><td>'+(q.you?cars[this.game.car].name:cars[q.car].name)+'</td><td>'+clock(q.time)+'</td></tr>').join('')+'</tbody></table></div>'
 }
 // ---- actions ----
 // keyed: chosen with the keyboard or gamepad instead of the mouse.
 act(f,a,keyed){
  const g=this.game,s=g.sound;this.hints=null;this.peeked=null
  if(f==='tab'){this.part=null;if(a==='map')this.mark=null;s.move();return this.show(a)}
  if(f==='kind'){this.kind=a;s.move();this.render(true);return}
  if(f==='race'){this.race=a;s.move();this.render(true);return}
  if(f==='stunt'){this.stunt=a;s.move();this.render(true);return}
  if(f==='event'){s.accept();this.kind=races.find(r=>r.id===a).kind;this.race=a;this.tab='';return this.show('races')}
  if(f==='level'){g.set('level',+a);s.move();this.render(true);return}
  if(f==='bay'){this.bay=a;this.part=null;s.move();g.shot(a==='paint'||a==='cars'?'all':a==='tuning'?'low':'side');this.render(true);return}
  if(f==='part'){this.part=a||null;s.move();g.shot(a?{engine:'nose',intake:'rear',boost:'nose',tyres:'wheel',brakes:'wheel',suspension:'wheel',bars:'low',weight:'side',gearbox:'low',differential:'rear',drive:'low',aero:'rear'}[a]:'side');this.render();this.focus(a?'[data-first]':null);return}
  if(f==='fit'){const l=+a,cost=g.garage.price(g.car,this.part,l),ok=g.fit(this.part,l);if(!ok)s.back();else if(cost)s.buy();else s.accept();this.render(true);return}
  if(f==='group'){this.group=a||null;s.move();this.render(true);return}
  if(f==='rev'){s.listen(g.car);return}
  // Enter chooses a car. Enter again takes it out on the road, from where the last one stood.
  if(f==='car'){if(a!==g.car){s.accept();s.listen(a);g.choose(a).then(()=>this.open&&this.tab==='garage'&&this.render(true))}else if(keyed){s.accept();g.drive()}return}
  if(f==='untune'){g.untune();s.accept();this.render(true);return}
  if(f==='look'){const [k,v]=a.split('=');if(k==='reset')g.wear({});else g.look(k,v);s.move();if(k==='rim'||k==='caliper')g.shot('wheel');else g.shot(k==='roof'?'top':'all');this.render(true);return}
  if(f==='filter'){this.filter[a]=!this.filter[a];s.move();this.render(true);return}
  if(f==='set'){const [k,v]=a.split('=');g.set(k,v);s.move();this.render(true);return}
  if(f==='go'){s.accept();return g.go(this.mark)}
  if(f==='pin'){s.accept();return g.pin(this.mark)}
  s.accept();g[f]?.(a)
 }
 slide(f,k,v,el){
  const g=this.game,out=this.el.querySelector('[data-value="'+k+'"]')
  if(f==='volume'){g.sound.level[k]=v;g.sound.save();if(out)out.textContent=round(v*100)+'%';return}
  g.tune(k,v);if(out)out.textContent=sliders.find(s=>s.id===k).unit(v,fitted(g.car,g.garage.setup[g.car]))
  clearTimeout(this.later);this.later=setTimeout(()=>{const s=this.el.querySelector('.sheet');if(s)s.innerHTML=this.sheet(g.garage.spec(g.car))},60)
 }
 // Moves to the nearest control in that direction.
 step(dir){
  document.body.classList.add('keys')
  const now=document.activeElement,all=[...this.el.querySelectorAll('.page [data-do]:not(:disabled)')].filter(o=>o.getClientRects().length)
  if(!this.el.contains(now)||now===this.el||!all.includes(now)){if(now?.id==='atlas'&&this.atlas){this.atlas.pan(dir==='left'?-1:dir==='right'?1:0,dir==='up'?-1:dir==='down'?1:0);return}return this.focus()}
  if(now.type==='range'&&(dir==='left'||dir==='right')){now.value=+now.value+(dir==='left'?-1:1)*+now.step;now.dispatchEvent(new Event('input',{bubbles:true}));return}
  const a=now.getBoundingClientRect(),ax=(a.left+a.right)/2,ay=(a.top+a.bottom)/2;let best=null,score=Infinity
  for(const o of all){
   if(o===now)continue;const b=o.getBoundingClientRect(),dx=dir==='left'?a.left-b.right:dir==='right'?b.left-a.right:0,dy=dir==='up'?a.top-b.bottom:dir==='down'?b.top-a.bottom:0,main=dx||dy
   const over=dir==='left'||dir==='right'?dx:dy;if(over<-3)continue
   const side=dir==='left'||dir==='right'?max(0,b.top-a.bottom,a.top-b.bottom)*3+abs((b.top+b.bottom)/2-ay)*.3:max(0,b.left-a.right,a.left-b.right)*3+abs((b.left+b.right)/2-ax)*.3
   const d=max(0,over)+side;if(d<score){score=d;best=o}
  }
  if(best){best.focus({preventScroll:true});best.scrollIntoView({block:'nearest'});this.game.sound.move()}
 }
 turn(n){if(this.tab==='result')return;const {tabs}=this,i=tabs.findIndex(t=>t[0]===this.tab);this.act('tab',tabs[(i+n+tabs.length)%tabs.length][0])}
 back(){
  if(this.tab==='garage'&&this.part)return this.act('part','')
  if(this.tab==='map'&&this.unpick())return this.game.sound.back()
  this.game.sound.back();if(this.tab==='result'||!this.first)return this.game.drive()
  if(this.tab!=='home')this.show('home')
 }
}
