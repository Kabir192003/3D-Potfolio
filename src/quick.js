// Quick controls: a small panel beside the road for what a driver changes on the move.
// It stays out of sight until its button, O or up on the gamepad opens it. Then number keys work
// too. The same button, a click anywhere else, a menu or four quiet seconds close it again.
const icon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9m5 0h2M4 17h3m5 0h8M15.5 4.5v5M9.5 14.5v5"/></svg>'
export class Quick{
 // rows: {name,list:[[label,value]…],get(),set(value),off?()}, off gives a reason it cannot change now.
 constructor(root,rows,{click=()=>{}}={}){
  this.rows=rows;this.click=click;this.at=0
  const el=this.el=document.createElement('section');el.id='quick';el.hidden=true;el.setAttribute('aria-label','Quick controls')
  el.innerHTML='<h3>Quick controls <kbd>O</kbd></h3>'+rows.map((r,i)=>'<div class="q" data-row="'+i+'"><kbd>'+(i<9?i+1:'T')+'</kbd><span>'+r.name+'</span><button data-way="-1" tabindex="-1" aria-label="'+r.name+', previous">‹</button><b role="status"></b><button data-way="1" tabindex="-1" aria-label="'+r.name+', next">›</button></div>').join('')
  const b=this.button=document.createElement('button');b.className='icon';b.title='Quick controls (O)';b.setAttribute('aria-label','Quick controls');b.innerHTML=icon
  root.append(el);root.querySelector('#corner').insertBefore(b,root.querySelector('#sound'));b.onclick=()=>this.toggle()
  el.onclick=e=>{const row=e.target.closest('[data-row]');if(!row)return;this.at=+row.dataset.row;this.change(+(e.target.closest('[data-way]')?.dataset.way||1));document.activeElement?.blur?.()}
  el.onpointermove=()=>this.stay()
  addEventListener('pointerdown',e=>{if(this.open&&!el.contains(e.target)&&!b.contains(e.target))this.toggle(false)})
 }
 get open(){return !this.el.hidden}
 toggle(on=!this.open){if(on===this.open)return;this.el.hidden=!on;document.body.classList.toggle('quick',on);this.click();if(on){this.draw();this.stay()}else clearTimeout(this.timer)}
 stay(){clearTimeout(this.timer);this.timer=setTimeout(()=>this.toggle(false),4000)}
 step(way){this.at=(this.at+way+this.rows.length)%this.rows.length;this.click();this.draw();this.stay()}
 change(way,i=this.at){
  const r=this.rows[i];if(!r)return
  this.at=i
  if(!r.off?.()){const l=r.list(),k=l.findIndex(a=>String(a[1])===String(r.get()));r.set(l[(k+way+l.length)%l.length][1]);this.click()}
  this.draw();this.stay()
 }
 draw(){
  this.rows.forEach((r,i)=>{
   const box=this.el.querySelector('[data-row="'+i+'"]'),why=r.off?.(),now=r.list().find(a=>String(a[1])===String(r.get()))
   box.classList.toggle('on',i===this.at);box.classList.toggle('off',!!why);box.querySelector('b').textContent=why||now?.[0]||''
  })
 }
 // Keys while driving. Returns whether the key was used.
 key(k){
  if(k==='KeyO'){this.toggle();return true}
  const n=this.open&&/^(?:Digit|Numpad)([1-9])$/.exec(k)?.[1];if(!n||n>this.rows.length)return false
  this.change(1,n-1);return true
 }
 // The cross of a gamepad: up opens it and moves, left and right change.
 pad(way){
  if(!this.open){if(way==='up')this.toggle(true);return}
  if(way==='up'||way==='down')this.step(way==='up'?-1:1);else this.change(way==='right'?1:-1)
 }
}
