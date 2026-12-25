// Renders the engines without a browser and checks that each one sounds like its
// layout: the right firing note, its own spectrum, and clean gearshifts.
// Usage: node engine-test.js [folder for .wav files]
import assert from 'node:assert/strict'
import {writeFileSync,readFileSync,readdirSync} from 'node:fs'
import {worklet,voices,reel} from './src/engine.js'
import {tapes} from './src/credits.js'
import {cars} from './src/cars.js'
export const RATE=48000
let Engine
// Each stroke of an engine varies by chance. Here chance runs the same way every time, so the result never depends on luck.
let dice=1;Math.random=()=>{dice=dice+0x6d2b79f5|0;let t=Math.imul(dice^dice>>>15,1|dice);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
new Function('AudioWorkletProcessor','sampleRate','registerProcessor',worklet)(class{constructor(){this.port={}}},RATE,(n,c)=>{Engine=c})
// goal(t): what the car tells the engine at each moment. Returns both channels.
export function render(id,seconds,goal,events=[],tape){
 const e=new Engine(),n=Math.ceil(seconds*RATE/128)*128,L=new Float32Array(n),R=new Float32Array(n);e.port.onmessage({data:{spec:voices[id]}});if(tape)e.port.onmessage({data:{tape}});let k=0
 for(let i=0;i<n;i+=128){const t=i/RATE;while(k<events.length&&events[k][0]<=t)e.port.onmessage({data:events[k++][1]});if(i%768===0)e.port.onmessage({data:{redline:cars[id].redline,speed:0,boost:0,...goal(t)}});e.process([],[[L.subarray(i,i+128),R.subarray(i,i+128)]])}
 return [L,R]
}
export const rms=(x,a=0,b=x.length)=>{let s=0;for(let i=a;i<b;i++)s+=x[i]*x[i];return Math.sqrt(s/(b-a))}
// Strength of one frequency.
const level=(x,hz,a=RATE,n=RATE)=>{let c=0,s=0;for(let i=0;i<n;i++){const w=.5-.5*Math.cos(2*Math.PI*i/n),p=2*Math.PI*hz*i/RATE;c+=x[a+i]*w*Math.cos(p);s+=x[a+i]*w*Math.sin(p)}return Math.hypot(c,s)/n*4}
export const wav=(file,[L,R])=>{const n=L.length,b=Buffer.alloc(44+n*4);b.write('RIFF',0);b.writeUInt32LE(36+n*4,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(RATE,24);b.writeUInt32LE(RATE*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*4,40);for(let i=0;i<n;i++){b.writeInt16LE(Math.max(-1,Math.min(1,L[i]))*32767,44+i*4);b.writeInt16LE(Math.max(-1,Math.min(1,R[i]))*32767,46+i*4)}writeFileSync(file,b)}
if(process.argv[1]?.endsWith('engine-test.js')){
 const prints=[]
 for(const id of Object.keys(cars)){
  const s=voices[id];assert(s,id+' has no engine sound');const red=cars[id].redline,rpm=s.electric?9000:Math.round(red*.62/60)*60
  const t0=performance.now(),[x]=render(id,2.2,()=>({rpm,load:1,boost:s.electric?0:.9})),ms=(performance.now()-t0)/2.2
  assert(x.every(Number.isFinite),id+' breaks up');let peak=0;for(const v of x)peak=Math.max(peak,Math.abs(v))
  const loud=rms(x,RATE*.6),[idle]=render(id,2.2,()=>({rpm:cars[id].idle,load:0})),quiet=rms(idle,RATE)
  // The note of an engine is its firing rate; half orders give it character. Short looks, as the revs wander a little.
  const turn=rpm/60,fire=s.electric?turn*4:turn*s.fire.length/2,at4=hz=>Math.hypot(...[0,1,2,3].map(i=>level(x,hz,RATE+i*RATE*.25,RATE*.3)))/2,note=at4(fire),near=Math.max(at4(fire*1.07),at4(fire*.93)),half=[.5,1.5,2.5].map(k=>level(x,turn*k)).reduce((a,b)=>a+b)
  assert(note>near*3,id+' does not sound its firing note: '+note.toFixed(4)+' against '+near.toFixed(4))
  const bands=[60,120,240,480,960,1920,3840,7680].map((f,i,l)=>{let q=0;for(let h=Math.ceil(f/(turn/2))*turn/2;h<f*2;h+=turn/2)q+=level(x,h,RATE,RATE/4)**2;return Math.sqrt(q)}),sum=Math.hypot(...bands)
  prints.push([id,bands.map(b=>b/sum)])
  // A shift must drop the note and bring it back without a click louder than the engine.
  const at=1.4,[g]=render(id,2,t=>({rpm:t<at?red*.93:red*.7,load:t>at&&t<at+(s.cut||.05)?.15:1,boost:.9}),[[at,{shift:1,rpm:red*.93}]]);let top=0;for(const v of g)top=Math.max(top,Math.abs(v));assert(top<1.3,id+' shift peaks at '+top)
  console.log(id.padEnd(12),'loud',loud.toFixed(3),'idle',quiet.toFixed(3),'peak',peak.toFixed(2),'note',Math.round(fire)+' Hz',(note/loud).toFixed(2),'half orders',(half/loud).toFixed(2),'cpu',(ms/10).toFixed(1)+'%',bands.map(b=>Math.round(b/sum*99)).join(' '))
  assert(ms<150,id+' takes too long to compute')
 }
 // The whole sound chain must start, as it does in the page after the first key press, and
 // the engine must be heard while driving. A browser hides any error in it behind silence.
 {
  const param=()=>({value:0,setTargetAtTime(v){this.value=v},setValueAtTime(v){this.value=v},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}})
  const node=()=>({gain:param(),frequency:param(),Q:param(),pan:param(),port:{sent:[],postMessage(m){this.sent.push(m)}},connect(){},start(){},stop(){}})
  globalThis.AudioWorkletNode=class{constructor(){Object.assign(this,node())}}
  let woken=0;globalThis.AudioContext=class{constructor(){Object.assign(this,{state:'running',currentTime:9,sampleRate:RATE,destination:node(),audioWorklet:{addModule:async()=>{}}})}createGain(){return node()}createDynamicsCompressor(){return node()}createBiquadFilter(){return node()}createStereoPanner(){return node()}createBufferSource(){return node()}createOscillator(){return node()}createBuffer(){return {getChannelData:()=>new Float32Array(8)}}async resume(){woken++;this.state='running'}async close(){}}
  const {Sound}=await import('./src/sound.js'),sound=new Sound(),warn=console.warn;let failed=null;console.warn=(...a)=>{failed=a[1]||a[0]}
  sound.car('g63');await sound.start();console.warn=warn;assert(!failed,'the sound does not start: '+failed);assert(sound.c&&sound.own&&sound.pack.length===3,'the sound is not ready')
  sound.lit=-9;sound.draw({car:'g63',spec:cars.g63,drive:{throttle:1,shifting:0,gear:2,rpm:4000,air:.5},speed:20,surface:'asphalt',ground:4,skid:0,slip:0},{})
  assert(sound.out.gain.value>.3&&sound.own.g.gain.value>.3,'the engine is not heard');assert(sound.own.n.port.sent.at(-1).rpm===4000,'the engine does not follow the car')
  sound.c.state='suspended';await sound.start();assert(woken===1,'a sleeping sound is not woken')
  console.log('sound chain starts and follows the car')
 }
 // Recordings: every turn of the engine must lie inside its file, and every maker must be named.
 const list=JSON.parse(readFileSync('sounds/tapes.json'));assert.deepEqual(readdirSync('sounds').filter(f=>f.endsWith('.flac')).map(f=>f.slice(0,-5)).sort(),Object.keys(list).sort(),'recordings and their list differ')
 for(const [id,t] of Object.entries(list)){
  assert(cars[id]&&tapes[id],id+' is recorded but has no car or no credit')
  const b=readFileSync('sounds/'+id+'.flac'),rate=b[18]<<12|b[19]<<4|b[20]>>4,count=(b[21]&15)*2**32+b.readUInt32BE(22);assert.equal(b.toString('latin1',0,4),'fLaC');assert.equal(rate,32000)
  const q=reel(id,t,null,rate);assert(q.marks.at(-1)<count&&q.marks.every((v,i)=>!i||v>q.marks[i-1]),id+': turns outside the recording');assert.equal(t.ends.at(-1),t.marks.length)
  const revs=[];for(let i=0;i+1<t.marks.length;i++)if(!t.ends.includes(i+1))revs.push(120*rate/(q.marks[i+1]-q.marks[i]))
  assert(Math.max(...revs)<cars[id].redline*1.35&&Math.min(...revs)>cars[id].idle*.6,id+': the recording is at the wrong revs, '+Math.round(Math.min(...revs))+' to '+Math.round(Math.max(...revs)))
 }
 // A made-up recording of a pull from 3000 to 6000 with one bright note, the third order: whatever the car does, that
 // note must be at its revs, at once and without holes, also past the end of the recording.
 {
  const rate=RATE,n=rate*4,x=new Float32Array(n),marks=[0];let p=0;for(let i=0;i<n;i++){p+=(3000+3000*i/n)/120/rate;x[i]=.2*Math.sin(2*Math.PI*6*p);if(p>=marks.length)marks.push(i)}
  const tape={id:'m4',x,marks:Float64Array.from(marks),ends:[marks.length]}
  for(const rpm of [3300,4500,5900,7200,9000]){const [y]=render('m4',2.2,()=>({rpm,load:1,boost:.9,redline:2e4}),[],tape),hz=rpm/20,note=level(y,hz),off=Math.max(level(y,hz*1.06),level(y,hz*.94));assert(note>off*4,'the recording is off its note at '+rpm+': '+note.toFixed(3)+' against '+off.toFixed(3));let hole=9;for(let i=RATE;i<RATE*2;i+=960)hole=Math.min(hole,rms(y,i,i+960));assert(hole>rms(y,RATE,RATE*2)*.4,'a hole in the sound at '+rpm)}
  const [y]=render('m4',2,t=>({rpm:5000,load:t>1&&t<1.5?0:1,boost:0}),[],tape),at=t=>rms(y,Math.round(t*RATE),Math.round((t+.04)*RATE));assert(at(1.08)<at(.9)*.5,'the sound does not follow the pedal up');assert(at(1.58)>at(.9)*.7,'the sound does not follow the pedal down')
  // Dropping gears at one speed: the revs jump, and with them the loudness, also with the throttle shut.
  const [z]=render('m4',2.6,t=>({rpm:t<1?2400:6000,load:0,boost:0}),[[1,{shift:-1,rpm:6000}]],tape),lv=(a,b)=>rms(z,Math.round(a*RATE),Math.round(b*RATE));assert(lv(1.9,2.5)>lv(.5,.95)*2,'a downshift is not heard');assert(lv(1.05,1.2)>lv(1.9,2.5)*1.3,'no blip of throttle in a downshift')
  console.log('recordings follow revs and pedal')
 }
 let closest=[9];for(let i=0;i<prints.length;i++)for(let j=0;j<i;j++){const d=Math.hypot(...prints[i][1].map((v,k)=>v-prints[j][1][k]));if(d<closest[0])closest=[d,prints[i][0],prints[j][0]]}
 console.log('most alike',closest[1],closest[2],closest[0].toFixed(3))
 console.log('engine sounds passed')
}
