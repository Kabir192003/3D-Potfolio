// Engine, tyres, wind and menu sounds, all made in the browser. Each car's
// engine is in engine.js.
import {worklet,voices,reel} from './engine.js'
import {cars} from './cars.js'
import {tapes} from './credits.js'
const {min,max,abs,PI,exp}=Math,clamp=(v,a,b)=>min(b,max(a,v))
export const volumes={master:.8,engine:.75,effects:.8,music:.6}
export class Sound{
 constructor(){this.on=false;try{Object.assign(this.level=({...volumes}),JSON.parse(localStorage.getItem('coastal.audio.v1'))||{})}catch{this.level={...volumes}}for(const k in volumes)this.level[k]=clamp(+this.level[k]||0,0,1)}
 save(){try{localStorage.setItem('coastal.audio.v1',JSON.stringify(this.level))}catch{}}
 // Browsers only allow sound after a key press or click. Every later one wakes the sound
 // again if the computer slept or the output changed, and a start that failed is tried again.
 async start(){
  if(this.c){if(this.c.state!=='running'&&this.c.state!=='closed')this.c.resume().catch(()=>{});return}
  if(this.starting)return;this.starting=true;let c
  try{
   c=new AudioContext();const out=c.createGain(),squash=c.createDynamicsCompressor();out.gain.value=0;out.connect(squash);squash.connect(c.destination)
   const url=URL.createObjectURL(new Blob([worklet],{type:'text/javascript'}));await c.audioWorklet.addModule(url);URL.revokeObjectURL(url)
   const noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
   const hiss=(type,hz,q)=>{const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=noise;s.loop=true;f.type=type;f.frequency.value=hz;f.Q.value=q;g.gain.value=0;s.connect(f);f.connect(g);g.connect(out);s.start(0,Math.random());return {f,g}}
   const engine=(id)=>{const n=new AudioWorkletNode(c,'engine',{numberOfInputs:0,outputChannelCount:[2]}),g=c.createGain(),pan=c.createStereoPanner(),f=c.createBiquadFilter();g.gain.value=0;f.type='lowpass';f.frequency.value=18000;n.connect(f);f.connect(g);g.connect(pan);pan.connect(out);n.port.postMessage({spec:voices[id]||voices.highland});return {n,g,pan,f,id}}
   this.own=engine('highland');this.pack=['everest','hilux','g63'].map(engine);this.squeal=hiss('bandpass',1150,5.5);this.squeal2=hiss('bandpass',1720,8);this.train=hiss('bandpass',330,.9);this.gravel=hiss('bandpass',620,.7);this.wind=hiss('lowpass',420,.4);this.road=hiss('lowpass',160,.6)
   this.out=out;this.c=c;this.car(this.id)
  }catch(e){console.warn('No sound',e);this.tries=(this.tries||0)+1;c?.close().catch(()=>{});if(this.tries<3)this.starting=false}
 }
 car(id){
  this.id=id;if(!this.own||!id)return
  if(this.own.id!==id){this.own.id=id;this.own.n.port.postMessage({spec:{...(voices[id]||voices.highland),taped:!!tapes[id]&&typeof __BUILD__!=='undefined'}});this.tape(id)}
  this.lit=this.c.currentTime;this.gear=1
 }
 // The recording of the real engine, where there is one. Until it is there the car is silent; the worked-out engine only plays if it cannot be had.
 async tape(id){
  if(typeof __BUILD__==='undefined')return
  try{
   const get=async f=>{const r=await fetch('sounds/'+f+'?'+__BUILD__);if(!r.ok)throw Error(f+' '+r.status);return r}
   this.tapes||=get('tapes.json').then(r=>r.json());const t=(await this.tapes)[id];if(!t)return
   const b=await this.c.decodeAudioData(await (await get(id+'.flac')).arrayBuffer());if(this.own.id===id)this.own.n.port.postMessage({tape:reel(id,t,b.getChannelData(0),b.sampleRate)})
  }catch(e){this.tapes=null;console.warn('No recording of '+id,e);if(this.own.id===id)this.own.n.port.postMessage({spec:voices[id]||voices.highland})}
 }
 // Garage: start a car's engine and rev it twice.
 listen(id){if(!this.c)return;this.car(id);this.solo=this.c.currentTime+4.6}
 // Revs of a cold start: the starter turns it, it catches, flares and settles.
 wake(t,c){const a=t-this.lit;return c.electric||a>1.9?null:a<.62?{rpm:230,load:0,crank:1}:{rpm:c.idle*(1+1.5*exp(-(a-.62)*3.2)*min(1,(a-.62)*14)),load:.35*exp(-(a-.62)*5)}}
 // Follows the car each frame. pack: the nearest other racers as {id,key,d,side,v}.
 draw(m,{muted=false,pack=[]}={}){
  const c=this.c;if(!c||c.state==='closed')return
  const t=c.currentTime,L=this.level,to=(p,v,k=.05)=>p.setTargetAtTime(v,t,k)
  if(muted&&this.solo>t){
   // Only the engine sounds: two stabs of throttle, the second up to the limiter.
   const s=cars[this.own.id]||m.spec,a=4.6-(this.solo-t),w=this.wake(t,s),blip=(at,len,top)=>a>at&&a<at+len?top*(1-exp(-(a-at)*7)):a>=at+len?top*exp(-(a-at-len)*2.6):0,up=max(blip(1.75,.32,.5),blip(2.6,.75,1.02)),pull=a>1.75&&a<2.07||a>2.6&&a<3.35
   this.own.n.port.postMessage({redline:s.redline,speed:s.electric?up*30:0,boost:pull?.7:0,...(w||{rpm:s.idle+(s.redline-s.idle)*up,load:pull?.95:0})})
   to(this.out.gain,L.master*min(1,(this.solo-t)/.7),.05);to(this.own.g.gain,L.engine*.85,.03);for(const h of [this.squeal,this.squeal2,this.gravel,this.wind,this.road,...this.pack])to(h.g.gain,0,.03);return
  }
  if(this.solo){this.solo=0;if(this.own.id!==m.car)this.car(m.car);this.lit=-9}
  to(this.out.gain,muted?0:L.master,.08);if(muted)return
  const d=m.drive,v=abs(m.speed),load=clamp(d.throttle*(d.shifting>0?(voices[m.car]?.calm?.7:.12):1),0,1)
  if(d.gear!==this.gear){if(d.gear>0&&this.gear>0)this.own.n.port.postMessage({shift:d.gear>this.gear?1:-1,rpm:d.rpm});this.gear=d.gear}
  const cold=load<.1&&v<2?this.wake(t,m.spec):null
  this.own.n.port.postMessage({redline:m.spec.redline,speed:v,back:d.gear<0,boost:clamp(d.air,0,1),...(cold||{rpm:max(d.rpm,m.spec.idle),load})})
  to(this.own.g.gain,L.engine*(.54+.2*load+.26*min(1,d.rpm/m.spec.redline)),.04)
  const loose=!['asphalt','rocks','logs'].includes(m.surface),slide=m.ground?clamp((m.skid-.85)/1.1,0,1)*clamp((v+abs(m.slip)+(m.burnt?7:0)-2)/6,0,1):0
  to(this.squeal.g.gain,loose||m.water?0:slide*.17*L.effects,.05);to(this.squeal2.g.gain,loose||m.water?0:slide*slide*.09*L.effects,.05);to(this.squeal.f.frequency,1020+260*slide+v*3,.08)
  to(this.gravel.g.gain,m.ground&&(loose||m.water)?clamp(v/22,0,1)*(.13+.2*slide)*L.effects:0,.07)
  // A monorail overhead: rubber tyres on concrete, brighter the faster it runs.
  if(this.trains){const t=this.trains.at(m.body.translation().x,m.body.translation().z);to(this.train.g.gain,t.d<90?(1-t.d/90)**2*(.10+min(1,t.v/16)*.9)*.16*L.effects:0,.25);to(this.train.f.frequency,220+t.v*24,.25)}
  to(this.wind.g.gain,clamp(v/75,0,1)**1.7*.5*L.effects,.15);to(this.wind.f.frequency,260+v*11,.2);to(this.road.g.gain,m.ground?clamp(v/40,0,1)*.32*L.effects:0,.1)
  this.pack.forEach((e,i)=>{
   const r=pack[i];if(!r||r.d>=70){to(e.g.gain,0,.12);e.key=null;return}
   if(e.id!==r.id){e.id=r.id;e.n.port.postMessage({spec:voices[r.id]||voices.highland})}
   // Their revs follow from their speed and gearbox. Sound rises as they close in and falls as they leave.
   const s=cars[r.id]||cars.highland,turn=r.v/s.tyre*s.final*9.549;let k=1;while(k<s.gears.length&&turn*s.gears[k-1]>s.redline*.93)k++
   const gap=e.key===r.key&&t>e.t?clamp((e.d-r.d)/(t-e.t),-90,90):0;e.close=e.key===r.key?(e.close||0)+(gap-(e.close||0))*.12:0
   if(e.key===r.key&&e.gear&&k!==e.gear)e.n.port.postMessage({shift:k>e.gear?1:-1,rpm:e.rpm});e.gear=k;e.key=r.key;e.d=r.d;e.t=t;e.rpm=max(s.idle*1.4,turn*s.gears[k-1])
   e.n.port.postMessage({redline:s.redline*1.4,rpm:e.rpm*(1+e.close/343),speed:r.v,load:r.v>3?.5:.1,boost:.3});to(e.g.gain,L.engine*.5*clamp(1-r.d/70,0,1)**2*(i?.7:1),.06);to(e.f.frequency,500+7000*clamp(1-r.d/70,0,1)**2,.1);to(e.pan.pan,clamp(r.side,-1,1)*.85)
  })
 }
 // Short tones for the menus, the start lights and the gates.
 tone(hz,len=.09,gain=.12,type='triangle',after=0,slide=1){
  const c=this.c;if(!c)return
  const t=c.currentTime+after,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*slide,t+len)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain*this.level.effects*this.level.master,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+len+.02)
 }
 relay(on){this.tone(on?1500:1050,.022,.075,'square',0,.45)} // the click of the blinker, higher when the lamps come on
 move(){this.tone(880,.035,.035,'square')}
 accept(){this.tone(620,.07,.09);this.tone(930,.09,.09,'triangle',.05)}
 back(){this.tone(560,.08,.07,'triangle',0,.75)}
 buy(){[523,659,784,1047].forEach((f,i)=>this.tone(f,.12,.09,'triangle',i*.06))}
 count(){this.tone(440,.16,.2,'square')}
 go(){this.tone(880,.42,.22,'square')}
 gate(){this.tone(988,.08,.1);this.tone(1319,.14,.1,'triangle',.07)}
 bank(){this.tone(784,.09,.09);this.tone(1175,.16,.09,'triangle',.08)}
 lost(){this.tone(240,.28,.13,'sawtooth',0,.5)}
}
