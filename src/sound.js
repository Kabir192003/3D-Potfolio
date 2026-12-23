// Engine, tyres, wind and menu sounds, all made in the browser. The engine is
// built from single cylinder firings that ring in two exhaust pipes, so the
// note follows the real revs, load and firing order of each car.
const {min,max,abs,PI,exp}=Math,clamp=(v,a,b)=>min(b,max(a,v))
const worklet=`
class Engine extends AudioWorkletProcessor{
 constructor(){super();this.phase=0;this.rpm=800;this.load=0;this.set({fire:[0,.25,.5,.75],bank:[0,0,0,0],pipe:[.0056,.0061],tone:.5,rough:.05,turbo:0});
  this.pa=new Float32Array(2048);this.pb=new Float32Array(2048);this.i=0;this.la=this.lb=this.hp=this.hx=this.lp=0;this.n=0;this.last=-1;this.amp=new Float32Array(16).fill(1);this.w=0
  this.port.onmessage=e=>{if(e.data.spec)this.set(e.data.spec);else this.goal=e.data}}
 set(s){this.s=s;this.da=Math.round(s.pipe[0]*sampleRate);this.db=Math.round(s.pipe[1]*sampleRate)}
 process(_,out){
  const o=out[0][0],s=this.s,g=this.goal||{rpm:800,load:0,boost:0,on:0},n=s.fire.length
  for(let k=0;k<o.length;k++){
   this.rpm+=(g.rpm-this.rpm)*.0016;this.load+=(g.load-this.load)*.0025
   this.phase+=this.rpm/120/sampleRate;if(this.phase>=1)this.phase-=1
   let a=0,b=0;const noise=Math.random()*2-1;this.n+=(noise-this.n)*.35
   const width=.028+.022*(1-this.load)
   for(let c=0;c<n;c++){let p=this.phase-s.fire[c];if(p<0)p+=1
    if(p<width*2.4){if(p<.002&&this.last!==c){this.last=c;this.amp[c]=1+(Math.random()-.5)*(s.rough*2+(1-this.load)*.22)}
     const x=p/width,e=x<1?Math.sin(x*Math.PI):-.32*Math.sin((x-1)/1.4*Math.PI),v=e*this.amp[c]*(1+this.n*(.25+.5*this.load));if(s.bank[c])b+=v;else a+=v}}
   const q=.34+.66*this.load,i=this.i=this.i+1&2047
   const ra=this.pa[i-this.da&2047],rb=this.pb[i-this.db&2047]
   this.la+=(ra-this.la)*(.38+.3*this.load);this.lb+=(rb-this.lb)*(.38+.3*this.load)
   this.pa[i]=a*q+this.la*-.55;this.pb[i]=b*q+this.lb*-.55
   let y=this.pa[i]+this.pb[i]*(s.bank.includes(1)?.92:1)
   y=Math.tanh(y*(1.1+1.9*this.load*s.tone))*.62
   this.hp=.994*(this.hp+y-this.hx);this.hx=y
   const cut=clampf(.05+this.rpm/9000*.42*(.45+.55*this.load)+s.tone*.08,.03,.7);this.lp+=(this.hp-this.lp)*cut
   this.w+=(1800+g.boost*7800+this.rpm*.25)/sampleRate*6.2832;if(this.w>6.2832)this.w-=6.2832
   o[k]=(this.lp+Math.sin(this.w)*.012*g.boost*g.boost*s.turbo+this.n*.03*this.load*s.turbo*g.boost)*(.4+.6*this.load)
  }
  return true
 }
}
function clampf(v,a,b){return v<a?a:v>b?b:v}
registerProcessor('engine',Engine)`
const even=n=>Array.from({length:n},(_,i)=>i/n)
// Cross-plane V8: the pulses of each bank arrive unevenly, which is the burble.
const v8={fire:even(8),bank:[0,1,1,0,1,0,0,1],pipe:[.0068,.0079],tone:.62,rough:.09,turbo:.7}
export const voices={
 highland:v8,g63:{...v8,tone:.75,pipe:[.0062,.0073]},
 raptor:{fire:even(6),bank:[0,1,0,1,0,1],pipe:[.0071,.0077],tone:.5,rough:.08,turbo:1},
 huracan:{fire:even(10).map((f,i)=>f+(i%2?-.0125:0)),bank:[0,1,0,1,0,1,0,1,0,1],pipe:[.0031,.0034],tone:1,rough:.03,turbo:0},
 mini:{fire:even(4),bank:[0,0,0,0],pipe:[.0049,.0049],tone:.55,rough:.05,turbo:.9}
}
export const volumes={master:.8,engine:.75,effects:.8,music:.6}
export class Sound{
 constructor(){this.on=false;try{Object.assign(this.level=({...volumes}),JSON.parse(localStorage.getItem('coastal.audio.v1'))||{})}catch{this.level={...volumes}}for(const k in volumes)this.level[k]=clamp(+this.level[k]||0,0,1)}
 save(){try{localStorage.setItem('coastal.audio.v1',JSON.stringify(this.level))}catch{}}
 // Browsers only allow sound after a key press or click.
 async start(){
  if(this.c||this.starting)return;this.starting=true
  try{
   const c=new AudioContext(),out=c.createGain(),squash=c.createDynamicsCompressor();out.gain.value=0;out.connect(squash);squash.connect(c.destination)
   const url=URL.createObjectURL(new Blob([worklet],{type:'text/javascript'}));await c.audioWorklet.addModule(url);URL.revokeObjectURL(url)
   const noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
   const hiss=(type,hz,q)=>{const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=noise;s.loop=true;f.type=type;f.frequency.value=hz;f.Q.value=q;g.gain.value=0;s.connect(f);f.connect(g);g.connect(out);s.start(0,Math.random());return {f,g}}
   const engine=(id)=>{const n=new AudioWorkletNode(c,'engine',{numberOfInputs:0,outputChannelCount:[1]}),g=c.createGain(),pan=c.createStereoPanner();g.gain.value=0;n.connect(g);g.connect(pan);pan.connect(out);n.port.postMessage({spec:voices[id]||v8});return {n,g,pan,id}}
   this.own=engine('highland');this.other=engine('mini');this.squeal=hiss('bandpass',1150,5.5);this.squeal2=hiss('bandpass',1720,8);this.gravel=hiss('bandpass',620,.7);this.wind=hiss('lowpass',420,.4);this.road=hiss('lowpass',160,.6)
   this.out=out;this.c=c;this.car(this.id)
  }catch(e){console.warn('No sound',e)}
 }
 car(id){this.id=id;if(this.own&&id&&this.own.id!==id){this.own.id=id;this.own.n.port.postMessage({spec:voices[id]||v8})}}
 // Follows the car each frame. rival: nearest other racer as {id,d,side,v}.
 draw(m,{muted=false,rival=null}={}){
  const c=this.c;if(!c||c.state==='closed')return
  const t=c.currentTime,L=this.level,to=(p,v,k=.05)=>p.setTargetAtTime(v,t,k)
  to(this.out.gain,muted?0:L.master,.08);if(muted)return
  const d=m.drive,v=abs(m.speed),load=clamp(d.throttle*(d.shifting>0?.12:1),0,1)
  this.own.n.port.postMessage({rpm:max(d.rpm,m.spec.idle),load,boost:clamp(d.air,0,1)})
  to(this.own.g.gain,L.engine*(.42+.4*load+.12*d.rpm/m.spec.redline),.04)
  const loose=!['asphalt','rocks','logs'].includes(m.surface),slide=m.ground?clamp((m.skid-.85)/1.1,0,1)*clamp((v+abs(m.slip)-2)/6,0,1):0
  to(this.squeal.g.gain,loose||m.water?0:slide*.17*L.effects,.05);to(this.squeal2.g.gain,loose||m.water?0:slide*slide*.09*L.effects,.05);to(this.squeal.f.frequency,1020+260*slide+v*3,.08)
  to(this.gravel.g.gain,m.ground&&(loose||m.water)?clamp(v/22,0,1)*(.13+.2*slide)*L.effects:0,.07)
  to(this.wind.g.gain,clamp(v/75,0,1)**1.7*.5*L.effects,.15);to(this.wind.f.frequency,260+v*11,.2);to(this.road.g.gain,m.ground?clamp(v/40,0,1)*.32*L.effects:0,.1)
  if(rival&&rival.d<60){
   if(this.other.id!==rival.id){this.other.id=rival.id;this.other.n.port.postMessage({spec:voices[rival.id]||v8})}
   const span=[0,14,25,38,52,70,95],g=span.findIndex((s,i)=>rival.v>=s&&rival.v<(span[i+1]??999)),part=(rival.v-span[max(0,g)])/((span[g+1]??120)-span[max(0,g)])
   this.other.n.port.postMessage({rpm:2300+part*3600,load:.75,boost:.4});to(this.other.g.gain,L.engine*.5*clamp(1-rival.d/60,0,1)**2);to(this.other.pan.pan,clamp(rival.side,-1,1)*.8)
  }else to(this.other.g.gain,0,.15)
 }
 // Short tones for the menus, the start lights and the gates.
 tone(hz,len=.09,gain=.12,type='triangle',after=0,slide=1){
  const c=this.c;if(!c)return
  const t=c.currentTime+after,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*slide,t+len)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain*this.level.effects*this.level.master,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+len+.02)
 }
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
