// The valley stays resident because it contains loose crates and cones. The
// surrounding districts have fixed scenery. Keep a wide ring of their actual
// meshes around the truck, before suspension rays or CCD can reach a seam.
const cell=v=>Math.floor(v/35)
const key=(a,b)=>a*10000+b
export class CollisionGrid{
 constructor(world){
  this.world=world
  this.groups=new Map()
  this.loaded=new Map()
 }
 register(x,z,spawn){
  if(x>=-155&&x<=335&&z>=-70&&z<=350){spawn();return}
  const k=key(cell(x),cell(z))
  if(!this.groups.has(k))this.groups.set(k,[])
  this.groups.get(k).push(spawn)
 }
 sync(x,z){
  const a=cell(x),b=cell(z)
  if(this.a===a&&this.b===b)return
  this.a=a;this.b=b
  for(const [k,g] of this.loaded){
   if(Math.abs(g.i-a)<=3&&Math.abs(g.j-b)<=3)continue
   for(const c of g.colliders)this.world.removeCollider(c,false)
   this.loaded.delete(k)
  }
  for(let i=a-2;i<=a+2;i++)for(let j=b-2;j<=b+2;j++){
   const k=key(i,j),group=this.groups.get(k)
   if(group&&!this.loaded.has(k))this.loaded.set(k,{i,j,colliders:group.map(spawn=>spawn())})
  }
 }
}
