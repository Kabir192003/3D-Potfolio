import * as T from 'three'
import {ground,turf,biomeAt,snowCover} from './biomes.js'
import {bounds} from './mainland.js'
// The biome colours as two small textures, shared by the terrain up close, the
// distant landscape and the grass. Square-root encoding keeps dark soil smooth.
const uniform=value=>({value})
export const climate={climateMap:uniform(null),
 climateFrame:uniform(new T.Vector4(bounds.west,bounds.north,1/(bounds.east-bounds.west),1/(bounds.south-bounds.north)))}
// Four sheets in one array: soil and share of grass, rock and snow, tint of the turf, and what lies on the ground:
// layered rock, leaf litter, damp, and rubble at the foot of steep slopes.
const w=Math.round((bounds.east-bounds.west)/5),h=392,sheet=w*h*4,maps=new Uint8Array(sheet*4)
const place=(i,j)=>[bounds.west+(i+.5)*(bounds.east-bounds.west)/w,bounds.north+(j+.5)*(bounds.south-bounds.north)/h]
export function prepareClimate(){
 const byte=v=>Math.round(255*Math.sqrt(Math.min(1,Math.max(0,v))))
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const [x,z]=place(i,j),b=biomeAt(x,z),a=[0,0,0],r=[0,0,0],t=[0,0,0],l=[0,0,0];let grass=0
  for(let n=0;n<b.length;n++){const g=ground[n];grass+=b[n]*g.grass;for(let c=0;c<3;c++){a[c]+=b[n]*g.soil[c];r[c]+=b[n]*g.rock[c];t[c]+=b[n]*turf[n][c];l[c]+=b[n]*g.lies[c]}}
  const k=4*(j*w+i)
  for(let c=0;c<3;c++){maps[k+c]=byte(a[c]);maps[sheet+k+c]=byte(r[c]);maps[2*sheet+k+c]=byte(t[c]/6);maps[3*sheet+k+c]=Math.round(255*l[c])}
  maps[k+3]=Math.round(255*grass);maps[sheet+k+3]=Math.round(255*snowCover(x,z,0,b))
 }
 const t=new T.DataArrayTexture(maps,w,h,4)
 t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true
 climate.climateMap.value=t
}
// Stones gather where the land rises steeply on one side. Needs the finished terrain.
export function surveyFeet(height){
 const field=new Float32Array(w*h)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++)field[j*w+i]=height(...place(i,j))
 for(let j=2;j<h-2;j++)for(let i=2;i<w-2;i++){
  const k=j*w+i,y=field[k];let up=0
  for(const o of [2,-2,2*w,-2*w,w+1,w-1,1-w,-w-1])up=Math.max(up,field[k+o]-y)
  maps[3*sheet+4*k+3]=Math.round(255*Math.min(1,Math.max(0,(up-4)/11)))
 }

 // Tests build the world without a renderer and have no map.
 if(climate.climateMap.value)climate.climateMap.value.needsUpdate=true
}
export const climateGLSL=`
 uniform sampler2DArray climateMap;uniform vec4 climateFrame;
 void climateAt(vec2 p,out vec4 soilTone,out vec4 rockTone){
  vec2 uv=(p-climateFrame.xy)*climateFrame.zw;
  soilTone=texture(climateMap,vec3(uv,0.));rockTone=texture(climateMap,vec3(uv,1.));
  soilTone.rgb*=soilTone.rgb;rockTone.rgb*=rockTone.rgb;
 }
 vec4 liesAt(vec2 p){return texture(climateMap,vec3((p-climateFrame.xy)*climateFrame.zw,3.));}
 vec3 turfAtPlace(vec2 p){vec3 t=texture(climateMap,vec3((p-climateFrame.xy)*climateFrame.zw,2.)).rgb;return t*t*6.;}
 // Natural turf: deep green in the hollows, olive on the rises, straw where it
 // dries out. Blades, ground and the far hills all use this one function.
 vec3 meadowTone(vec4 cloud,vec4 clod){
  vec3 c=mix(vec3(.036,.064,.017),vec3(.086,.104,.032),smoothstep(.24,.76,.62*cloud.x+.38*clod.z));
  return mix(c,vec3(.168,.134,.062),.50*smoothstep(.55,.80,.55*cloud.w+.45*clod.y));
 }
`
