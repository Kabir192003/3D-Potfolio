import {Rumble} from './rumble.js'
// The browser maps Xbox and PlayStation layouts to the same physical positions.
export const axis=(v=0,d=.14)=>Math.sign(v)*Math.max(0,(Math.abs(v)-d)/(1-d))
const actions=['accept','back','lower','gearbox','horn','boost','prev','next','map','menu','music','centre','up','down','left','right']
// Buttons are named as printed on the controller in use. The game's own names are the Xbox ones.
const sony={A:'✕',B:'○',X:'□',Y:'△',LB:'L1',RB:'R1',LT:'L2',RT:'R2',Menu:'Options',View:'Create'}
let playstation=false
export const label=k=>playstation?k.replace(/\w+/g,w=>sony[w]||w):k
// Some browsers hand over a PlayStation controller as it comes, with its own order of buttons and
// axes. Put it in the standard order. Its triggers rest at -1, but read 0 until first touched, so
// they only count while their button is down.
const maker=/054c|playstation|dualshock|dualsense/i,order=[1,2,0,3,4,5,6,7,8,9,10,11]
export function standard(p){
 if(p.mapping==='standard')return p
 if(!maker.test(p.id)||p.axes.length<6||p.buttons.length<12)return null
 const on=k=>!!p.buttons[k]?.pressed||(p.buttons[k]?.value??0)>.5,b=order.map(k=>({pressed:on(k),value:+on(k)}))
 for(const [k,a] of [[6,3],[7,4]])if(b[k].pressed)b[k].value=Math.max(.1,(p.axes[a]+1)/2)
 // The cross is one axis in eight steps from up, clockwise. Beyond 1 it is not pressed.
 const hat=p.axes[9]??9,h=hat>=-1.01&&hat<=1.01&&p.axes.length>9?Math.round((hat+1)*3.5):-1
 for(const way of [[7,0,1],[3,4,5],[5,6,7],[1,2,3]]){const v=way.includes(h);b.push({pressed:v,value:+v})}
 return {id:p.id,index:p.index,connected:p.connected,mapping:'standard',axes:[p.axes[0],p.axes[1],p.axes[2],p.axes[5]],buttons:b,vibrationActuator:p.vibrationActuator}
}
const zero=()=>({turn:0,gas:0,both:0,x:0,y:0,look:0,tilt:0,boost:false,brake:false,events:[]})
export class Pad{
 constructor(){this.rumble=new Rumble();this.buttons=[];this.index=-1;this.nextMove=0}
 read(pads,now){
 const there=Array.from(pads||[]).filter(p=>p&&p.connected!==false),list=there.map(standard).filter(Boolean)
 const p=list.find(p=>p.buttons.some(b=>b.pressed))||list.find(p=>p.index===this.index)||list[0]
 const state=zero()
 if(!p){
 // Say so once when a controller is there that the game cannot read.
 const odd=there.find(p=>p.buttons.length>9);if(odd&&this.odd!==odd.id)state.events.push('unknown');this.odd=odd?.id
 if(this.current)state.events.push('disconnected')
 this.current=null;this.index=-1;this.buttons=[];return state
 }
 this.current=p
 const button=k=>p.buttons[k]?.value??0
 const held=actions.map((_,k)=>!!p.buttons[k]?.pressed||button(k)>.5)
 if(this.index!==p.index){
 this.index=p.index;this.buttons=held
 playstation=this.ps=/054c|playstation|dualshock|dualsense|wireless controller/i.test(p.id)&&!/xbox/i.test(p.id)
 state.events.push('connected')
 }
 const x=state.x=axis(p.axes[0]),y=state.y=axis(p.axes[1])
 // Only the stick steers and only the triggers drive: the cross belongs to the panels.
 state.turn=-(x*.61+x*x*x*.39)||0
 state.gas=axis(button(7),.045)-axis(button(6),.045)
 state.both=Math.min(axis(button(7),.045),axis(button(6),.045))
 state.look=axis(p.axes[2],.18);state.tilt=axis(p.axes[3],.18)
 state.brake=held[5];state.boost=held[4]
 for(let i=0;i<12;i++)if(actions[i]&&held[i]&&!this.buttons[i])state.events.push(actions[i])
 // Back to the road needs the cross held to the left for a moment, so that a slip never does it.
 if(!held[14])this.left=0;else if(!this.buttons[14])this.left=now+550;else if(this.left&&now>=this.left){this.left=0;state.events.push('reset')}
 // On the road the cross sets the blinkers: held to the right it is the hazards, and it never repeats.
 if(!held[15])this.right=0;else if(!this.buttons[15])this.right=this.road?now+550:0;else if(this.right&&now>=this.right){this.right=0;state.events.push('hazard')}
 // Up shows the lights and steps through them. Held, it opens the quick controls.
 if(!held[12])this.high=0;else if(!this.buttons[12])this.high=this.road?now+450:0;else if(this.high&&now>=this.high){this.high=0;state.events.push('quick')}
 // glide: the stick steers the car or moves the map, so only the cross goes step by step.
 const s=this.glide?0:1,move=held[12]||y*s<-.55?'up':held[13]||y*s>.55?'down':held[14]||x*s<-.65?'left':held[15]||x*s>.65?'right':''
 if(move&&(move!==this.move||now>=this.nextMove&&!(this.road&&move!=='down'))){
 state.events.push(move);this.nextMove=now+(this.move===move?160:350)
 }
 this.move=move;this.buttons=held
 return state
 }
 poll(now){
 try{return this.read(navigator.getGamepads?.(),now)}catch{return zero()}
 }
 // A single knock. Everything else the hands feel is mixed in rumble.js.
 pulse(intensity,duration=65){this.rumble.hit(Math.min(1,intensity),duration)}
 // Called with every picture while the car is on the road.
 feel(motor,on,dt,now){
  if(!this.current){this.rumble.hits=[];return}
  this.rumble.mix(motor,on,dt);this.rumble.send(this.current,now)
 }
 // In a menu only a single knock is felt, such as the one that shows a new strength.
 rest(dt,now){if(this.current&&this.rumble.hits.length)this.feel(null,{live:false},dt,now);else this.still()}
 still(){if(this.rumble.last)this.rumble.stop(this.current)}
}
export function moveFocus(panel,direction){
 const items=[...panel.querySelectorAll('button:not([hidden]),a[href]')].filter(o=>o.getClientRects().length)
 if(!items.length)return
 const i=items.indexOf(document.activeElement)
 let step=direction==='up'||direction==='left'?-1:1
 if(panel.querySelector('.mapgrid')&&items[i]?.closest('.row')&&['up','down'].includes(direction))step*=2
 const target=items[(i+items.length+step)%items.length]
 target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'})
}
