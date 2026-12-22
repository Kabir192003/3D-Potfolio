// Occupied building and pavement rectangles. Only cells on a high street
// hold entries so the grass hot path is one lookup everywhere else.
const grid=new Map()
const cell=x=>Math.floor(x/8)
export function recordPlot(x,z,yaw,w,d){
 const c=Math.cos(yaw),s=Math.sin(yaw),p={x,z,w,d,c,s}
 const rx=w*Math.abs(c)+d*Math.abs(s),rz=w*Math.abs(s)+d*Math.abs(c)
 for(let i=cell(x-rx);i<=cell(x+rx);i++)for(let j=cell(z-rz);j<=cell(z+rz);j++){
  const k=i*1024+j
  if(!grid.has(k))grid.set(k,[])
  grid.get(k).push(p)
 }
}
export function urban(x,z){
 const list=grid.get(cell(x)*1024+cell(z))
 if(!list)return false
 for(let i=0;i<list.length;i++){
  const p=list[i],u=x-p.x,v=z-p.z
  if(Math.abs(u*p.c-v*p.s)<p.w&&Math.abs(u*p.s+v*p.c)<p.d)return true
 }
 return false
}
