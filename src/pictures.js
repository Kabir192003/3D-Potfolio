// Pictures of the cars for the menus. Each comes with the game; once a car has been painted, a new one
// is taken of it in the showroom and kept.
const key='coastal.pictures.v1'
let own={};try{own=JSON.parse(localStorage.getItem(key))||{}}catch{}
export const picture=id=>own[id]?.src||'cars/'+id+'.webp?'+__BUILD__
// True when the picture has changed.
export async function snap(room,renderer,id,look){
 const text=JSON.stringify(look||{});if((own[id]?.look||'{}')===text)return false
 if(text==='{}')delete own[id]
 else own[id]={look:text,src:(await room.portrait(renderer,id)).toDataURL('image/webp',.88)}
 try{localStorage.setItem(key,JSON.stringify(own))}catch{}
 return true
}
