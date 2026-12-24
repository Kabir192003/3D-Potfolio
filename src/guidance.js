import {roadLines,stops,places,bounds} from './land.js'

const {hypot,atan2,sin,cos,min,max,abs,PI}=Math
const ink='#0c151c',paper='#f2f5f6',mint='#5df2b6',amber='#ffc23c'
const distance=m=>m>=1000?(m/1000).toFixed(1)+' km':Math.round(m)+' m'
const views=[148,342,880]
const markers=[...places,...stops]

// Partition the sampled road curves once so close zoom stays crisp without
// submitting the entire road network on every frame.
function roadChunks(){
 const chunks=[]
 for(const {a,paved} of roadLines)for(let start=0;start<a.length-1;start+=48){
  const pts=a.slice(start,start+49)
  let r=0
  for(const p of pts)r=max(r,hypot(p.x-pts[0].x,p.z-pts[0].z))
  chunks.push({pts,r,paved})
 }
 return chunks
}
function stroke(c,color,w){
 c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function badge(c,x,y,w,h,r=10){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle='#0c282ef5';c.fill()
 stroke(c,'#fff6',.8)
}
function circle(c,x,y,r,color){
 c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=color;c.fill()
}
function label(c,txt,x,y,size,color=paper,align='left'){
 c.font='800 '+size+'px Coast, Arial, sans-serif';c.fillStyle=color
 c.textAlign=align;c.textBaseline='middle';c.fillText(txt,x,y)
}
function flag(c,x,y){
 c.save();c.translate(x,y)
 c.fillStyle=paper;c.fillRect(-6,-6,1.8,14)
 for(let i=0;i<4;i++)for(let j=0;j<3;j++){
  c.fillStyle=(i+j)%2?ink:paper;c.fillRect(-4.3+i*3,-6+j*3,3,3)
 }
 c.restore()
}
function target(c,x,y,gate){
 if(!gate)return flag(c,x,y)
 circle(c,x,y,8,amber)
 label(c,String(gate),x,y+.5,gate>=10?10:12,ink,'center')
}
function arrow(c,x,y,angle){
 c.save();c.translate(x,y);c.rotate(angle)
 c.beginPath();c.moveTo(0,7);c.lineTo(0,-6);c.moveTo(-6,0);c.lineTo(0,-6);c.lineTo(6,0)
 stroke(c,mint,3.2);c.restore()
}
function maneuver(c,text,metres,angle,gate){
 badge(c,8,8,204,34,11)
 if(gate||text==='Finish')target(c,26,25,gate)
 else if(text==='U-turn'){
  c.beginPath();c.moveTo(20,33);c.lineTo(20,22);c.arc(26,22,6,PI,2*PI)
  c.lineTo(32,32);c.moveTo(28,28);c.lineTo(32,32);c.lineTo(36,28)
  stroke(c,mint,2.7)
 }else if(text==='Turn left'||text==='Turn right'){
  c.save();c.translate(26,25);c.scale(angle<0?-1:1,1)
  c.beginPath();c.moveTo(-6,8);c.lineTo(-6,-1);c.quadraticCurveTo(-6,-4,-3,-4)
  c.lineTo(7,-4);c.moveTo(2,-9);c.lineTo(7,-4);c.lineTo(2,1);stroke(c,mint,3);c.restore()
 }else arrow(c,26,25,angle)
 label(c,text,44,26,13)
 label(c,metres<=5?'Now':distance(metres),201,26,14,mint,'right')
}

// Distances along the polyline let us trim travelled road and space arrows
// independently of the irregular graph node spacing at intersections.
function routeData(plan){
 const points=[]
 let d=0,last
 for(const [x,z] of plan.points){
  const step=last?hypot(x-last.x,z-last.z):0
  if(last&&step<.01)continue
  d+=step;last={x,z,d};points.push(last)
 }
 return points
}
function at(path,d){
 let lo=0,hi=path.length-1
 if(d<=0)return path[0]
 if(d>=path[hi].d)return path[hi]
 while(hi-lo>1){let i=(hi+lo)>>1;if(path[i].d<d)lo=i;else hi=i}
 const a=path[lo],b=path[hi],t=(d-a.d)/(b.d-a.d)
 return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}
}
function project(path,pos,end=path.length-1){
 let offset=Infinity,progress=0,index=1
 // A hairpin can put the next road almost beside this one. Only the
 // active leg counts for progress, even though we draw the entire stage.
 for(let i=1;i<=end;i++){
  const a=path[i-1],b=path[i],x=b.x-a.x,z=b.z-a.z
  const t=min(1,max(0,((pos.x-a.x)*x+(pos.z-a.z)*z)/(x*x+z*z)))
  const gap=hypot(pos.x-a.x-t*x,pos.z-a.z-t*z)
  if(gap<offset){offset=gap;progress=a.d+t*(b.d-a.d);index=i}
 }
 return {progress,index,offset,remaining:offset+path[end].d-progress}
}
function instruction(c,path,pos,info,heading,speed,gate){
 const {index,progress,remaining,offset}=info
 const next=at(path,progress+min(18,9+speed*.28))
 const diff=atan2(next.z-pos.z,next.x-pos.x)-heading
 const angle=atan2(sin(diff),cos(diff))
 if(remaining<12)return maneuver(c,gate?'Checkpoint':'Finish',remaining,0,gate)
 if(abs(angle)>2.35&&offset<9)return maneuver(c,'U-turn',0)
 if(offset>9)return maneuver(c,'Rejoin road',offset,angle)
 // Look across short graph joins, ignoring tiny wiggles in the road.
 for(let i=index;i<path.length-1;i++){
  const p=path[i],gap=p.d-progress
  if(gap>max(90,speed*5))break
  const a=at(path,p.d-12),b=at(path,p.d+12)
  const turn=atan2((p.x-a.x)*(b.z-p.z)-(p.z-a.z)*(b.x-p.x),
                   (p.x-a.x)*(b.x-p.x)+(p.z-a.z)*(b.z-p.z))
  if(abs(turn)>.64&&p.d>5&&path.at(-1).d-p.d>4)
   return maneuver(c,turn<0?'Turn left':'Turn right',gap,turn)
 }
 if(abs(angle)>.81)return maneuver(c,angle<0?'Turn left':'Turn right',0,angle)
 if(remaining<80)return maneuver(c,gate?'Checkpoint':'Finish',remaining,0,gate)
 maneuver(c,'Continue',remaining,0)
}
function routeLine(c,path,info,scale){
 const {index,progress}=info
 const p=at(path,progress)
 c.beginPath();c.moveTo(p.x,p.z)
 for(let i=index;i<path.length;i++){
  const a=path[i],b=path[i+1]
  if(!b||a.d-progress>340/scale){c.lineTo(a.x,a.z);break}
  c.quadraticCurveTo(a.x,a.z,(a.x+b.x)/2,(a.z+b.z)/2)
 }
 stroke(c,'#0a161e',9/scale);stroke(c,amber,6/scale)
 const step=31/scale
 for(let d=Math.ceil((progress+14/scale)/step)*step;d<min(path.at(-1).d-8/scale,progress+250/scale);d+=step){
  const a=at(path,d-2),b=at(path,d+2),p=at(path,d)
  c.save();c.translate(p.x,p.z);c.rotate(atan2(b.z-a.z,b.x-a.x));c.scale(1/scale,1/scale)
  c.beginPath();c.moveTo(-2,-2.5);c.lineTo(1,0);c.lineTo(-2,2.5);stroke(c,'#0a161e',1.8);c.restore()
 }
}

export class Guidance{
 constructor(){this.roads=roadChunks()}
 stagePlan(rally){
  // Gates trigger up to 7.35 m early. Keep five samples behind the last
  // gate so the line stays under the truck as the target changes.
  const start=max(0,rally.gates[rally.next].index-5)
  const points=rally.line.slice(start).map(p=>[p.x,p.z])
  return {points,connected:true,gateIndex:rally.checkpoints[rally.next].index-start}
 }
 // extra: {icons:[{x,z,colour,round}],cars:[{x,z,colour}],track,i,gate}
 draw(c,pos,car,backing,plan,dest,zoom=0,speed=0,extra={}){
  const q=car.quaternion
  const heading=atan2(2*(q.x*q.z-q.w*q.y),1-2*(q.y*q.y+q.z*q.z))
  const angle=-PI/2-heading,scale=220/views[zoom],cx=110,cy=extra.bare?110:dest?137:122
  const dx=dest?dest.x-pos.x:0,dz=dest?dest.z-pos.z:0
  const sx=(dx*cos(angle)-dz*sin(angle))*scale,sy=(dx*sin(angle)+dz*cos(angle))*scale
  const info={remaining:hypot(dx,dz),offset:0,progress:0}
  if(plan!==this.plan){this.plan=plan;this.path=plan?.connected?routeData(plan):null}
  const routed=dest&&this.path?.length>1
  c.save();c.setTransform(c.canvas.width/220,0,0,c.canvas.height/220,0,0)
  c.lineJoin=c.lineCap='round'
  c.fillStyle='#164966';c.fillRect(0,0,220,220)
  c.save();c.translate(cx,cy);c.rotate(angle);c.scale(scale,scale);c.translate(-pos.x,-pos.z)
  c.imageSmoothingEnabled=true;c.drawImage(backing,bounds.minX,bounds.minZ)
  c.fillStyle='#0a1a22b5';c.fillRect(bounds.minX,bounds.minZ,backing.width,backing.height)
  for(const sealed of [false,true]){
  c.beginPath()
  for(const {pts,r,paved} of this.roads){
   if(paved!==sealed)continue
   if(hypot(pts[0].x-pos.x,pts[0].z-pos.z)>r+185/scale)continue
   c.moveTo(pts[0].x,pts[0].z)
   for(let j=1;j<pts.length;j++)c.lineTo(pts[j].x,pts[j].z)
  }
  const w=[5.7,3.6,1.85][zoom]
  stroke(c,'#0c1a20',(w+1.6)/scale);stroke(c,sealed?'#e9eef0':'#c99a63',(sealed?w:w*.81)/scale)
  }
  for(const p of markers){
   if(hypot(p.x-pos.x,p.z-pos.z)>185/scale)continue
   if(zoom===2&&p.region==null)continue
   circle(c,p.x,p.z,(p.village?4.4:zoom===2?2.4:3.3)/scale,p.village?'#ffffff':ink);stroke(c,paper,1.3/scale)
  }
  if(extra.track){
   const t=extra.track,n=Math.min(t.count-1,Math.ceil(260/scale/t.step));c.beginPath()
   for(let k=-Math.ceil(n*.4);k<=n;k+=2){if(!t.closed&&(extra.i+k<0||extra.i+k>=t.count))continue;const p=t.mid[t.wrap(extra.i+k)];c.lineTo(p.x,p.z)}
   stroke(c,'#0a161e',9/scale);stroke(c,'#35b4ff',6/scale)
   if(extra.gate){circle(c,extra.gate.x,extra.gate.z,6/scale,amber);stroke(c,ink,2/scale)}
  }
  for(const p of extra.icons||[]){
   if(hypot(p.x-pos.x,p.z-pos.z)>185/scale)continue
   const r=(p.big?6.5:4.6)/scale;c.save();c.translate(p.x,p.z);c.rotate(-angle+PI/4);c.fillStyle=p.big?'#0c151c':p.colour;c.fillRect(-r,-r,2*r,2*r);c.strokeStyle=p.big?p.colour:'#0c151c';c.lineWidth=(p.big?2.6:1.4)/scale;c.strokeRect(-r,-r,2*r,2*r);c.restore()
  }
  for(const p of extra.cars||[]){circle(c,p.x,p.z,4.6/scale,p.colour);stroke(c,ink,1.4/scale)}
  if(routed){
   Object.assign(info,project(this.path,pos,plan.gateIndex))
   routeLine(c,this.path,info,scale)
  }else if(dest){
   c.beginPath();c.moveTo(pos.x,pos.z);c.lineTo(dest.x,dest.z)
   c.setLineDash([6/scale,5/scale]);stroke(c,amber,3/scale)
  }
  c.restore()
  // bare: the small round map shows roads, route and flag, no lettering.
  if(dest){
   // A checkered flag marks the actual destination. A rim arrow is bearing only.
   const k=min(1,94/max(abs(sx),.001),sy<0?85/-sy:43/max(sy,.001))
   const x=cx+sx*k,y=cy+sy*k
   if(k===1){
    circle(c,x,y,10,ink);stroke(c,amber,2);target(c,x,y,dest.gate)
   }else if(!routed){
    c.save();c.translate(x,y);c.rotate(atan2(sx,-sy))
    c.beginPath();c.moveTo(0,-9);c.lineTo(7,5);c.lineTo(-7,5);c.closePath()
    stroke(c,ink,3);c.fillStyle=amber;c.fill();c.restore()
   }
   if(extra.bare);else if(routed)instruction(c,this.path,pos,info,heading,abs(speed),dest.gate)
   else maneuver(c,'Off-road',info.remaining,atan2(sx,-sy))
   if(!extra.bare){badge(c,124,187,88,25,9);target(c,137,199,dest.gate);label(c,distance(info.remaining),204,200,12,mint,'right')}
  }
  if(!extra.bare){
  c.save();c.translate(21,dest?61:21)
  circle(c,0,0,12,ink);label(c,'N',0,.5,10,paper,'center')
  c.rotate(angle);c.beginPath();c.moveTo(-4,-9);c.lineTo(0,-15);c.lineTo(4,-9)
  c.fillStyle=amber;c.fill();c.restore()
  const metres=[20,50,100][zoom],width=metres*scale
  badge(c,8,187,86,25,9)
  c.beginPath();c.moveTo(16,197);c.lineTo(16,202);c.lineTo(16+width,202);c.lineTo(16+width,197)
  stroke(c,paper,1.7);label(c,distance(metres),86,200,10.5,paper,'right')
  }
  // The truck is always upright. Its signed heading rotates the map.
  circle(c,cx,cy,15,'#09242f60')
  c.beginPath();c.moveTo(cx,cy-13);c.lineTo(cx+9,cy+9);c.lineTo(cx,cy+5);c.lineTo(cx-9,cy+9);c.closePath()
  stroke(c,ink,5);stroke(c,paper,3);c.fillStyle='#ff5427';c.fill()
  c.restore()
  return info
 }
}
