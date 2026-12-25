// What the hands feel through a controller: one steady mix of road, tyres, brakes and engine,
// with single knocks on top. Strong is the heavy motor in the left grip, weak the fine one in
// the right. The motors behind the triggers, where a controller has them, carry brakes and wheelspin.
const {abs,min,max,sin,exp,floor}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v))
// Ground under the tyres: heavy and fine share, metres from one knock to the next, how uneven it is.
export const feels={
 asphalt:[0,.035,.5,.2],pad:[0,.03,.5,.2],dirt:[.20,.34,.9,.75],gravel:[.26,.55,.45,.9],clay:[.18,.24,1.3,.6],grass:[.20,.20,1.6,.8],
 scrub:[.30,.32,1.1,.9],rocks:[.62,.42,.8,1],logs:[.7,.3,1.1,1],water:[.24,.12,2.4,.5],mud:[.34,.10,2.1,.6],slush:[.30,.08,2.4,.6],
 sand:[.24,.12,2.6,.4],ash:[.2,.16,2,.4],snow:[.14,.10,2.8,.4],ice:[0,.05,3,.2]
}
const grain=k=>{const v=sin(k*127.1)*43758.5453;return v-floor(v)}
export class Rumble{
 constructor(){this.level=1;this.hits=[];this.way=0;this.time=0;this.sent=0;this.last=null;this.gear=1;this.kick=0;this.air=0;this.out={strong:0,weak:0,left:0,right:0}}
 // A single knock, now, on top of the rest.
 hit(force,ms=70){this.hits.push([force,ms/1000,ms/1000]);if(this.hits.length>6)this.hits.shift()}
 // m: the car. road: its wheels touch a kerb. dt in seconds.
 mix(m,{kerb=false,hand=false,live=true}={},dt=.016){
  const o=this.out;this.time+=dt;let strong=0,weak=0,left=0,right=0
  if(live&&!m.stuck){
   const v=abs(m.speed),d=m.drive,c=m.spec,wheels=max(...d.wheel.map(abs))*c.tyre;this.way+=max(v,min(wheels,v+9)*.6)*dt
   const pace=clamp(v/22)**.65,touch=m.contacts
   if(m.ground){
    // Loose ground is felt grain by grain: every knock a little different, closer together the faster you go.
    let a=0,b=0,gap=0,wild=0,n=0
    const kinds=touch.length?touch.map(t=>t.kind):[m.surface]
    for(const k of kinds){const f=feels[k]||feels.asphalt;a+=f[0];b+=f[1];gap+=f[2];wild+=f[3];n++}
    a/=n;b/=n;gap/=n;wild/=n
    const k=this.way/max(gap,v*.045),i=floor(k),t=k-i,knock=(1-t)**1.5*((1-wild)+wild*1.5*grain(i)),fine=.55+.45*grain(floor(this.way*3.1+this.time*24))
    strong+=a*pace*(.35+.9*knock);weak+=b*pace*fine
    // Springs working over bumps, dips and joints.
    strong+=clamp((m.roughness-.006)*11,0,.55)*clamp(v/5)
    if(kerb&&v>3){const beat=sin(this.way*Math.PI*2/max(.9,v*.05))>0?1:.25;strong+=.42*beat;weak+=.5*beat}
    // Tyres past their grip: a fine tremble that grows with the slide.
    const slide=clamp(m.skid||0)*clamp((v-2)/7),side=clamp((abs(m.slip)-1.6)/9)*clamp(v/8)
    weak+=.36*max(slide,side)*(.75+.25*sin(this.time*140));strong+=.16*side
    // Wheels spinning under power shake the seat and the throttle.
    const spin=m.sliding||0;strong+=.2*spin*(.6+.4*grain(floor(this.time*21)));weak+=.24*spin;right+=.7*spin*(.5+.5*grain(floor(this.time*26)))
    // Hard braking: the pedal pulses as the anti-lock system works. Loose ground sets it off sooner.
    const pedal=d.pedal||0,held=clamp((pedal-.55)/.35)*clamp((v-3)/6),grip=a>.05?1:clamp((abs(m.ax)-7)/4)
    if(held>0){const abs_=sin(this.time*Math.PI*2*13)>0?1:.2;strong+=.24*held*grip*abs_;left+=(.16+.62*grip*abs_)*held}
    if(hand&&v>3){strong+=.13;weak+=.12}
    if(this.air>.22)this.hit(clamp(this.air*.9,.3,1),150);this.air=0
   }else this.air+=dt
   // Engine: a murmur at idle, a buzz near the red line and a stutter on the limiter.
   const rev=clamp(d.rpm/c.redline);if(v<1.2)strong+=.035*(1-clamp(rev*1.5-.4))
   weak+=.09*clamp((rev-.72)/.28)*clamp(d.throttle*1.5);if(rev>.985&&d.throttle>.5){weak+=.24*(sin(this.time*Math.PI*2*15)>0?1:0);right+=.4*(sin(this.time*Math.PI*2*15)>0?1:0)}
   if(d.gear!==this.gear){if(d.gear>0&&this.gear>0&&v>2)this.kick=clamp(.16+.3*d.throttle,.16,.42);this.gear=d.gear}
   strong+=this.kick;right+=this.kick*.7;this.kick*=exp(-dt*22)
   // Wind and speed: hardly there below 200 km/h.
   weak+=.09*clamp((v-50)/40)
  }
  for(const h of this.hits){const f=h[0]*max(0,h[1]/h[2])**.5;strong+=f;weak+=f*.6;h[1]-=dt}
  this.hits=this.hits.filter(h=>h[1]>0)
  // The motors hardly turn below a few percent, and shake the wrists above eighty.
  const limit=x=>{x=x*this.level;return x<.02?0:min(1,x<.6?x:.6+(x-.6)*.55)}
  o.strong=limit(strong);o.weak=limit(weak);o.left=limit(left);o.right=limit(right);return o
 }
 // Hand the mix to the controller about 25 times a second, and only when there is something new.
 send(pad,now){
  const a=pad?.vibrationActuator;if(!a?.playEffect||now-this.sent<38)return
  const o=this.out,still=!(o.strong||o.weak||o.left||o.right)
  if(still&&!this.last)return
  this.sent=now;this.last=still?null:o
  const quiet=p=>p?.catch?.(()=>{})
  try{
   if(still)return void quiet(a.reset?.()??a.playEffect('dual-rumble',{duration:20,strongMagnitude:0,weakMagnitude:0}))
   const both={startDelay:0,duration:110,strongMagnitude:o.strong,weakMagnitude:o.weak}
   if(this.plain||!(a.effects?.includes('trigger-rumble')))quiet(a.playEffect('dual-rumble',both))
   else a.playEffect('trigger-rumble',{...both,leftTrigger:o.left,rightTrigger:o.right})?.catch?.(()=>{this.plain=true})
  }catch{this.plain=true}
 }
 stop(pad){this.hits=[];this.out.strong=this.out.weak=this.out.left=this.out.right=0;this.sent=-1e9;this.send(pad,performance.now())}
}
