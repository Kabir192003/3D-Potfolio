// Every converted car body must unpack, match the real car's size and stand on its own wheels.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
// A canvas that takes every drawing call and gives back blank pictures.
const blank=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),pen=()=>new Proxy({},{get:(o,k)=>k in o?o[k]:k==='getImageData'?(x,y,w,h)=>blank(w,h):k==='createImageData'?blank:k==='measureText'?()=>({width:10}):/Gradient$/.test(String(k))?()=>({addColorStop(){}}):()=>{}})
global.document={createElement:()=>({getContext:pen})}
const read=dir=>Object.fromEntries(readdirSync(dir).filter(f=>f.endsWith('.car')).map(f=>[f.slice(0,-4),readFileSync(dir+'/'+f)])),files=read('models'),light=read('models/lite'),mid=read('models/mid'),far=read('models/far')
globalThis.__BODIES__=Object.keys(files);globalThis.__LITES__=Object.keys(light);globalThis.__BUILD__='';globalThis.fetch=async url=>new Response((url.includes('/lite/')?light:url.includes('/mid/')?mid:url.includes('/far/')?far:files)[url.match(/([^/]+)\.car/)[1]])
const {Wardrobe,bodied}=await import('./src/bodies.js'),{buildCar}=await import('./src/art.js'),{Motor,ready,dt}=await import('./src/motor.js')
const {cars}=await import('./src/cars.js'),{contactShadows}=await import('./src/effects.js'),T=await import('three')
const {groundGeometry}=await import('./src/land.js')
const notices=readFileSync('licenses/cars.txt','utf8')
await ready;groundGeometry()
const rig=buildCar(),wardrobe=new Wardrobe(rig),m=new Motor()
const near=(a,b,tol,what)=>assert(Math.abs(a-b)<=tol,what+': '+a.toFixed(3)+' instead of '+b)
for(const id of Object.keys(files)){
 const c=cars[id];assert(c&&bodied.has(id),id+' is not a car');assert(c.credit,id+' has no credit')
 const {data}=await wardrobe.load(id),author=data.credit.match(/ by (.+), CC/)[1]
 assert(notices.includes(author)&&c.credit.includes(author),id+': author missing from the notices')
 let tris=0,wide=0;const box=new T.Box3()
 for(const [name,g] of Object.entries(data.parts)){
  tris+=g.index.count/3
  const p=g.attributes.position.array,n=g.attributes.normal
  assert(p.every(Number.isFinite)&&Math.max(...g.index.array.slice(0,9e4))<n.count,id+' '+name+' is damaged')
  if(name.startsWith('wheel.')||['whip','accent','chrome','gloss'].includes(name))continue
  box.union(g.boundingBox);for(let i=0;i<p.length;i+=3)if(p[i+1]+.8<c.size[2]*.45)wide=Math.max(wide,Math.abs(p[i+2])*2)
 }
 near(box.max.x-box.min.x,c.size[0],.2,id+' length');near(wide,c.size[1],.14,id+' width')
 const tyre=data.parts['wheel.tyre'].boundingBox
 near((tyre.max.y-tyre.min.y)/2,c.tyre,.02,id+' tyre radius')
 // Worn on the road, all four tyres touch the ground and the credits, lamps and shadows are in place.
 m.setCar(id);assert(await wardrobe.wear(id));for(let i=0;i<180;i++)m.step({})
 assert(m.contacts.length===4||m.ground,id+' is not on the ground')
 m.draw(rig,false);contactShadows(rig,m.road);rig.car.updateMatrixWorld(true)
 for(const [i,w] of rig.wheels.entries()){
  const at=w.getWorldPosition(new T.Vector3()),[x,z]=m.anchors[i]
  const local=rig.car.worldToLocal(at.clone());near(local.x,x,.01,id+' axle');near(local.z,z,.01,id+' track')
  near(local.y,-.8+c.tyre,.05,id+' ride height');assert(rig.extras.footprints[i].visible)
 }
 // Rivals wear a light copy.
 let few=0;for(const g of Object.values((await wardrobe.load(id,true)).data.parts))few+=g.index.count/3
 assert(few<130000,id+' is too heavy for a rival: '+few);for(const n of Object.keys(data.parts))if(!/^wheel\.(tread|left|right)$/.test(n))assert(light[id]===undefined||(await wardrobe.load(id,true)).data.parts[n],id+' light copy has no '+n)
 console.log(id,tris,'triangles,',few,'light,',box.getSize(new T.Vector3()).toArray().map(v=>v.toFixed(2)).join(' x '),'m')
}
// Every rival has a body for a distance, and each of its parts has a finish. Without one the game would show another car.
const {Crowd}=await import('./src/crowd.js'),crowd=new Crowd(),failed=console.error;console.error=e=>{throw e}
for(const id of Object.keys(files)){
 await crowd.load([id]);const b=crowd.models.get(id);assert(b,id+' has no body for a distance')
 const [m,f]=[b.mid,b.far].map(o=>o.geometry.index.count/3);assert(m<30000&&f<16000,id+' is too heavy for a distance: '+m+' and '+f)
}
console.error=failed
// And back into the house car.
m.setCar('highland');assert(await wardrobe.wear('highland'));m.step({});m.draw(rig,true);assert.equal(rig.wheels.length,4);assert(dt>0)
process.exit(0)
