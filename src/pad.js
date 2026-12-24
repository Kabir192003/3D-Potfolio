// The browser maps Xbox and PlayStation layouts to the same physical positions.
export const axis=(v=0,d=.14)=>Math.sign(v)*Math.max(0,(Math.abs(v)-d)/(1-d))
const actions=['accept','back','jump','reset','horn','boost','prev','next','map','menu','music','centre','up','down','left','right']
const zero=()=>({turn:0,gas:0,look:0,tilt:0,boost:false,brake:false,rewind:false,events:[]})
export class Pad{
 constructor(){this.buttons=[];this.index=-1;this.nextPulse=0;this.nextMove=0}
 read(pads,now){
 const list=Array.from(pads||[]).filter(p=>p&&p.connected!==false&&p.mapping==='standard')
 const p=list.find(p=>p.buttons.some(b=>b.pressed))||list.find(p=>p.index===this.index)||list[0]
 const state=zero()
 if(!p){
 if(this.current)state.events.push('disconnected')
 this.current=null;this.index=-1;this.buttons=[];return state
 }
 this.current=p
 const button=k=>p.buttons[k]?.value??0
 const held=actions.map((_,k)=>!!p.buttons[k]?.pressed||button(k)>.5)
 if(this.index!==p.index){
 this.index=p.index;this.buttons=held
 this.ps=/054c|playstation|dualshock|dualsense|wireless controller/i.test(p.id)&&!/xbox/i.test(p.id)
 state.events.push('connected')
 }
 const x=axis(p.axes[0]),y=axis(p.axes[1])
 state.turn=-(x*.61+x*x*x*.39)||(+held[14]-held[15])
 state.gas=axis(button(7),.045)-axis(button(6),.045)||(+held[12]-held[13])
 state.look=axis(p.axes[2],.18);state.tilt=axis(p.axes[3],.18)
 state.brake=held[1];state.boost=held[5];state.rewind=held[3]
 for(let i=0;i<12;i++)if(actions[i]&&held[i]&&!this.buttons[i])state.events.push(actions[i])
 const move=held[12]||y<-.55?'up':held[13]||y>.55?'down':held[14]||x<-.65?'left':held[15]||x>.65?'right':''
 if(move&&(move!==this.move||now>=this.nextMove)){
 state.events.push(move);this.nextMove=now+(this.move===move?160:350)
 }
 this.move=move;this.buttons=held
 return state
 }
 poll(now){
 try{return this.read(navigator.getGamepads?.(),now)}catch{return zero()}
 }
 pulse(intensity,duration=65){
 const a=this.current?.vibrationActuator,now=performance.now()
 if(!a?.playEffect||now<this.nextPulse)return
 this.nextPulse=now+duration+60
 try{
 a.playEffect('dual-rumble',{startDelay:0,duration,strongMagnitude:Math.min(1,intensity),weakMagnitude:Math.min(1,intensity*1.35)})?.catch(()=>{})
 }catch{}
 }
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
