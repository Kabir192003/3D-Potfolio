// Engine, gearbox, differentials, brakes and four tyres in SI units.
import {surfaces} from './cars.js'
const {abs,min,max,sign,sqrt,atan,sin,exp,hypot,PI}=Math
const clamp=(v,a,b)=>min(b,max(a,v)),RPM=30/PI
// Tyre curve with its peak at a normalised slip of 1, falling to .76 in a full slide.
const C=1.45,B=Math.tan(PI/2/C)
const curve=s=>sin(C*atan(B*s))
const SUB=4,CREEP=2.6
export class Drivetrain{
 // manual: the driver picks the forward gears, see change().
 constructor(spec){this.spec=spec;this.manual=false;this.reset()}
 reset(speed=0){
  this.wheel=[0,0,0,0].map(()=>speed/this.spec.tyre)
  this.gear=1;this.rpm=this.spec.idle;this.shifting=this.hold=0;this.air=0;this.ease=0;this.throttle=this.pedal=0
  this.slide=[0,0,0,0];this.clutch=0;this.time=0
 }
 torqueAt(rpm){
  const t=this.spec.torque;if(rpm<=t[0][0])return t[0][1]*max(.4,rpm/t[0][0])
  for(let i=1;i<t.length;i++)if(rpm<=t[i][0]){const [a,b]=t[i-1],[c,d]=t[i];return b+(d-b)*(rpm-a)/(c-a)}
  return 0
 }
 ratio(k=this.gear){const c=this.spec;return k<0?-c.reverse*c.final:c.gears[k-1]*c.final}
 // Pull at the wheels in a given gear, used to choose the best one.
 pull(k,axle){const r=this.ratio(k),rpm=abs(axle*r)*RPM;return rpm>this.spec.redline?0:this.torqueAt(max(rpm,this.spec.idle*1.6))*r}
 // One gear up or down by hand, at any speed: too low a gear drags the engine past its red line,
 // see step(). Returns why not when there is no such gear.
 change(way){
  const c=this.spec,k=this.gear+way
  if(this.gear<0||k<1)return 'low'
  if(k>c.gears.length)return 'top'
  this.gear=k;this.shifting=way>0?c.shift:min(.09,c.shift*.6);this.hold=0;this.down=way<0
  return ''
 }
 shiftGear(dt,speed,axle,gas,reverse,braking=0){
  const c=this.spec;this.hold-=dt;this.shifting=max(0,this.shifting-dt)
  if(reverse){if(speed<.8)this.gear=-1;return}
  if(this.gear<0){this.gear=1;return}
  // By hand the gear stays as chosen. Only at a stop does first go in by itself.
  if(this.manual){if(abs(speed)<.4&&gas<.05&&this.gear>1)this.gear=1;return}
  if(this.shifting>0||this.hold>0)return
  const road=max(speed,0)/c.tyre,rpm=road*this.ratio()*RPM
  // A lifted throttle keeps the gear, so the next press answers at once. Only a
  // relaxed cruise lets the revs settle.
  this.ease=gas>.6||braking>.1?0:min(1,this.ease+dt/(gas>.05?2.2:5))
  const up=c.redline*(gas>.85?.985:.93-.45*this.ease+.05*gas)
  // On full throttle a gear is held to the limiter while it still pulls harder than the next.
  const revs=max(rpm,gas>.5?axle*this.ratio()*RPM*.97:0)
  if(this.gear<c.gears.length&&revs>up&&rpm>up*.72&&(gas<=.85||revs>c.redline*1.004||this.pull(this.gear,min(road,c.redline/RPM/this.ratio()))<this.pull(this.gear+1,road)*1.12)){this.gear++;this.shifting=c.shift;this.hold=c.shift+.22;this.down=false;return}
  if(this.gear>1){
   const at=k=>road*this.ratio(k)*RPM,lower=at(this.gear-1)
   // Kick down when a lower gear pulls harder. Otherwise drop as the revs fall.
   // Both go straight to the right gear instead of stepping through the ones between.
   let k=this.gear
   if(gas>.6)while(k>1&&at(k-1)<c.redline*.9&&this.pull(k-1,road)>this.pull(k,road)*1.14)k--
   else{const low=braking>.1?.46:.4-.2*this.ease;while(k>1&&at(k)<c.redline*low&&at(k-1)<c.redline*.82)k--}
   if(k<this.gear){this.gear=k;this.shifting=min(.09,c.shift*.6);this.hold=.16;this.down=true}
  }
 }
 // wheels: {load,vx,vy,kind,grip,soft} for each corner, load 0 when it hangs in the air.
 // Returns the force along and across each tyre.
 // mode: 'armed' holds the car on its brakes while the engine waits at its launch revs. 'launch' is the getaway after that.
 // 'burn' sends everything to the rear wheels and lets them spin; with held the front brakes keep the car in place.
 step(dt,wheels,{gas=0,brake=0,hand=false,sport=false,speed=0,reverse=false,mode='',held=false}){
  const burn=mode==='burn',armed=mode==='armed',launch=mode==='launch';this.time+=dt
  if(burn){hand=false;brake=0}if(armed){brake=1;hand=false}if((burn||armed)&&this.gear!==1){this.gear=1;this.shifting=0}
  const c=this.spec,w=this.wheel,R=c.tyre
  this.throttle+=(gas-this.throttle)*(1-exp(-(gas>this.throttle?48:40)*dt))
  this.pedal+=(brake-this.pedal)*(1-exp(-(brake>this.pedal?90:60)*dt))
  const share=burn?[.5,0,.5,0]:[(1-c.split)/2,c.split/2,(1-c.split)/2,c.split/2]
  const axle=share.reduce((a,s,i)=>a+s*w[i],0)
  if(!burn&&!armed)this.shiftGear(dt,speed,axle,gas,reverse,brake)
  const ratio=this.ratio(),locked=axle*ratio*RPM
  // A slipping clutch or converter lets the engine rev ahead of the wheels at a start.
  const stall=c.idle+(c.launch-c.idle)*this.throttle*(armed||launch?1.3+(armed?.025*sin(this.time*23):0):sport?1.15:1),want=max(c.idle,locked,stall)
  // Wheels turning faster than the gear allows drag the engine past its red line. The clutch slips more and more,
  // so it ends a third above, and the engine holds the car back hard until the speed fits the gear.
  const over=max(0,locked/c.redline-1.02),top=c.redline*(1.02+.3*(1-exp(-over*1.6)))
  this.rpm+=(min(want,top)-this.rpm)*(1-exp(-(locked>stall?70:34)*dt))
  this.clutch=clamp(locked/max(this.rpm,1),0,1)
  const multiply=1+(c.converter-1)*clamp(1-this.clutch/.86,0,1)
  // Turbochargers need time to build pressure. The base torque is there at once.
  this.air+=(this.throttle-this.air)*(1-exp(-dt/(this.throttle>this.air?c.lag*(sport?.3:.36):.3)))
  if(launch)this.air=max(this.air,.96)
  const fill=c.spool+(1-c.spool)*clamp(this.air/max(this.throttle,.05),0,1)
  let engine=this.torqueAt(this.rpm)*this.throttle*fill*multiply*(launch?1.14:1)
  if(locked>c.redline)engine*=clamp(1-(locked-c.redline)/220,0,1)
  engine*=clamp((c.limit/3.6+.1-speed)/.5,0,1)*(reverse?clamp((11+speed)/2,0,1):1)
  // Spinning on the spot the driver holds the revs below the limit and the tyres below 85 km/h.
  if(burn){const top=min(c.redline*(.55+.31*this.throttle),23/R*abs(ratio)*RPM);engine*=clamp((top-locked)/(top*.1),0,1)}
  const cut=this.shifting>0?(this.down?.8:c.shift<.08?.82:.42):1
  // Engine braking on a closed throttle.
  const coast=max(1-this.throttle,min(1,over*8))*(1+5*min(over,1.2))*(.045+.05*this.rpm/c.redline)*c.torque.reduce((a,t)=>max(a,t[1]),0)*clamp(abs(locked)/c.idle-.6,0,1)
  // It never drags so hard that the driven tyres break away by themselves.
  const drag=min(coast*abs(ratio),c.mass*9.81*R*.24)/abs(ratio)
  let drive=hand||armed?0:(engine*cut-drag*sign(axle*ratio||1))*ratio*c.efficiency
  const peak=c.mass*9.81*R*c.brakes*this.pedal
  const out=wheels.map(()=>({fx:0,fy:0,slide:0}))
  const h=dt/SUB
  for(let n=0;n<SUB;n++){
   // Limited-slip differentials across each axle and between the axles.
   const front=(w[1]+w[3])/2,rear=(w[0]+w[2])/2,stiff=c.lock*c.mass*R*.9
   const centre=c.split>0&&c.split<1?clamp((rear-front)*stiff*.5,-stiff,stiff):0
   for(let i=0;i<4;i++){
    const q=wheels[i],f=i%2,mate=w[i^2]
    const s=surfaces[q.kind]||surfaces.asphalt,kp=c.peak[0]*s.slack,ap=c.peak[1]*s.slack
    const drives=share[i]>0,cross=drives?clamp((mate-w[i])*stiff*.35,-stiff*.5,stiff*.5):0
    const torque=drive*share[i]+cross+(f?centre:-centre)*.5
    const inertia=c.wheelInertia+(hand?0:share[i]*c.inertia*ratio*ratio*(this.clutch>.97?1:.25))
    const brakes=peak*(f?c.bias:1-c.bias)/2+(hand&&!f?c.mass*9.81*R*.6:0)+(held&&f?c.mass*9.81*R*1.2:0)
    const base=max(abs(q.vx),CREEP),slip=(w[i]*R-q.vx)/base/kp,side=q.vy/base/ap,both=hypot(slip,side)
    const load=q.load,mux=c.grip[0]*q.grip*(this.pedal>.02?1+((c.halt||1)-1)*this.pedal:drives&&this.throttle>.05?(c.hook||1)*(launch?1.1:1):1)*(burn&&!f?.42:1),muy=c.grip[1]*q.grip*(c.hold?c.hold[f]:1)*(burn&&!f?.5:1)
    // Heavily loaded rubber gives a little less for each newton.
    const usual=c.mass*9.81*(f?c.front:1-c.front)/2,worn=clamp(1-.09*(load/usual-1),.72,1.1)
    const k=both>1e-6?curve(both)/both:B*C
    const fx=mux*worn*load*k*slip,rise=mux*worn*load*k/kp*R/base
    let next=w[i]+h*(torque-R*fx)/(inertia+h*R*max(rise,0))
    const bite=h*brakes/(inertia+h*R*max(rise,0));next=sign(next)*max(0,abs(next)-bite)
    // Anti-lock brakes and traction control hold the tyre near its best slip.
    if(this.pedal>.02&&!(hand&&!f)&&abs(q.vx)>1.2&&load>0){const floor=q.vx/R*(1-kp*1.02);next=q.vx>0?max(next,floor):min(next,floor)}
    if(gas>0&&drives&&load>0&&!burn){const top=kp*(sport?(q.kind==='asphalt'?1.25:2.6):1.1)*max(abs(q.vx),CREEP)/R*sign(ratio);next=ratio>0?min(next,max(q.vx/R+top,0)):max(next,min(q.vx/R+top,0))}
    w[i]=next
    const slip2=(next*R-q.vx)/base/kp,both2=hypot(slip2,side),k2=both2>1e-6?curve(both2)/both2:B*C
    out[i].fx+=mux*worn*load*k2*slip2/SUB;out[i].fy-=muy*worn*load*k2*side/SUB;out[i].slide=both2
   }
  }
  for(let i=0;i<4;i++)this.slide[i]=wheels[i].load>0&&hypot(wheels[i].vx,wheels[i].vy)+abs(w[i]*R)>1.5?out[i].slide:0
  return out
 }
}
