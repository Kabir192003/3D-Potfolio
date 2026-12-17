import * as T from 'three'
import {unpack} from './unpack.mjs'

export const coastCloud={value:null},coastSea={value:null},coastStone={value:null}

export async function loadCoast(){
 const maps=await unpack()
 for(const [name,slot] of [['clouds',coastCloud],['water',coastSea],['trail',coastStone]]){
  const {bytes,w,h}=maps[name]
  const texture=new T.DataTexture(bytes,w,h,T.RGBAFormat,T.UnsignedByteType)
  texture.wrapS=T.RepeatWrapping
  texture.wrapT=name==='clouds'?T.ClampToEdgeWrapping:T.RepeatWrapping
  texture.generateMipmaps=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.anisotropy=name==='trail'?4:1
  texture.needsUpdate=true
  slot.value=texture
 }
}
