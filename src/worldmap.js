// The full-screen map: drag to move, scroll to zoom, click a marker or any other spot.
import {bounds,places,stops,roadLines} from './land.js'
import {kinds} from './series.js'
import {types} from './stunts.js'
const {min,max,hypot,PI}=Math,clamp=(v,a,b)=>min(b,max(a,v))
// The painted map has one pixel a metre, so the roads are drawn again as lines to stay sharp up close.
let lines=null
const roads=()=>lines??=[false,true].map(paved=>{const p=new Path2D();for(const {a,paved:sealed} of roadLines)if(sealed===paved){p.moveTo(a[0].x,a[0].z);for(let i=1;i<a.length;i++)p.lineTo(a[i].x,a[i].z)}return p})
export class WorldMap{
 constructor(canvas,{backing,starts,stunts,car,dest,plan,filter,stars,won}){
  Object.assign(this,{canvas,backing,starts,stunts,car,dest,plan,filter,stars,won});this.g=canvas.getContext('2d')
  this.size();this.scale=max(this.w/(bounds.maxX-bounds.minX),this.h/(bounds.maxZ-bounds.minZ))*1.1;this.x=car.x;this.z=car.z
  const held=new Map();let moved=0,wide=0
  canvas.onpointerdown=e=>{held.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId);moved=0;wide=0}
  canvas.onpointermove=e=>{
   const o=held.get(e.pointerId);if(!o){const m=this.under(e.offsetX,e.offsetY);canvas.style.cursor=m?'pointer':'';if(this.hover!==m){this.hover=m;this.draw()}return}
   const dx=e.clientX-o[0],dy=e.clientY-o[1];moved+=Math.abs(dx)+Math.abs(dy);held.set(e.pointerId,[e.clientX,e.clientY])
   if(held.size>1){const [a,b]=[...held.values()],d=hypot(a[0]-b[0],a[1]-b[1]);if(wide)this.zoom(d/wide);wide=d}
   else{this.x-=dx/this.scale;this.z-=dy/this.scale;this.limit()}
   this.draw()
  }
  canvas.onpointerup=canvas.onpointercancel=e=>{const had=held.delete(e.pointerId);if(had&&moved<6&&e.type==='pointerup')this.click(e.offsetX,e.offsetY)}
  // Enter or the gamepad's accept button chooses whatever is under the cross in the middle.
  canvas.onclick=e=>{if(!e.detail)this.click(this.w/2,this.h/2)};canvas.onkeydown=e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();if(!e.repeat)this.click(this.w/2,this.h/2)}}
  canvas.onfocus=canvas.onblur=()=>this.draw()
  canvas.onwheel=e=>{e.preventDefault();this.zoom(Math.exp(-e.deltaY*.0014),e.offsetX,e.offsetY)}
  this.draw()
 }
 size(){const r=this.canvas.getBoundingClientRect(),k=min(2,devicePixelRatio||1);this.w=max(50,r.width);this.h=max(50,r.height);this.canvas.width=this.w*k;this.canvas.height=this.h*k;this.k=k}
 limit(){this.x=clamp(this.x,bounds.minX,bounds.maxX);this.z=clamp(this.z,bounds.minZ,bounds.maxZ)}
 zoom(f,px=this.w/2,py=this.h/2){
  const low=min(this.w/(bounds.maxX-bounds.minX),(this.h-150)/(bounds.maxZ-bounds.minZ)),next=clamp(this.scale*f,low,3.4),wx=this.x+(px-this.w/2)/this.scale,wz=this.z+(py-this.h/2)/this.scale
  this.scale=next;this.x=wx-(px-this.w/2)/next;this.z=wz-(py-this.h/2)/next;this.limit();this.draw()
 }
 // The sticks of a gamepad: a steady speed on the screen at any zoom.
 glide(x,y,wide,dt){if(x||y){this.x+=x*900*dt/this.scale;this.z+=y*900*dt/this.scale;this.limit()}if(wide)this.zoom(Math.exp(wide*2.2*dt));else if(x||y)this.draw()}
 pan(dx,dy){this.x+=dx*90/this.scale;this.z+=dy*90/this.scale;this.limit();this.draw()}
 go(x,z,scale=max(this.scale,.55)){this.x=x;this.z=z;this.scale=scale;this.draw()}
 at(x,z){return [(x-this.x)*this.scale+this.w/2,(z-this.z)*this.scale+this.h/2]}
 marks(){
  const f=this.filter,out=[]
  if(f.places)for(const [i,p] of [...stops.entries()])out.push({type:'stop',i,x:p.x,z:p.z,name:p.place,rank:0})
  if(f.places)for(const [i,p] of places.entries())out.push({type:'place',i,x:p.x,z:p.z,name:p.name,village:p.village||p.city||p.metro,rank:p.village||p.metro?2:0})
  if(f.stunts)for(const s of this.stunts)out.push({type:'stunt',id:s.id,s,x:s.x,z:s.z,name:s.name,rank:1})
  if(f.races)for(const s of this.starts)out.push({type:'race',id:s.race.id,s,x:s.x,z:s.z,name:s.race.name,rank:3})
  return out
 }
 under(px,py){let best=null,near=16;for(const m of this.marks()){const [x,y]=this.at(m.x,m.z),d=hypot(x-px,y-py)-m.rank;if(d<near&&(m.rank||this.scale>.4)){near=d;best=m}}return best&&(this.hover?.x===best.x&&this.hover?.name===best.name?this.hover:best)}
 click(px,py){
  const m=this.under(px,py);if(m)return this.pick(m)
  this.pick({type:'pin',x:clamp((px-this.w/2)/this.scale+this.x,bounds.minX,bounds.maxX),z:clamp((py-this.h/2)/this.scale+this.z,bounds.minZ,bounds.maxZ)})
 }
 pick(m){this.mark=m;this.onPick?.(m);this.draw()}
 draw(){
  const g=this.g,{w,h,k}=this;g.setTransform(k,0,0,k,0,0);g.fillStyle='#16486a';g.fillRect(0,0,w,h)
  g.save();g.translate(w/2,h/2);g.scale(this.scale,this.scale);g.translate(-this.x,-this.z);g.drawImage(this.backing,bounds.minX,bounds.minZ);g.fillStyle='#0a161e52';g.fillRect(this.x-w/this.scale,this.z-h/this.scale,2*w/this.scale,2*h/this.scale)
  g.lineJoin=g.lineCap='round';for(const [i,p] of roads().entries()){const v=max(i?4.6:3.3,(i?2.2:1.5)/this.scale);g.strokeStyle='#17272e';g.lineWidth=v+max(1.6,1.6/this.scale);g.stroke(p);g.strokeStyle=i?'#d9d8c9':'#c39a63';g.lineWidth=v;g.stroke(p)}
  if(this.plan?.points){g.beginPath();for(const [x,z] of this.plan.points)g.lineTo(x,z);g.lineJoin=g.lineCap='round';g.strokeStyle='#08131a';g.lineWidth=9/this.scale;g.stroke();g.strokeStyle='#ffc23c';g.lineWidth=5/this.scale;g.stroke()}
  g.restore()
  g.textAlign='center';g.textBaseline='middle';const names=[]
  for(const m of this.marks().sort((a,b)=>a.rank-b.rank)){
   const [x,y]=this.at(m.x,m.z);if(x<-20||y<-20||x>w+20||y>h+20)continue
   const over=this.hover&&this.hover.x===m.x&&this.hover.name===m.name
   if(m.type==='stop'||m.type==='place'){if(!m.village&&this.scale<.4)continue;g.beginPath();g.arc(x,y,m.village?5:3.6,0,PI*2);g.fillStyle=m.village?'#fff':'#dfe8ec';g.fill();g.lineWidth=2;g.strokeStyle='#0a161e';g.stroke();if(m.village&&this.scale>.33||this.scale>1.1)names.push([m.name,x,y-13,'#ffffff'])}
   else if(m.type==='stunt'){
    const n=this.stars(m.s);g.save();g.translate(x,y);g.rotate(PI/4);g.fillStyle=types[m.s.type].colour;g.strokeStyle='#0a161e';g.lineWidth=2;g.fillRect(-5.5,-5.5,11,11);g.strokeRect(-5.5,-5.5,11,11);g.restore()
    if(this.scale>.62||over){for(let i=0;i<3;i++){g.fillStyle=i<n?'#ffc23c':'#0a161ec0';g.beginPath();g.arc(x-8+i*8,y+14,3,0,PI*2);g.fill()}}
   }else{
    const c=kinds[m.s.race.kind];g.save();g.translate(x,y);g.rotate(PI/4);g.fillStyle='#0c151c';g.strokeStyle=c.colour;g.lineWidth=3;g.beginPath();g.roundRect(-13,-13,26,26,4);g.fill();g.stroke();g.rotate(-PI/4);g.translate(-9,-9);g.scale(.75,.75);g.lineWidth=2.4;g.lineCap='round';g.strokeStyle='#fff';g.stroke(new Path2D(c.icon));g.restore()
    if(this.won(m.id)===1){g.fillStyle='#ffc23c';g.beginPath();g.arc(x+13,y-13,5,0,PI*2);g.fill()}
    if(this.scale>.62)names.push([m.name,x,y-27,'#ffffff'])
   }
   if(over)names.push([m.name,x,y-27,'#ffc23c'])
  }
  g.font='800 13px Coast,Arial';g.lineWidth=4;g.lineJoin='round';for(const [t,x,y,c] of names){if(y<76||y>h-44)continue;g.strokeStyle='#0a161eE0';g.strokeText(t,x,y);g.fillStyle=c;g.fillText(t,x,y)}
  if(this.dest){const [x,y]=this.at(this.dest.x,this.dest.z);g.beginPath();g.arc(x,y,9,0,PI*2);g.fillStyle='#ffc23c';g.fill();g.strokeStyle='#0a161e';g.lineWidth=4;g.stroke()}
  if(this.mark){const [x,y]=this.at(this.mark.x,this.mark.z),pin=this.mark.type==='pin';g.beginPath();g.arc(x,y,pin?7:20,0,PI*2);if(pin){g.fillStyle='#ff5427';g.fill()}g.strokeStyle='#fff';g.lineWidth=3;g.stroke()}
  if(document.activeElement===this.canvas&&document.body.classList.contains('keys')){g.beginPath();for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){g.moveTo(w/2+a*7,h/2+b*7);g.lineTo(w/2+a*19,h/2+b*19)}g.strokeStyle='#0a161e';g.lineWidth=6;g.stroke();g.strokeStyle='#fff';g.lineWidth=2.5;g.stroke()}
  this.onDraw?.()
  const [x,y]=this.at(this.car.x,this.car.z);g.save();g.translate(x,y);g.rotate(this.car.turn);g.beginPath();g.moveTo(15,0);g.lineTo(-10,9);g.lineTo(-5,0);g.lineTo(-10,-9);g.closePath();g.strokeStyle='#0a161e';g.lineWidth=5;g.stroke();g.strokeStyle='#fff';g.lineWidth=2.5;g.stroke();g.fillStyle='#ff5427';g.fill();g.restore()
 }
}
