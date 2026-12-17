import optics from './optics.js'
import {cloudBank} from './clouds.js'
import * as T from 'three'
import {V,TAU,sin,cos,smooth,clamp} from './land.js'

// Shared by the sky, water, wet soil and the truck. Never consume the world's
// random stream here, as it also determines the location of collision shapes.
function noiseField(){
 const bytes=new Uint8Array(256*256*4)
 let seed=4741
 for(let i=0;i<bytes.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  bytes[i]=seed>>>24
 }
 const tex=new T.DataTexture(bytes,256,256,T.RGBAFormat)
 tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.needsUpdate=true
 return tex
}

const uniform=value=>({value})
export const air={
 clockTime:uniform(0),solar:uniform(V()),radiance:uniform(new T.Color()),
 horizon:uniform(new T.Color()),zenith:uniform(new T.Color()),
 dusk:uniform(0),moonlight:uniform(0),noiseMap:uniform(noiseField())
}
const temp=new T.Color()
function palette(out,day,sunset,night,w,n){
 return out.set(day).lerp(temp.set(sunset),w).lerp(temp.set(night),n)
}

export function skyState(t,mode){
 const phase=mode==='auto'?(t/205+.66)%1:{day:.49,dusk:.731,night:.927}[mode]
 const altitude=sin((phase-.25)*TAU)
 const night=1-smooth(altitude,-.28,.07)
 const warm=1-smooth(Math.abs(altitude),.035,.64)
 const a=TAU*(phase-.72)-.22
 // At twilight hand off the shadow map to a cool, elevated night key.
 const y=clamp(altitude*.97,.095,1)+night*.37
 const dir=air.solar.value.set(sin(a),y,-cos(a)).normalize()
 palette(air.horizon.value,0xadd7ec,0xffad74,0x283957,warm,night)
 palette(air.zenith.value,0x1266a4,0x354c83,0x080f28,warm,night)
 palette(air.radiance.value,0xfff1d9,0xff9a52,0xaacbff,warm,night)
 air.clockTime.value=t
 air.dusk.value=warm
 air.moonlight.value=night
 return {dir,warm,night,altitude}
}

export const skyGLSL=`
 uniform sampler2D noiseMap;
 uniform vec3 solar, radiance, horizon, zenith;
 uniform float clockTime, dusk, moonlight;
 float noiseAt(vec2 p){
  vec2 i=floor(p),f=fract(p);
  return texture2D(noiseMap,(i+f*f*(3.-2.*f)+.5)/256.).r;
 }
 // Slow, broad patches of skylight drift across the ground and the waves.
 float sunCover(vec3 p){
  vec2 q=(p.xz-solar.xz*p.y/max(.1,solar.y))*.021+clockTime*vec2(.014,.003);
  float mask=noiseAt(q)*.73+noiseAt(q*2.57)*.27;
  return 1.-.33*smoothstep(.45,.81,mask)*(1.-moonlight)*(.98-.6*dusk);
 }
 vec3 atmosphere(vec3 v){
  float mu=max(0.,dot(v,solar));
  float y=max(0.,v.y);
  vec3 base=mix(horizon,zenith,1.-exp(-y*mix(6.7,3.8,dusk)));
  float haze=.085*pow(mu,5.)+.16*pow(mu,32.)+.52*pow(mu,310.);
  return base+radiance*haze*(1.+dusk*1.6)*(1.-.86*moonlight);
 }
`

// Decode off the hot path. The smaller procedural sky remains available
// on older browsers without built-in stream decompression.
let transfer
export async function prepareSky(){
 if(typeof DecompressionStream==='undefined')return
 const bytes=Uint8Array.from(atob(optics),c=>c.charCodeAt(0))
 const decoded=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
 const data=new Uint8Array(await new Response(decoded).arrayBuffer())
 transfer=new T.DataTexture(data,2560,448)
 transfer.wrapS=T.RepeatWrapping
 transfer.minFilter=T.LinearMipmapLinearFilter;transfer.magFilter=T.LinearFilter
 transfer.generateMipmaps=true;transfer.needsUpdate=true
}
export function makeSky(){
 const mat=new T.ShaderMaterial({
  defines:transfer?{CLOUD_VOLUME:1}:{},uniforms:{...air,bank:{value:transfer||cloudBank()}},side:T.BackSide,depthWrite:false,
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
    gl_Position.z=gl_Position.w;
   }`,
  fragmentShader:skyGLSL+`
   varying vec3 ray;
   uniform sampler2D bank;
   float clouds(vec2 p){
    mat2 warp=mat2(1.63,1.27,-1.27,1.63);
    float n=.5*noiseAt(p);
    p=warp*p;n+=.255*noiseAt(p);
    p=warp*p;n+=.135*noiseAt(p);
    p=warp*p;n+=.073*noiseAt(p);
    return n+.037*noiseAt(warp*p);
   }
   // Integral frequencies keep the cloud detail continuous across north.
   vec2 billow(vec2 q){
    return vec2(noiseAt(q),noiseAt(q+71.2));
   }
   void main(){
    vec3 v=normalize(ray);
    float r=length(v-solar),y=max(.0,v.y);
    vec3 col=atmosphere(v);
    if(v.y>0.){
     float disc=1.-smoothstep(.011,.0135,r);
     float corona=.019/(.00052+r*r);
     float moon=1.-smoothstep(.021,.023,r);
     float crater=clouds(v.xy*420.+v.z*71.);
     col+=radiance*(disc*11.+corona*.36)*(1.-moonlight);
     col+=vec3(.69,.86,1.)*moonlight*(moon*(.7+1.6*crater)+.0023/(.0038+r*r));
     vec2 skyUV=v.xz/(y+.07);
     vec2 stars=v.xz/(y+1.)*550.;
     float star=texture2D(noiseMap,(floor(stars)+.5)/256.).g;
     col+=smoothstep(.994,1.,star)*(1.-smoothstep(.0,.42,length(fract(stars)-.5)))*moonlight*smoothstep(.03,.25,y);
     vec2 wind=clockTime*vec2(.014,.003);
     float n=clouds(skyUV*vec2(.8,1.42)+wind);
     float wisp=smoothstep(.54,.79,n)*smoothstep(.055,.41,y);
     col=mix(col,horizon*(1.8-1.42*moonlight),wisp*.49);
     // A second layer of lit cumulus below the high wisps. Sample the
     // periodic map with explicit gradients across the longitude seam.
     vec2 uv=vec2(atan(v.x,-v.z)*.15915494+.5+clockTime*.00034,y*1.29);
     vec2 q=vec2(uv.x*256.,y*43.)+wind*1.8;
     vec2 roll=.56*billow(q)+.26*billow(q*2.0+2.6)+.13*billow(q*4.)+.05*billow(q*8.)-.5;
     float f=roll.x,g=roll.y;
     #ifdef CLOUD_VOLUME
     uv.y=asin(min(1.,y))/1.1;
     uv+=vec2(.0028*f+.0015*g,.014*g+.004*f);
     #else
     uv+=vec2(.008*f+.002*g,.057*g+.021*f);
     #endif
     vec2 dx=dFdx(uv),dy=dFdy(uv);
     dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
     vec4 shape=textureGrad(bank,uv,dx*.74,dy*.74);
     #ifdef CLOUD_VOLUME
     float mu=max(0.,dot(v,solar));
     float direct=mix(shape.g,shape.b,dusk);
     vec3 shadow=mix(vec3(.118,.20,.318),vec3(.124,.077,.102),dusk);
     vec3 ambient=mix(vec3(.57,.674,.841),vec3(.364,.16,.173),dusk)*shape.r*.61;
     float rim=pow(mu,14.)*(1.-shape.a*.81)*1.69;
     vec3 light=shadow+ambient+radiance*(.073+direct*(1.71+.49*shape.r)+rim)*(1.-dusk*.29);
     light*=1.+.21*f+.17*g;
     light=mix(light,vec3(.031,.057,.12)*(.24+.43*shape.r+.45*direct+rim),moonlight);
     float body=shape.a*smoothstep(.04,.159,y)*(1.-smoothstep(.74,.97,y))*(1.-.8*pow(mu,112.));
     col=mix(col,light,body*(.98-.19*dusk));
     #else
     vec2 slope=shape.rg*2.-1.;
     vec3 tangent=normalize(vec3(-v.z,0.,v.x)+vec3(.00001));
     vec3 N=normalize(tangent*slope.x+vec3(0.,slope.y,0.)-v*sqrt(max(.016,1.-dot(slope,slope))));
     float mu=max(0.,dot(v,solar));
     float lighting=clamp(.53+.45*dot(N,solar)+.34*N.y+.46*f-.39*shape.b+.95*y,0.,1.);
     float rim=pow(mu,12.)*(1.-shape.b)*1.13;
     vec3 shadow=mix(vec3(.32,.44,.63),vec3(.409,.216,.2),dusk);
     vec3 light=mix(shadow,radiance*2.72,lighting*lighting)+rim*radiance;
     light=mix(light,vec3(.031,.057,.12)*(.29+.78*lighting),moonlight);
     float body=shape.a*smoothstep(.038,.145,y)*(1.-.63*pow(mu,95.));
     col=mix(col,light,body*(.98-.48*dusk));
     #endif
    }
    // Successive promontories dissolve into sea haze at the horizon.
    for(int i=0;i<3;i++){
     float layer=float(i);
     vec2 p=v.xz*(6.+layer*2.7)+layer*15.;
     float shape=.098*noiseAt(p)+.045*noiseAt(p*2.6)+.016*noiseAt(p*8.)+.006*noiseAt(p*28.)-.019-layer*.022;
     float ridge=(1.-smoothstep(shape-.001,shape+.001,v.y))*smoothstep(-.008,.047,v.y);
     col=mix(col,horizon*vec3(.44,.55,.71),ridge*(.19+layer*.066));
    }
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const sky=new T.Mesh(new T.SphereGeometry(1,40,20),mat)
 sky.frustumCulled=false
 sky.renderOrder=999
 return sky
}
