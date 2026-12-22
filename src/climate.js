import * as T from 'three'
import {ground,biomeAt,snowCover} from './biomes.js'
import {bounds} from './mainland.js'
// The biome colours as two small textures, shared by the terrain up close, the
// distant landscape and the grass. Square-root encoding keeps dark soil smooth.
const uniform=value=>({value})
export const climate={climateSoil:uniform(null),climateRock:uniform(null),
 climateFrame:uniform(new T.Vector4(bounds.west,bounds.north,1/(bounds.east-bounds.west),1/(bounds.south-bounds.north)))}
export function prepareClimate(){
 const w=266,h=196,soil=new Uint8Array(w*h*4),rock=new Uint8Array(w*h*4)
 const byte=v=>Math.round(255*Math.sqrt(Math.min(1,Math.max(0,v))))
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=bounds.west+(i+.5)*(bounds.east-bounds.west)/w,z=bounds.north+(j+.5)*(bounds.south-bounds.north)/h
  const b=biomeAt(x,z),a=[0,0,0],r=[0,0,0];let grass=0
  for(let n=0;n<b.length;n++){const g=ground[n];grass+=b[n]*g.grass;for(let c=0;c<3;c++){a[c]+=b[n]*g.soil[c];r[c]+=b[n]*g.rock[c]}}
  const k=4*(j*w+i)
  for(let c=0;c<3;c++){soil[k+c]=byte(a[c]);rock[k+c]=byte(r[c])}
  soil[k+3]=Math.round(255*grass);rock[k+3]=Math.round(255*snowCover(x,z,0,b))
 }
 for(const [name,data] of [['climateSoil',soil],['climateRock',rock]]){
  const t=new T.DataTexture(data,w,h)
  t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true
  climate[name].value=t
 }
}
export const climateGLSL=`
 uniform sampler2D climateSoil,climateRock;uniform vec4 climateFrame;
 void climateAt(vec2 p,out vec4 soilTone,out vec4 rockTone){
  vec2 uv=(p-climateFrame.xy)*climateFrame.zw;
  soilTone=texture2D(climateSoil,uv);rockTone=texture2D(climateRock,uv);
  soilTone.rgb*=soilTone.rgb;rockTone.rgb*=rockTone.rgb;
 }
 // Natural turf: deep green in the hollows, olive on the rises, straw where it
 // dries out. Blades, ground and the far hills all use this one function.
 vec3 meadowTone(vec4 cloud,vec4 clod){
  vec3 c=mix(vec3(.036,.064,.017),vec3(.086,.104,.032),smoothstep(.24,.76,.62*cloud.x+.38*clod.z));
  return mix(c,vec3(.168,.134,.062),.50*smoothstep(.55,.80,.55*cloud.w+.45*clod.y));
 }
`
