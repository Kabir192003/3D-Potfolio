// The driving display: gauge, race position, skill chain, stunts and messages.
import {clock} from './lap.js'
const {round,floor,max,min,PI,sin,cos}=Math
export const star=on=>'<svg viewBox="0 0 24 24"'+(on?' class="on"':'')+'><path d="M12 2.6l2.8 6 6.5.8-4.8 4.5 1.2 6.5-5.7-3.2-5.7 3.2 1.2-6.5-4.8-4.5 6.5-.8z"/></svg>'
export const stars=n=>'<span class="stars" role="img" aria-label="'+n+' of 3 stars">'+[0,1,2].map(i=>star(i<n)).join('')+'</span>'
export const credits=n=>round(n).toLocaleString('en-GB')+' CR'
export const nth=n=>n+'<sup>'+(n===1?'st':n===2?'nd':n===3?'rd':'th')+'</sup>'
const icon={settings:'M10.4 5.1L10.6 2.5L13.4 2.5L13.6 5.1L15.8 6.0L17.7 4.3L19.7 6.3L18.0 8.2L18.9 10.4L21.5 10.6L21.5 13.4L18.9 13.6L18.0 15.8L19.7 17.7L17.7 19.7L15.8 18.0L13.6 18.9L13.4 21.5L10.6 21.5L10.4 18.9L8.2 18.0L6.3 19.7L4.3 17.7L6.0 15.8L5.1 13.6L2.5 13.4L2.5 10.6L5.1 10.4L6.0 8.2L4.3 6.3L6.3 4.3L8.2 6.0zM12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',menu:'M4 6h16M4 12h16M4 18h16',map:'M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3zM8 2v17m8 3V5',garage:'M3 21V9l9-5 9 5v12M7 21v-8h10v8M7 17h10',music:'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',less:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',more:'M9 4H4v5m16 0V4h-5M4 15v5h5m6 0h5v-5'}
export const symbol=(d,c='')=>'<svg viewBox="0 0 24 24" aria-hidden="true" class="'+c+'"><path d="'+d+'"/></svg>'
const html=`<div id="racebox" hidden><div id="place" class="num"></div><dl><div id="lapbox"><dt>Lap</dt><dd id="lap"></dd></div><div><dt id="gateName">Checkpoint</dt><dd id="gate"></dd></div><div><dt>Time</dt><dd id="clock"></dd></div></dl><ol id="board"></ol></div>
<div id="slip" hidden><b class="num"></b><dl></dl></div>
<div id="chain" hidden><div class="total num"></div><div class="what"></div><div class="time"><i></i></div></div>
<div id="live" hidden><span></span><b class="num"></b><i></i></div>
<div id="banner" role="status" hidden></div><div id="notice" role="status" hidden></div>
<button id="race" hidden><span id="bearing">↑</span><span id="timer"></span> ×</button>
<div id="corner"><button class="chip" id="career" title="Driver"><span id="rank"></span><em id="cash"></em><i class="xp"></i></button><button class="icon" id="sound" aria-label="Play music" aria-pressed="false" title="Music (N)">${symbol(icon.music)}</button><button class="icon" id="lean"></button><button class="icon" id="settings" aria-label="Settings" title="Settings (T)">${symbol(icon.settings)}</button><button class="icon" id="garage" aria-label="Garage" title="Garage (G)">${symbol(icon.garage)}</button><button class="icon" id="help" aria-label="Menu" title="Menu (Esc)">${symbol(icon.menu)}</button></div>
<div id="toasts" role="status"></div><div id="fps" hidden></div>
<div id="ridgeNav" hidden><canvas id="navigator" width="300" height="152" aria-label="Local trail map"></canvas><div id="terrain"></div></div>
<div id="sink" role="status" hidden>Sinking<i></i></div><button id="recovery" hidden>Recover +5s</button><button id="prompt" hidden></button>
<canvas id="mini" width="480" height="480" role="button" title="Map (M)" aria-label="Small map. Click to open the full map, scroll to zoom"></canvas><button id="dest" hidden></button>
<div id="lamps"><span data-lamp="hand">Handbrake</span><span data-lamp="launch">Launch</span><span data-lamp="tc">Traction</span><span data-lamp="high">High beam</span></div>
<div id="gauge"><svg viewBox="0 0 250 226" aria-hidden="true"><path id="tachBack"/><path id="tachRed"/><path id="tach"/><g id="ticks"></g></svg><div class="read"><b id="digits" class="num">0</b><small id="unit">km/h</small></div><b id="gear">N</b><div id="revs"><i></i></div><svg class="turn left" data-lamp="left" viewBox="0 0 24 24"><path d="M11 3l-9 9 9 9v-5h11V8H11z"/></svg><svg class="turn right" data-lamp="right" viewBox="0 0 24 24"><path d="M13 3l9 9-9 9v-5H2V8h11z"/></svg></div>`
const CX=125,CY=122,R=104,FROM=-128,SWEEP=256
const at=(r,deg)=>{const a=deg*PI/180;return (CX+r*sin(a)).toFixed(2)+' '+(CY-r*cos(a)).toFixed(2)}
const arc=(r,a,b)=>'M'+at(r,a)+'A'+r+' '+r+' 0 '+(b-a>180?1:0)+' 1 '+at(r,b)
export class Hud{
 constructor(root){
  root.innerHTML=html;this.$=s=>root.querySelector(s);this.root=root;this.last={}
  this.chainBox=this.$('#chain');this.banner=this.$('#banner');this.toasts=this.$('#toasts');this.miles=false
  this.$('#tachBack').setAttribute('d',arc(R,FROM,FROM+SWEEP));this.$('#tachBack').setAttribute('style','stroke:#0d141ab8;stroke-width:15;fill:none')
  this.$('#tach').setAttribute('style','stroke-width:9;fill:none');this.$('#tachRed').setAttribute('style','stroke:#ff542766;stroke-width:9;fill:none')
 }
 // Minimal: a small round map, the speed and a thin bar of revs (and the gear, when changing by hand).
 slim(on){
  this.bare=on;this.root.classList.toggle('slim',on);const b=this.$('#lean'),t=on?'Full display (U)':'Minimise display (U)'
  b.innerHTML=symbol(on?icon.more:icon.less);b.title=t;b.setAttribute('aria-label',t);b.setAttribute('aria-pressed',on)
 }
 text(sel,v){if(this.last[sel]!==v){this.last[sel]=v;this.$(sel).textContent=v}}
 // A dial for this car: rev numbers in thousands and its own red line.
 fit(c){
  this.top=Math.ceil((c.redline+300)/1000)*1000;this.redline=c.redline;const turn=r=>FROM+SWEEP*r/this.top
  this.$('#tachRed').setAttribute('d',arc(R,turn(c.redline*.955),FROM+SWEEP))
  this.$('#revs').style.setProperty('--red',(c.redline*.955/this.top*100).toFixed(1)+'%')
  let s='';for(let r=0;r<=this.top;r+=500){const a=turn(r),big=r%1000===0,p=at(big?82:0,a).split(' ');s+=`<path d="M${at(R-9,a)}L${at(R-(big?17:13),a)}" stroke="${r>=c.redline*.955?'#ff7a55':'#ffffffb5'}" stroke-width="${big?2.4:1.2}"/>`;if(big)s+=`<text x="${p[0]}" y="${+p[1]+3.5}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#c9d3d9" font-family="Text,Arial">${r/1000}</text>`}
  this.$('#ticks').innerHTML=s
 }
 drive(m,speed,{hand=false,high=false,left=false,right=false}={}){
  const d=m.drive,v=speed*3.6,rev=min(d.rpm,this.top),hot=d.rpm>this.redline*.955
  this.text('#digits',String(round(this.miles?v*.621371:v)));this.text('#gear',d.gear<0?'R':speed<.4&&!m.throttle&&!m.armed?'N':m.spec.electric?'D':String(d.gear))
  const a=round((FROM+SWEEP*max(.004,rev/this.top))*2)/2
  if(this.last.rev!==a||this.last.hot!==hot){this.last.rev=a;this.last.hot=hot;const t=this.$('#tach');t.setAttribute('d',arc(R,FROM,a));t.style.stroke=hot?'#ff5427':'#f2f5f6';this.$('#revs i').style.transform='scaleX('+min(1,rev/this.top).toFixed(3)+')';this.$('#gauge').classList.toggle('red',hot)}
  if(this.last.manual!==d.manual){this.last.manual=d.manual;this.$('#gauge').classList.toggle('manual',d.manual)}
  const lamp=(k,on)=>{if(this.last[k]!==on){this.last[k]=on;this.$('[data-lamp='+k+']').classList.toggle('on',on)}}
  lamp('hand',!!hand);lamp('launch',!!m.armed||m.launching>0);lamp('tc',m.ground&&m.sliding>.12&&speed>1&&!m.burnt);lamp('high',high);lamp('left',left);lamp('right',right)
 }
 // Position, lap, gate and the drivers around the player.
 race(r){
  const box=this.$('#racebox');box.hidden=!r.active;if(!r.active)return
  const p=r.player,n=r.track.gates.length,laps=r.event.laps,key=r.place+'/'+r.count
  if(this.last.place!==key){this.last.place=key;this.$('#place').innerHTML=nth(r.place)+'<span> / '+r.count+'</span>'}
  this.$('#lapbox').hidden=laps<2;if(laps>1)this.text('#lap',min(laps,floor(p.gate/n)+1)+' / '+laps)
  this.text('#gate',p.missed?'Missed, go back':min(p.gate%n+1,n)+' / '+n);this.text('#clock',clock(r.time))
  this.wait=(this.wait||0)-1;if(this.wait>0)return;this.wait=12
  const all=r.standings,i=all.indexOf(p),from=max(0,min(all.length-5,i-2))
  this.$('#board').innerHTML=all.slice(from,from+5).map((q,k)=>{const gap=(q.done?0:(r.progress(q)-p.progress)),t=gap/max(12,p.v||0);return '<li class="'+(q===p?'you':'')+'" style="--c:#'+(q.colour??0xff5427).toString(16).padStart(6,'0')+'"><span>'+(from+k+1)+'</span><span>'+q.name+'</span><span>'+(q===p||!r.running?'':q.done?'Done':(t>0?'+':'−')+Math.abs(t).toFixed(1))+'</span></li>'}).join('')
 }
 chain(s){
  const box=this.chainBox,shown=s.score>0||s.live;if(this.hold)return
  box.hidden=!shown;if(!shown)return
  box.className='';const total=floor((s.score+(s.live?s.live[1]:0))*1),x=s.chain
  box.querySelector('.total').innerHTML=total.toLocaleString('en-GB')+(x>1?'<b>×'+x+'</b>':'');box.querySelector('.what').textContent=s.live?s.live[0]:this.skill||''
  box.querySelector('i').style.transform='scaleX('+max(0,1-s.idle/2.6).toFixed(3)+')'
 }
 endChain(total,lost){
  const box=this.chainBox;box.hidden=false;box.className=lost?'lost':'bank';box.querySelector('.total').textContent=total.toLocaleString('en-GB');box.querySelector('.what').textContent=lost?'Chain lost':'Banked';box.querySelector('i').style.transform='scaleX(0)'
  clearTimeout(this.hold);this.hold=setTimeout(()=>{this.hold=0;box.hidden=true},1300)
 }
 show(big,small='',time=2600,cls=''){
  const b=this.banner;b.className=cls;b.innerHTML='<div class="big">'+big+'</div>'+(small?'<p>'+small+'</p>':'');b.hidden=false;if(cls){b.style.animation='none';b.offsetWidth;b.style.animation=''}
  clearTimeout(this.off);this.off=setTimeout(()=>b.hidden=true,time)
 }
 toast(text,amount=''){
  const o=document.createElement('div');o.className='toast';o.textContent=text;if(amount){const b=document.createElement('b');b.textContent=amount;o.append(b)}
  this.toasts.append(o);while(this.toasts.children.length>5)this.toasts.firstChild.remove();setTimeout(()=>o.remove(),3600)
 }
 stunt(a,type){
  const box=this.$('#live');box.hidden=!a;if(!a)return
  box.style.setProperty('--c',type.colour);box.querySelector('span').textContent=a.s.name;box.querySelector('b').textContent=a.value.toLocaleString('en-GB')+(a.s.type==='zone'?' km/h':'');box.querySelector('i').style.transform='scaleX('+min(1,a.part||0).toFixed(3)+')'
 }
 // The time slip of the drag strip: [title, [[distance, time, new best]...]].
 slip(title,rows){
  const box=this.$('#slip');box.hidden=!title;if(!title)return
  this.text('#slip>b',title);const key=JSON.stringify(rows);if(this.last.slip===key)return;this.last.slip=key
  box.querySelector('dl').innerHTML=rows.map(([n,t,on])=>'<div'+(on?' class="on"':'')+'><dt>'+n+'</dt><dd>'+t+'</dd></div>').join('')
 }
 wallet(level,cash,part){this.text('#rank','Level '+level);this.text('#cash',credits(cash));this.$('.xp').style.transform='scaleX('+part.toFixed(3)+')'}
}
