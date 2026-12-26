// One roof for the shapes of the world. The graphics card gives every little list of corners at least 16 kB of its
// own, and the world has nearly two hundred thousand of them: 0.9 GB of data took 3.5 GB. Shapes that never change
// are stored one behind the other in large blocks instead, and the copies in ordinary memory are let go.
import * as T from 'three'
const BLOCK=4<<20,settled=new WeakSet(),ARRAY=34962,ELEMENT=34963,WRITE=36663,STATIC=35044
class Handle{constructor(){this.real=this.block=null;this.base=0}}
export function openVault(gl){
 const own={};for(const k of ['createBuffer','deleteBuffer','bindBuffer','bufferData','bufferSubData','vertexAttribPointer','vertexAttribIPointer','bindVertexArray','drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced'])own[k]=gl[k].bind(gl)
 const open={},plain={element:null},stats={blocks:0,stored:0,shapes:0};let array=null,bound=null,vao=plain,dirty=null
 const real=h=>h?h.block?h.block.buffer:h.real??=own.createBuffer():null
 const reach=h=>{const b=real(h);if(bound!==b){own.bindBuffer(ARRAY,b);bound=b}}
 // What was gathered since the last picture goes over in one piece.
 const flush=()=>{const b=dirty;dirty=null;own.bindBuffer(WRITE,b.buffer);own.bufferSubData(WRITE,b.from,b.data,b.from,b.used-b.from);own.bindBuffer(WRITE,null);b.from=b.used;if(b.full)b.data=null}
 const store=(h,data,kind)=>{
  const n=data.byteLength,room=n+15&-16;let b=open[kind]
  if(!b||b.used+room>b.size){
   if(b){b.full=true;if(dirty===b)flush();b.data=null}
   const size=Math.max(BLOCK,room);b=open[kind]={buffer:own.createBuffer(),size,used:0,from:0,data:new Uint8Array(size),full:false}
   // A buffer is for corners or for lists of them, whichever it is bound as first. The caller binds the list itself next.
   if(kind!=='corners')own.bindBuffer(ELEMENT,b.buffer)
   own.bindBuffer(WRITE,b.buffer);own.bufferData(WRITE,size,STATIC);own.bindBuffer(WRITE,null);stats.blocks++
  }
  if(dirty&&dirty!==b)flush()
  b.data.set(new Uint8Array(data.buffer,data.byteOffset,n),b.used);h.block=b;h.base=b.used;b.used+=room;dirty=b;stats.stored+=n;stats.shapes++
 }
 gl.createBuffer=()=>new Handle()
 gl.deleteBuffer=h=>{if(!h)return;if(h.real){if(bound===h.real)bound=null;own.deleteBuffer(h.real)}h.real=h.block=null}
 gl.bindBuffer=(target,h)=>{
  if(target===ARRAY)array=h
  else if(target===ELEMENT){vao.element=h;if(!h||h.block||h.real)own.bindBuffer(ELEMENT,real(h))}
  else own.bindBuffer(target,real(h))
 }
 gl.bufferData=(target,data,usage,...more)=>{
  const h=target===ARRAY?array:target===ELEMENT?vao.element:null
  if(!h)return own.bufferData(target,data,usage,...more)
  if(usage===STATIC&&settled.has(data)&&!h.real){store(h,data,target===ARRAY?'corners':data.BYTES_PER_ELEMENT===4?'wide':'narrow');if(target===ELEMENT)own.bindBuffer(ELEMENT,h.block.buffer);return}
  if(target===ARRAY)reach(h);else own.bindBuffer(ELEMENT,real(h))
  own.bufferData(target,data,usage,...more)
 }
 gl.bufferSubData=(target,at,...more)=>{
  const h=target===ARRAY?array:target===ELEMENT?vao.element:null
  if(target===ARRAY)reach(h);if(h?.block&&dirty===h.block)flush()
  own.bufferSubData(target,at+(h?.base||0),...more)
 }
 gl.vertexAttribPointer=(i,n,type,norm,stride,at)=>{reach(array);own.vertexAttribPointer(i,n,type,norm,stride,at+(array?.base||0))}
 gl.vertexAttribIPointer=(i,n,type,stride,at)=>{reach(array);own.vertexAttribIPointer(i,n,type,stride,at+(array?.base||0))}
 gl.bindVertexArray=v=>{vao=v||plain;own.bindVertexArray(v)}
 gl.drawElements=(mode,n,type,at)=>{if(dirty)flush();own.drawElements(mode,n,type,at+(vao.element?.base||0))}
 gl.drawElementsInstanced=(mode,n,type,at,count)=>{if(dirty)flush();own.drawElementsInstanced(mode,n,type,at+(vao.element?.base||0),count)}
 gl.drawArrays=(...a)=>{if(dirty)flush();own.drawArrays(...a)}
 gl.drawArraysInstanced=(...a)=>{if(dirty)flush();own.drawArraysInstanced(...a)}
 return stats
}
// A picture that is never painted again: once the graphics card has it, the copy here only takes up memory.
export function letGo(t){t.onUpdate=()=>{t.image.data=null;t.onUpdate=null};return t}
// Say that a shape will never change again. Corners start on whole words, as the graphics card wants them: three
// bytes of colour get a fourth, or the driver makes a second copy that has it.
const made=new WeakMap()
// The places of things that stand in groups go in as well. They are kept in memory too: now and then one is knocked over.
export function places(m){for(const a of [m.instanceMatrix,m.instanceColor])if(a&&a.usage===STATIC)settled.add(a.array)}
export function settle(geo){
 if(geo.userData.settled)return
 geo.userData.settled=true;geo.boundingSphere||geo.computeBoundingSphere()
 for(const [k,a] of Object.entries(geo.attributes)){
  if(a.isInterleavedBufferAttribute||a.isInstancedBufferAttribute||a.usage!==STATIC||!a.array||!ArrayBuffer.isView(a.array))continue
  let w=made.get(a)
  if(!w){
   const old=a.array,n=a.itemSize,size=old.BYTES_PER_ELEMENT;w=a
   if(n*size%4){
    const step=Math.ceil(n*size/4)*4/size,wide=new old.constructor(a.count*step);for(let i=0,j=0;i<old.length;j+=step)for(let c=0;c<n;c++)wide[j+c]=old[i++]
    w=new T.InterleavedBufferAttribute(new T.InterleavedBuffer(wide,step),n,0,a.normalized)
   }
   made.set(a,w);const o=w.isInterleavedBufferAttribute?w.data:w;settled.add(o.array);o.onUpload(function(){this.array=null})
  }
  geo.attributes[k]=w
 }
 const ix=geo.index;if(ix&&ix.array&&ix.usage===STATIC&&ix.array.BYTES_PER_ELEMENT>1&&!settled.has(ix.array)){settled.add(ix.array);ix.onUpload(function(){this.array=null})}
}
