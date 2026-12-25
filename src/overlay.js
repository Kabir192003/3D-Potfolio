import * as T from 'three'
// City roads tell how wet they are in the alpha of the picture. Lights, shadows and marks laid over a road change its
// colour only, or they would show up as dry patches in the mirrored street.
export function overlay(m){
 const light=m.blending===T.AdditiveBlending
 m.blending=T.CustomBlending;m.blendSrc=T.SrcAlphaFactor;m.blendDst=light?T.OneFactor:T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor
 return m
}
