// Inputs are linear radiance. All tone mapping stays at the end of the
// existing pipeline. The environment is shared by the sky and reflective LOD.
export const skyCode = `
uniform sampler2D coastCloud;
float coastHash(vec2 p){
 vec3 h=fract(p.xyx*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z);
}
float coastNoise(vec2 p){
 vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(coastHash(a),coastHash(a+vec2(1,0)),f.x),
            mix(coastHash(a+vec2(0,1)),coastHash(a+1.),f.x),f.y);
}
vec3 skyRadiance(vec3 v,vec3 sun,float warmth,float night,float seconds,float blur){
 float e=max(0.,v.y);
 float mu=clamp(dot(v,sun),-1.,1.);
 float forward=max(0.,mu);
 float day=1.-night;
 float theta=asin(min(1.,e));
 float az=atan(v.x,-v.z+.00001)*.159154943+.5;
 vec2 coords=vec2(az+seconds*.00019,theta/1.1);
 // Repeat horizontally even at the atan seam. Height never wraps.
 vec2 flow=vec2(az*64.,theta*8.)+vec2(seconds*.012,seconds*.003);
 float a=coastNoise(flow),b=coastNoise(flow*3.+7.13);
 float curl=coastNoise(flow*8.+b*2.);
 coords+=vec2(.0021*(a-.5)+.0018*(b-.5),.014*(b-.5)+.008*(curl-.5));
 vec2 gx=dFdx(coords),gy=dFdy(coords);
 gx.x-=floor(gx.x+.5);gy.x-=floor(gy.x+.5);
 vec4 cloud=blur>0.?textureLod(coastCloud,coords,blur):textureGrad(coastCloud,coords,gx,gy);
 vec3 solarTint=mix(vec3(1.,.945,.84),vec3(1.,.55,.213),warmth);
 vec3 airTop=mix(vec3(.018,.138,.331),vec3(.038,.085,.202),warmth);
 vec3 airLow=mix(vec3(.511,.829,1.015),vec3(.838,.375,.235),warmth);
 float haze=exp(-e*mix(5.3,4.,warmth));
 vec3 atmosphere=mix(airTop,airLow,haze);
 atmosphere*=.805+.193*mu*mu;
 atmosphere+=solarTint*(.124*pow(forward,3.)+.315*pow(forward,28.)+.57*pow(forward,145.));
 atmosphere+=warmth*vec3(1.,.31,.062)*exp(-abs(e-sun.y)*6.8)*pow(forward,4.2);
 atmosphere=mix(atmosphere,vec3(.002,.006,.02)+vec3(.012,.029,.052)*haze,night);
 float sunDist=length(v-sun);
 float halo=.0028/(.0019+sunDist*sunDist);
 float disc=1.-smoothstep(.0063,.0075,sunDist);
 atmosphere+=solarTint*(disc*42.+halo*1.65)*(day+.018*night);
 // Integrals of transmitted skylight and two key directions, not a
 // painted sky. Multiple scattering is strongest inside dense cloud.
 float trans=mix(cloud.g,cloud.b,warmth);
 float edge=pow(1.-cloud.a,1.85);
 float phase=pow(forward,9.)*.72+pow(forward,63.)*2.7;
 vec3 ambient=mix(vec3(.118,.20,.318),vec3(.124,.077,.102),warmth);
 vec3 indirect=mix(vec3(.57,.674,.841),vec3(.364,.16,.173),warmth);
 vec3 reflected=ambient+indirect*cloud.r*.56;
 reflected+=solarTint*(.073+trans*(1.58+.49*cloud.r))*(1.-warmth*.29);
 reflected*=.94+.115*curl+.047*(b-.5);
 reflected+=solarTint*phase*(.10+edge*.72+1.05*trans);
 reflected+=solarTint*halo*(edge+.12)*2.1;
 reflected=mix(reflected,vec3(.008,.015,.031)+vec3(.029,.044,.069)*(.6*cloud.r+trans),night);
 // At night the same directional key becomes the moon. Shade the
 // visible hemisphere, including a fine maria pattern and a soft halo.
 if(night>.001){
  vec3 right=normalize(cross(vec3(0.,1.,0.),sun));
  vec3 up=cross(sun,right);
  vec2 lunar=vec2(dot(v,right),dot(v,up))/.013;
  float r2=dot(lunar,lunar);
  float mask=(1.-smoothstep(.88,1.065,r2))*step(.9,mu);
  vec3 moonNormal=vec3(lunar,sqrt(max(0.,1.-r2)));
  float lambert=max(0.,dot(moonNormal,normalize(vec3(.52,.18,.81))));
  float maria=coastNoise(lunar*4.6)*.67+coastNoise(lunar*11.4)*.33;
  vec3 light=vec3(.69,.837,1.);
  float halo=pow(forward,210.)*.125+pow(forward,15.)*.046;
  atmosphere+=light*night*(mask*lambert*(3.25+maria*2.)+halo);
  reflected+=light*night*(halo*(.49+.63*edge)+mask*lambert*(.93+1.82*maria)*(.31+.69*trans));
 }
 float alpha=cloud.a*smoothstep(.03,.13,e);
 vec3 sky=mix(atmosphere,reflected,alpha);
 sky+=solarTint*disc*(.065+.53*edge)*day;
 vec2 starUV=v.xz/(1.+e)*595.;
 float star=coastHash(floor(starUV));
 sky+=night*(1.-alpha)*smoothstep(.995,1.,star)*smoothstep(.045,.38,e)*(1.-smoothstep(.03,.31,length(fract(starUV)-.5)));
 return sky;
}
// Distant headlands beyond the drivable boundary. The near field still
// uses the island's real geometry and the existing depth buffer.
vec3 headlands(vec3 sky,vec3 v,vec3 sun,float warmth,float night){
 vec2 u=v.xz;
 for(int k=0;k<3;k++){
  float i=float(k);
  vec2 p=u*(3.74+1.84*i)+i*17.53;
  float large=coastNoise(p);
  float mid=coastNoise(p*2.83);
  float detail=coastNoise(p*8.83);
  float height=(.124*large+.054*mid+.019*detail+.007*coastNoise(p*20.)+.002*coastNoise(p*46.)-.038-.037*i);
  float wood=coastNoise(391.*u+vec2(i));
  height+=.005*wood-.005;
  float occ=(1.-smoothstep(height-.00086,height+.00086,v.y))*smoothstep(-.002,.0005,v.y);
  vec2 tilt=p*7.+v.y*vec2(28.,45.);
  float slope=coastNoise(tilt);
  float planes=coastNoise(tilt*3.+3.23*slope);
  float stone=smoothstep(.22,.81,slope+.23*(planes-.5)+.19*(wood-.5));
  float facing=dot(normalize(vec3(-u.y,0,u.x)),sun);
  float relief=.69+.31*stone+.25*smoothstep(.43,.69,planes*.35+slope*.65)*abs(facing);
  vec3 mist=vec3(.029,.049,.048)*smoothstep(.0,.05,height-v.y);
  float sunward=pow(max(0.,dot(v,sun)),4.);
  vec3 ridge=mix(vec3(.125,.24,.315),vec3(.052,.15,.167),i*.5)*(.71+.34*slope);
  ridge=mix(ridge,vec3(.262,.129,.124)*(.79+.39*slope),warmth);
  ridge=(ridge*relief+mist)*(1.-.94*night)*mix(vec3(1.),vec3(.53,.71,1.),night);
  vec3 fogCol=mix(vec3(.48,.642,.721),vec3(.912,.485,.226),warmth)*(1.-.969*night);
  ridge=mix(ridge,fogCol,.735-.211*i+.105*sunward);
  ridge+=warmth*sunward*vec3(.25,.095,.044)*(1.-night);
  sky=mix(sky,ridge,(.823+.087*i)*occ*(1.-.26*sunward));
 }
 return sky;
}
`

export const oceanCode = `
uniform sampler2D coastSea;
struct SeaDetail{vec2 slope;float crest;float breaking;};
SeaDetail oceanDetail(vec2 p,float t,float dist,float depth){
 vec2 wind=vec2(.45,.893);
 mat2 spin=mat2(.8824,.4705,-.4705,.8824);
 mat2 spin2=mat2(.77,-.638,.638,.77);
 vec2 chop=vec2(sin(p.x*.561+p.y*.22-t*1.4),sin(p.y*.384+t*1.81));
 vec4 a=texture(coastSea,(p-wind*t*.77+chop*.134)/17.7)-.5;
 vec4 b=texture(coastSea,(spin*p+wind*t*.47+a.rg*.107)/6.43)-.5;
 vec4 c=texture(coastSea,(spin2*p-wind*t*.263+a.gr*.123)/2.04)-.5;
 float nearFactor=1.-smoothstep(8.,64.,dist);
 float rough=mix(.37,1.,smoothstep(.08,1.62,depth));
 vec2 grad=(vec2(.119,.202)*a.rg+transpose(spin)*(vec2(.109,.17)*b.rg)
           +transpose(spin2)*(vec2(.098,.142)*c.rg)*nearFactor)*rough;
 float peak=.66*a.b+.35*b.b+.129*c.b;
 float steep=smoothstep(.19,.427,peak+.19*a.a+.067*c.a);
 // Individual wavelets narrower than a pixel converge on a broader swell.
 float farSea=smoothstep(23.,117.,dist);
 vec2 longWave=.014*vec2(sin(p.x*.62+t)+sin(p.y*.77+t*1.35),cos(p.y*.42+t*.8));
 grad=mix(grad*(1.+.62*peak),longWave,farSea);
 return SeaDetail(grad,peak,steep*(1.-farSea));
}
float seaGlitter(vec3 v,vec3 sun,vec3 N,float lightRadius){
 vec3 r=reflect(-v,N);
 float h=max(0.,dot(r,sun));
 float theta2=2.*(1.-h);
 float spread=clamp(lightRadius+.27*length(fwidth(r)),.017,.09);
 float var=spread*spread;
 float lobe=var/(theta2+var);
 float high=lobe*lobe*.024/var;
 return min(36.,high+1.56*pow(h,333.)+.16*pow(h,51.));
}
vec3 seaBody(float waterDepth,float facing,float peak){
 vec3 deep=vec3(.003,.051,.095);
 vec3 shallow=vec3(.013,.578,.511);
 float path=waterDepth/max(.375,facing);
 return deep+(shallow-deep)*exp(-vec3(1.33,.717,.453)*path)+vec3(.001,.036,.042)*peak;
}
`

export const surfaceCode = `
uniform sampler2D coastStone;
vec4 stoneField(vec2 p){
 mat2 spin=mat2(.7547,.656,-.656,.7547);
 vec4 a=texture(coastStone,p/3.2);
 vec4 b=texture(coastStone,spin*p/5.23+vec2(.1,.4));
 vec2 grad=(a.rg-.5)*.81+transpose(spin)*(b.rg-.5)*.49;
 float shade=.68*a.b+.32*b.b;
 return vec4(grad,shade,.65*a.a+.35*b.a);
}
float plankFibres(vec2 board,float grain,float weather){
 float knot=length(vec2(fract(board.x*.38+.18)-.45,fract(board.y*1.51)-.51));
 float swirl=exp(-knot*10.4);
 float u=board.y*63.+.48*grain+.72*sin(board.x*2.33)+.94*swirl*sin(board.x*9.);
 float line=sin(u*2.41+.34*sin(u*.79)+sin(u*.22));
 float abrasion=.24*grain+.56*weather;
 return .038*line+.13*abrasion-.16*swirl;
}
`
