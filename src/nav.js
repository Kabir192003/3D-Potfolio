// Route planning over the road and trail network. The graph is built once from every road polyline
// (the timed Copper Ridge course is left out), joined wherever two roads meet.
import {roadLines,height} from './land.js'
const {hypot}=Math
const STEP=11,JOIN=9
let nodes=null,adj=null
function build(){
 nodes=[];adj=[]
 const lines=[],raised=new Set()
 for(const {n,a,deck} of roadLines){
 const ids=[];let last=null,acc=0
 for(let i=0;i<a.length;i++){
 const p=a[i]
 if(last){acc+=hypot(p.x-last.x,p.z-last.z)}
 if(!last||acc>=STEP||i===a.length-1){
 nodes.push([p.x,p.z,deck?p.y:p.z>1000?height(p.x,p.z):0]);adj.push([]);ids.push(nodes.length-1);acc=0
 }
 last=p
 }
lines.push(ids);if(deck)for(const id of ids)raised.add(id)
 }
 const link=(i,j,k=1)=>{const d=hypot(nodes[i][0]-nodes[j][0],nodes[i][1]-nodes[j][1])*k;adj[i].push([j,d]);adj[j].push([i,d])}
 for(const ids of lines)for(let i=1;i<ids.length;i++)link(ids[i-1],ids[i])
 // Junctions: nodes of different roads (or distant parts of one road) that nearly touch.
 const cells=new Map(),key=(x,z)=>Math.floor(x/JOIN)+','+Math.floor(z/JOIN)
 lines.forEach((ids,li)=>ids.forEach((id,pos)=>{
 const [x,z]=nodes[id]
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
 for(const o of cells.get(key(x+dx*JOIN,z+dz*JOIN))||[]){
 if(o.li===li&&Math.abs(o.pos-pos)<4)continue
 // The expressway passes above the streets and only joins them where the levels meet.
 if(hypot(nodes[o.id][0]-x,nodes[o.id][1]-z)<(raised.has(id)&&raised.has(o.id)?6:JOIN)&&Math.abs(nodes[o.id][2]-nodes[id][2])<(z>1000?2.5:99))link(id,o.id,1.2)
 }
 }
 const k=key(x,z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push({li,pos,id})
 }))
}
function nearest(x,z,count,max,y){
 const list=[]
 for(let i=0;i<nodes.length;i++){if(y!=null&&Math.abs(nodes[i][2]-y)>2.5)continue
 const d=hypot(nodes[i][0]-x,nodes[i][1]-z);if(d<max)list.push([i,d])}
 return list.sort((a,b)=>a[1]-b[1]).slice(0,count)
}
// Shortest drivable route as a list of [x,z] points. Falls back to a straight line when the
// start or the goal is not near any road, or the roads between them are not connected.
// ay and by say which level to start and finish on where one road crosses above another.
export function route(ax,az,bx,bz,ay=null,by=null){
 if(!nodes)build()
 const S=nodes.length,G=S+1,dist=new Float64Array(S+2).fill(Infinity),prev=new Int32Array(S+2).fill(-1),done=new Uint8Array(S+2)
 // A goal in open country is reached from the closest road.
 const goal=nearest(bx,bz,4,90,by),extra=new Map([[S,nearest(ax,az,4,90,ay)],[G,goal.length?goal:nearest(bx,bz,2,420,by)]])
 const goalLinks=new Map(extra.get(G).map(([i,d])=>[i,d]))
 if(!extra.get(S).length||!goalLinks.size)return straight(ax,az,bx,bz)
 const h=(i)=>i===G?0:i===S?hypot(ax-bx,az-bz):hypot(nodes[i][0]-bx,nodes[i][1]-bz)
 const open=[[h(S),S]];dist[S]=0
 while(open.length){
 let bi=0;for(let i=1;i<open.length;i++)if(open[i][0]<open[bi][0])bi=i
 const [,u]=open.splice(bi,1)[0]
 if(done[u])continue;done[u]=1
 if(u===G)break
 const out=u===S?extra.get(S).map(([i,d])=>[i,d*1.4]):adj[u].slice()
 if(u<S&&goalLinks.has(u))out.push([G,goalLinks.get(u)*1.4])
 for(const [v,w] of out){
 const nd=dist[u]+w
 if(nd<dist[v]){dist[v]=nd;prev[v]=u;open.push([nd+h(v),v])}
 }
 }
 if(!done[G])return straight(ax,az,bx,bz)
 const pts=[[bx,bz]]
 for(let u=prev[G];u>=0&&u!==S;u=prev[u])pts.push(nodes[u])
 pts.push([ax,az]);pts.reverse()
 return {points:pts,length:length(pts),connected:true}
}
function straight(ax,az,bx,bz){const pts=[[ax,az],[bx,bz]];return {points:pts,length:length(pts),connected:false}}
export function length(pts){let l=0;for(let i=1;i<pts.length;i++)l+=hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);return l}
