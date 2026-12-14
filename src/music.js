// A small, original score for the island. The Web Audio clock keeps the
// eighth notes in time even when a new part of the landscape is loading.
const bars=[
 [38,57,61,64,66],[38,57,61,64,69],[35,54,57,62,64],[35,54,59,62,66],
 [31,55,59,62,69],[31,55,59,62,66],[33,55,59,62,64],[33,55,57,61,64],
 [30,54,57,61,64],[35,54,57,62,66],[28,55,59,62,66],[28,55,59,62,64],
 [31,55,59,62,66],[33,57,59,62,64],[38,57,61,64,66],[38,57,59,62,64]
]
const melody=[
 [0,2,69],[0,5,73],[1,0,76],[1,3,73],[1,6,69],[2,4,66],[2,7,69],[3,2,71],
 [4,2,74],[4,6,71],[5,1,69],[5,4,66],[6,2,64],[7,4,69],[7,6,73],
 [8,0,76],[8,5,78],[9,0,74],[9,3,71],[10,4,69],[10,7,71],[11,1,66],[11,5,64],
 [12,2,66],[12,4,69],[12,6,71],[13,0,73],[13,5,69],[14,2,66],[14,5,64],[15,0,62]
]
const tick=30/78
export class Music{
 constructor(){this.active=false;this.index=0;this.next=.085}
 setup(){
 const c=this.c=new AudioContext(),out=this.out=c.createGain(),bus=this.bus=c.createBiquadFilter()
 bus.type='lowpass';bus.frequency.value=2900;bus.connect(out)
 out.gain.value=.0001;out.connect(c.destination)
 const delay=c.createDelay(),echo=c.createGain(),tone=c.createBiquadFilter()
 delay.delayTime.value=tick*1.5;echo.gain.value=.21;tone.frequency.value=1320
 bus.connect(delay);delay.connect(tone);tone.connect(echo);echo.connect(delay);echo.connect(out)
 this.next=c.currentTime+.06
 }
 voice(midi,time,amp,length,pan,soft=false){
 const c=this.c,p=c.createStereoPanner()
 p.pan.value=pan;p.connect(this.bus)
 for(let [partial,level,decay] of (soft?[[1,1,1],[1.003,.27,.87],[2,.091,.52]]:[[1,1,1],[2,.25,.49],[3.007,.095,.23],[5.01,.04,.16]])){
 const osc=c.createOscillator(),gain=c.createGain(),end=time+length*decay
 osc.frequency.value=440*2**((midi-69)/12)*partial
 gain.gain.setValueAtTime(.00001,time)
 gain.gain.linearRampToValueAtTime(level*amp,time+(soft?.31:.019))
 gain.gain.exponentialRampToValueAtTime(.00001,end)
 osc.connect(gain);gain.connect(p);osc.start(time);osc.stop(end+.02)
 }
 }
 schedule(){
 if(!this.active)return
 const now=this.c.currentTime
 this.next=Math.max(this.next,now+.017)
 while(this.next<now+.65){
 const bar=Math.floor(this.index/8)%16,i=this.index%8,t=this.next,chord=bars[bar]
 if(!i){
 this.voice(chord[0],t,.16,4.7,0,true)
 chord.slice(1).forEach((m,k)=>this.voice(m,t+.036*k,.045,5.9,(k-1.5)*.24,true))
 }
 if(i===0||i===3||i===6)this.voice(chord[i===0?1:i===3?3:2],t,.063,2.4,-.23)
 const lead=melody.find(([b,k])=>b===bar&&k===i)
 if(lead)this.voice(lead[2],t,.094,i===0?3.3:2.31,.2)
 this.next+=tick;this.index++
 }
 }
 toggle(){
 if(!this.c)this.setup()
 this.active=!this.active
 clearTimeout(this.pause);clearInterval(this.timer)
 const c=this.c,level=this.out.gain
 level.cancelScheduledValues(c.currentTime)
 if(this.active){
 c.resume();level.setTargetAtTime(.49,c.currentTime,.11)
 this.schedule();this.timer=setInterval(()=>this.schedule(),115)
 }else{
 level.setTargetAtTime(.00001,c.currentTime,.031)
 this.pause=setTimeout(()=>c.suspend(),165)
 }
 return this.active
 }
 horn(){
 if(!this.hornCtx)this.hornCtx=new AudioContext()
 const c=this.hornCtx,t=c.currentTime
 c.resume()
 for(const hz of [350,440]){
 let o=c.createOscillator(),g=c.createGain()
 o.type='triangle';o.frequency.value=hz;o.connect(g);g.connect(c.destination)
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.12,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.42);o.start(t);o.stop(t+.43)
 }
 }
}
