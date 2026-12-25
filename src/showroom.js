// The garage: a workshop with a honeycomb of light over the car, a polished
// floor that mirrors it, and a camera that moves to the part being worked on.
import * as T from 'three'
import {blob} from './art.js'
import {probe,hasProbe,coat,mirrorSpace,carLayer} from './materials.js'
import {air} from './sky.js'
import {cars} from './cars.js'
import {radius} from './motor.js'
const {sin,cos,PI,min,max,exp,abs}=Math,REST=.8,X=8.6,Z=6.6,H=4.7
const std=(color,roughness=.7,metalness=0,more={})=>new T.MeshStandardMaterial({color,roughness,metalness,...more})
// Names for where the camera goes: target height and place on the car (share of
// its length and width), distance, angle round the car and height of the eye.
const shots={
 all:{at:[0,.62,0],d:7.6,a:.62,h:1.35},front:{at:[.36,.66,0],d:4.9,a:.34,h:1.15},rear:{at:[-.36,.62,0],d:4.9,a:2.55,h:1.2},wheel:{at:[.3,.42,.42],d:3.1,a:1.1,h:.78},
 side:{at:[0,.62,0],d:7.4,a:1.571,h:1.0},top:{at:[0,.7,0],d:6.8,a:.95,h:3.3},low:{at:[.1,.4,0],d:6.2,a:.5,h:.55},nose:{at:[.44,.62,0],d:3.6,a:.18,h:1.0},glass:{at:[0,.95,0],d:5.6,a:1.15,h:1.5}
}
// Shots of the whole car shrink and grow with the room the menu leaves for them.
const whole=new Set(['all','side','top','low'])
export class Showroom{
 constructor(light){
  this.light=light;const scene=this.scene=new T.Scene();scene.background=new T.Color(0x05070a)
  // Everything lives in one group: mirrored in y it draws the reflection in the floor.
  const stage=this.stage=new T.Group();scene.add(stage)
  const add=(geo,mat,x,y,z,ry=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;m.receiveShadow=true;stage.add(m);return m}
  const box=(w,h,d,mat,x,y,z,ry=0)=>{const m=add(new T.BoxGeometry(w,h,d),mat,x,y,z,ry);m.castShadow=false;return m}
  const wall=std(0x1a1f26,.82),panel=std(0x232a33,.62,.12),steel=std(0x4a535d,.4,.7),dark=std(0x0e1115,.7),hot=std(0xd6401b,.42,.15),glowing=c=>new T.MeshBasicMaterial({color:c})
  box(X*2,H,.3,wall,0,H/2,-Z-.15);box(X*2,H,.3,wall,0,H/2,Z+.15);box(.3,H,Z*2,wall,-X-.15,H/2,0);box(.3,H,Z*2,wall,X+.15,H/2,0);box(X*2,.3,Z*2,std(0x0c0f13,.9),0,H+.15,0)
  // Ribbed panels round the room with a line of light at the foot and above head height.
  const strip=glowing(new T.Color(0xffb27a).multiplyScalar(2.6)),cool=glowing(new T.Color(0xbfe0ff).multiplyScalar(2.2))
  for(let i=0;i<13;i++){const x=-X+.7+i*(X*2-1.4)/12;for(const s of [-1,1])box(1.12,2.5,.09,panel,x,1.6,s*(Z-.05))}
  for(const s of [-1,1]){box(X*2-.6,.045,.05,strip,0,.16,s*(Z-.09));box(X*2-.6,.05,.05,cool,0,3.12,s*(Z-.09))}
  for(let i=0;i<9;i++){const z=-Z+.8+i*(Z*2-1.6)/8;box(.09,2.5,1.26,panel,-X+.05,1.6,z)}
  box(.05,.045,Z*2-.6,strip,-X+.09,.16,0);box(.05,.05,Z*2-.6,cool,-X+.09,3.12,0)
  // Roller door at the nose end.
  const door=std(0x2b333d,.5,.35);for(let i=0;i<15;i++)box(.1,.21,5.2,door,X-.02-(i%2)*.015,.14+i*.235,0)
  for(const s of [-1,1])box(.24,3.75,.22,hot,X-.06,1.85,s*2.72);box(.26,.3,5.66,hot,X-.06,3.8,0)
  // Stripes on the back wall. No words: the menus cover a part of it.
  for(const [k,c] of [[0,0xff5a26],[1,0xff5a26],[2,0xffc23c],[3,0xf3efe6]]){const o=box(.2,1.5,.05,glowing(new T.Color(c).multiplyScalar(k===3?.7:.95)),-2.4+k*.46,2.14,-Z+.13);o.rotation.z=-.42}
  // Tool chests, bench, tyres, jack and hoses.
  for(const [x,c] of [[-6.6,hot],[-5.3,hot],[5.6,dark]]){box(1.2,1.0,.62,c,x,.56,-Z+.5);box(1.24,.05,.66,steel,x,1.08,-Z+.5);for(let j=0;j<5;j++)box(1.08,.025,.02,steel,x,.24+j*.18,-Z+.82);for(const s of [-.5,.5]){const w=add(new T.CylinderGeometry(.06,.06,.05,12),dark,x+s,.06,-Z+.7);w.rotation.x=PI/2}}
  box(2.7,.07,.72,std(0x8d6b49,.6),-X+1.75,.96,Z-.55);for(const s of [-1.2,1.2])box(.09,.94,.62,steel,-X+1.75+s,.47,Z-.55)
  box(2.5,1.0,.05,std(0x2c3540,.7),-X+1.75,1.75,Z-.12);const tool=std(0xaab4bd,.35,.85);for(let i=0;i<9;i++)box(.045+.03*(i%3),.3+.12*(i%4),.03,tool,-X+.75+i*.25,1.8-.04*(i%3),Z-.16)
  const rubber=std(0x111214,.86),torus=new T.TorusGeometry(.27,.125,14,36);for(const [x,z] of [[6.9,-5.5],[7.55,-4.95],[-7.7,-2.9]])for(let i=0;i<4;i++){const t=add(torus,rubber,x,.14+i*.255,z);t.rotation.x=PI/2;t.castShadow=true}
  box(.62,.14,.3,hot,5.6,.12,4.9,.5);box(1.1,.05,.06,steel,6.1,.46,4.6,.5)
  // Honeycomb of light tubes under the ceiling.
  const r=.93,edges=[],seen=new Set(),dx=r*1.5,dz=r*Math.sqrt(3)
  for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
   const cx=i*dx,cz=j*dz+(i&1?dz/2:0);if(abs(cx)>4.4||abs(cz)>3.1)continue
   for(let k=0;k<6;k++){const p=a=>[cx+r*cos(a*PI/3),cz+r*sin(a*PI/3)],[a,b]=[p(k),p(k+1)],mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,id=Math.round(mx*20)+','+Math.round(mz*20);if(seen.has(id))continue;seen.add(id);edges.push([mx,mz,Math.atan2(-(b[1]-a[1]),b[0]-a[0])])}
  }
  const tubes=new T.InstancedMesh(new T.BoxGeometry(r*.93,.045,.06),glowing(new T.Color(0xf3f7ff).multiplyScalar(5.2)),edges.length),m=new T.Matrix4()
  edges.forEach(([x,z,a],i)=>tubes.setMatrixAt(i,m.makeRotationY(a).setPosition(x,H-.32,z)));tubes.frustumCulled=false;stage.add(tubes)
  // Light: one key with a shadow, two soft fills and the glow of the room.
  const spot=(x,y,z,power,colour,shadow)=>{const l=new T.SpotLight(colour,power,24,.92,.9,1.3);l.position.set(x,y,z);l.target.position.set(0,.4,0);stage.add(l,l.target);if(shadow){l.castShadow=true;l.shadow.mapSize.set(2048,2048);l.shadow.radius=5;l.shadow.bias=-.0004;l.shadow.normalBias=.03;l.shadow.camera.near=1;l.shadow.camera.far=12}return l}
  spot(.6,H-.35,.5,50,0xf6f9ff,true);spot(4.2,H-.5,4.4,34,0xf4f3f2);spot(-4.4,H-.5,3.6,30,0xe2efff);spot(-3,H-.6,-4.2,26,0xffeadb)
  stage.add(new T.HemisphereLight(0xdce8f5,0x3a332c,.62))
  // Polished concrete.
  this.mirror=new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType,samples:2})
  const cv=document.createElement('canvas');cv.width=cv.height=512;const g=cv.getContext('2d');g.fillStyle='#7a7d80';g.fillRect(0,0,512,512);let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
  for(let i=0;i<900;i++){const x=rnd()*512,y=rnd()*512,s=6+rnd()*60,v=rnd()>.5?255:0;for(const [ox,oy] of [[0,0],[512,0],[-512,0],[0,512],[0,-512]]){const q=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,s);q.addColorStop(0,`rgba(${v},${v},${v},.035)`);q.addColorStop(1,`rgba(${v},${v},${v},0)`);g.fillStyle=q;g.fillRect(x+ox-s,y+oy-s,s*2,s*2)}}
  for(let i=0;i<5000;i++){g.fillStyle=rnd()>.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.07)';g.fillRect(rnd()*512,rnd()*512,1.4,1.4)}
  const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(4,3);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  const ground=std(0x2b2f34,.62,.0,{map:tex}),uniforms=this.uniforms={mirror:{value:this.mirror.texture},size:{value:new T.Vector2(1,1)}}
  ground.onBeforeCompile=s=>{
   Object.assign(s.uniforms,uniforms)
   s.fragmentShader='uniform sampler2D mirror;uniform vec2 size;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 at=gl_FragCoord.xy/size;float facing=clamp(dot(normalize(vViewPosition),normal),0.,1.);
    vec3 image=vec3(0.);float worn=texture2D(map,vMapUv*2.3).g;
    for(int i=0;i<9;i++){float a=float(i)*2.4,q=sqrt(float(i)/9.)*(.0035+.007*(1.-worn));image+=min(texture2D(mirror,at+vec2(cos(a),sin(a)*1.6)*q).rgb,vec3(1.5));}
    outgoingLight+=image/9.*mix(.13,.62,pow(1.-facing,2.4));
    #include <opaque_fragment>`)
  }
  // Little light gets under a car: a soft dark patch below it, darkest where the tyres stand.
  this.under=[blob(scene,0,.006,0,1,1,.8,0),...[0,1,2,3].map(()=>blob(scene,0,.008,0,.75,.42,.95,0))]
  const floor=this.floor=new T.Mesh(new T.PlaneGeometry(X*2,Z*2),ground);floor.rotation.x=-PI/2;floor.receiveShadow=true;scene.add(floor)
  // Painted bay under the car.
  const line=std(0xe8a33a,.7),mark=(w,d,x,z)=>{const o=new T.Mesh(new T.PlaneGeometry(w,d),line);o.rotation.x=-PI/2;o.position.set(x,.004,z);o.receiveShadow=true;scene.add(o)}
  for(const s of [-1,1]){mark(6.6,.07,0,s*1.75);mark(.07,.8,-3.3,s*1.38);mark(.07,.8,3.3,s*1.38)}
  this.camera=new T.PerspectiveCamera(36,1,.1,60);this.camera.layers.enable(carLayer);this.turn=0;this.lift=0;this.zoom=1;this.now=null;this.shot='all';this.time=0;this.left=0;this.rise=0;this.free=0;this.tall=0
  this.eye=new T.CubeCamera(.1,30,new T.WebGLCubeRenderTarget(512,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}));this.eye.position.set(0,1.1,0);scene.add(this.eye)
  // Soft light panels that only the reflections see, as in a photo studio: they draw long, clean gradients along the flanks.
  this.eye.layers.enable(1)
  const fade=document.createElement('canvas');fade.width=64;fade.height=128;const f=fade.getContext('2d'),up=f.createLinearGradient(0,0,0,128);up.addColorStop(0,'#fff');up.addColorStop(.35,'#d8d8d8');up.addColorStop(1,'#000');f.fillStyle=up;f.fillRect(0,0,64,128)
  const side=f.createLinearGradient(0,0,64,0);side.addColorStop(0,'rgba(0,0,0,1)');side.addColorStop(.12,'rgba(0,0,0,0)');side.addColorStop(.88,'rgba(0,0,0,0)');side.addColorStop(1,'rgba(0,0,0,1)');f.fillStyle=side;f.fillRect(0,0,64,128)
  const soft=(w,h,x,y,z,ry,power)=>{const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(fade),color:new T.Color(0xeaf2ff).multiplyScalar(power),blending:T.AdditiveBlending,transparent:true,depthWrite:false}));o.position.set(x,y,z);o.rotation.y=ry;o.layers.set(1);scene.add(o)}
  for(const s of [-1,1]){soft(12.5,4.2,0,H-2.15,s*(Z-.2),s>0?PI:0,2.5);soft(9.5,4.0,s*(X-.2),H-2.05,0,-s*PI/2,1.8)}
 }
 // Moves the car in, or back to the road.
 open(renderer,rig){
  this.rig=rig;this.home=rig.car.parent;this.old=probe.value;this.pose=[rig.car.position.clone(),rig.car.quaternion.clone()]
  this.stage.add(rig.car);rig.car.visible=false;this.floor.visible=true
  if(!this.lit){this.eye.update(renderer,this.scene);this.lit=true}
  rig.car.visible=true;this.now=null;this.fitted=false;this.turn=0;this.lift=0;this.zoom=1;this.on=true
 }
 close(){
  if(!this.on)return;this.on=false;const {rig}=this;this.home.add(rig.car);rig.car.position.copy(this.pose[0]);rig.car.quaternion.copy(this.pose[1]);probe.value=this.old
  this.camera.clearViewOffset()
 }
 look(shot){if(shots[shot]&&shot!==this.shot){this.shot=shot;this.turn=0;this.lift=0}}
 drag(dx,dy){this.turn-=dx*.006;this.lift=max(-1.2,min(2.4,this.lift+dy*.008))}
 // left, rise: how far the middle of the free part of the screen lies right of and above the middle of the
 // window, in half windows. free, tall: its size as a share of the window.
 update(dt,spec,width,height){
  const {rig,camera}=this,rest=REST-(spec.lower||0),l=rig.layout;this.time+=dt
  rig.car.position.set(0,rest,0);rig.car.quaternion.identity()
  for(const [i,w] of rig.wheels.entries()){const y=(-rest-l.seat)/l.size+l.tyre,turn=i%2&&this.shot==='wheel'?-.3:i%2&&(this.shot==='front'||this.shot==='all')?.32:0;w.position.y=y;w.rotation.set(0,turn,0);if(rig.hubs){rig.hubs[i].position.y=y;rig.hubs[i].rotation.y=turn}}
  for(const o of [...rig.lights,...rig.extras.flames||[]])o.visible=false;for(const o of rig.signals)o.indicator.visible=false;for(const o of rig.extras.reverse)o.visible=false
  this.light.indoors();rig.extras.drivingLights.color.set(0xfff2de).multiplyScalar(2.4);rig.extras.beamLights?.color.set(0xfff2de).multiplyScalar(.5);for(const o of rig.extras.beam||[])o.visible=false;rig.extras.rearLights.color.set(0xff1606).multiplyScalar(1.1)
  const s=shots[this.shot],[L,W]=cars[spec.id]?.size||spec.size,want=[s.at[0]*L,s.at[1],s.at[2]*W,s.d*(.62+.38*L/4.8)*this.zoom,s.a+this.turn+sin(this.time*.16)*.07,s.h+this.lift]
  this.under[0].scale.set(L*1.18,W*1.3,1);for(const [i,w] of rig.wheels.entries())this.under[i+1].position.set(w.position.x,.008,w.position.z)
  if(!this.now)this.now=[...want];else{const k=1-exp(-4.2*dt);want.forEach((v,i)=>this.now[i]+=(v-this.now[i])*k)}
  const [x,y,z,d,a,h]=this.now;camera.position.set(max(-X+.4,min(X-.4,x+cos(a)*d)),max(.28,min(H-.6,h)),max(-Z+.4,min(Z-.4,z+sin(a)*d)));camera.aspect=width/height
  const high=height/(2*d*Math.tan(camera.fov*PI/360)),across=(L*abs(sin(a))+W*abs(cos(a)))*high,fits=!this.free?1:whole.has(this.shot)?max(.45,min(1.25,this.free*width*.94/across,this.tall*height*.8/(2.1*high))):max(.75,min(1,this.free*1.55))
  camera.zoom+=((fits-camera.zoom)*(this.fitted?1-exp(-5*dt):1));this.fitted=true
  camera.setViewOffset(width,height,-this.left*width/2,this.rise*height/2,width,height);camera.lookAt(x,y,z);camera.updateProjectionMatrix();camera.updateMatrixWorld()
  probe.value=this.eye.renderTarget.texture;hasProbe.value=true;mirrorSpace.probeAt.value.copy(this.eye.position);mirrorSpace.floorY.value=0;mirrorSpace.sharp.value=0;mirrorSpace.room.value.set(X,H,Z,1);air.moonlight.value=.55;air.radiance.value.setRGB(.4,.4,.42)
 }
 // A picture of the car that is out, on nothing, in the light of this room: three quarters from the front and as
 // wide as the frame, whatever the car. Gives a canvas.
 async portrait(renderer,id,W=640,H=360){
  const {rig,scene}=this,[L,B,tall]=cars[id].size,a=.62,fov=17,k=Math.tan(fov*PI/360),d=(L*sin(a)+B*cos(a))/(2*k*W/H)*1.08
  const camera=this.poser??=new T.PerspectiveCamera(fov,W/H,.1,60);camera.layers.enable(carLayer);camera.position.set(cos(a)*d,1.45+d*.045,sin(a)*d);camera.lookAt(0,tall*.41,0);camera.updateMatrixWorld()
  const raw=this.raw??=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,samples:4}),flat=this.flat??=new T.WebGLRenderTarget(W,H,{depthBuffer:false})
  const own=new Set(this.under);rig.car.traverse(o=>own.add(o));const hidden=[];scene.traverse(o=>{if((o.isMesh||o.isSprite)&&o.visible&&!own.has(o)){hidden.push(o)}})
  const old=[scene.background,renderer.getClearAlpha(),renderer.getRenderTarget()],white=renderer.getClearColor(new T.Color())
  for(const o of hidden)o.visible=false;scene.background=null;renderer.setClearColor(0x000000,0)
  try{
   renderer.setRenderTarget(raw);renderer.clear();renderer.render(scene,camera)
   // The colours of the screen, with what the picture does not cover left clear.
   this.develop??=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,blending:T.NoBlending,uniforms:{raw:{value:raw.texture}},vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 at;uniform sampler2D raw;
    void main(){vec4 p=texture2D(raw,at);vec3 c=p.rgb/max(p.a,.004)*1.02/.6;
     c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);
     gl_FragColor=vec4(mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)),p.a);}`}));this.develop.frustumCulled=false
   renderer.setRenderTarget(flat);renderer.render(this.develop,camera)
  }finally{for(const o of hidden)o.visible=true;scene.background=old[0];renderer.setClearColor(white,old[1]);renderer.setRenderTarget(old[2])}
  const px=new Uint8Array(W*H*4);await renderer.readRenderTargetPixelsAsync(flat,0,0,W,H,px)
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),image=g.createImageData(W,H)
  for(let y=0;y<H;y++)image.data.set(px.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4)
  g.putImageData(image,0,0);return c
 }
 reflect(renderer,camera,w,h){
  const {mirror,stage,scene,floor}=this,mw=Math.ceil(w/2),mh=Math.ceil(h/2);if(mirror.width!==mw||mirror.height!==mh)mirror.setSize(mw,mh)
  this.uniforms.size.value.set(w,h)
  const auto=renderer.shadowMap.autoUpdate;floor.visible=false;stage.scale.y=-1;stage.updateMatrixWorld(true);renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(mirror);renderer.render(scene,camera)
  renderer.shadowMap.autoUpdate=auto;floor.visible=true;stage.scale.y=1;stage.updateMatrixWorld(true)
 }
}
export const palette=[['Vermilion',0xe43415],['Signal red',0xb80f17],['Sunset',0xf2681c],['Saffron',0xf3a221],['Acid lime',0x9fd014],['Racing green',0x15493e],['Lagoon',0x1bbca3],['Glacier',0x85cad7],['Atlantic',0x127dad],['Cobalt',0x1440c8],['Violet',0x5a2bc4],['Orchid',0xa03a92],['Hot pink',0xe5317f],['Champagne',0xd7b56c],['Copper',0xc0562e],['Sand',0xb9a47e],['Pearl white',0xf1f1ec],['Silver',0xaab2ba],['Gunmetal',0x4a5058],['Midnight',0x1b2036],['Black',0x0c0d10]]
export const rims=[['Silver',0xb9bdc1],['Graphite',0x3a3d42],['Black',0x101114],['White',0xeceae4],['Bronze',0x8a5a2b],['Gold',0xc99a2e],['Red',0xb01218],['Blue',0x1754b8]]
export const tints=[['Clear',.32],['Factory',.5],['Smoked',.76],['Limo',.93]]
export const trims=[['Chrome',0xa6aaad,.15],['Dark chrome',0x7b8086,.2],['Black',0x0c0d0f,.24],['Satin chrome',0x9a9fa4,.82]]
// What a car wears: the saved choices and, where there are none, how it left the factory.
// The roof follows the body ('body') until it gets a colour of its own.
export function worn(id,look={},fallback=0xe43415){
 const b=(cars[id]||cars.highland).body||{},l=look||{}
 return {paint:l.paint??fallback,finish:l.finish||'gloss',roof:l.roof??b.roof??'body',roofFinish:l.roofFinish||'body',rim:l.rim??b.rim??0x939698,caliper:l.caliper??b.caliper??0xb01218,trim:l.trim??b.trim??0,tint:l.tint??.5}
}
// Puts a saved look on the car that is out.
export function applyLook(rig,id,look,fallback){
 const {skin}=rig,w=worn(id,look,fallback);if(!skin)return
 skin.paint.color.set(w.paint);coat(skin.paint,w.finish)
 if(skin.roof){skin.roof.color.set(w.roof==='body'?w.paint:w.roof);coat(skin.roof,w.roofFinish==='body'?w.finish:w.roofFinish)}
 if(skin.rim)skin.rim.color.set(w.rim)
 if(skin.caliper)skin.caliper.color.set(w.caliper)
 if(skin.chrome){const t=trims[w.trim]||trims[0];skin.chrome.color.set(t[1]);skin.chrome.roughness=t[2]}
 if(skin.glass?.transparent)skin.glass.opacity=w.tint
}
