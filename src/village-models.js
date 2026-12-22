import * as T from 'three'
import {air,skyGLSL} from './sky.js'

// One atlas for the whole region. These are shop signs in world space,
// shaded by the same sun and street lights as the rest of the shopfront.
const names=['BREAD & BUTTER','THE ANCHOR','CYCLE WORKS','FISH MARKET','THE BOOK NOOK','GROCER','BAY COFFEE','FLOWERS','THE FERRY INN','POTTERY','CAFÉ ROSE','OUTFITTERS','PANADERÍA','CANTINA SOL','LIBRERÍA','FARMACIA','HOTEL VALDORO','CAFÉ LUNA','EL MERCADO','JOYERÍA']
export const signOf=k=>32+12+k%8
function lettering(){
 const canvas=document.createElement('canvas')
 canvas.width=1024
 canvas.height=128*names.length
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='white'
 ctx.textAlign='center'
 ctx.textBaseline='middle'
 ctx.font='700 92px Georgia, serif'
 names.forEach((s,i)=>ctx.fillText(s,512,i*128+68,940))
 const t=new T.CanvasTexture(canvas)
 t.anisotropy=4
 return t
}

// In metres so seams and courses remain consistent between buildings.
// Type: 1 rendered plaster, 2 slate, 3 masonry, 4 pane, 5 lamp, 6 timber,
// 7 footpath, 8 shutter, 9 display window, 10 hedge, 32+ shop sign.
export function villageMaterial(){
 const signs=lettering()
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.79})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,{signs:{value:signs}})
  s.vertexShader='attribute vec4 finishData; varying vec3 faceUV, townPoint;\n'+s.vertexShader
   .replace('#include <color_vertex>',`
    vColor = color;
    #ifdef USE_INSTANCING_COLOR
     vColor *= mix(vec3(1.),instanceColor,finishData.w);
    #endif
   `)
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    faceUV=finishData.xyz;
    vec4 localTown=vec4(position,1.);
    #ifdef USE_INSTANCING
     localTown=instanceMatrix*localTown;
    #endif
    townPoint=(modelMatrix*localTown).xyz;
   `)
  s.fragmentShader=skyGLSL+'uniform sampler2D signs; varying vec3 faceUV,townPoint;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=faceUV.xy;
    float kind=floor(faceUV.z+.5);
    float wear=texture2D(noiseMap,townPoint.xy*.21+townPoint.zy*.17).g-.5;
    float grain=wear*.18;
    bool pane=(kind==4.||kind==9.);
    if(kind==1.){
     grain+=.17*(noiseAt(townPoint.xz*1.65+townPoint.y*.46)-.53);
     grain-=.32*smoothstep(1.7,2.24,abs(p.y-2.37));
    }else if(kind==2.||kind==3.||kind==7.){
     vec2 b=p*(kind==2.?vec2(4.1,3.8):kind==3.?vec2(2.18,4.7):vec2(1.14,1.42));
     b.x+=.5*mod(floor(b.y),2.);
     vec2 fw=max(fwidth(b),vec2(.001));
     vec2 seam=abs(fract(b)-.5);
     vec2 line=smoothstep(.435-.4*fw,.495+.4*fw,seam);
     float joint=max(line.x,line.y);
     float tile=noiseAt(floor(b)*5.82);
     float lap=kind==2.?pow(fract(b.y),4.)*.2:0.;
     grain+=mix((tile-.5)*.49-joint*.36-lap,-.095,smoothstep(.21,.89,max(fw.x,fw.y)));
    }else if(kind==6.||kind==8.){
     float slat=p.y*(kind==8.?12.:5.75);
     float joint=smoothstep(.8,1.,fract(slat))*(1.-smoothstep(.2,.82,fwidth(slat)));
     grain+=noiseAt(p*vec2(1.09,33.))*.28-.15-joint*.48;
    }else if(kind==10.){
     grain+=(noiseAt(townPoint.xz*13.+townPoint.y*9.)-.52)*.91;
    }else if(kind==11.){
     // Sun-bleached lime wash: blotches, rain streaks and damp near the street.
     vec2 q=vec2(townPoint.x+townPoint.z,townPoint.y);
     float patchy=noiseAt(q*.63)*.6+noiseAt(q*2.1)*.4,streak=noiseAt(vec2(q.x*3.4,q.y*.23));
     grain+=.20*(patchy-.5)-.17*smoothstep(.56,.9,streak)*(.4+.6*patchy);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*1.25,.20*smoothstep(.45,.8,patchy));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.31,.22),.55*smoothstep(.77,.84,noiseAt(q*.9+7.)*.7+noiseAt(q*5.)*.3));
     grain-=.24*(1.-smoothstep(-.2,1.3,p.y-1.4));
    }else if(kind==12.||kind==13.){
     vec2 b=p*(kind==12.?vec2(1.62,1.62):vec2(1.28,2.35));
     b.x+=.5*mod(floor(b.y),2.);
     vec2 fw=max(fwidth(b),vec2(.001)),seam=abs(fract(b)-.5);
     vec2 line=smoothstep(.462-.4*fw,.50+.4*fw,seam);
     float far_=smoothstep(.25,.9,max(fw.x,fw.y));
     grain+=mix((noiseAt(floor(b)*5.82)-.5)*.34-max(line.x,line.y)*.38,-.04,far_);
     grain+=.16*(noiseAt(p*4.7)-.5);
     if(kind==13.)grain-=.20*smoothstep(.55,.9,noiseAt(vec2((townPoint.x+townPoint.z)*2.3,townPoint.y*.2)));
    }else if(kind==14.){
     vec2 r=vec2(abs(fract(p.x*8.5)-.5),p.y);
     float bars=step(r.x,.14)+step(abs(r.y-.09),.03)+step(abs(r.y-.80),.022)+step(abs(length(vec2(fract(p.x*4.25)-.5,(p.y-.87)*2.6))-.27),.09);
     if(bars<.5)discard;
    }else if(kind==15.){
     float wave=abs(fract(p.x*4.4)-.5)*2.,lap=fract(p.y*2.6);
     grain+=.34*(1.-wave*wave)-.24-.20*smoothstep(.82,1.,lap)+.40*(noiseAt(floor(vec2(p.x*4.4,p.y*2.6))*3.7)-.5);
    }else if(kind==16.){
     vec2 b=vec2(p.x*2.2,p.y*2.4);float zig=mod(floor(b.x)+floor(b.y),2.);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.16,.30),zig*.82);
     grain+=.14*(noiseAt(floor(b)*4.1)-.5);
    }else if(kind>=32.){
     float text=texture2D(signs,vec2(p.x,1.-(kind-31.-p.y)/${names.length}.0)).a;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.85,.58),text);
    }
    diffuseColor.rgb*=max(.25,1.+grain);
   `)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=pane?.18:clamp(roughnessFactor-grain*.35,.43,.98);
   `)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 bevel=vec2(dFdx(grain),dFdy(grain));
    normal=normalize(normal-vec3(bevel,0.)*.29);
   `)
   .replace('#include <opaque_fragment>',`
    outgoingLight*=sunCover(townPoint);
    if(pane){
     vec3 eyeDir=normalize(vViewPosition);
     vec3 dir=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
     float sky=smoothstep(-.28,.21,dir.y+.21*noiseAt(dir.xz*7.));
     float glint=pow(1.-clamp(dot(eyeDir,normal),0.,1.),4.);
     outgoingLight+=mix(vec3(.026,.046,.048),atmosphere(dir),sky)*(.26+.43*glint);
     float room=noiseAt(floor(townPoint.xz*.19)+floor(townPoint.y*.37));
     float blind=smoothstep(.24,.43,abs(p.x-.5))*.46;
     float lamp=(.28+.57*p.y+blind)*smoothstep(.18,.5,room);
     outgoingLight+=vec3(1.45,.63,.19)*lamp*(moonlight+.14*dusk);
    }else if(kind==5.)outgoingLight+=vec3(2.9,1.29,.38)*(moonlight+.19*dusk);
    #include <opaque_fragment>
   `)
 }
 return mat
}

const unit=new T.BoxGeometry()
const iron=0x303636,chalk=0xddd6c4,gold=0xd4a263,dark=0x362b26,oak=0x794731,slate=0x49535a
const rendered=-1
const tint=new T.Color(),up=new T.Vector3(0,1,0),point=new T.Vector3(),vector=new T.Vector3()
const spin=new T.Quaternion(),scale=new T.Vector3(),matrix=new T.Matrix4(),angles=new T.Euler()
// Batch primitives directly into indexed buffers. Only a handful of these
// geometries ever exist, even if a village contains dozens of properties.
export class Masonry{
 constructor(){
  this.pos=[];this.norm=[];this.rgb=[];this.finish=[];this.ix=[]
  this.turn=0
 }
 vertex(x,y,z,nx,ny,nz,u,v,t,c){
  if(this.turn){this.pos.push(z*this.turn,y,-x*this.turn);this.norm.push(nz*this.turn,ny,-nx*this.turn)}
  else{this.pos.push(x,y,z);this.norm.push(nx,ny,nz)}
  this.rgb.push(tint.r,tint.g,tint.b);this.finish.push(u,v,t,c===rendered?1:0)
 }
 quad(c,t,a,b,d,e,w=1,h=1,u=0,v=0){
  const k=this.pos.length/3
  tint.set(c===rendered?0xffffff:c)
  const n=vector.fromArray(b).sub(point.fromArray(a))
  n.cross(point.fromArray(d).sub(scale.fromArray(a))).normalize()
  this.vertex(...a,...n,u,v,t,c);this.vertex(...b,...n,u+w,v,t,c)
  this.vertex(...d,...n,u+w,v+h,t,c);this.ix.push(k,k+1,k+2)
  if(e){this.vertex(...e,...n,u,v+h,t,c);this.ix.push(k,k+2,k+3)}
 }
 box(c,x,y,z,w,h,d,t=0,pitch=0,roll=0){
  const k=this.pos.length/3
  const {position,normal,uv}=unit.attributes
  tint.set(c===rendered?0xffffff:c)
  spin.setFromEuler(angles.set(pitch,0,roll))
  matrix.compose(point.set(x,y,z),spin,scale.set(w,h,d))
  for(let j=0;j<position.count;j++){
   point.fromBufferAttribute(position,j).applyMatrix4(matrix)
   vector.fromBufferAttribute(normal,j).applyQuaternion(spin)
   const u=uv.getX(j)*(normal.getX(j)?d:w),v=uv.getY(j)*(normal.getY(j)?d:h)
   this.vertex(...point,...vector,u,v,t,c)
  }
  for(const i of unit.index.array)this.ix.push(k+i)
 }
 wire(c,a,b,width){
  const f=new T.Vector3().fromArray(b).sub(point.fromArray(a)).normalize()
  const u=new T.Vector3().crossVectors(f,up).normalize().multiplyScalar(width)
  const v=new T.Vector3().crossVectors(u,f)
  const ends=[a,b].map(p=>[u,v,u.clone().negate(),v.clone().negate()].map(q=>q.clone().add(point.fromArray(p)).toArray()))
  for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(c,0,ends[0][i],ends[1][i],ends[1][j],ends[0][j])}
 }
 geometry(){
  const g=new T.BufferGeometry()
  for(const [name,values,n] of [['position',this.pos,3],['normal',this.norm,3],['color',this.rgb,3],['finishData',this.finish,4]])
   g.setAttribute(name,new T.Float32BufferAttribute(values,n))
  g.setIndex(this.ix)
  g.computeBoundingSphere()
  return g
 }
}

export function windowBay(g,x,y,z,w,h,c,shutters=false,display=false){
 const box=g.box.bind(g)
 box(iron,x,y,z+.03,w+.13,h+.13,.09)
 g.quad(0x19262b,display?9:4,[x-w/2,y-h/2,z+.081],[x+w/2,y-h/2,z+.081],
  [x+w/2,y+h/2,z+.081],[x-w/2,y+h/2,z+.081])
 for(const side of [-1,1]){
  box(c,x+side*w*.5,y,z+.092,.076,h+.096,.077)
  box(c,x,y+side*h*.5,z+.091,w+.127,.068,.084)
  if(shutters)box(shutters,x+side*(w*.5+.231),y,z+.077,.36,h+.05,.115,8)
 }
 box(c,x,y+h*.06,z+.089,.039,h*.88,.04)
 box(c,x,y+(display?.51:.07),z+.087,w,.047,.046)
 box(chalk,x,y-h/2-.078,z+.103,w+.31,.117,.276)
 box(0xb7ad94,x,y+h/2+.102,z+.051,w+.23,.123,.16)
}
function roof(g,w,d,h,lift,c,t){
 const a=Math.atan2(lift,d/2),hyp=Math.hypot(d/2,lift)
 for(const s of [-1,1]){
  const x=s*w/2
  g.quad(rendered,t,[x,h,s*d/2],[x,h,-s*d/2],[x,h+lift,0],null,d,lift)
  g.box(c,0,h+lift*.5-.048,s*(d/4+.096),w+.56,.173,hyp+.26,2,s*a)
  g.box(iron,0,h-.172,s*(d/2+.205),w+.57,.16,.154)
  for(const sign of [-1,1])g.box(0x756150,sign*(w/2+.23),h+lift*.5-.108,s*(d/4+.09),.12,.196,hyp+.262,6,s*a)
 }
 g.box(iron,0,h+lift+.083,0,w+.57,.18,.211)
}
export function awning(g,x,y,z,w,c){
 const pitch=.345
 g.box(c,x,y,z+.59,w,.113,1.26,0,pitch)
 g.box(c,x,y-.285,z+1.16,w,.18,.09)
 for(let i=1;i<12;i+=2){
  const u=x+w*(i/12-.5)
  g.box(chalk,u,y+.008,z+.59,w/12,.115,1.256,0,pitch)
  g.box(chalk,u,y-.285,z+1.172,w/12,.183,.09)
 }
}
function flowerBox(g,x,y,z){
 g.box(oak,x,y,z,1.54,.236,.34,6)
 g.box(0x32552c,x,y+.183,z,1.43,.176,.43,10)
 for(let j=-3;j<=3;j++)g.box(j%2?0xed9772:0xecdfc4,x+j*.202,y+.25+.06*Math.sin(j*34),z+.171,.129,.143,.11,0,j*.57,j*.48)
}
export function door(g,x,y,z,c){
 g.box(dark,x,y+1.14,z+.036,1.21,2.29,.107)
 g.box(c,x,y+1.072,z+.1,1.02,2.13,.124,6)
 g.box(0x243337,x,y+1.747,z+.167,.823,.532,.09,4)
 for(const i of [-1,1]){
  g.box(chalk,x+.621*i,y+1.16,z+.13,.115,2.32,.186)
  for(const j of [0,1])g.box(c,x+.221*i,y+.379+j*.72,z+.177,.341,.56,.05,6)
 }
 g.box(gold,x+.378,y+.91,z+.219,.101,.1,.132)
 g.box(gold,x,y+.748,z+.215,.353,.063,.078)
 g.box(chalk,x,y+2.344,z+.155,1.54,.178,.326)
}
function balcony(g,y,z){
 g.box(0x68615a,0,y,z+.452,5.7,.148,1.08)
 for(let j=-8;j<=8;j++)g.box(iron,j*.34,y+.5,z+.939,.043,1.07,.043)
 for(const i of [0,1])g.box(iron,0,y+.23+i*.78,z+.935,5.55,.069,.069)
 for(const i of [-1,1])g.box(iron,i*2.731,y+1,z+.51,.066,.079,.88)
}

export function townhouse(id){
 const g=new Masonry(),box=g.box.bind(g)
 const shop=id>=6,gable=id===1||id===4||id===8,bal=id===3||id===7
 const w=[7.3,6.1,7.7,7.2,6.5,8,7.4,7,6.2,8,7.65,7.2][id]
 const d=5.26+id%3*.27,z=d/2,h=id===5?3.5:id===9?7.95:5.48+.18*(id%4)
 const trim=[0x23504f,0x964832,0x435147,0x315160,0x5b3931,0x925935][id%6]
 const wallType=id===2||id===7?6:id===4||id===9?3:1
 box(0x887968,0,-.856,0,w+.084,2.11,d+.076,3)
 box(rendered,0,h/2+.082,0,w,h-.164,d,wallType)
 box(0xc8b99a,0,.273,0,w+.119,.133,d+.117)
 for(const s of [-1,1]){
  box(iron,s*(w/2-.14),h*.51,z+.088,.092,h,.09)
  box(iron,s*(w/2-.12),.33,z+.116,.126,.52,.129)
  if(wallType===6)box(dark,s*(w/2-.34),h*.52,z+.05,.126,h-.23,.11)
 }
 g.turn=gable?1:0
 roof(g,gable?d:w,gable?w:d,h,gable?2.54:1.55+id%3*.25,id===2||id===8?0x9d5539:slate,wallType)
 g.turn=0
 const chimneyX=gable?w*.295:w*.37,chimneyH=h+2.08
 box(0x875338,chimneyX,chimneyH-1.42,-.57,.685,2.84,.622,3)
 box(0xb9ae97,chimneyX,chimneyH,-.57,.81,.157,.77)
 for(const s of [-1,1])box(oak,chimneyX+.19*s,chimneyH+.243,-.57,.2,.39,.2)
 if(gable)windowBay(g,0,h+.64,z,.72,.72,chalk)
 if(id!==5){
  const count=gable||bal?2:3
  for(let i=0;i<count;i++){
   const u=w*((i+.5)/count-.5)*.891
   windowBay(g,u,4.17,z,1.19,bal?1.98:1.36,chalk,id===0||gable?trim:false)
   if(!bal&&id%2===0)flowerBox(g,u,3.26,z+.237)
   if(id===9)windowBay(g,u,6.63,z,1.12,1.18,chalk)
  }
  if(bal)balcony(g,3,z)
  box(chalk,0,2.987,z+.024,w+.12,.136,.228)
 }
 if(shop){
  const night=id===7||id===10
  box(trim,0,1.493,z+.042,w-.34,2.91,.187,6)
  door(g,0,.076,z+.151,night?oak:trim)
  for(const i of [-1,1]){
   windowBay(g,(w/4+.19)*i,1.29,z+.14,w*.5-1.49,1.65,night?oak:trim,false,true)
   box(trim,(w/2-.42)*i,1.394,z+.219,.243,2.617,.263)
   box(gold,(w/2-.42)*i,2.329,z+.223,.382,.088,.299)
  }
  box(trim,0,2.659,z+.254,w-.43,.618,.229)
  for(const s of [-1,1])box(gold,0,2.659+.29*s,z+.355,w-.4,.027,.066)
  g.quad(trim,32+id-6,[-2.44,2.389,z+.372],[2.44,2.389,z+.372],[2.44,2.927,z+.372],[-2.44,2.927,z+.372])
  if(!night)awning(g,0,2.096,z+.309,w-.59,id===9?0x9f4333:trim)
 }else{
  door(g,0,.035,z,trim)
  for(const s of [-1,1])windowBay(g,s*w*.285,1.535,z,1.29,1.326,chalk,id===1||id===3?false:trim)
  if(id%3===0)awning(g,0,2.477,z+.148,1.885,trim)
  else{
   box(iron,.92,2.01,z+.195,.252,.366,.262)
   box(0xffcd85,.92,2.01,z+.222,.192,.267,.236,5)
  }
 }
 // Return windows on the end walls and rear, for trails behind town.
 for(const side of [1,-1]){
  g.turn=side
  windowBay(g,side*.4,1.603,w/2,.979,1.17,chalk)
  if(id!==5)windowBay(g,side*.4,4.27,w/2,.979,1.17,chalk)
 }
 g.turn=0
 for(const x of [-1.6,1.6])for(const y of id===5?[1.57]:[1.57,4.1]){
  box(iron,x,y,-z-.042,1.26,1.35,.094,4)
  box(chalk,x,y,-z-.101,.05,1.35,.05)
  box(chalk,x,y-.69,-z-.061,1.4,.136,.277)
 }
 return {id,w,d,h,geometry:g.geometry(),shop}
}
