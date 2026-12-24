// The 4K surfaces that come with the Mac app (tools/fine/pack.py). They are stored as the graphics chip reads
// them, so there is nothing to unpack. The website has no such files and keeps its small pictures.
import * as T from 'three'
let list=null
const table=()=>list??=fetch('surfaces/list.json').then(r=>r.ok?r.json():null).catch(()=>null)
// Both stacks of one kind of surface: colour, and its measurements. Null where they are not there.
export async function fineStacks(kind){
 if(!globalThis.driveApp)return null
 const info=await table();if(!info?.[kind+'Colour'])return null
 try{return await Promise.all(['Colour','Data'].map(part=>stack(kind+part,info[kind+part])))}catch(e){console.warn('No fine surfaces:',e.message);return null}
}
async function stack(name,{size,layers,srgb,bytes}){
 const r=await fetch('surfaces/'+name+'.astc');if(!r.ok)throw Error(name+' '+r.status)
 const file=await r.arrayBuffer();if(file.byteLength!==bytes)throw Error(name+' is not complete')
 const levels=[];for(let n=size,at=0;;n>>=1){const length=Math.max(1,(n+3)>>2)**2*16*layers;levels.push({data:new Uint8Array(file,at,length),width:n,height:n});at+=length;if(n===1)break}
 const t=new T.CompressedArrayTexture(levels,size,size,layers,T.RGBA_ASTC_4x4_Format,T.UnsignedByteType)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=16;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.needsUpdate=true
 // Once they are on the graphics card, the copies here only take up memory.
 t.onUpdate=()=>{for(const l of levels)l.data=null;t.onUpdate=null}
 return t
}
