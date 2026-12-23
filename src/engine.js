// The sound of every engine, worked out from how the real one is built: how many
// cylinders fire and in which order, which exhaust each one feeds, how long the
// pipes are, what forces air into it and what the gearbox does to it.
// Runs in an audio worklet, and in Node for engine-test.js.
export const worklet=`
const TAU=6.283185307
class Engine extends AudioWorkletProcessor{
 constructor(){
  super();this.phase=0;this.rpm=800;this.load=0;this.boost=0;this.i=0;this.n=0;this.time=0
  this.pa=new Float32Array(4096);this.pb=new Float32Array(4096);this.box=new Float32Array(8192)
  this.la=this.lb=this.lm=this.hp=this.hx=this.lp=this.lp2=0;this.pops=[];this.cut=0;this.kick=0;this.valve=0;this.flutter=0
  this.whine=this.blow=this.gear=this.motor=this.crank=this.clunk=this.knock=this.thump=0;this.goal={rpm:800,load:0,boost:0,redline:7000,speed:0}
  this.port.onmessage=e=>{const d=e.data;if(d.spec)this.set(d.spec);else if(d.shift)this.shift(d.shift,d.rpm);else this.goal=d}
 }
 set(s){
  this.s=s;const n=s.fire.length;this.amp=new Float32Array(n).fill(1);this.at=new Float32Array(n).fill(9)
  // Header pipes are never quite equal: each cylinder keeps its own strength.
  this.trim=s.fire.map((_,i)=>1+s.uneven*Math.sin(i*2.4+1.3*(i%3)))
  this.da=Math.max(2,Math.round(s.pipe[0]*sampleRate));this.db=Math.max(2,Math.round(s.pipe[1]*sampleRate));this.dm=Math.max(2,Math.round(s.box*sampleRate))
  this.tones=s.form.map(([hz,g,q])=>{const w=TAU*hz/sampleRate,a=Math.sin(w)/2/q,k=1+a;return {b:a/k*g*2,c:-2*Math.cos(w)/k,d:(1-a)/k,x1:0,x2:0,y1:0,y2:0}})
  const w=TAU*s.intake[0]/sampleRate,a=Math.sin(w)/2/1.6,k=1+a;this.air={b:a/k*2,c:-2*Math.cos(w)/k,d:(1-a)/k,x1:0,x2:0,y1:0,y2:0}
 }
 ring(f,x){const y=f.b*(x-f.x2)-f.c*f.y1-f.d*f.y2;f.x2=f.x1;f.x1=x;f.y2=f.y1;f.y1=y;return y}
 shift(way,rpm){
  const s=this.s;if(s.electric)return
  // The gears meeting: a thud through the body and a metallic knock, heaviest in single-clutch and manual boxes.
  this.clunk=s.clunk*(way>0?1:.7);this.thump=0;this.off=true
  if(way>0&&s.valve&&s.cut>.1&&this.boost>.45){this.valve=this.boost*s.valve*.8;this.flutter=0}
  // Up: the spark is cut while the next gear engages, and unburnt fuel lights in the
  // exhaust. Down: a blip of throttle matches the revs.
  if(way>0){this.cut=s.cut;this.kick=s.crack*Math.min(1,this.load*1.4)}
  else{this.kick=.35*s.crack;if(s.crackle>.2&&rpm>.35*this.goal.redline)this.pop(2+Math.floor(Math.random()*3*s.crackle),.5)}
 }
 pop(n,power){let t=.02;for(let i=0;i<n;i++){t+=.018+Math.random()*.075;this.pops.push([this.time+t,power*(.5+Math.random()*.7),.0025+Math.random()*.005])}}
 process(_,out){
  const L=out[0][0],R=out[0][1]||L,s=this.s;if(!s)return true
  const g=this.goal,n=s.fire.length,dt=1/sampleRate,limit=!s.electric&&g.rpm>g.redline*.988&&g.load>.55
  const was=this.load;let lifted=was-g.load>.35
  if(lifted&&!this.off){
   this.off=true
   // Lifting at high revs: fuel burns off in the pipes, and the turbo dumps its pressure.
   const hot=this.rpm/g.redline;if(s.crackle&&hot>.42)this.pop(Math.round((2+9*Math.random())*s.crackle*hot),.55+.35*s.crackle)
   if(s.valve&&this.boost>.4){this.valve=this.boost*s.valve;this.flutter=0}
  }else if(g.load>.5)this.off=false
  for(let k=0;k<L.length;k++){
   this.time+=dt
   this.rpm+=(g.rpm-this.rpm)*.0019;this.load+=(g.load-this.load)*.0032;this.boost+=(g.boost-this.boost)*(g.boost>this.boost?.00012:.00035)
   const noise=Math.random()*2-1;this.n+=(noise-this.n)*.35
   const hz=this.rpm/60,load=this.load
   let y=0,wide=0
   if(s.electric){
    // Permanent magnet motors: the pole passing note, its overtones, the reduction gear and the inverter.
    this.motor+=hz*4*dt;this.gear+=hz*1.63*dt;if(this.motor>1e4)this.motor-=1e4;if(this.gear>1e4)this.gear-=1e4
    const m=this.motor*TAU,q=this.gear*TAU,a=.2+.8*Math.abs(load),v=Math.min(1,hz/40)
    y=(Math.sin(m)*.2+Math.sin(m*2+.6)*.1*a+Math.sin(m*3)*.05*a+Math.sin(q)*.13+Math.sin(q*2.02)*.07*a+Math.sin(m*.5)*.16*a)*a*v
    this.crank+=(9200+hz*2)*dt;y+=Math.sin(this.crank*TAU)*.004*a*v+this.n*.012*a*v
    y*=s.gain;L[k]=y;if(R!==L)R[k]=y*.96+this.n*.002;continue
   }
   this.phase+=hz/2*dt;const turn=this.phase>=1;if(turn)this.phase-=1
   // The limiter cuts the spark in short bursts; a gearshift cuts it once.
   if(this.cut>0)this.cut-=dt
   const stutter=limit&&(this.time*s.limiter%1)<.42,dead=this.cut>0||stutter
   if(limit&&stutter&&!this.stut&&s.crackle>.3&&Math.random()<.5)this.pop(1,.45*s.crackle);this.stut=stutter
   const width=s.width*(.026+.02*(1-load)),power=dead?.1:.42+.58*load
   let a=0,b=0,intake=0
   for(let c=0;c<n;c++){
    let p=this.phase-s.fire[c];if(p<0)p+=1
    if(p<this.at[c]){const calm=1-Math.min(1,this.rpm/2600);this.amp[c]=this.trim[c]*(1+(Math.random()-.5)*(s.rough*2+(1-load)*.2+calm*s.lope));if(this.kick>.02){this.amp[c]*=1+this.kick*1.7;this.kick*=.72}}
    this.at[c]=p
    if(p<width*3.2){
     // Blow-down: a steep pressure front, then the pipe pulls back.
     const x=p/width,e=x<1?Math.sin(Math.PI*Math.pow(x,.72)):-.36*Math.sin((x-1)/2.2*Math.PI),v=e*this.amp[c]*(1+this.n*(.18+.5*load))
     if(s.bank[c])b+=v;else a+=v
    }
    // The intake stroke opens half a cycle later.
    let o=p-.5;if(o<0)o+=1;if(o<.16)intake+=Math.sin(o/.16*Math.PI)
   }
   while(this.pops.length&&this.pops[0][0]<this.time){const q=this.pops.shift();this.bang=q[1];this.fade=Math.exp(-dt/q[2])}
   if(this.bang>.004){const v=this.bang*(noise*1.5+.55);a+=v;b+=v*.8;this.bang*=this.fade}
   const i=this.i=this.i+1&4095,ra=this.pa[i-this.da&4095],rb=this.pb[i-this.db&4095]
   this.la+=(ra-this.la)*(.34+.34*load);this.lb+=(rb-this.lb)*(.34+.34*load)
   const pa=this.pa[i]=a*power-this.la*s.echo,pb=this.pb[i]=b*power-this.lb*s.echo
   // Both banks meet in the silencer.
   const j=this.time*sampleRate&8191,mix=pa+pb,rm=this.box[j-this.dm&8191];this.lm+=(rm-this.lm)*.3;this.box[j]=mix*.6+this.lm*.42
   let raw=mix*(1-s.mute)+this.box[j]*s.mute*1.3
   for(const f of this.tones)raw+=this.ring(f,raw)
   raw+=this.ring(this.air,(intake-n*.1)*(.25+this.n*.4))*s.intake[1]*load*Math.min(1.2,this.rpm/4200)
   let v=Math.tanh(raw*(.95+1.5*load*s.tone))
   this.hp=.9955*(this.hp+v-this.hx);this.hx=v
   const cut=Math.min(.9,.07+s.bright*.13+this.rpm/9000*.62*(.35+.65*load)*s.bright);this.lp+=(this.hp-this.lp)*cut;this.lp2+=(this.lp-this.lp2)*Math.min(.95,cut*1.7)
   y=this.lp2*(.5+.5*Math.max(load,dead?.5:0,this.bang>.1?.7:0))
   // Forced induction, transmission whine and valve gear.
   const boost=this.boost
   if(s.turbo){this.whine+=(1500+boost*7400+this.rpm*.32)*dt;y+=(Math.sin(this.whine*TAU)*.011+this.n*.026*load)*boost*boost*s.turbo}
   if(s.blower){this.blow+=hz*s.blower[0]*dt;const q=this.blow*TAU,w=s.blower[1]*(.18+.82*load)*Math.min(1,this.rpm/2600);y+=(Math.sin(q)*.052+Math.sin(q*2)*.03+Math.sin(q*3+.4)*.012)*w}
   if(s.gear){this.gear+=g.speed*s.gear[0]*dt;y+=(Math.sin(this.gear*TAU)*.03+Math.sin(this.gear*TAU*2)*.012)*s.gear[1]*Math.min(1,g.speed/9)*(.4+.6*load)}
   if(s.hybrid){this.motor+=g.speed*46*dt;y+=Math.sin(this.motor*TAU)*.012*s.hybrid*Math.min(1,g.speed/6)*(.3+.7*load)}
   if(this.valve>.01){this.flutter+=dt*(30-12*this.valve);const f=s.flutter?.5+.5*Math.sin(this.flutter*TAU):1;y+=(noise-this.n)*.1*this.valve*f;this.valve*=1-dt*(s.flutter?6:8.5)}
   y+=(noise-this.n)*.0045*(.4+.6*this.rpm/g.redline)*(((this.phase*n*2)%1)<.12?2.2:.35)*s.ticks
   if(this.clunk>.004){this.thump+=dt;const w=this.clunk;y+=Math.sin(this.thump*TAU*(64+40*Math.exp(-this.thump*60)))*.34*w*Math.exp(-this.thump*26)+(this.thump>.012?noise*.2*w*Math.exp(-(this.thump-.012)*170)+Math.sin(this.thump*TAU*1730)*.05*w*Math.exp(-(this.thump-.012)*110):0);if(this.thump>.3)this.clunk=0}
   // Reverse gears are cut straight, so they howl.
   if(g.back)y+=Math.sin((this.knock+=g.speed*118*dt)*TAU)*.035*Math.min(1,g.speed/4)
   if(g.crank){this.crank+=(172+26*Math.sin(this.time*52))*dt;y=y*.5+(((this.crank%1)-.5)*.06+this.n*.05)}
   wide=(pa-pb)*.05*s.gain*(.4+.6*load);y*=s.gain
   L[k]=y+wide;if(R!==L)R[k]=y-wide
  }
  return true
 }
}
registerProcessor('engine',Engine)`
const even=n=>Array.from({length:n},(_,i)=>i/n)
// Which exhaust each firing goes to, in firing order.
const layouts={
 // Cross-plane V8: two pulses in a row on one side, then the other. That is the burble.
 cross:{fire:even(8),bank:[0,1,1,0,1,0,0,1]},
 // HEMI firing order 1-8-4-3-6-5-7-2.
 hemi:{fire:even(8),bank:[0,1,1,0,1,0,0,1].map((v,i)=>[0,1,1,0,1,0,0,1][(i+2)%8])},
 // Flat-plane V8: the sides take turns, like two four-cylinder engines.
 flat:{fire:even(8),bank:[0,1,0,1,0,1,0,1]},
 // The 90 degree V10 shares its crankpins, so it fires 54 and 90 degrees apart.
 v10:{fire:even(10).map((f,i)=>f+(i%2?-.025:0)),bank:[0,1,0,1,0,1,0,1,0,1]},
 v12:{fire:even(12),bank:[0,1,0,1,0,1,0,1,0,1,0,1]},
 six:{fire:even(6),bank:[0,1,0,1,0,1]},
 four:{fire:even(4),bank:[0,0,0,0]},
 // Two rotors, each firing once per turn of the shaft, with long, overlapping exhausts.
 rotary:{fire:even(4),bank:[0,0,0,0],width:1.75}
}
// pipe: echo time of each side in seconds. box: the same for the silencer. mute: how much goes through it.
// form: the tones the exhaust favours as [Hz, strength, sharpness]. intake: [Hz, strength].
// blower: supercharger whine as [turns times lobes per engine turn, strength]. gear: [Hz per m/s, strength].
// clunk: how hard the gears meet. cut: how long the spark is off in an upshift. crack: the bang that follows. limiter: cuts per second.
const base={width:1,echo:.55,box:.0118,mute:.4,uneven:.05,rough:.05,lope:.12,tone:.6,bright:.8,intake:[420,.1],turbo:0,valve:0,flutter:0,crackle:.2,cut:.06,crack:.5,limiter:19,ticks:1,clunk:.35,gain:1}
const voice=(layout,own)=>({...base,...layouts[layout],...own})
export const voices={
 highland:voice('cross',{pipe:[.0068,.0079],form:[[96,.9,1.4],[290,.5,1.6],[900,.22,1.4]],tone:.62,rough:.08,bright:.62,turbo:.45,crackle:.35,cut:.1,crack:.45,clunk:0.5,gain:0.66}),
 g63:voice('cross',{pipe:[.0056,.0065],form:[[104,1.1,1.5],[318,.62,1.8],[980,.3,1.5]],tone:.82,rough:.08,bright:.72,mute:.28,turbo:.4,crackle:.85,cut:.1,crack:.8,clunk:0.4,gain:0.6}),
 raptor:voice('six',{pipe:[.0071,.0077],form:[[112,.8,1.5],[335,.5,1.6],[1050,.2,1.3]],tone:.52,rough:.08,bright:.6,turbo:1.1,valve:.55,crackle:.3,cut:.13,crack:.35,clunk:0.5,gain:0.76}),
 huracan:voice('v10',{pipe:[.0031,.0034],form:[[395,.6,1.8],[1180,.7,2.2],[2900,.42,1.8]],tone:1,bright:1.25,mute:.16,rough:.03,intake:[620,.34],crackle:.9,cut:.045,crack:1,limiter:24,clunk:0.45,gain:0.55}),
 mini:voice('four',{pipe:[.0049,.0051],form:[[175,.6,1.6],[520,.5,1.8],[1500,.25,1.5]],tone:.55,turbo:.8,valve:.5,crackle:.5,cut:.17,crack:.4,clunk:0.5,gain:0.94}),
 spyder918:voice('flat',{pipe:[.0027,.0029],form:[[430,.6,1.8],[1290,.75,2.2],[3050,.5,1.8]],tone:1,bright:1.3,mute:.08,rough:.035,intake:[680,.3],crackle:.55,cut:.045,crack:.9,limiter:26,hybrid:.7,gain:0.57}),
 p1:voice('flat',{pipe:[.0036,.0039],form:[[250,.7,1.6],[770,.6,2],[1950,.32,1.6]],tone:.85,bright:1,mute:.22,turbo:2.1,valve:1,flutter:1,crackle:.6,cut:.045,crack:.8,limiter:24,hybrid:.6,gain:0.6}),
 senna:voice('flat',{pipe:[.0032,.0035],form:[[285,.8,1.6],[860,.68,2.1],[2250,.4,1.7]],tone:.98,bright:1.1,mute:.1,turbo:1.4,valve:.8,intake:[540,.3],crackle:.8,cut:.045,crack:1,limiter:24,gain:0.55}),
 sian:voice('v12',{pipe:[.0026,.0028],form:[[500,.62,1.9],[1420,.8,2.4],[3250,.52,1.9]],tone:1,bright:1.35,mute:.1,rough:.025,uneven:.035,intake:[720,.36],crackle:1,cut:.052,crack:1.25,limiter:26,gear:[34,.4],hybrid:.3,clunk:1,gain:0.53}),
 centenario:voice('v12',{pipe:[.0028,.0030],form:[[470,.66,1.9],[1340,.76,2.3],[3050,.46,1.9]],tone:1,bright:1.3,mute:.12,rough:.028,uneven:.04,intake:[690,.36],crackle:1,cut:.052,crack:1.25,limiter:26,gear:[34,.4],clunk:1,gain:0.51}),
 lykan:voice('six',{pipe:[.0041,.0044],form:[[205,.8,1.6],[640,.6,1.9],[1750,.3,1.6]],tone:.82,bright:.9,mute:.2,uneven:.09,turbo:1.6,valve:1,crackle:.6,cut:.07,crack:.8,limiter:20,clunk:0.7,gain:0.62}),
 f8:voice('flat',{pipe:[.0033,.0036],form:[[320,.66,1.7],[985,.72,2.2],[2500,.4,1.7]],tone:.95,bright:1.12,mute:.18,turbo:.7,valve:.35,intake:[560,.24],crackle:.65,cut:.045,crack:.95,limiter:25,gain:0.54}),
 m570s:voice('flat',{pipe:[.0038,.0041],form:[[235,.68,1.6],[720,.58,2],[1820,.3,1.6]],tone:.82,bright:.95,mute:.26,turbo:1.3,valve:.7,crackle:.55,cut:.05,crack:.75,limiter:23,gain:0.62}),
 r8:voice('v10',{pipe:[.0034,.0037],form:[[360,.58,1.7],[1080,.62,2.1],[2650,.34,1.7]],tone:.92,bright:1.12,mute:.24,rough:.03,intake:[590,.3],crackle:.7,cut:.05,crack:.85,limiter:24,gain:0.53}),
 turbos:voice('six',{pipe:[.0045,.0048],form:[[182,.78,1.6],[565,.56,1.9],[1560,.26,1.6]],tone:.72,bright:.82,mute:.34,uneven:.08,turbo:1.5,valve:.6,crackle:.35,cut:.045,crack:.55,limiter:21,gain:0.67}),
 amggt:voice('cross',{pipe:[.0053,.0062],form:[[122,1.05,1.6],[368,.66,1.9],[1120,.34,1.6]],tone:.88,bright:.82,mute:.2,rough:.07,turbo:.45,crackle:1.2,cut:.07,crack:1.05,clunk:0.4,gain:0.58}),
 vantage:voice('cross',{pipe:[.0050,.0058],form:[[134,.95,1.6],[415,.7,1.9],[1290,.36,1.6]],tone:.85,bright:.86,mute:.22,rough:.065,turbo:.4,crackle:.95,cut:.1,crack:.8,clunk:0.45,gain:0.56}),
 granturismo:voice('cross',{pipe:[.0042,.0048],form:[[198,.8,1.7],[610,.78,2.1],[1920,.44,1.7]],tone:.95,bright:1.05,mute:.12,rough:.05,intake:[470,.3],crackle:.6,cut:.1,crack:.85,limiter:21,clunk:0.8,gain:0.58}),
 sl63:voice('cross',{pipe:[.0060,.0069],form:[[108,1,1.6],[325,.58,1.8],[980,.26,1.5]],tone:.76,bright:.7,mute:.36,rough:.065,turbo:.4,crackle:.75,cut:.08,crack:.7,gain:0.58}),
 polestar1:voice('four',{pipe:[.0055,.0058],form:[[125,.8,1.5],[380,.22,1.5],[1200,.08,1.3]],tone:.38,bright:.55,mute:.62,turbo:.7,blower:[13.2,.22],crackle:0,cut:.12,crack:.2,hybrid:1.6,clunk:0.3,gain:.86}),
 m3e46:voice('six',{pipe:[.0039,.0043],form:[[218,.7,1.7],[655,.66,2],[2280,.58,2.4]],tone:.9,bright:1.12,mute:.2,uneven:.13,rough:.07,intake:[510,.5],crackle:.25,cut:.18,crack:.35,limiter:17,clunk:0.9,gain:0.63}),
 m4:voice('six',{pipe:[.0047,.0051],form:[[158,.78,1.6],[480,.62,1.9],[1480,.34,1.7]],tone:.8,bright:.88,mute:.28,uneven:.07,turbo:.7,valve:.3,crackle:.85,cut:.055,crack:.85,limiter:20,clunk:0.35,gain:0.62}),
 rx7:voice('rotary',{pipe:[.0043,.0046],form:[[190,.7,1.5],[640,.8,2],[2050,.5,1.9]],tone:.95,bright:1.1,mute:.16,rough:.13,lope:.75,turbo:1.3,valve:1.1,flutter:1,crackle:.8,cut:.18,crack:.6,limiter:15,clunk:0.9,gain:0.65}),
 gt500:voice('cross',{pipe:[.0055,.0064],form:[[118,1.05,1.6],[356,.7,1.9],[1150,.36,1.6]],tone:.95,bright:.88,mute:.14,rough:.075,blower:[9.6,.75],crackle:.8,cut:.055,crack:1,limiter:20,clunk:0.4,gain:0.55}),
 hellcat:voice('hemi',{pipe:[.0070,.0082],form:[[84,1.2,1.6],[252,.68,1.8],[800,.3,1.5]],tone:.95,bright:.74,mute:.16,rough:.1,lope:.3,blower:[11.8,1.5],crackle:.7,cut:.1,crack:.85,limiter:17,clunk:0.55,gain:0.61}),
 charger:voice('hemi',{pipe:[.0074,.0086],form:[[80,1.15,1.6],[240,.64,1.8],[760,.28,1.5]],tone:.88,bright:.7,mute:.2,rough:.1,lope:.32,intake:[300,.22],crackle:.5,cut:.11,crack:.7,limiter:17,clunk:0.55,gain:0.65}),
 typer:voice('four',{pipe:[.0053,.0056],form:[[168,.62,1.6],[505,.5,1.8],[1480,.24,1.5]],tone:.6,bright:.78,mute:.36,turbo:1.2,valve:.85,crackle:.3,cut:.17,crack:.35,limiter:18,clunk:0.8,gain:0.84}),
 astra:voice('four',{pipe:[.0058,.0061],form:[[142,.75,1.6],[430,.58,1.8],[1250,.26,1.5]],tone:.68,bright:.74,mute:.28,turbo:1.1,valve:.9,flutter:1,crackle:.45,cut:.19,crack:.4,limiter:17,clunk:0.9,gain:0.78}),
 cooper68:voice('four',{width:.72,pipe:[.0060,.0063],form:[[190,.4,1.5],[610,.95,2.1],[1750,.8,2]],tone:.7,bright:.86,mute:.24,uneven:.24,rough:.12,lope:.4,intake:[380,.55],crackle:.45,cut:.28,crack:.3,limiter:14,ticks:2.6,gear:[52,1.3],clunk:1.1,gain:0.76}),
 rrsport:voice('cross',{pipe:[.0074,.0085],form:[[92,.95,1.5],[276,.5,1.7],[840,.2,1.4]],tone:.66,bright:.58,mute:.5,rough:.06,blower:[9.2,.35],crackle:.45,cut:.11,crack:.5,clunk:0.35,gain:0.64}),
 defender:voice('six',{pipe:[.0077,.0081],form:[[98,.72,1.5],[300,.42,1.6],[900,.16,1.4]],tone:.42,bright:.52,mute:.56,turbo:.6,crackle:.05,cut:.13,crack:.25,clunk:0.35,gain:0.9}),
 plaid:{electric:true,fire:[0],bank:[0],pipe:[.004,.004],form:[],intake:[400,0],uneven:0,box:.01,gain:1.9}
}
