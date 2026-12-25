// The lighting tab. L brings it up over the road, L again moves to the next setting, and it leaves by itself.
const rays=(slant,n)=>Array.from({length:n},(_,i)=>{const y=6.5+i*11/(n-1);return `M2.5 ${y+slant}L9 ${y}`}).join('')
const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>',lens='M12.5 5c5 0 9 3 9 7s-4 7-9 7c-1.6-4.6-1.6-9.4 0-14z'
export const beams=[['drl','DRLs only',icon('M3 15c4 1.6 7 .6 9.5-1.5S18 9 21 8.5M3 18.5c5 1.6 8.6.4 11-1.6s4.4-4 7-4.6')],['normal','Normal beam',icon(lens+rays(2.4,4))],['high','High beam',icon(lens+rays(0,5))]]
const turns=[[1,'Left','[',icon('M11 5l-7 7 7 7v-4h9V9h-9z')],[2,'Hazards','J',icon('M12 4l9.5 16h-19zM12 10l4 7H8z')],[-1,'Right',']',icon('M13 5l7 7-7 7v-4H4V9h9z')]]
export class Lighting{
 constructor(root,{get,set,click=()=>{},blinking=()=>0,signal=()=>{}}){
  Object.assign(this,{get,set,click,blinking,signal})
  const el=this.el=document.createElement('section');el.id='beams';el.hidden=true;el.setAttribute('aria-label','Lighting')
  el.innerHTML='<h3>Lighting <kbd>L</kbd></h3><div role="radiogroup" aria-label="Headlamps">'+beams.map(([id,name,art])=>`<button role="radio" tabindex="-1" data-beam="${id}">${art}<span>${name}</span></button>`).join('')+'</div><div aria-label="Indicators">'+turns.map(([k,name,key,art])=>`<button tabindex="-1" data-turn="${k}">${art}<span>${name} <kbd>${key}</kbd></span></button>`).join('')+'</div>'
  root.append(el);el.onclick=e=>{const b=e.target.closest('[data-beam]');if(b)this.pick(b.dataset.beam);const t=e.target.closest('[data-turn]');if(t){this.signal(+t.dataset.turn);this.draw();this.stay()}document.activeElement?.blur?.()};el.onpointermove=()=>this.stay()
  addEventListener('pointerdown',e=>{if(this.open&&!el.contains(e.target))this.toggle(false)})
 }
 get open(){return !this.el.hidden}
 toggle(on=!this.open){if(on===this.open)return;this.el.hidden=!on;this.click();if(on){this.draw();this.stay()}else clearTimeout(this.timer)}
 stay(){clearTimeout(this.timer);this.timer=setTimeout(()=>this.toggle(false),3500)}
 pick(id){this.set(id);this.click();this.draw();this.stay()}
 press(){if(!this.open)return this.toggle(true);this.pick(beams[(beams.findIndex(b=>b[0]===this.get())+1)%beams.length][0])}
 draw(){for(const b of this.el.querySelectorAll('[data-beam]')){const on=b.dataset.beam===this.get();b.classList.toggle('on',on);b.setAttribute('aria-checked',on)}
  for(const b of this.el.querySelectorAll('[data-turn]')){const on=+b.dataset.turn===this.blinking();b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}}
}
