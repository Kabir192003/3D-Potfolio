import optics from './optics.js'
import {cloudBank,mountainAtlas} from './clouds.js'
import * as T from 'three'
import {letGo} from './vault.js'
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
 dusk:uniform(0),moonlight:uniform(0),mist:uniform(new T.Color()),sunPower:uniform(4),skyPower:uniform(1.5),wetRoads:uniform(0),noiseMap:uniform(noiseField())
}
const temp=new T.Color()
function palette(out,day,sunset,night,w,n){
 return out.set(day).lerp(temp.set(sunset),w).lerp(temp.set(night),n)
}

// A day in seconds. When the sun races, every shadow edge creeps.
const DAY=1200
export function skyState(t,mode){
 const phase=mode==='auto'?(t/DAY+.66)%1:{day:.49,dusk:.727,night:.927}[mode]
 const altitude=sin((phase-.25)*TAU)
 const night=1-smooth(altitude,-.28,.07)
 const warm=1-smooth(Math.abs(altitude),.035,.64)
 const a=TAU*(phase-.72)-.22
 // At twilight hand off the shadow map to a cool, elevated night key.
 const y=clamp(altitude*.97,.095,1)+night*.37
 const dir=air.solar.value.set(sin(a),y,-cos(a)).normalize()
 palette(air.horizon.value,0xb4d4ee,0xe8b184,0x243552,warm,night)
 palette(air.zenith.value,0x1459a6,0x31548c,0x080f28,warm,night)
 palette(air.radiance.value,0xfff3e3,0xffad69,0xaacbff,warm,night)
 // One haze colour for the sky line, the distant sea and the far mountains.
 air.mist.value.copy(air.horizon.value).multiplyScalar(.80+.10*night+.12*warm)
 air.clockTime.value=t
 air.dusk.value=warm
 air.moonlight.value=night
 return {dir,warm,night,altitude}
}

export const skyGLSL=`
 // Sunlight gathered by waves into a moving web of bright lines, slightly split into colours.
 float causticLine(vec2 p,float t){
  vec2 q=p,s=vec2(0.);float c=1.;
  for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+1));s=q+vec2(cos(k-s.x)+sin(k+s.y),sin(k-s.y)+cos(k+s.x));c+=1./length(vec2(q.x/(sin(s.x+k)*200.),q.y/(cos(s.y+k)*200.)));}
  c=1.17-pow(c/4.,1.4);return clamp(pow(abs(c),8.),0.,1.);
 }
 vec3 caustics(vec2 p,float t){
  vec2 q=mod(p*2.4,6.28318)-250.;float a=causticLine(q,t),b=causticLine(mod(p.yx*1.55+2.,6.28318)-250.,t*.8+9.);
  float l=min(1.,a*.8+b*.6);return vec3(l,min(1.,l*1.04),min(1.,l*1.08));
 }

 uniform sampler2D noiseMap;
 uniform vec3 solar, radiance, horizon, zenith, mist;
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
  vec3 base=mix(zenith,horizon,exp(-y*mix(4.5,5.7,dusk)));
  // Forward scattering at grazing angles, with a warmer, longer path at
  // sunset. The same gradient supplies rough reflections on wet surfaces.
  float phase=.085*pow(mu,4.)+.18*pow(mu,32.)+.47*pow(mu,265.);
  float amber=dusk*exp(-5.4*y)*(.16+.65*mu*mu);
  return base+radiance*(phase*(1.+dusk*1.43)+amber)*(1.-.95*moonlight);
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
 transfer.generateMipmaps=true;transfer.needsUpdate=true;letGo(transfer)
}
export function makeSky(){
 const mat=new T.ShaderMaterial({
  defines:transfer?{CLOUD_VOLUME:1}:{},uniforms:{...air,bank:uniform(transfer||cloudBank()),ranges:uniform(mountainAtlas())},side:T.BackSide,depthWrite:false,
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
    gl_Position.z=gl_Position.w;
   }`,
  fragmentShader:skyGLSL+`
   varying vec3 ray;
   uniform sampler2D bank,ranges;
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
    vec2 i=floor(q),f=fract(q);
    return texture2D(noiseMap,(i+f*f*(3.-2.*f)+.5)/256.).rg;
   }
   vec4 panorama(sampler2D tex,vec2 uv){
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
    return textureGrad(tex,uv,dx*.85,dy*.85);
   }
   // Intersect the actual camera ray with the distant ranges, in metres.
   // A climb reveals the sheltered slopes, and the same projection works
   // from the inverted eye in the sea reflection and all six probe faces.
   vec3 rangeLight(vec3 col,vec3 v,vec3 mist,float radius,float span,float layer){
    float width=max(.001,length(v.xz));
    vec2 forward=v.xz/width;
    vec2 eye=(cameraPosition.xz-vec2(90.,140.))/radius;
    float axis=dot(eye,forward);
    float run=sqrt(max(.01,1.+axis*axis-dot(eye,eye)))-axis;
    vec2 point=eye+run*forward;
    float h=(cameraPosition.y/radius+run*v.y/width)/span;
    vec2 uv=vec2(atan(point.x,-point.y)*.15915494+.5,(layer+clamp(h,.016,.98))/3.);
    vec4 bed=panorama(ranges,uv);
    vec2 slope=bed.rg*2.-1.;
    vec2 grade=point*slope.y+vec2(-point.y,point.x)*slope.x;
    vec3 n=vec3(grade.x,sqrt(max(.001,1.-dot(slope,slope))),grade.y);
    float incidence=max(0.,dot(n,solar));
    vec3 rock=mix(vec3(.071,.109,.154),vec3(.026,.075,.043),layer*.48);
    vec3 face=rock*(.23+1.23*bed.b)+radiance*(.005+.253*incidence)*(.25+1.23*bed.b);
    face*=1.-.93*moonlight;
    float airlight=clamp(.348+layer*.2+.15*(1.-run)+dusk*.127,.12,.87);
    vec3 tint=mix(mist,face,airlight*(.72+.28*smoothstep(.04,.77,h)));
    float opacity=bed.a*(1.-smoothstep(.95,.986,h));
    return mix(col,tint,opacity);
   }
   void main(){
    vec3 v=normalize(ray);
    float r=length(v-solar),y=max(.0,v.y);
    vec3 col=atmosphere(v);
    if(v.y>0.){
     float disc=1.-smoothstep(.008,.0105,r);
     float corona=.0032/(.00036+r*r);
     col+=radiance*(disc*18.+corona)*(1.-moonlight);
     if(moonlight>.001){
      float moon=1.-smoothstep(.017,.019,r);
      float crater=moon>0.?clouds(v.xy*420.+v.z*71.):0.;
      col+=vec3(.69,.86,1.)*moonlight*(moon*(.7+1.6*crater)+.0023/(.0038+r*r));
      vec2 stars=v.xz/(y+1.)*550.;
      float star=texture2D(noiseMap,(floor(stars)+.5)/256.).g;
      col+=smoothstep(.994,1.,star)*(1.-smoothstep(.0,.42,length(fract(stars)-.5)))*moonlight*smoothstep(.03,.25,y);
     }
     vec2 skyUV=v.xz/(y+.07);
     vec2 wind=clockTime*vec2(.014,.003);
     vec2 curl=billow(skyUV*.68+wind*.53)-.5;
     float n=clouds(skyUV*vec2(.59,2.4)+wind+curl*1.3);
     float wisp=smoothstep(.52,.8,n)*smoothstep(.055,.38,y);
     vec3 highIce=mix(vec3(1.47,1.57,1.68),vec3(1.23,.735,.558),dusk);
     col=mix(col,highIce,wisp*(.36-.355*moonlight));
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
     vec4 shape=panorama(bank,uv);
     #ifdef CLOUD_VOLUME
     float mu=max(0.,dot(v,solar));
     float direct=mix(shape.g,shape.b,dusk);
     vec3 shadow=mix(vec3(.168,.235,.337),vec3(.091,.109,.148),dusk);
     vec3 ambient=mix(vec3(.65,.764,.89),vec3(.31,.30,.34),dusk)*shape.r*.59;
     // Keep the undersides cool. A bright rim follows optical thickness
     // rather than cutting a clear hole in the cloud around the sun.
     float rim=pow(mu,17.)*(1.-shape.a*.925)*2.42;
     vec3 scattered=mix(radiance,vec3(1.,.559,.181),.65*dusk);
     vec3 light=shadow+ambient+scattered*(.049+direct*(1.92+.48*shape.r)+rim)*(1.-dusk*.32);
     light*=1.+.15*f+.30*g;
     light=mix(light,vec3(.031,.057,.12)*(.24+.43*shape.r+.45*direct+rim),moonlight);
     // Fair-weather cloud: keep the bright towers, open up the thin deck.
     // Loose scraps have no bulk behind them in the blurred map and melt away.
     float mass=smoothstep(.16,.52,textureLod(bank,uv,4.6).a);
     float body=smoothstep(mix(.52,.30,mass),.93,shape.a)*mass*smoothstep(.03,.171,y)*(1.-smoothstep(.62,.93,y));
     col=mix(col,light*(1.+.16*(1.-dusk)*(1.-moonlight)),body*.965);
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
     float body=shape.a*smoothstep(.038,.145,y);
     col=mix(col,light,body*.98);
     #endif
    }
    vec3 fog=mist;
    if(v.y<=-.016)col=fog;
    else if(v.y<.37){
     float sunward=pow(max(0.,dot(v,solar)),8.)*(1.-moonlight);
     vec3 veil=fog*mix(vec3(1.),vec3(.65,.76,.98),dusk)+radiance*sunward*(.080+.22*dusk);
     col=rangeLight(col,v,veil,11600.,.265,0.);
     col=rangeLight(col,v,veil,7300.,.164,1.);
     col=rangeLight(col,v,veil,4450.,.099,2.);
     col=mix(fog,col,smoothstep(-.016,.053,v.y));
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
