import assert from 'node:assert/strict'
import {Pad} from './src/pad.js'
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
 for(const [i,name] of ['accept','back','jump','reset','horn','boost','','','map','menu','music','centre','up','down','left','right'].entries()){
 if(!name)continue
 p.buttons[i].value=1;assert(read().events.includes(name));assert(!read().events.includes(name))
 p.buttons[i].value=0;read()
 }
 p.buttons[1].value=1;p.buttons[5].value=1
 assert(read().brake&&read().boost)
 assert.deepEqual(pad.read([],120).events,['disconnected']);assert.equal(pad.read([],130).gas,0)
 console.log(id,'standard layout passed')
}
