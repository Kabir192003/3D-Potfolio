import {compressed} from './fields.mjs'
export async function unpack(){
 const maps={}
 await Promise.all(Object.entries(compressed).map(async ([name,[w,h,data]])=>{
  const raw=atob(data),source=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)source[i]=raw.charCodeAt(i)
  const stream=new Blob([source]).stream().pipeThrough(new DecompressionStream('deflate'))
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
  if(bytes.length!==w*h*4)throw Error('Incomplete coastal texture '+name)
  maps[name]={w,h,bytes}
 }))
 return maps
}
