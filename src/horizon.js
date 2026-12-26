import * as T from 'three'
import {air,skyGLSL} from './sky.js'
import {climate,climateGLSL} from './climate.js'
import {scans,scanGLSL,outcropGLSL,openGround} from './scans.js'
import {forest,models} from './forest.js'
import {height,roadLines,WATER} from './land.js'
import {bounds,villageFootprint} from './mainland.js'
import {biomeAt,ground} from './biomes.js'
import {townGround} from './citymap.js'
import {metroShore} from './metromap.js'
import {seaMaterial} from './water.js'
import {scene} from './art.js'
import {tileMask} from './detail.js'
import {proxies} from './proxies.js'
import {palmGLSL} from './palms.js'

// The whole map beyond the streamed tiles: relief, sea, forests and towns, each a
// single draw call. A tile mask hands over to the detailed ground without overlap.
const width=bounds.east-bounds.west,depth=bounds.south-bounds.north
const uniform=value=>({value})
export const near={value:new T.Vector3()}
const step=10
function roadPlan(){
 const c=document.createElement('canvas');c.width=Math.round(width*.77);c.height=Math.round(2048*depth/width)
 const q=c.getContext('2d'),k=c.width/width
 q.fillStyle='#000';q.fillRect(0,0,c.width,c.height)
 q.lineJoin=q.lineCap='round';q.globalCompositeOperation='lighter'
 for(const paved of [false,true]){
  q.strokeStyle=paved?'#f00':'#0f0';q.lineWidth=(paved?8.6:6)*k
  for(const line of roadLines){
   if(line.paved!==paved||line.metro)continue
   q.beginPath();line.a.forEach((p,i)=>q[i?'lineTo':'moveTo']((p.x-bounds.west)*k,(p.z-bounds.north)*k));q.stroke()
  }
 }
 const t=new T.CanvasTexture(c)
 t.flipY=false;t.anisotropy=8;t.wrapS=t.wrapT=T.ClampToEdgeWrapping
 return t
}
const lighting=`
 uniform float sunPower,skyPower;
 vec3 daylight(vec3 albedo,vec3 n){
  float direct=max(0.,dot(n,solar));
  vec3 sky=mix(vec3(.52,.42,.33),vec3(.56,.73,1.),n.y*.5+.5)*mix(1.,.42,moonlight);
  return albedo*(direct*sunPower*radiance+sky*skyPower)*.3183;
 }
`
function landscape(){
 const nx=Math.round(width/step),nz=Math.round(depth/step)
 const geo=new T.PlaneGeometry(width,depth,nx,nz)
 geo.rotateX(-Math.PI/2);geo.translate((bounds.west+bounds.east)/2,0,(bounds.north+bounds.south)/2)
 const p=geo.attributes.position,town=new Float32Array(p.count),wet=new Float32Array(p.count)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=height(x,z)
  p.setY(i,metroShore(x,z)>0?y-7:y);wet[i]=WATER-y;town[i]=Math.max(villageFootprint(x,z)*.6,townGround(x,z))
 }
 geo.setAttribute('town',new T.BufferAttribute(town,1))
 geo.computeVertexNormals()
 geo.computeBoundingSphere()
 const mat=new T.ShaderMaterial({
  uniforms:{...air,...climate,...scans,near,tileMask,roads:uniform(roadPlan()),maskFrame:uniform(new T.Vector4(bounds.west,bounds.north,1/(35*tileMask.size[0]),1/(35*tileMask.size[1])))},
  vertexShader:`
   attribute float town;uniform vec3 near;
   varying vec3 at,tilt;varying float built;
   void main(){
    at=position;tilt=normal;built=town;
    vec3 p=position;
    // Tuck the coarse surface just under the rim of the detailed tiles.
    p.y-=1.9*(1.-smoothstep(240.,330.,length(p.xz-near.xz)));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:skyGLSL+climateGLSL+scanGLSL+outcropGLSL+lighting+`
   uniform sampler2D tileMask,roads;uniform vec4 maskFrame;
   varying vec3 at,tilt;varying float built;
   void main(){
    vec2 p=at.xz,m=(p-maskFrame.xy)*maskFrame.zw;vec3 soilPos=at,stepX=dFdx(at),stepY=dFdy(at),slopeN=normalize(tilt);
    if(texture2D(tileMask,m).r>.5)discard;
    vec4 bioSoil,bioRock,lies=liesAt(p);climateAt(p,bioSoil,bioRock);
    vec4 cloud=texture2D(noiseMap,p*.00163),clod=texture2D(noiseMap,p*.0069),grit=texture2D(noiseMap,p*.038);
    float range=length(at-cameraPosition);
    float snow=clamp(max(bioRock.a*1.12-.06*clod.x,smoothstep(47.,58.,at.y+9.*(cloud.x-.5)+4.*(clod.y-.5))*step(.7,bioSoil.a)),0.,1.);
    // The same rock and turf as on the tiles nearby, so the two meet without a border.
    float cliff,stoneOpen,stoneRough,groundOpen=1.,waterline=0.,basin=0.;vec3 stoneTone,stoneGrade,groundGrade=vec3(0.),soil=bioSoil.rgb;vec4 lane=vec4(9.,0.,0.,0.);
    outcrop(at,slopeN,stepX,stepY,range,bioSoil,bioRock,lies,snow,cliff,stoneTone,stoneGrade,stoneOpen,stoneRough);
    ${openGround}
    vec3 col=soil,n=bend(slopeN,stoneGrade*cliff);
    vec4 way=texture2D(roads,(p-climateFrame.xy)*climateFrame.zw);
    col=mix(col,vec3(.70,.755,.825)*(.94+.10*broad+.06*cloud.x),snow*(1.-cliff*.86));
    col=mix(col,vec3(.33,.30,.26)*(.8+.4*clod.x),built*.55*(1.-snow));
    col=mix(col,mix(bioSoil.rgb*.9,vec3(.30,.235,.16),bioSoil.a),way.g*.8*(1.-snow*.5));
    col=mix(col,vec3(.115,.118,.125),way.r*.9);
    float beach=1.-smoothstep(.1,2.2,at.y);
    col=mix(col,vec3(.62,.49,.31)*(.8+.3*clod.x),beach*(1.-snow));
    col*=mix(1.,.45,smoothstep(.0,-1.2,at.y));
    gl_FragColor=vec4(daylight(col,n)*mix(1.,mix(1.,stoneOpen,.7),cliff)*sunCover(at),1.);
   }`})
 const m=new T.Mesh(geo,mat);m.frustumCulled=false
 return {m,wet,nx,nz}
}
function openSea(wet,nx,nz,focus){
 const geo=new T.PlaneGeometry(width,depth,nx/2,nz/2)
 geo.rotateX(-Math.PI/2);geo.translate((bounds.west+bounds.east)/2,WATER,(bounds.north+bounds.south)/2)
 const count=(nx/2+1)*(nz/2+1),d=new Float32Array(count)
 for(let j=0;j<=nz/2;j++)for(let i=0;i<=nx/2;i++)d[j*(nx/2+1)+i]=wet[2*j*(nx+1)+2*i]
 geo.setAttribute('depthToBed',new T.BufferAttribute(d,1))
 const ix=geo.index.array,keep=[]
 for(let i=0;i<ix.length;i+=3)if(Math.max(d[ix[i]],d[ix[i+1]],d[ix[i+2]])>-.3)keep.push(ix[i],ix[i+1],ix[i+2])
 geo.setIndex(keep)
 const m=new T.Mesh(geo,seaMaterial(focus,{mask:tileMask,frame:new T.Vector4(bounds.west,bounds.north,1/(35*tileMask.size[0]),1/(35*tileMask.size[1]))}))
 m.userData.horizon=true;m.renderOrder=1;m.frustumCulled=false
 return m
}
// Photograph each tree model once under even light, from two sides.
const cell=256,columns=8
function photograph(renderer){
 const kinds=models.length,rows=Math.ceil(kinds*2/columns)
 const target=new T.WebGLRenderTarget(columns*cell,rows*cell,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 target.texture.anisotropy=4
 const studio=new T.Scene();studio.add(new T.AmbientLight(0xffffff,Math.PI))
 const frames=[],cam=new T.OrthographicCamera()
 const old=renderer.getRenderTarget(),clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),auto=renderer.autoClear
 const sun=air.solar.value.clone(),moon=air.moonlight.value
 air.solar.value.set(0,1,0);air.moonlight.value=1
 renderer.setClearColor(0x000000,0);renderer.setRenderTarget(target);renderer.clear();renderer.autoClear=false
 for(let kind=0;kind<kinds;kind++){
  const parts=models[kind]
  if(!parts?.tree){frames.push(0,1,1);continue}
  const g=new T.Group(),box=new T.Box3()
  for(const part of parts){
   const m=new T.Mesh(part.geometry,part.material);m.frustumCulled=false;g.add(m)
   part.geometry.computeBoundingBox();box.union(part.geometry.boundingBox)
  }
  box.expandByScalar(.45)
  const half=Math.max(-box.min.x,box.max.x,-box.min.z,box.max.z,.5),low=Math.max(-.3,box.min.y),high=box.max.y
  frames.push(low,high-low,half)
  studio.add(g)
  for(let side=0;side<2;side++){
   const id=kind*2+side,a=side*Math.PI/2
   cam.left=-half;cam.right=half;cam.bottom=low;cam.top=high;cam.near=.1;cam.far=80
   cam.position.set(20*Math.sin(a),0,20*Math.cos(a));cam.rotation.set(0,a,0);cam.updateProjectionMatrix();cam.updateMatrixWorld()
   target.viewport.set((id%columns)*cell,Math.floor(id/columns)*cell,cell,cell)
   target.scissor.copy(target.viewport);target.scissorTest=true
   renderer.setRenderTarget(target);renderer.render(studio,cam)
  }
  studio.remove(g)
 }
 target.viewport.set(0,0,columns*cell,rows*cell);target.scissorTest=false
 air.solar.value.copy(sun);air.moonlight.value=moon
 renderer.setRenderTarget(old);renderer.setClearColor(clear,alpha);renderer.autoClear=auto
 return {texture:target.texture,frames,rows}
}
function woods(renderer){
 const {texture,frames,rows}=photograph(renderer),n=forest.length/7
 const place=new Float32Array(n*4),kind=new Float32Array(n*4)
 for(let i=0;i<n;i++){
  const [k,x,y,z,s,shade,flag]=forest.slice(i*7,i*7+7)
  place.set([x,y,z,s],i*4);kind.set([k,shade,flag,(x*7.31+z*3.17)%1],i*4)
 }
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,0,0,1,0,0,1,1,0,-1,1,0]),3))
 geo.setIndex([0,1,2,0,2,3])
 geo.setAttribute('place',new T.InstancedBufferAttribute(place,4));geo.setAttribute('kind',new T.InstancedBufferAttribute(kind,4))
 geo.instanceCount=n
 const table=[];for(let i=0;i<models.length;i++)table.push(new T.Vector3(frames[i*3],frames[i*3+1],frames[i*3+2]))
 const mat=new T.ShaderMaterial({
  uniforms:{...air,near,atlas:uniform(texture),table:uniform(table)},
  vertexShader:`
   attribute vec4 place,kind;uniform vec3 near;uniform vec3 table[${models.length}];
   varying vec2 uv0;varying vec3 at,side;varying float shade;varying vec2 local;
   ${palmGLSL}
   void main(){
    vec3 f=table[int(kind.x)];
    vec2 home=floor(place.xz/35.)*35.+17.5;
    float reach=mix(length(home-near.xz)-219.,length(place.xz-near.xz)-200.,kind.z);
    vec2 to=cameraPosition.xz-place.xz;float range=length(to);
    to/=max(.01,range);
    side=vec3(to.y,0.,-to.x);
    // Tiny crowns merge into larger, fewer dots at the far end of the map.
    float s=place.w*(1.+.25*smoothstep(900.,2200.,range));
    vec3 p=place.xyz+side*position.x*f.z*s+vec3(0.,(f.x+position.y*f.y)*s,0.);
    farPalm(p,place,kind,side,f.x+position.y*f.y);
    if(reach<0.)p=vec3(0.,-9999.,0.);
    float id=kind.x*2.+step(.5,abs(kind.w));
    vec2 uvc=vec2(position.x*.5+.5,position.y);
    if(fract(kind.w*7.)>.5)uvc.x=1.-uvc.x;
    uv0=(vec2(mod(id,${columns}.),floor(id/${columns}.))+.004+uvc*.992)/vec2(${columns}.,${rows}.);
    at=p;shade=kind.y;local=vec2(position.x,position.y*2.-1.);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:skyGLSL+lighting+`
   uniform sampler2D atlas;varying vec2 uv0,local;varying vec3 at,side;varying float shade;
   void main(){
    vec4 c=texture2D(atlas,uv0);
    if(c.a<.36)discard;
    vec3 albedo=c.rgb/max(c.a,.4)*shade;
    // Round the flat picture: the crown turns from the lit to the shaded side.
    vec3 toEye=normalize(vec3(cameraPosition.x-at.x,0.,cameraPosition.z-at.z));
    vec3 n=normalize(side*local.x*.95+vec3(0.,.30+local.y*.62,0.)+toEye*.62);
    float inner=.62+.38*smoothstep(-1.,.55,local.y);
    gl_FragColor=vec4(daylight(albedo,n)*inner*sunCover(at),1.);
   }`,side:T.DoubleSide})
 const m=new T.Mesh(geo,mat);m.frustumCulled=false
 return m
}
// Plain silhouettes of the houses with painted windows, up to the far shore.
function towns(){
 const n=proxies.length;if(!n)return null
 const base=new T.BoxGeometry(1,1,1);base.translate(0,.5,0)
 const roof=new T.BufferGeometry()
 roof.setAttribute('position',new T.Float32BufferAttribute([-.54,1,.54,.54,1,.54,.5,1.36,0,-.5,1.36,0, .54,1,-.54,-.54,1,-.54,-.5,1.36,0,.5,1.36,0, .54,1,.54,.54,1,-.54,.5,1.36,0, -.54,1,-.54,-.54,1,.54,-.5,1.36,0],3))
 roof.setIndex([0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,11,12,13]);roof.computeVertexNormals()
 const pos=[],norm=[],top=[],ix=[]
 for(const [g,k] of [[base,0],[roof,1]]){
  const o=pos.length/3;pos.push(...g.attributes.position.array);norm.push(...g.attributes.normal.array)
  for(let i=0;i<g.attributes.position.count;i++)top.push(k)
  for(const i of g.index.array)ix.push(i+o)
 }
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));geo.setAttribute('top',new T.Float32BufferAttribute(top,1));geo.setIndex(ix)
 const a=new Float32Array(n*4),b=new Float32Array(n*4),c=new Float32Array(n*4),col=new T.Color()
 for(const [i,p] of proxies.entries()){
  a.set([p.x,p.y,p.z,p.r],i*4);b.set([p.w,p.h,p.d,p.reach],i*4)
  col.set(p.color);c.set([col.r,col.g,col.b,p.flat?0:1],i*4)
 }
 geo.setAttribute('spot',new T.InstancedBufferAttribute(a,4));geo.setAttribute('size',new T.InstancedBufferAttribute(b,4));geo.setAttribute('paint',new T.InstancedBufferAttribute(c,4))
 geo.instanceCount=n
 const mat=new T.ShaderMaterial({uniforms:{...air,near},side:T.DoubleSide,
  vertexShader:`
   attribute vec4 spot,size,paint;attribute float top;uniform vec3 near;
   varying vec3 n,at,tone;varying vec2 wall;varying float tiled;
   void main(){
    float c=cos(spot.w),s=sin(spot.w);
    vec3 q=position*size.xyz;q.y=position.y>1.?size.y+(position.y-1.)*size.z:q.y;
    if(top>.5&&paint.w<.5)q=vec3(0.);
    vec3 p=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z)+spot.xyz;
    vec3 m=normalize(normal/size.xyz);
    n=vec3(c*m.x+s*m.z,m.y,-s*m.x+c*m.z);
    if(length(spot.xz-near.xz)<size.w)p=vec3(0.,-9999.,0.);
    at=p;tone=paint.rgb;tiled=max(top,step(.9,normal.y));
    wall=vec2(abs(normal.x)>.5?q.z:q.x,q.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:skyGLSL+lighting+`
   varying vec3 n,at,tone;varying vec2 wall;varying float tiled;
   void main(){
    vec2 w=vec2(fract(wall.x/2.6+.5)-.5,fract(wall.y/3.1)-.52);
    float pane=step(abs(w.x),.19)*step(abs(w.y),.24)*(1.-tiled)*step(.6,wall.y);
    vec3 col=mix(mix(tone,vec3(.045,.055,.065),pane),vec3(.30,.105,.055)*(.8+.4*noiseAt(at.xz*3.)),tiled);
    vec3 lit=daylight(col,normalize(n))*sunCover(at);
    lit+=pane*step(.45,noiseAt(floor(wall/vec2(2.6,3.1))+floor(at.xz*.1)))*vec3(1.5,.72,.24)*(moonlight+.12*dusk);
    gl_FragColor=vec4(lit,1.);
   }`})
 const m=new T.Mesh(geo,mat);m.frustumCulled=false
 return m
}
// A sleeping volcano on its own island closes the view across the northern sea.
function volcano(){
 const R=1500,geo=new T.PlaneGeometry(2*R,2*R,170,170);geo.rotateX(-Math.PI/2)
 const p=geo.attributes.position,{sin,cos,exp,min,max,hypot,atan2}=Math
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),r=hypot(x,z),a=atan2(z,x)
  const gully=.5+.5*sin(a*13+2.3*sin(a*5+r*.004))*cos(a*7-r*.003),fold=sin(a*29+r*.012)*.5+.5,shoulder=sin(a*3+.7)*.5+.5
  let y=470*exp(-r/300)+105*exp(-r*r/520000)+46*shoulder*exp(-((r-430)**2)/26000)
  y=min(y,398+20*sin(a*3+1)+7*sin(a*8))-max(0,1-r/84)**.7*70
  y-=(30*gully+10*fold)*min(1,max(0,r-90)/160)*exp(-r/800)
  // Foothills run out into an uneven coastline.
  const shore=1010+130*sin(a*3.1)+70*sin(a*7.3+1)+38*sin(a*17)
  y=y*(1-min(1,max(0,(r-shore*.45)/(shore*.55)))**2.2)+26*max(0,sin(x*.011)*cos(z*.013))*min(1,max(0,(shore-r)/200))
  p.setY(i,r>shore?-9:y-1.5)
 }
 geo.computeVertexNormals()
 const mat=new T.ShaderMaterial({uniforms:{...air},
  vertexShader:`varying vec3 at,n;void main(){at=(modelMatrix*vec4(position,1.)).xyz;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);}`,
  fragmentShader:skyGLSL+lighting+`varying vec3 at,n;
   void main(){
    vec4 a=texture2D(noiseMap,at.xz*.0007+at.y*.0003),b=texture2D(noiseMap,at.xz*.0034),c=texture2D(noiseMap,at.xz*.016);
    vec3 m=normalize(n+vec3(b.x-.5,0.,b.y-.5)*.5);
    float h=at.y+60.*(a.x-.5)+38.*(b.z-.5);
    vec3 forest=mix(vec3(.030,.060,.022),vec3(.082,.100,.036),smoothstep(.3,.7,b.x))*(.6+.8*c.x),ash=vec3(.105,.082,.070)*(.6+.8*b.w);
    vec3 col=mix(forest,ash,smoothstep(105.,205.,h));
    float snow=smoothstep(238.,300.,h+34.*(m.y-.75))*smoothstep(.42,.62,m.y+.12*(c.y-.5));
    col=mix(col,vec3(.76,.82,.90),snow);
    col=mix(vec3(.52,.44,.31),col,smoothstep(.5,5.,at.y));
    gl_FragColor=vec4(daylight(col,m),1.);
   }`})
 const m=new T.Mesh(geo,mat);m.position.set(250,WATER,-2750);m.frustumCulled=false
 return m
}
export function buildHorizon(renderer,focus){
 const {m,wet,nx,nz}=landscape(),sea=openSea(wet,nx,nz,focus)
 for(const o of [m,sea,woods(renderer),towns(),volcano()])if(o){o.matrixAutoUpdate=false;o.updateMatrix();o.castShadow=false;scene.add(o)}
}
