// The sound of every engine, worked out from how the real one is built: how many
// cylinders fire and in which order, which exhaust each one feeds, how long the
// pipes are, what forces air into it and what the gearbox does to it.
// Where there is a clean recording of the real car pulling through its gears, that is what plays: a tape cut into
// single turns of the engine (tools/sound/tape.py). See tape() below. The worked-out engine then only fills in below
// the lowest revs on the tape, and adds bangs and gearshifts.
// Runs in an audio worklet, and in Node for engine-test.js.
export const worklet=`
const TAU=6.283185307
class Engine extends AudioWorkletProcessor{
 constructor(){
  super();this.phase=0;this.rpm=800;this.load=0;this.boost=0;this.i=0;this.time=0;this.n=this.n2=this.n3=this.air=this.air2=this.fan=0
  this.pa=new Float32Array(4096);this.pb=new Float32Array(4096)
  this.pops=[];this.cut=this.kick=this.valve=this.flutter=this.bang=this.fade=0
  this.whine=this.gear=this.motor=this.crank=this.clunk=this.knock=this.thump=0;this.goal={rpm:800,load:0,boost:0,redline:7000,speed:0}
  this.port.onmessage=e=>{const d=e.data;if(d.spec)this.set(d.spec);else if(d.tape)this.wind(d.tape);else if(d.shift)this.shift(d.shift,d.rpm);else this.goal=d}
 }
 set(s){
  this.s=s;this.reel=null;const n=s.fire.length;if(s.electric)return
  // No two cylinders are quite equal, and no two strokes of one cylinder either.
  this.trim=s.fire.map((_,i)=>1+s.uneven*Math.sin(i*2.4+1.3*(i%3)));this.jit=new Float32Array(n);this.past=s.fire.map(f=>this.phase>=f)
  this.da=Math.max(2,Math.round(s.pipe[0]*sampleRate));this.db=Math.max(2,Math.round(s.pipe[1]*sampleRate))
  this.k1=Math.exp(-1/s.pulse[1]/sampleRate*1000);this.k2=Math.exp(-1/s.pulse[0]/sampleRate*1000)
  // The silencer: four chambers that feed each other. Many soft echoes, no single ringing tone.
  this.box=s.box.map(ms=>new Float32Array(Math.max(8,Math.round(ms*.001*sampleRate))));this.bi=[0,0,0,0];this.bd=[0,0,0,0]
  this.modes=s.modes.map(([hz,q])=>{const w=TAU*hz/sampleRate,a=Math.sin(w)/2/q,k=1+a;return {b:a/k,c:-2*Math.cos(w)/k,d:(1-a)/k,x1:0,x2:0,y1:0,y2:0}})
  this.a1=this.a2=this.b1=this.b2=this.la=this.lb=this.hl=this.hr=this.l1=this.l2=this.r1=this.r2=this.rap=this.air=this.air2=this.wander=this.sway=this.fan=this.spin=0
 }
 // tape: {id, x: the sound, marks: where each turn of the engine starts, ends: where each pull ends in marks,
 // idle: how many of the marks, from the first, are the engine idling}.
 wind(t){
  if(t.id!==this.s?.id)return
  const m=t.marks,n=m.length-1,r=new Float32Array(n),last=new Int32Array(n);let e=0,low=1e9,high=0,calm=0
  for(let i=0;i<n;i++){while(t.ends[e]-1<=i)e++;last[i]=t.ends[e]-1;r[i]=i+1<t.ends[e]&&!t.ends.includes(i+1)?120*sampleRate/(m[i+1]-m[i]):0}
  // The length of single turns wavers with the measurement: use the run of several.
  const k=r.slice();for(let i=0;i<n;i++){if(!r[i])continue;let s=0,c=0;for(let j=i-5;j<=i+5;j++)if(j>=0&&j<n&&k[j]&&last[j]===last[i]){s+=k[j];c++}r[i]=s/c;if(i<t.idle)calm=Math.max(calm,r[i]);else low=Math.min(low,r[i]);high=Math.max(high,r[i])}
  this.reel={x:t.x,m,r,last,low,high,calm,still:t.idle||0};this.turn=0;this.fadeAt=0;this.now=this.old=null;this.t1=this.t2=this.quiet=0
 }
 // Finds turns that ran at these revs, not the ones just played, with room to play on. It stays in one pull where it can: another one sounds a little different.
 pick(rpm){
  const q=this.reel,calm=this.calm(rpm),want=calm?Math.min(q.calm,rpm):Math.min(q.high*.985,Math.max(q.low*1.015,rpm)),not=this.now?this.now.a+this.turn-this.now.at:-99;let best=-1,score=1e9;const need=2*Math.max(1,Math.round(rpm/2600))+3
  for(let i=calm?0:q.still;i<(calm?q.still:q.r.length);i++){const room=q.last[i]-i;if(!q.r[i]||room<need)continue;const d=Math.abs(q.r[i]/want-1),s=Math.max(d-.012,0)+Math.max(0,14-room)*.004+Math.random()*.02+(Math.abs(i-not)<3?.02:0)+(this.now&&q.last[i]!==q.last[this.now.a]?.05:0);if(s<score){score=s;best=i}}
  return {a:best,calm,at:Math.floor(this.turn),keep:5+Math.floor(Math.random()*9)}
 }
 // Idling, or already pulling? Halfway between the two, where neither fits, the worked-out engine is heard.
 calm(rpm){const q=this.reel;return q.still>0&&rpm<Math.sqrt(q.calm*q.low)}
 read(v){const q=this.reel,p=v.a+this.turn-v.at,i=Math.min(p|0,q.last[v.a]-1),t=q.m[i]+(q.m[i+1]-q.m[i])*(p-i),j=t|0,f=t-j,x=q.x,a=x[j-1]||0,b=x[j]||0,c=x[j+1]||0,d=x[j+2]||0;return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))}
 // One sample of the recording at the engine's present revs. It plays on by itself while the real pull matches the
 // car, and slips over to another turn at the same revs, cylinder on cylinder, when it does not.
 play(hz){
  const q=this.reel;this.turn+=hz/2/sampleRate;const rpm=hz*60
  if(!this.now)this.now=this.pick(rpm)
  const v=this.now,done=this.turn-v.at,span=Math.max(1,Math.round(rpm/2600))
  if(!this.old&&done>=1){const i=Math.min(v.a+(done|0),q.last[v.a]-1),off=v.calm!==this.calm(rpm)?1:v.calm?0:Math.abs(q.r[i]/Math.min(q.high*.985,Math.max(q.low*1.015,rpm))-1);if(off>.022||done>v.keep+span||q.last[v.a]-v.a-done<span+1.5){this.old=v;this.now=this.pick(rpm);this.fadeAt=this.turn;this.span=span}}
  let y=this.read(this.now);if(this.old){const f=(this.turn-this.fadeAt)/this.span;if(f>=1)this.old=null;else{const w=.5-.5*Math.cos(Math.PI*f);y=(y*w+this.read(this.old)*(1-w))*(1+.7*w*(1-w))}}
  return y
 }
 ring(f,x){const y=f.b*(x-f.x2)-f.c*f.y1-f.d*f.y2;f.x2=f.x1;f.x1=x;f.y2=f.y1;f.y1=y;return y}
 shift(way,rpm){
  const s=this.s;if(s.electric)return
  // The gears meeting: a thud through the body.
  this.clunk=s.clunk*(way>0?1:.7);this.thump=0;this.off=true
  // Up: the spark is cut while the next gear engages. Down: a blip of throttle matches the revs.
  if(way>0){this.cut=s.cut;this.kick=s.crack*Math.min(1,this.load*1.4)}
  else{this.kick=.35*s.crack;if(s.crackle>.2&&rpm>.45*this.goal.redline)this.pop(1+Math.floor(Math.random()*2.4*s.crackle),.35)}
 }
 pop(n,power){let t=.03;for(let i=0;i<n;i++){t+=.03+Math.random()*.11;this.pops.push([this.time+t,power*(.4+Math.random()*.8),.002+Math.random()*.004])}}
 process(_,out){
  const L=out[0][0],R=out[0][1]||L,s=this.s;if(!s)return true
  const g=this.goal,n=s.fire.length,dt=1/sampleRate,limit=!s.electric&&g.rpm>g.redline*.988&&g.load>.55
  if(this.load-g.load>.35){
   // Lifting at high revs: a little fuel burns off in the pipes.
   if(!this.off){this.off=true;const hot=this.rpm/g.redline;if(s.crackle&&hot>.5)this.pop(Math.round((1+6*Math.random())*s.crackle*hot),.3+.3*s.crackle)}
  }else if(g.load>.5)this.off=false
  // Engines never hold a speed or a strength exactly: let both drift a little.
  if(!s.electric){this.wander+=(Math.random()-.5)*.09-this.wander*.05;this.sway+=(Math.random()-.5)*.012-this.sway*.035}
  const revs=Math.min(1,this.rpm/g.redline),damp=s.damp
  for(let k=0;k<L.length;k++){
   this.time+=dt
   this.rpm+=(g.rpm*(1+(this.sway||0)*(1-.8*revs))-this.rpm)*.0014;this.load+=(g.load-this.load)*.0016;this.boost+=(g.boost-this.boost)*(g.boost>this.boost?.00012:.00035)
   // White noise, and two softer kinds of it.
   const noise=Math.random()*2-1;this.n+=(noise-this.n)*.35;this.n2+=(noise-this.n2)*.06;this.n3+=(noise-this.n3)*.012
   const hz=this.rpm/60,load=this.load
   // 1 while the engine idles, 0 once it is working: at rest the silencers blend the puffs into a murmur.
   const rest=Math.min(1,Math.max(0,1-(this.rpm-850)/1000))
   let y=0
   if(s.electric){
    // As in recordings of electric cars: a soft low rush, over it the thin whine of motor, reduction gear and inverter.
    this.n=Math.random()*2-1;this.motor+=hz*4*dt;this.gear+=hz*9.7*dt;if(this.motor>1e4)this.motor-=1e4;if(this.gear>1e4)this.gear-=1e4
    const m=this.motor*TAU,q=this.gear*TAU,a=.25+.75*Math.abs(load),v=Math.min(1,hz/60)
    this.air+=(this.n-this.air)*(.02+.05*v);this.air2+=(this.air-this.air2)*.03;this.fan+=(this.air2-this.fan)*.004
    y=((this.air-this.air2)*.5+(this.air2-this.fan)*2.6)*(.35+.65*a)*v+(Math.sin(m)*.05+Math.sin(m*2+.6)*.03+Math.sin(m*4)*.016+Math.sin(q)*.03)*a*v
    this.crank+=(5300+hz*4)*dt;if(this.crank>1e4)this.crank-=1e4;y+=Math.sin(this.crank*TAU)*.0035*a*v
    y*=s.gain;L[k]=y;if(R!==L)R[k]=y*.96+this.n*.002;continue
   }
   this.phase+=hz/2*dt;if(this.phase>=1){this.phase-=1;this.past.fill(false)}
   // The limiter cuts the spark in short bursts; a gearshift cuts it once.
   if(this.cut>0)this.cut-=dt
   const stutter=limit&&(this.time*s.limiter%1)<.42,dead=this.cut>0||stutter
   let flowA=0,flowB=0,draw=0
   for(let c=0;c<n;c++){
    const p=this.phase-s.fire[c]
    if(!this.past[c]&&p>=this.jit[c]){
     // The exhaust valve opens: a puff, stronger with more fuel.
     this.past[c]=true;let a=this.trim[c]*(1+(Math.random()-.5)*2*s.rough*(1.6-load))*(dead?.12:s.puff[0]+(s.puff[1]-s.puff[0])*load)
     if(this.kick>.02){a*=1+this.kick;this.kick*=.72}
     if(s.bank[c]){this.b1+=a;this.b2+=a}else{this.a1+=a;this.a2+=a}
     this.jit[c]=Math.random()*s.jitter
     // Combustion itself knocks on the block. A diesel does so most when it idles.
     this.rap+=(.7+Math.random()*.5)*(dead?.2:1)
    }
    // The piston then pushes the rest out, and half a turn later draws fresh air in.
    let e=p<0?p+1:p;if(e<.25){const v=Math.sin(e*4*Math.PI)*this.trim[c];if(s.bank[c])flowB+=v;else flowA+=v}else if(e<.5)draw+=Math.sin((e-.25)*4*Math.PI)
   }
   this.a1*=this.k1;this.a2*=this.k2;this.b1*=this.k1;this.b2*=this.k2;this.rap*=s.snap
   let a=this.a1-this.a2+flowA*s.push*(.4+.6*load),b=this.b1-this.b2+flowB*s.push*(.4+.6*load)
   while(this.pops.length&&this.pops[0][0]<this.time){const q=this.pops.shift();this.bang=q[1];this.fade=Math.exp(-dt/q[2])}
   if(this.bang>.004){const v=this.bang*(this.n*2.2+.5);a+=v;b+=v*.7;this.bang*=this.fade}
   // Rushing gas hisses, as much as there is of it.
   a*=1+(this.n+this.n2*2.5)*s.hiss;b*=1+(this.n-this.n2*2.5)*s.hiss
   // Each side has its own pipe. The open end sends every puff back, inverted and softer.
   const i=this.i=this.i+1&4095;this.la+=(this.pa[i-this.da&4095]-this.la)*.3;this.lb+=(this.pb[i-this.db&4095]-this.lb)*.3
   const pa=this.pa[i]=a-this.la*s.echo,pb=this.pb[i]=b-this.lb*s.echo,mix=pa*s.sides[0]+pb*s.sides[1]
   const x=this.box,q=this.bi,d=this.bd,o0=x[0][q[0]],o1=x[1][q[1]],o2=x[2][q[2]],o3=x[3][q[3]]
   d[0]+=(o0-d[0])*damp;d[1]+=(o1-d[1])*damp;d[2]+=(o2-d[2])*damp;d[3]+=(o3-d[3])*damp
   const half=(d[0]+d[1]+d[2]+d[3])*.5,f=s.stay+(s.murmur-s.stay)*rest
   x[0][q[0]]=mix+f*(d[0]-half);x[1][q[1]]=mix+f*(d[1]-half);x[2][q[2]]=pa*s.sides[0]*1.2+f*(d[2]-half);x[3][q[3]]=pb*s.sides[1]*1.2+f*(d[3]-half)
   for(let c=0;c<4;c++)if(++q[c]>=x[c].length)q[c]=0
   const open=s.open*(1-.75*rest),hum=o0*.5+(o1-o2)*.16
   let l=mix*open+(hum+o2*.12)*(1-open),r=mix*open+(hum-o3*.12)*(1-open)
   // Only changes in the flow are heard, and the body and the air take the edge off them.
   const hp=s.low*(1+s.lift*rest);this.hl+=(l-this.hl)*hp;this.hr+=(r-this.hr)*hp;l-=this.hl;r-=this.hr
   if(s.grit){const w=s.grit*(.3+.7*load);l=Math.tanh(l*(1+w))/(1+w*.5);r=Math.tanh(r*(1+w))/(1+w*.5)}
   const cut=s.dark[0]*(1+s.air*rest)+(s.dark[1]-s.dark[0])*(.35*revs+.65*load*(.4+.6*revs))
   this.l1+=(l-this.l1)*cut;this.l2+=(this.l1-this.l2)*cut;this.r1+=(r-this.r1)*cut;this.r2+=(this.r1-this.r2)*cut
   const strong=(s.idle+(1-s.idle)*Math.pow(load,.8))*(.72+.28*revs)*(1+this.wander)
   l=this.l2*strong;r=this.r2*strong
   let real=0
   if(this.reel){
    const q=this.reel,k=Math.min(1,Math.max(0,(this.rpm/q.low-.55)/.27));real=k*k*(3-2*k)
    const calm=this.calm(this.rpm);if(calm){const c=Math.min(1,Math.max(0,(1.75-this.rpm/q.calm)/.45));real=c*c*(3-2*c)}
    // A recording that stops at low revs hands over to the worked-out engine above them.
    if(q.high<g.redline*.5){const c=Math.min(1,Math.max(0,(1.4-this.rpm/q.high)/.4));real*=c*c*(3-2*c)}
    if(real>0){
     // A closed throttle shuts the sound in: softer and darker. The spark cut and the limiter bite it off.
     this.quiet+=((dead?.72:0)-this.quiet)*.006;const v=this.play(hz)*(1+this.kick*.5),open=Math.pow(load,.7),c=calm?.6+.4*open:.075+.925*open
     this.t1+=(v-this.t1)*c;this.t2+=(this.t1-this.t2)*Math.min(1,c*1.25);const t=this.t2*(calm?s.still+(.4-s.still)*open:(s.coast+(1-s.coast)*open)*(.55+.45*revs)*(1-this.quiet))*s.tape
     const w=1-real,bang=this.bang>.004?this.bang*this.n*.12*real:0;l=l*w+t*real+bang;r=r*w+t*real+bang*.8
    }
   }
   // The block, heard through the bonnet and the wheel arches.
   if(s.tick){
    const hit=this.rap*noise;let m=0;for(const f of this.modes)m+=this.ring(f,hit)
    y+=m*s.tick*(1-.55*load)*(.6+.4*revs)*(1-real)
   }
   // Fan, belts and pumps: a steady soft rush under everything.
   this.fan+=(this.n2-this.n3-this.fan)*.07;y+=this.fan*s.fan*(.55+.45*revs)
   // Air drawn in and pushed by the turbo: a soft rush without a clear note.
   this.air+=(this.n-this.air)*s.breath[0];this.air2+=(this.air-this.air2)*.02
   y+=(1-.8*real)*(this.air-this.air2)*s.breath[1]*(.25+.75*load)*load*(.25+.75*revs)*(.65+.35*draw/(n*.16))
   if(s.turbo&&real<1){this.whine+=(2100+this.boost*5200+this.rpm*.22)*dt;y+=(Math.sin(this.whine*TAU)*.35+this.n*.8)*.004*this.boost*this.boost*s.turbo*(.3+.7*load)}
   if(this.clunk>.004){this.thump+=dt;const w=this.clunk;y+=Math.sin(this.thump*TAU*(52+30*Math.exp(-this.thump*60)))*.16*w*Math.exp(-this.thump*26);if(this.thump>.3)this.clunk=0}
   // Reverse gears are cut straight, so they howl.
   if(g.back)y+=Math.sin((this.knock+=g.speed*118*dt)*TAU)*.012*Math.min(1,g.speed/4)
   // The starter motor: a soft whirr that labours each time a cylinder is squeezed.
   if(g.crank){this.crank+=(118+14*Math.sin(this.spin*TAU))*dt;this.spin+=8.5*dt;const c=this.crank*TAU,w=.55+.45*Math.sin(this.spin*TAU);l*=.25;r*=.25;y=y*.3+(Math.sin(c)*.35+Math.sin(c*2+.4)*.3+Math.sin(c*5)*.12+this.fan*9)*.03*w*s.whirr}
   L[k]=(l+y)*s.gain;if(R!==L)R[k]=(r+y)*s.gain
  }
  return true
 }
}
registerProcessor('engine',Engine)`
const even=n=>Array.from({length:n},(_,i)=>i/n)
// Which exhaust each firing goes to, in firing order.
const layouts={
 // Flat-plane V8: the sides take turns, so both pipes sing one clean, high note.
 flat:{fire:even(8),bank:[0,1,0,1,0,1,0,1]},
 // Cross-plane V8: two puffs in a row on one side, then the other. That is the burble.
 cross:{fire:even(8),bank:[0,1,1,0,1,0,0,1]},
 // A flat six without a turbo: three cylinders for each pipe, taking turns.
 boxer:{fire:even(6),bank:[0,1,0,1,0,1]},
 // The turbo gathers all six puffs before they reach the exhaust.
 six:{fire:even(6),bank:[0,0,0,0,0,0]},
 // Two smooth sixes, taking turns.
 twelve:{fire:even(12),bank:[0,1,0,1,0,1,0,1,0,1,0,1]},
 four:{fire:even(4),bank:[0,0,0,0]}
}
// pulse: how fast a puff rises and dies away, in ms. puff: its strength at idle and at full throttle. push: the
// flow behind it. pipe: echo time of each side in s. echo: how much returns. sides: how loud each side is.
// box: length of the four chambers of the silencer in ms. stay, damp: how long they sound and how bright.
// open: how much goes straight through. dark: how much of the treble gets out, at idle and flat out. low: bass cut.
// tick: how much is heard of the block, with its own tones in modes [Hz, sharpness] and snap. fan: the steady rush around it.
// murmur: how long the silencer sounds at idle. lift, air: less bass and more treble at idle. breath: [brightness, loudness] of the intake.
// tape, coast: loudness of the recording, and how much of it is left on a closed throttle. still: of the recorded idle.
// idle: loudness at idle compared to full throttle. grit: overtones under load. clunk: how hard
// the gears meet. cut: how long the spark is off in an upshift. crack: the bang that follows. limiter: cuts per second.
const base={pulse:[.5,3.2],puff:[.3,1],push:.12,echo:.45,sides:[.5,.5],box:[5.1,7.3,9.7,12.1],stay:.62,damp:.3,open:.15,dark:[.05,.2],low:.006,hiss:.12,uneven:.06,rough:.08,jitter:.004,
 tick:0,modes:[],snap:.997,fan:.1,murmur:.8,lift:1,air:.5,whirr:1,breath:[.2,.1],idle:.3,grit:0,turbo:0,crackle:0,cut:0,crack:0,limiter:14,clunk:.05,gain:1,tape:.62,coast:.36,still:.085}
const voice=(layout,own)=>({...base,...layouts[layout],...own})
// A family diesel: long pipes, big silencers. A low, soft growl when it pulls, a faint clatter when it idles.
const block=[[420,1.1],[820,1.3],[1500,1.2]]
const diesel=(layout,own)=>voice(layout,{pulse:[.9,4.6],puff:[.34,1],push:.2,echo:.16,box:[6.7,9.1,12.7,16.3],stay:.36,damp:.2,open:.42,dark:[.034,.085],low:.004,hiss:.2,tick:.026,modes:block,snap:.9965,fan:.13,murmur:.84,lift:2.2,air:.6,breath:[.09,.2],idle:.62,turbo:.5,...own})
const v8=own=>voice('cross',{pulse:[.45,3.4],puff:[.36,1],push:.16,pipe:[.0061,.0074],echo:.36,sides:[.6,.44],box:[4.3,6.1,8.9,11.3],stay:.5,damp:.4,open:.5,dark:[.055,.26],low:.0045,hiss:.16,uneven:.1,rough:.1,jitter:.005,
 tick:.012,modes:[[900,1.2],[2300,1.4]],snap:.996,fan:.07,murmur:.76,lift:3.4,air:1.1,breath:[.16,.16],idle:.72,grit:1.1,turbo:.4,crackle:.45,cut:.07,crack:.35,clunk:.2,...own})
const flat=own=>voice('flat',{pulse:[.32,2.3],puff:[.34,1],push:.12,pipe:[.0036,.0039],echo:.38,sides:[.54,.5],box:[2.9,4.1,5.3,6.9],stay:.46,damp:.42,open:.5,dark:[.05,.28],low:.0055,hiss:.15,uneven:.05,rough:.06,jitter:.003,
 tick:.008,modes:[[1200,1.2],[2700,1.4]],snap:.996,fan:.06,murmur:.74,lift:3,air:.9,breath:[.18,.18],idle:.5,grit:1,turbo:.7,crackle:.35,cut:.05,crack:.3,clunk:.1,...own})
const petrol=(layout,own)=>voice(layout,{pulse:[.4,3],puff:[.34,1],push:.14,pipe:[.0053,.0056],echo:.3,sides:[.54,.52],box:[3.9,5.7,7.9,10.3],stay:.46,damp:.38,open:.46,dark:[.048,.22],low:.005,hiss:.15,uneven:.05,rough:.06,jitter:.003,
 tick:.008,modes:[[1000,1.2],[2500,1.4]],snap:.996,fan:.06,murmur:.76,lift:3,air:1,breath:[.17,.17],idle:.54,grit:.9,turbo:.6,crackle:.25,cut:.055,crack:.25,clunk:.12,...own})
export const voices={
 highland:v8({pipe:[.0068,.0079],crackle:.2,gain:.9}),
 g63:v8({gain:1.05,tape:.55,coast:.27}),
 fortuner:diesel('four',{coast:.2,still:.12,tape:.5,pipe:[.0092,.0092],gain:.86}),
 hilux:diesel('four',{coast:.2,still:.12,tape:.55,pipe:[.0101,.0101],box:[7.1,9.9,13.1,17.3],tick:.031,gain:.84}),
 everest:diesel('six',{pipe:[.0088,.0091],tick:.02,rough:.06,gain:.92}),
 ranger:diesel('six',{pipe:[.0096,.0099],box:[6.3,9.5,12.1,17.9],tick:.024,gain:.92}),
 hondae:{electric:true,fire:[0],bank:[0],gain:.3},
 mclaren:flat({gain:.76}),
 // A quiet limousine V8, and a V12 whose twelve small puffs run into one deep hum.
 gls:v8({pipe:[.0072,.0083],crackle:.1,grit:.8,crack:.2,gain:.82}),
 s65:voice('twelve',{pulse:[.45,3],puff:[.36,1],push:.16,pipe:[.0068,.0074],echo:.32,sides:[.55,.5],box:[4.7,6.7,9.3,12.7],stay:.5,damp:.38,open:.46,dark:[.05,.22],low:.0045,hiss:.15,uneven:.05,rough:.05,jitter:.003,tick:.008,modes:[[900,1.2],[2300,1.4]],snap:.996,fan:.06,murmur:.78,lift:3,air:1,breath:[.16,.16],idle:.56,grit:.9,turbo:.5,crackle:.2,cut:.06,crack:.25,clunk:.15,gain:.86}),
 // Straight sixes with twin turbos: smooth and creamy, a little rougher in the lighter car.
 m4:petrol('six',{gain:.8}),csl:petrol('six',{pipe:[.0049,.0052],grit:1.05,crackle:.35,dark:[.052,.25],gain:.84}),
 defender:petrol('four',{pipe:[.0079,.0083],box:[5.9,8.3,11.3,14.9],open:.34,dark:[.042,.15],grit:.6,crackle:0,crack:.08,gain:.74}),
 wrangler:petrol('four',{pipe:[.0074,.0074],box:[5.3,7.9,10.7,14.1],open:.36,dark:[.04,.15],grit:.6,crackle:0,crack:.08,tick:.012,gain:.72}),
 rs7:v8({pipe:[.0064,.0071],crackle:.3,grit:.95,crack:.28,gain:.84}),
 // Free-breathing engines that live on revs: no turbo, so the intake is heard instead.
 gt3rs:flat({...layouts.boxer,pulse:[.34,2.5],pipe:[.0041,.0045],box:[3.1,4.7,6.1,7.9],turbo:0,breath:[.24,.24],dark:[.05,.27],gain:.76}),
 sp3:flat({...layouts.twelve,pulse:[.26,1.8],pipe:[.0033,.0037],box:[2.7,3.7,4.9,6.3],turbo:0,breath:[.22,.2],uneven:.03,rough:.01,jitter:.001,crackle:.22,gain:.74})
}

for(const id in voices)voices[id].id=id
// Turns the file made by tape.py into what the engine loads. rate: of the decoded sound.
export const reel=(id,t,x,rate)=>{let at=0;return {id,x,ends:t.ends,idle:t.idle,marks:Float64Array.from(t.marks,d=>(at+=d)*rate/32000)}}
