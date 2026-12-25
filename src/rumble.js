// What the hands feel through a controller. It rests on tarmac and speaks up only when something happens: loose
// ground and drifts in the grips; a stab of throttle, wheelspin and the rev limit in the right trigger; hard braking
// in the left one. Kerbs, landings and crashes come as knocks. Strong is the heavy motor in the left grip, weak the
// fine one in the right.
const {abs,min,max,sin,floor,atan2}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v))
// Ground under the tyres: heavy and fine share, metres from one knock to the next, how uneven it is.
export const feels={
 asphalt:[0,0,.5,.2],pad:[0,0,.5,.2],dirt:[.20,.34,.9,.75],gravel:[.26,.55,.45,.9],clay:[.18,.24,1.3,.6],grass:[.20,.20,1.6,.8],
 scrub:[.30,.32,1.1,.9],rocks:[.62,.42,.8,1],logs:[.7,.3,1.1,1],water:[.24,.12,2.4,.5],mud:[.34,.10,2.1,.6],slush:[.30,.08,2.4,.6],
 sand:[.24,.12,2.6,.4],ash:[.2,.16,2,.4],snow:[.14,.10,2.8,.4],ice:[0,0,3,.2]
}
const grain=k=>{const v=sin(k*127.1)*43758.5453;return v-floor(v)}
export class Rumble{
 constructor(){this.level=1;this.hits=[];this.way=0;this.time=0;this.sent=0;this.last=null;this.eased=0;this.over=0;this.air=0;this.out={strong:0,weak:0,left:0,right:0}}
 // A single knock, now, on top of the rest.
 hit(force,ms=70){this.hits.push([force,ms/1000,ms/1000]);if(this.hits.length>6)this.hits.shift()}
 // m: the car. road: its wheels touch a kerb. dt in seconds.
 mix(m,{kerb=false,live=true}={},dt=.016){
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
    if(kerb&&v>3){const beat=sin(this.way*Math.PI*2/max(.9,v*.05))>0?1:.25;strong+=.42*beat;weak+=.5*beat}
    // A drift: from eight degrees sideways, growing with the angle.
    const drift=clamp((atan2(abs(m.slip),max(v,1))*57.3-8)/14)*clamp((v-5)/5)
    if(drift){strong+=(.12+.22*drift)*clamp(drift*4);weak+=(.2+.35*drift)*clamp(drift*4)*(.7+.3*sin(this.time*140))}
    // A sudden stab of throttle pushes back through the trigger and fades within a second. Wheelspin chatters.
    const push=clamp((d.throttle-this.eased-.3)/.4),spin=(m.sliding||0)*(m.burnt?max(.12,1-m.burnt/1.3):1)
    right+=.75*push*(.7+.3*grain(floor(this.time*28)));if(spin>.15)right+=.6*spin*(.4+.6*grain(floor(this.time*26)))
    // Hard braking: the pedal pulses as the anti-lock system works. Loose ground sets it off sooner.
    const held=clamp(((d.pedal||0)-.7)/.2)*clamp((v-4)/4),grip=a>.05?1:clamp((abs(m.ax)-6)/3)
    if(held>0)left+=(.12+.68*grip*(sin(this.time*Math.PI*2*13)>0?1:.15))*held
    if(this.air>.22)this.hit(clamp(this.air*.9,.3,1),150);this.air=0
   }else this.air+=dt
   this.eased+=(d.throttle-this.eased)*min(1,dt*1.8)
   // The rev limit stutters in the throttle, with a touch in the hand. An automatic only brushes it as it changes up.
   this.over=d.rpm/c.redline>.985&&d.throttle>.5&&(c.gears?.length??2)>1?this.over+dt:0
   if(this.over>.13){const cut=sin(this.time*Math.PI*2*15)>0?1:0;right+=.8*cut;weak+=.22*cut}
  }
  for(const h of this.hits){const f=h[0]*max(0,h[1]/h[2])**.5;strong+=f;weak+=f*.6;h[1]-=dt}
  this.hits=this.hits.filter(h=>h[1]>0)
  // The motors hardly turn below a few percent, and shake the wrists above eighty.
  const limit=x=>{x=x*this.level;return x<.02?0:min(1,x<.6?x:.6+(x-.6)*.55)}
  o.strong=limit(strong);o.weak=limit(weak);o.left=limit(left);o.right=limit(right);return o
 }
 // Hand the mix to the controller about 25 times a second, and only when there is something new.
 send(pad,now){
  if(!pad||now-this.sent<38)return
  // The Mac app shakes an Xbox controller on a cable itself: macOS drops what the browser part sends to it.
  const app=globalThis.driveApp,cable=app?.cable?.()&&!/054c|playstation|dualshock|dualsense/i.test(pad.id),a=pad.vibrationActuator
  if(!cable&&!a?.playEffect)return
  const o=this.out,still=!(o.strong||o.weak||o.left||o.right)
  if(still&&!this.last)return
  this.sent=now;this.last=still?null:o
  const quiet=p=>p?.catch?.(()=>{})
  try{
   // Its motors are hardly felt at low strengths, so gentle ground is lifted there and knocks stay as they are.
   if(cable)return app.rumble(...[o.strong,o.weak,o.left,o.right].map(x=>x**.7))
   if(still)return void quiet(a.reset?.()??a.playEffect('dual-rumble',{duration:20,strongMagnitude:0,weakMagnitude:0}))
   const both={startDelay:0,duration:110,strongMagnitude:o.strong,weakMagnitude:o.weak}
   if(this.plain||!(a.effects?.includes('trigger-rumble')))quiet(a.playEffect('dual-rumble',both))
   else a.playEffect('trigger-rumble',{...both,leftTrigger:o.left,rightTrigger:o.right})?.catch?.(()=>{this.plain=true})
  }catch{this.plain=true}
 }
 stop(pad){this.hits=[];this.out.strong=this.out.weak=this.out.left=this.out.right=0;this.sent=-1e9;this.send(pad,performance.now())}
}
