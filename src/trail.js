import {CatmullRomCurve3,Vector3,MathUtils} from 'three'
const {abs,sin,cos,min,max,hypot,floor}=Math
const {smoothstep,clamp}=MathUtils
export const trailStop=19
const curve=new CatmullRomCurve3([
 [108,197],[145,197],[172,208],[195,188],[226,197],[242,222],[219,243],[247,269],[226,290],
 [185,285],[164,257],[179,235],[145,225],[115,244],[132,275],[104,296],
 [66,283],[40,292],[7,278],[-8,248],[15,213],[40,199],[64,211],[83,198]
].map(([x,z])=>new Vector3(x,0,z)),true)
curve.arcLengthDivisions=1600
export const length=Math.round(curve.getLength()),route=curve.getSpacedPoints(length)
const cells=new Map(),parts=[],key=(x,z)=>floor(x/9)*1000+floor(z/9)
for(let i=0;i<length;i++){
 const a=route[i],b=route[i+1],dx=b.x-a.x,dz=b.z-a.z,l=hypot(dx,dz)
 const s={i,x:a.x,z:a.z,dx:dx/l,dz:dz/l,l}
 parts.push(s)
 for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
 const k=key(a.x+u*9,a.z+v*9)
 if(!cells.has(k))cells.set(k,[])
 cells.get(k).push(s)
 }
}
export function point(m,side=0){
 const t=(m%length+length)%length,s=parts[floor(t)],u=(t-s.i)*s.l
 return {x:s.x+s.dx*u-s.dz*side,z:s.z+s.dz*u+s.dx*side,dx:s.dx,dz:s.dz,yaw:Math.atan2(-s.dz,s.dx)}
}
export function nearest(x,z){
 const list=z>174&&cells.get(key(x,z))
 if(!list)return null
 let best=81,index=-1,side=0
 for(const s of list){
 const a=x-s.x,b=z-s.z,k=clamp(a*s.dx+b*s.dz,0,s.l)
 const d=(a-s.dx*k)**2+(b-s.dz*k)**2
 if(d<best){best=d;index=s.i+k/s.l;side=b*s.dx-a*s.dz}
 }
 return index<0?null:{m:index,d:Math.sqrt(best),side}
}

// Distances in metres along the centre line. Each entry starts a scored sector.
export const stages=[
 [0,'Copper Ridge','gravel'],[43,'Red cut','rocks'],[91,'Peat bog','mud'],
 [141,'The staircase','rocks'],[189,'Switchbacks','gravel'],[238,'Timber drop','logs'],
 [278,'Otter ford','water'],[321,'Silt beds','slush',1],[363,'The quarry','rocks'],
 [414,'Foxglove bend','mud'],[460,'Sawpit','logs'],[511,'Windbreak','gravel'],
 [560,'Tidal flats','slush',-1],[611,'Basalt steps','rocks'],[655,'Pine run','logs'],
 [699,'Backwater','water'],[743,'Home straight','gravel']
].map(([m,name,type,firmSide],i)=>({m,name,type,firmSide,i,...point(m)}))
export const slug=s=>s.name.toLowerCase().replaceAll(' ','-')
export function sector(m){
 for(let i=stages.length-1;i>=0;i--)if(m>=stages[i].m)return stages[i]
 return stages[0]
}
const levels=[[0,1.3],[15,1.3],[55,5.7],[73,5.9],[99,2.1],[124,2.1],[180,13.3],[200,13.3],[236,6.6],[262,5.2],[293,-1.17],[305,-1.17],[325,1.15],[355,1.15],[392,8.3],[408,8.3],[431,4],[452,4],[488,9.3],[509,9.3],[546,4.2],[566,1.4],[598,1.4],[636,8],[661,7.3],[686,4.3],[710,-1.18],[726,-1.18],[753,2.3],[778,1.3],[length,1.3]]
export function altitude(m){
 for(let j=1;j<levels.length;j++){
 const [b,h]=levels[j]
 if(m<=b){const [a,y]=levels[j-1];return y+(h-y)*smoothstep(m,a,b)}
 }
 return 1.3
}
export function softness(q){
 if(!q||q.d>=4.8)return 0
 const s=sector(q.m)
 if(s.type!=='slush'&&s.type!=='mud')return 0
 const start=s.m,end=stages[s.i+1].m
 return smoothstep(q.m-start,1,7)*smoothstep(end-q.m,1,7)*(1-smoothstep(q.d+.39*cos(q.m*.83)+.18*sin(q.m*1.52),2.45,4.23))
}
// Pockets alternate across the track. The same field drives the wet sheen,
// rut geometry and load on each tyre. There is always a firmer shoulder.
export function siltDepth(q){
 if(!q||q.d>=4.3)return 0
 const stage=sector(q.m)
 if(stage.type!=='slush')return 0
 const t=q.m-stage.m,tidal=stage.firmSide<0
 const line=(tidal?-1:1)*(.76*cos((t-8)*.139)+.19*sin(t*.71))
 const across=1-smoothstep(abs(q.side-line)+.14*sin(t*1.1+q.side),1.25,3.04)
 const pool=smoothstep(t,5,11)*(1-smoothstep(t,tidal?39:31,tidal?45:37))
 return across*pool*(.88+.12*sin(t*.44))
}
export function terrainY(x,z,q,edge){
 const ridges=sin(.108*x+.036*z)+cos(.18*z-.092*x)+.44*sin(.31*x+.215*z)
 let base=(4.5+2.07*ridges+1.6*cos(.038*x-.07*z))*smoothstep(edge,0,15)
 if(edge<0)base=.31*edge
 if(z<202&&abs(x-108)<16)base*=smoothstep(abs(x-108),4,16)
 if(!q)return base
 const {m,d,side}=q,stage=sector(m),soft=softness(q)
 const rut=1-smoothstep(abs(d-1.08),.09,.61)
 const crag=stage.type==='rocks'?.103:.036
 const uneven=crag*(.6*cos(m*1.76+side*.77)+.46*sin(m*2.52-side*1.78)+.64*sin(.7*m)*cos(side*2.12))
 const cross=side*.067*sin(.103*m)
 const y=altitude(m)+(uneven+cross-rut*(.042+soft*.082)-soft*.19-siltDepth(q)*.136)*smoothstep(min(m,length-m),6,20)
 return y+(base-y)*smoothstep(d,4.05,9)
}
export const handling={
 gravel:[.92,6.5,1.18,.013],rocks:[.93,8.6,1.9,.021],logs:[.96,9,1.65,.016],
 mud:[.72,4.14,3.8,.080],slush:[.66,3.17,3.12,.064],water:[.93,6.3,1.01,.012],scrub:[.78,6.4,2.53,.036]
}
// Resolve the material under each loaded tyre, including the shallower outer line.
export function patch(x,z,q=nearest(x,z)){
 if(!q||q.d>4.65)return 'scrub'
 const type=sector(q.m).type
 return (type==='mud'||type==='slush')&&softness(q)<.28?'gravel':type
}
export class StageRun{
 constructor(){
 this.best=Infinity;this.stop()
 try{this.best=Number(localStorage.getItem('coastal.ridge.v1'))||Infinity}catch{}
 }
 start(){this.active=true;this.running=false;this.time=0;this.next=1;this.resets=0;this.last=null;this.off=false;this.missed=false;this.progress=0}
 stop(){this.active=false;this.running=false;this.off=false;this.missed=false}
 recover(){
 const p=stages[this.next-1]
 this.time+=5;this.resets++;this.progress=p.m;this.off=false;this.missed=false
 return p
 }
 update(p,v,dt){
 if(!this.active)return
 if(hypot(v.x,v.z)>.57)this.running=true
 if(!this.running)return
 this.time+=dt
 const q=nearest(p.x,p.z)
 const gate=stages[this.next%stages.length],dx=p.x-gate.x,dz=p.z-gate.z
 const end=gate.m||length
 if(q&&end===length&&this.progress>length-10&&q.m<12)q.m+=length
 // Stop counting distance at a missed gate so the driver can turn back and retry it.
 if(q&&q.m>=this.progress-10&&q.m<=this.progress+9)this.missed=q.m>end+1.05
 this.off=!q||q.d>6.7||q.m>this.progress+9||q.m<this.progress-10||this.missed
 if(this.off)return
 this.progress=min(end,max(this.progress,q.m))
 if(hypot(dx,dz)>4.27||abs(dx*gate.dx+dz*gate.dz)>1.05||v.x*gate.dx+v.z*gate.dz<=.06)return
 if(this.next<stages.length){this.next++;this.onGate?.();return}
 this.stop();this.last=this.time
 if(this.time<this.best){this.best=this.time;try{localStorage.setItem('coastal.ridge.v1',this.best)}catch{}}
 this.onFinish?.()
 }
}
