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
// What the hands feel: every ground has its own shake, louder with speed, and it all stops with the car.
{
 const {Rumble}=await import('./src/rumble.js')
 const car=(kind,v,more={})=>({speed:v,slip:0,skid:0,sliding:0,ax:0,roughness:0,ground:true,surface:kind,contacts:[0,1,2,3].map(i=>({i,kind})),spec:{tyre:.35,redline:7000},drive:{wheel:[0,0,0,0].map(()=>v/.35),pedal:0,throttle:.4,rpm:3000,gear:3},...more})
 const feel=(m,on={},level=1)=>{const r=new Rumble();r.level=level;let s=0,w=0,l=0,g=0,top=0;for(let i=0;i<240;i++){const o=r.mix(m,on,1/60);s+=o.strong;w+=o.weak;l+=o.left;g+=o.right;top=Math.max(top,o.strong,o.weak,o.left,o.right)}return {s:s/240,w:w/240,l:l/240,g:g/240,top}}
 const road=feel(car('asphalt',25)),dirt=feel(car('dirt',25)),gravel=feel(car('gravel',25)),rocks=feel(car('rocks',12)),snow=feel(car('snow',25))
 console.log('hands:',Object.entries({road,dirt,gravel,rocks,snow}).map(([k,o])=>k+' '+o.s.toFixed(2)+'/'+o.w.toFixed(2)).join(', '))
 assert.equal(road.s+road.w,0,'tarmac is still');assert(dirt.s>road.s+.08&&dirt.w>road.w+.08,'a trail can be felt');assert(gravel.w>dirt.w,'gravel is finer and harder');assert(snow.s<dirt.s&&rocks.s>dirt.s)
 assert(feel(car('gravel',6)).w<gravel.w*.75,'softer when slow')
 const stopping=car('asphalt',25,{ax:-10});stopping.drive.pedal=1;const abs_=feel(stopping);assert(abs_.l>.2&&abs_.g<.05,'the brake trigger pulses')
 assert(feel(car('asphalt',8,{sliding:1})).g>.2,'wheelspin is felt in the throttle');assert(feel(car('asphalt',25,{skid:1,slip:9})).w>.25,'a drift is felt');assert.equal(feel(car('asphalt',25,{skid:1,slip:2})).w,0,'an ordinary bend is not')
 const drive=(m,f,secs=2)=>{const r=new Rumble(),l=[];for(let t=0;t<secs;t+=1/60){f(m,t);l.push({...r.mix(m,{},1/60),t})}return l},sum=(l,k,a,b)=>l.filter(o=>o.t>=a&&o.t<b).reduce((n,o)=>n+o[k],0)/l.filter(o=>o.t>=a&&o.t<b).length
 const stab=drive(car('asphalt',15),(m,t)=>{m.drive.throttle=t<1?0:1},4);assert(sum(stab,'right',1,1.4)>.3,'a stab of throttle');assert.equal(sum(stab,'right',2.2,4),0,'which fades');assert.equal(sum(stab,'strong',0,4)+sum(stab,'weak',0,4),0)
 const limit=drive(car('asphalt',25),m=>{m.drive.rpm=6990;m.drive.throttle=1},4);assert(sum(limit,'right',2,4)>.25,'the rev limit')
 const gentle=car('asphalt',25,{ax:-4});gentle.drive.pedal=.5;assert.equal(feel(gentle).l,0,'gentle braking is still')
 assert(feel(car('asphalt',25),{kerb:true}).s>road.s+.1,'kerbs');assert.equal(feel(car('gravel',25),{},0).top,0,'switched off');assert(feel(car('rocks',40,{skid:1,slip:9,sliding:1,roughness:.1}),{kerb:true}).top<=1)
 const calls=[],p={vibrationActuator:{effects:['dual-rumble','trigger-rumble'],playEffect:(k,o)=>{calls.push([k,o]);return Promise.resolve()},reset:()=>{calls.push(['reset']);return Promise.resolve()}}},r=new Rumble()
 for(let t=0;t<1000;t+=16){r.mix(car('gravel',25),{},.016);r.send(p,t)}
 assert(calls.length>15&&calls.length<28,'about 25 messages a second, '+calls.length);assert.equal(calls[0][0],'trigger-rumble')
 r.stop(p);assert.equal(calls.at(-1)[0],'reset');const n=calls.length;r.stop(p);assert.equal(calls.length,n,'silence is sent once')
 // In the Mac app an Xbox controller on a cable goes through the helper, any other as before.
 const lines=[];globalThis.driveApp={cable:()=>true,rumble:(...v)=>lines.push(v)};calls.length=0
 const w=new Rumble();w.hit(1,200);w.mix({},{live:false},.01);w.send({...p,id:'Controller (STANDARD GAMEPAD)'},1000);assert(lines[0].length===4&&lines[0][0]>.5);assert.equal(calls.length,0)
 w.stop({...p,id:'Controller'});assert.deepEqual(lines.at(-1),[0,0,0,0])
 w.hit(1,200);w.mix({},{live:false},.01);w.send({...p,id:'DualSense (Vendor: 054c)'},1000);assert.equal(lines.length,2);assert.equal(calls.length,1);delete globalThis.driveApp
 new Rumble().send({},0);new Rumble().send(null,0)
}
console.log('vibration passed')
