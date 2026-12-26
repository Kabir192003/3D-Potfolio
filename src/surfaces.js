// Tyre surfaces beyond the original trail materials: [power, side grip, rolling resistance, looseness].
// Open-world ground (new land and patches) uses these through the same wheel-by-wheel physics as the trail.
import {landEdge,patchWeight} from './open.js'
// How deep the silt is under a wheel on a slush patch (0 to .85), feeding the same bogging rules as the trail.
export function patchSilt(x,z){const p=patchWeight(x,z);return p.kind==='slush'?p.w*.85:0}
import {distance,onAsphalt} from './land.js'
import {deckAt} from './metromap.js'
import {ringSurface} from './circuitmap.js'
export const extraHandling={
 sand:[.8,5.4,2.4,.05],snow:[.72,3.9,2.6,.05],ice:[.9,1.9,.5,.012],ash:[.86,6.2,1.8,.03],
 asphalt:[1,11.8,.47,.005],dirt:[1,11,.5,.006],grass:[.97,8.6,.7,.01],clay:[.88,7.2,1.4,.022]
}
// True where the open-world tyre model applies: on the new land or on a ground patch.
export const inWild=(x,z)=>landEdge(x,z)>-2||patchWeight(x,z).w>.2
export function wildKind(x,z){
 if(z>1190){const k=ringSurface(x,z);if(k)return k}
 const p=patchWeight(x,z)
 if(onAsphalt(x,z))return "asphalt"
 if(p.w>.38)return p.kind
 if(landEdge(x,z)>-1||p.w>0)return distance(x,z)<3.3?'dirt':'grass'
 return null
}
// The island rectangle plus anything within reach of the new land. Beyond it the sea pushes the car back.
export function inPlay(x,z,m=0){
 return x>-107-m&&x<290+m&&z>-19-m&&z<308+m||landEdge(x,z)>-18-m||(z>1030||x>1330)&&deckAt(x,z).gap<6+m
}
