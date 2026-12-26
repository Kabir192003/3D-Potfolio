// The timing gear of the drag strip against runs worked out by hand.
import assert from 'node:assert/strict'
const store={};globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}
const {DragTimes,marks,seconds}=await import('./src/dragtimes.js'),{strip}=await import('./src/strip.js')
const dt=1/90,near=(a,b,e=.006)=>assert(Math.abs(a-b)<e,a+' is not '+b)
// A car with steady acceleration a, held at the speed top.
function drive(d,id,a,{way=1,top=1e9,from=0,secs=90,wait=1,x=0}={}){
 let v=from,z=way>0?strip.north+30:strip.south-30
 for(let t=0;t<wait;t+=dt)d.update({x:strip.x+x,z},0,dt,id)
 for(let t=0;t<secs&&d.state!=='done';t+=dt){const u=Math.min(top,v+a*dt);z+=way*(v+u)/2*dt;v=u;d.update({x:strip.x+x,z},v,dt,id)}
}
let d=new DragTimes();const heard=[];d.onMark=(...a)=>heard.push(a)
drive(d,'one',5)
// The clock starts once the car has rolled two centimetres, at most a tenth of a second after it moves.
for(const [k,,m] of marks){const exact=m?Math.sqrt(2*m/5):26.8224/5,t=d.times[k];assert(t<=exact+dt&&t>exact-.12,k+' '+t+' for '+exact)}
assert.deepEqual(heard.map(h=>h[0]),['sixty','quarter','half','mile']);assert.equal(d.state,'done')
const lag=Math.sqrt(2*402.336/5)-d.times.quarter;near(Math.sqrt(2*1609.344/5)-d.times.mile,lag)
drive(d,'two',6,{way:-1});drive(d,'one',4);drive(d,'one+',7)
assert.deepEqual(d.board('quarter').map(r=>[r.car,r.upgraded]),[['one',true],['two',false],['one',false]],'fastest first, upgraded cars apart')
near(d.best.one.quarter[0],Math.sqrt(2*402.336/5)-lag);assert(!d.fresh.quarter||d.id==='one+','a slower run leaves the best alone')
assert.deepEqual(new DragTimes().best,d.best,'kept for the next time')
// What does not count: a rolling start, going backwards, leaving the tarmac, being carried across the map.
d=new DragTimes();d.best={};drive(d,'three',5,{from:20,wait:0});assert.deepEqual(d.best,{},'no rolling starts')
drive(d,'three',-5,{secs:4});assert.equal(d.state,'void');assert.deepEqual(d.best,{})
drive(d,'three',5,{x:strip.turn+3,secs:20});assert.equal(d.state,'void');assert.deepEqual(d.best,{})
drive(d,'three',5,{secs:3});d.update({x:strip.x,z:0},20,dt,'three');for(let i=0;i<9000;i++)d.update({x:strip.x,z:i*.3},27,dt,'three');assert.deepEqual(d.best,{},'no short cuts')
drive(d,'three',5,{secs:9});assert(d.best.three.sixty&&!d.best.three.quarter,'a short run keeps what it reached');d.update({x:300,z:1500},0,dt,'three');assert.equal(d.state,'off')
assert.equal(seconds(75.5),'1:15.50');console.log('drag timing passed');process.exit(0)
