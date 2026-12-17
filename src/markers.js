import * as T from 'three'
import {cameras} from './events.js'
import {height} from './land.js'

export function raceMarkers(scene){
 const create=(colour,gate)=>{
  const pair=new T.Group()
  const luminous=new T.MeshBasicMaterial({color:colour})
  const dark=new T.MeshLambertMaterial({color:0x12212a})
  const stripe=new T.MeshBasicMaterial({color:0xfff3d9})
  const posts=[]
  for(const s of [-1,1]){
   const post=new T.Group()
   const block=(w,h,d,x,y,m)=>{
    const part=new T.Mesh(new T.BoxGeometry(w,h,d),m)
    part.position.set(x,y,0);post.add(part)
   }
   const h=gate?4.6:2.56
   block(.165,h+.5,.165,0,h/2-.25,dark)
   for(let j=0;j<4;j++)block(.176,.17,.176,0,.37+.45*j,j%2?stripe:luminous)
   block(.46,h-1.68,.22,0,h/2+.92,luminous)
   if(gate)for(let k=0;k<4;k++)for(let j=0;j<2;j++)block(.32,.33,.2,s*(.39+k*.32),h-.33*j,(j+k)%2?dark:stripe)
   else block(.27,.29,.26,0,h-.3,dark)
   pair.add(post);posts.push(post)
  }
  scene.add(pair)
  return p=>{
   pair.visible=!!p
   if(!p)return
   pair.position.set(p.x,0,p.z);pair.rotation.y=p.yaw
   for(const [j,post] of posts.entries()){
    const s=(j?1:-1)*4.45
    post.position.set(0,height(p.x+s*Math.sin(p.yaw),p.z+s*Math.cos(p.yaw)),s)
    post.rotation.y=Math.PI/2
   }
  }
 }
 for(const p of cameras)create(0x24d6ff,false)(p)
 const show=create(0xffad23,true)
 show(null)
 return {show}
}
