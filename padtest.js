import assert from 'node:assert/strict'
import {Pad,label} from './src/pad.js'
for(const id of ['Xbox Wireless Controller','DualSense Wireless Controller']){
 const p={id,index:0,mapping:'standard',connected:true,axes:[.05,0,0,0],buttons:Array.from({length:17},()=>({value:0}))}
 const pad=new Pad(),read=()=>pad.read([null,p],100)
 assert.deepEqual(read().events,['connected'])
 assert.equal(pad.ps,id.startsWith('Dual'))
 assert.equal(read().turn,0)
 p.buttons[7].value=.63;p.axes[0]=-.68
 assert(read().gas>.55&&read().gas<.65&&read().turn>0&&read().turn<.68)
 p.buttons[7].value=0;p.buttons[6].value=1;p.axes[0]=1
 assert.equal(read().turn,-1);assert.equal(read().gas,-1)
 p.axes[0]=0;p.buttons[6].value=0
 for(const [i,name] of ['accept','back','lower','gearbox','horn','boost','','','map','menu','music','centre','up','down','left','right'].entries()){
 if(!name)continue
 p.buttons[i].value=1;assert(read().events.includes(name));assert(!read().events.includes(name))
 p.buttons[i].value=0;read()
 }
 p.buttons[1].value=1;p.buttons[4].value=1
 assert(!read().brake&&read().boost,'B only goes back')
 p.buttons[5].value=1;assert(read().brake,'RB is the handbrake');p.buttons[5].value=0;assert(!read().brake)
 // The cross works the panels and never the car.
 for(const i of [12,13,14,15]){p.buttons[i].value=1;assert.equal(read().gas,0);assert.equal(read().turn,0);p.buttons[i].value=0;read()}
 // Held to the left for a moment it asks for the road, once.
 p.buttons[14].value=1;pad.read([p],1000);assert(!pad.read([p],1400).events.includes('reset'));assert(pad.read([p],1600).events.includes('reset'));assert(!pad.read([p],2400).events.includes('reset'));p.buttons[14].value=0;read()
 // While driving the stick steers and presses nothing.
 pad.glide=true;for(const a of [[-1,0],[1,0],[0,-1],[0,1]]){p.axes[0]=a[0];p.axes[1]=a[1];assert.deepEqual(read().events,[])}p.axes[0]=p.axes[1]=0;pad.glide=false
 assert.deepEqual(pad.read([],120).events,['disconnected']);assert.equal(pad.read([],130).gas,0)
 console.log(id,'standard layout passed')
}

// A PlayStation controller handed over in its own order drives the same way.
{
 const raw={id:'054c-0ce6-DualSense Wireless Controller',index:0,mapping:'',connected:true,axes:[0,0,0,0,0,0,0,0,0,3.29],buttons:Array.from({length:14},()=>({pressed:false,value:0}))},pad=new Pad(),read=()=>pad.read([raw],100)
 const press=(k,on)=>{raw.buttons[k]={pressed:on,value:+on}}
 assert.deepEqual(read().events,['connected']);assert.equal(read().gas,0,'triggers that were never touched do nothing')
 press(7,true);raw.axes[4]=.4;assert(read().gas>.6&&read().gas<.75);press(7,false);raw.axes[4]=-1;assert.equal(read().gas,0)
 press(6,true);raw.axes[3]=1;assert.equal(read().gas,-1);press(6,false);raw.axes[3]=-1
 raw.axes[5]=1;assert.equal(read().tilt,1);raw.axes[5]=0
 for(const [k,name] of [[1,'accept'],[2,'back'],[0,'lower'],[3,'gearbox'],[8,'map'],[9,'menu']]){press(k,true);assert(read().events.includes(name),name);press(k,false);read()}
 for(const [v,name] of [[-1,'up'],[-.43,'right'],[.14,'down'],[.71,'left']]){raw.axes[9]=v;assert(read().events.includes(name),name);raw.axes[9]=3.29;read()}
 assert.equal(label('LT RT'),'L2 R2');assert.equal(label('Right stick'),'Right stick')
}
// A controller nobody can read is mentioned once, and never steers.
{
 const pad=new Pad(),odd={id:'Unknown pad',index:0,mapping:'',connected:true,axes:[1,1],buttons:Array.from({length:12},()=>({value:1}))}
 assert.deepEqual(pad.read([odd],0).events,['unknown']);const s=pad.read([odd],10);assert.deepEqual(s.events,[]);assert.equal(s.gas,0);assert.equal(s.turn,0)
}
// While a stick moves the map it does not step as well.
{
 const p={id:'Xbox',index:0,mapping:'standard',connected:true,axes:[1,0,0,0],buttons:Array.from({length:17},()=>({value:0}))},pad=new Pad();pad.glide=true;pad.read([p],0)
 assert.deepEqual(pad.read([p],500).events,[]);assert.equal(pad.read([p],500).x,1);p.buttons[15].value=1;assert.deepEqual(pad.read([p],900).events,['right']);assert.equal(label('LT RT'),'LT RT')
}
// On the road the cross sets the blinkers: one event a press, and held to the right it is the hazards.
{
 const p={id:'Xbox',index:0,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0}))},pad=new Pad();pad.glide=pad.road=true;pad.read([p],0)
 const hold=(k,t0,list=[])=>{p.buttons[k].value=1;for(let t=t0;t<t0+1500;t+=50)list.push(...pad.read([p],t).events);p.buttons[k].value=0;pad.read([p],t0+1600);return list}
 assert.deepEqual(hold(15,1000),['right','hazard']);assert.deepEqual(hold(14,4000),['left','reset']);assert.deepEqual(hold(12,6000),['up','quick'],'up is the lights, held the quick controls');pad.road=false;assert(!hold(15,8000).includes('hazard'))
}
console.log('raw PlayStation layout, unknown controllers and the map passed')
