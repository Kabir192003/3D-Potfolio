import * as T from 'three'
import {air,skyGLSL} from './sky.js'
import {SKIN,skins,skinGLSL,fetchSkins} from './skins.js'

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

// The room behind a pane, traced as a box: walls, floor, furniture, a lamp, and
// curtains, nets or a blind in the window itself. c and size are in metres.
const interior=`
 vec3 lodging(vec2 c,vec2 size,vec3 d,float id,float on,float shop,vec3 day){
  float low=shop>.5?.45:.95,depth=shop>.5?4.6:3.4;
  vec2 q=c+vec2(.9,low),s=vec2(size.x+1.8,shop>.5?3.1:2.55);
  vec2 w=vec2(d.x>0.?s.x-q.x:q.x,d.y>0.?s.y-q.y:q.y)/max(abs(d.xy),vec2(.0001));
  float back=depth/d.z,t=min(back,min(w.x,w.y));vec3 h=vec3(q+d.xy*t,d.z*t);
  vec3 paper=mix(vec3(.58,.50,.38),mix(vec3(.36,.43,.40),vec3(.52,.33,.27),step(.5,fract(id*5.3))),step(.35,fract(id*3.7))),col;
  if(t==w.y)col=d.y>0.?vec3(.62,.60,.55):vec3(.20,.125,.075)*(.8+.4*step(.5,fract(h.x*3.5)));
  else{
   col=paper*(.92+.08*step(.5,fract((h.x+h.z)*4.)));
   float a=(t==back?h.x:h.z)+id*9.,cell=floor(a/1.15),n=fract(sin(cell*17.3+id*40.)*4375.8);vec2 k=vec2(fract(a/1.15),h.y);
   if(shop>.5){
    // Shelves of small goods on every wall.
    vec2 g=vec2(a/.16,h.y/.42);float e=fract(sin(dot(floor(g),vec2(12.9,78.2)))*4375.8);vec2 u=fract(g);
    vec3 thing=mix(vec3(.55,.47,.36),.5+.5*cos(6.28*(e*.3+n+vec3(0.,.33,.67))),.42);
    col=mix(vec3(.24,.17,.11),thing,step(u.y,.35+.45*e)*step(.10,u.x)*step(u.x,.92)*step(h.y,2.2)*step(.1,e));
   }else{
    // A dresser or bookcase, and pictures on the wall.
    float high=.75+1.1*n;if(n>.42&&h.y<high&&k.x>.06&&k.x<.94){vec2 g=vec2(k.x*9.,h.y/.31);float e=fract(sin(dot(floor(g)+cell,vec2(12.9,78.2)))*4375.8);col=mix(vec3(.16,.095,.055),mix(vec3(.35,.12,.09),vec3(.14,.24,.27),e),step(.18,fract(g.y))*step(e,.8)*.8);}
    else if(k.x>.28&&k.x<.72&&h.y>1.35&&h.y<1.95)col=mix(vec3(.12,.08,.05),vec3(.42,.46,.44)*(.6+.6*n),step(.32,k.x)*step(k.x,.68)*step(1.4,h.y)*step(h.y,1.9));
   }
  }
  // Daylight falls off into the room. In the evening a warm lamp takes over.
  vec3 bulb=vec3(s.x*.5,s.y-.55,depth*.55)-h;float glow_=1./(1.+.55*dot(bulb,bulb));
  col*=day*(.62*exp(-h.z*.55)+.05)*(1.+.5*shop)+vec3(1.,.63,.31)*on*(1.9+shop)*(.18+1.5*glow_);
  // Cloth hanging just inside the glass, lit by the sky from outside and by the lamp behind.
  vec2 v=c/size;float fold=.80+.20*sin(c.x*52.+3.*sin(c.x*9.+id*20.)),cloth=0.;vec3 dye=mix(vec3(.72,.68,.60),mix(vec3(.38,.13,.10),vec3(.22,.30,.38),step(.6,fract(id*7.1))),step(.45,fract(id*11.3)));
  if(shop<.5){
   float style=fract(id*13.7),e=abs(v.x-.5);
   if(style<.52)cloth=smoothstep(.27,.285,e+.05*v.y*(1.-v.y));
   else if(style<.74){cloth=.80*step(v.y,.52);dye=vec3(.80,.79,.75);}
   else if(style<.90){cloth=step(.34+.4*fract(id*29.),v.y);dye=vec3(.70,.64,.52);fold=.9+.1*step(.5,fract(c.y*14.));}
  }
  return mix(col,dye*fold*(day*.36+vec3(1.,.62,.30)*on*.62),cloth);
 }
`
// In metres so seams and courses remain consistent between buildings.
// Type: 1 rendered plaster, 2 slate, 3 masonry, 4 pane, 5 lamp, 6 timber,
// 7 footpath, 8 shutter, 9 display window, 10 hedge, 11 lime wash, 12 flagstones, 13 ashlar,
// 14 railing, 15 clay tiles, 16 glazed tiles, 17 brick, 18 metal sheet, 19 dressed stone, 32+ shop sign.
// Walls, roofs, timber and paving carry photographed surfaces (skins.js) tinted by the house.
export function villageMaterial(){
 const signs=lettering();fetchSkins()
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.79})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,skins,{signs:{value:signs}})
  s.vertexShader='attribute vec4 finishData; varying vec3 faceUV, townPoint, townRel, house;\n'+s.vertexShader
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
    // Relative to the eye, so fine measurements stay exact far from the origin.
    townRel=townPoint-cameraPosition;
    // No two houses show the same part of a scan. z: height above the floor.
    house=vec3(0.,0.,finishData.z>10.5?finishData.y-2.8:9.);
    #ifdef USE_INSTANCING
     house=vec3(fract(instanceMatrix[3].xz*vec2(.371,.593))*9.,position.y);
    #endif
   `)
  s.fragmentShader=skyGLSL+skinGLSL+`uniform sampler2D signs; varying vec3 faceUV,townPoint,townRel,house;
   float gScan;
   // Turns the lean of a scan, which follows its own two axes, into a direction in view space.
   vec3 leaning(vec3 N,vec2 lean){
    mat3 V=mat3(viewMatrix);vec3 a=V*dFdx(townRel),b=V*dFdy(townRel),u=cross(b,N),v=cross(N,a);vec2 s=dFdx(faceUV.xy),t=dFdy(faceUV.xy);
    vec3 X=u*s.x+v*t.x,Y=u*s.y+v*t.y;float d=max(dot(X,X),dot(Y,Y));
    return d<=0.?N:normalize(N+(X*lean.x+Y*lean.y)*inversesqrt(d));
   }
  `+interior+s.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=faceUV.xy;
    float kind=floor(faceUV.z+.5);
    float wear=texture2D(noiseMap,townPoint.xy*.21+townPoint.zy*.17).g-.5;
    float grain=wear*.18;
    bool pane=(kind==4.||kind==9.);
    vec2 along=vec2(townPoint.x+townPoint.z,townPoint.y);
    float fine_=texture2D(noiseMap,along*.83).b-.5,mid_=noiseAt(along*2.1)-.5,broad=noiseAt(along*.47)-.5;
    // Scans: t is the colour relative to its mean, relief how the surface leans, its roughness and height.
    vec2 q=p+house.xy,dx=dFdx(p),dy=dFdy(p);vec3 t=vec3(1.);gScan=0.;relief=vec4(0.,0.,.8,.5);
    float foot=1.-smoothstep(.0,1.25,house.z+.5*mid_),shade_=smoothstep(.1,.7,-inverseTransformDirection(normalize(vNormal),viewMatrix).z);
    if(kind==1.||kind==11.){
     // Render: a smooth coat and a rough one, worn into each other.
     float rougher=smoothstep(.44,.62,.7*noiseAt(along*.43+house.xy)+.3*noiseAt(along*1.9));gScan=1.3;
     t=skin(${SKIN.render},q,dx,dy,.25);vec4 smooth_=relief;t=mix(t,skin(${SKIN.plaster},q*1.03+1.7,dx,dy,.25),rougher*.8);relief=mix(smooth_,relief,rougher*.8);
     // Rain has run down from the eaves and sills, the sun has bleached the upper wall.
     float runs=noiseAt(vec2(along.x*4.3,along.y*.27)),tone_=dot(diffuseColor.rgb,vec3(.3,.59,.11));
     grain+=.10*broad+.06*mid_-.20*smoothstep(.56,.90,runs)*smoothstep(.2,3.2,house.z);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(tone_)*vec3(1.06,1.01,.93),.16+.22*smoothstep(.1,.4,broad));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.108,.078),.50*foot*(.5+.9*noiseAt(along*3.7)));
     // Low down the coat has come off here and there and shows the bricks.
     float blown=smoothstep(.775,.79,.62*noiseAt(along*.61+3.)+.38*noiseAt(along*2.7)+.05*fine_-.3*smoothstep(1.1,2.3,house.z));
     if(blown>.01){vec3 b=skin(${SKIN.brick},q,dx,dy,1.)*vec3(.30,.165,.105);diffuseColor.rgb=mix(diffuseColor.rgb*t,b,blown);t=vec3(1.);grain-=.10*blown;}
    }else if(kind==2.||kind==15.||kind==18.){
     // Roofs: slate, clay tiles or corrugated sheet. Moss fills the joints, thickest on the side away from the sun.
     int k=kind==2.?${SKIN.slate}:kind==15.?${SKIN.clay}:${SKIN.wave};gScan=kind==15.?1.5:kind==2.?1.5:1.2;
     t=skin(k,q,dx,dy,kind==15.?.85:.6);grain+=.16*broad+.10*mid_;
     float moss=smoothstep(.50,.78,.55*noiseAt(townPoint.xz*.8)+.35*noiseAt(p*3.1)+.30*(.5-relief.w)+.16*shade_);
     if(kind==18.){float rust=smoothstep(.55,.75,.6*noiseAt(p*vec2(1.7,.31)+house.xy)+.4*noiseAt(p*3.7));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.085,.038),.6*rust);relief.z=mix(relief.z,.9,rust);}
     else{diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.080,.092,.030)*(.7+.8*noiseAt(p*17.)),moss*(.40+.30*shade_));relief.xy*=1.-.5*moss;relief.z=mix(relief.z,.95,moss);}
    }else if(kind==3.||kind==13.){
     t=skin(${SKIN.ashlar},q,dx,dy,.5);gScan=1.4;grain+=.14*broad+.08*mid_;
     float moss=smoothstep(.56,.80,.6*noiseAt(townPoint.xz*.8)+.4*noiseAt(p*3.1)+.12*shade_);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.090,.045),max(moss*.26,.42*foot*noiseAt(along*3.7)));
     if(kind==13.)grain-=.16*smoothstep(.55,.9,noiseAt(vec2(along.x*2.3,along.y*.2)));
    }else if(kind==17.){
     t=skin(${SKIN.brick},q,dx,dy,.7);gScan=1.2;grain+=.16*broad+.08*mid_;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.050,.045),.35*smoothstep(.5,.8,noiseAt(along*.9)));
    }else if(kind==7.||kind==12.){
     if(kind==7.)t=skin(${SKIN.pavers},p,dx,dy,.5);else t=skin(${SKIN.flags},p,dx,dy,.5);gScan=1.2;
     // Dust, old spills and gum where people walk.
     grain+=.16*broad+.10*mid_-.16*smoothstep(.62,.8,noiseAt(townPoint.xz*1.3));
    }else if(kind==6.||kind==8.){
     if(kind==6.)t=skin(${SKIN.planks},q,dx,dy,.35);else t=skin(${SKIN.shutter},q,dx,dy,.2);gScan=1.5;
     // Paint chalks in the sun and wears to grey wood.
     float worn=smoothstep(.55,.80,.55*noiseAt(q*vec2(9.,1.1))+.45*noiseAt(along*1.3)),l_=dot(diffuseColor.rgb,vec3(.3,.59,.11));
     t=mix(vec3(1.),t,.75);grain+=.10*broad;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(l_),.18);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.215,.185),.38*worn);
    }else if(kind==19.){
     t=skin(${SKIN.render},q,dx,dy,.2);gScan=1.;grain+=.10*broad-.12*smoothstep(.55,.9,noiseAt(vec2(along.x*4.,along.y*.4)));
    }else if(kind==10.){
     grain+=(noiseAt(townPoint.xz*13.+townPoint.y*9.)-.52)*.91;
    }else if(kind==14.){
     vec2 r=vec2(abs(fract(p.x*8.5)-.5),p.y);
     float bars=step(r.x,.14)+step(abs(r.y-.09),.03)+step(abs(r.y-.80),.022)+step(abs(length(vec2(fract(p.x*4.25)-.5,(p.y-.87)*2.6))-.27),.09);
     if(bars<.5)discard;
    }else if(kind==16.){
     vec2 b=vec2(p.x*2.2,p.y*2.4);float zig=mod(floor(b.x)+floor(b.y),2.);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.16,.30),zig*.82);
     grain+=.14*(noiseAt(floor(b)*4.1)-.5);
    }else if(kind>=32.){
     float text=texture2D(signs,vec2(p.x,1.-(kind-31.-p.y)/${names.length}.0)).a;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.85,.58),text);
    }
    diffuseColor.rgb*=t*max(.25,1.+grain);
   `)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=pane?.18:gScan>0.?clamp(relief.z,.4,.98):clamp(roughnessFactor-grain*.35,.43,.98);
   `)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    if(gScan>0.)normal=leaning(normal,relief.xy*gScan);
    else if(!pane){vec2 bevel=vec2(dFdx(grain),dFdy(grain));normal=normalize(normal-vec3(bevel,0.)*.29);}
   `)
   .replace('#include <opaque_fragment>',`
    outgoingLight*=sunCover(townPoint);
    if(pane){
     vec3 d=normalize(townRel),N=inverseTransformDirection(normalize(vNormal),viewMatrix);if(dot(N,d)>0.)N=-N;
     vec3 ray=reflect(d,normalize(N+vec3(noiseAt(townPoint.xz*.7)-.5,noiseAt(townPoint.yx*.9)-.5,0.)*.018));
     float fres=.055+.945*pow(1.-clamp(-dot(d,N),0.,1.),5.);
     // What stands across the street: trees and roofs up to eye level, then sky.
     float edge_=.13+.10*noiseAt(vec2(atan(ray.x,ray.z)*7.,2.))+.05*noiseAt(vec2(atan(ray.x,ray.z)*31.,5.));
     vec3 across=mix(vec3(.050,.056,.034),vec3(.11,.105,.09),noiseAt(vec2(atan(ray.x,ray.z)*11.,ray.y*9.)))*(horizon+.05);
     vec3 mirror=mix(across,atmosphere(normalize(vec3(ray.x,max(ray.y,.02),ray.z))),smoothstep(edge_-.03,edge_+.03,ray.y));
     if(abs(N.y)<.5){
      vec3 tx=normalize(vec3(N.z,0.,-N.x));float ax=dot(townRel,tx);
      vec2 gx=vec2(dFdx(ax),dFdy(ax)),gp=vec2(dFdx(p.x),dFdy(p.x));float way=dot(gx,gp)<0.?-1.:1.;
      vec2 m=clamp(vec2(length(gx)/max(length(gp),1e-5),length(vec2(dFdx(townRel.y),dFdy(townRel.y)))/max(length(vec2(dFdx(p.y),dFdy(p.y))),1e-5)),vec2(.4),vec2(5.));
      vec3 mid=townPoint-tx*way*(p.x-.5)*m.x-vec3(0.,(p.y-.5)*m.y,0.);
      float id=fract(noiseAt(mid.xz*1.31+mid.y*.71)*9.7);
      vec3 into=vec3(dot(d,tx)*way,d.y,max(-dot(d,N),.03));
      float light_=smoothstep(.30,.36,id)*clamp(moonlight*1.1+dusk*.55,0.,1.);
      vec3 seen=lodging(p*m,m,into,id,light_,kind==9.?1.:0.,mix(horizon,vec3(dot(horizon,vec3(.33))),.7)*vec3(1.06,1.,.92));
      // The glass sits back in its reveal.
      seen*=1.-.55*(1.-smoothstep(0.,.16,(1.-p.y)*m.y))-.25*(1.-smoothstep(0.,.07,min(p.x,1.-p.x)*m.x));
      outgoingLight=seen*(1.-fres)+mirror*(fres+.045)+outgoingLight*.10;
     }else outgoingLight+=mirror*(fres*.8+.05);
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
  // Boards run along the longer side.
  const put=t===6&&w>h?(p,x,y)=>this.vertex(...p,...n,y,x,t,c):(p,x,y)=>this.vertex(...p,...n,x,y,t,c),top=e||w<=1?u+w:u+w/2
  put(a,u,v);put(b,u+w,v);put(d,top,v+h);this.ix.push(k,k+1,k+2)
  if(e){put(e,u,v+h);this.ix.push(k,k+2,k+3)}
 }
 box(c,x,y,z,w,h,d,t=0,pitch=0,roll=0){
  const k=this.pos.length/3
  const {position,normal,uv}=unit.attributes
  tint.set(c===rendered?0xffffff:c)
  spin.setFromEuler(angles.set(pitch,0,roll))
  matrix.compose(point.set(x,y,z),spin,scale.set(w,h,d))
  for(let j=0;j<position.count;j++){
   const U=normal.getX(j)?d:w,V=normal.getY(j)?d:h,side=j>>2
   vector.fromBufferAttribute(normal,j).applyQuaternion(spin)
   let u=uv.getX(j)*U,v=uv.getY(j)*V
   // Scans stand upright: v runs up a slope, and the grain of timber along its longer side.
   if(side===2&&pitch<0||side===3&&pitch>0){u=U-u;v=V-v}
   if(t===6&&U>V)[u,v]=[v,u]
   point.fromBufferAttribute(position,j).applyMatrix4(matrix)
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
 box(chalk,x,y-h/2-.078,z+.103,w+.31,.117,.276,19)
 box(0xb7ad94,x,y+h/2+.102,z+.051,w+.23,.123,.16,19)
}
function roof(g,w,d,h,lift,c,t){
 const a=Math.atan2(lift,d/2),hyp=Math.hypot(d/2,lift)
 for(const s of [-1,1]){
  const x=s*w/2
  g.quad(rendered,t,[x,h,s*d/2],[x,h,-s*d/2],[x,h+lift,0],null,d,lift)
  g.box(c,0,h+lift*.5-.048,s*(d/4+.096),w+.56,.173,hyp+.26,c===slate?2:15,s*a)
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
  g.box(chalk,u,y-.285,z+1.172,w/12,.183,.09,19)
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
  g.box(chalk,x+.621*i,y+1.16,z+.13,.115,2.32,.186,19)
  for(const j of [0,1])g.box(c,x+.221*i,y+.379+j*.72,z+.177,.341,.56,.05,6)
 }
 g.box(gold,x+.378,y+.91,z+.219,.101,.1,.132)
 g.box(gold,x,y+.748,z+.215,.353,.063,.078)
 g.box(chalk,x,y+2.344,z+.155,1.54,.178,.326,19)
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
 box(0xc8b99a,0,.273,0,w+.119,.133,d+.117,19)
 for(const s of [-1,1]){
  box(iron,s*(w/2-.14),h*.51,z+.088,.092,h,.09)
  box(iron,s*(w/2-.12),.33,z+.116,.126,.52,.129)
  if(wallType===6)box(dark,s*(w/2-.34),h*.52,z+.05,.126,h-.23,.11)
 }
 g.turn=gable?1:0
 roof(g,gable?d:w,gable?w:d,h,gable?2.54:1.55+id%3*.25,id===2||id===8?0x9d5539:slate,wallType)
 g.turn=0
 const chimneyX=gable?w*.295:w*.37,chimneyH=h+2.08
 box(0x875338,chimneyX,chimneyH-1.42,-.57,.685,2.84,.622,17)
 box(0xb9ae97,chimneyX,chimneyH,-.57,.81,.157,.77,19)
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
  box(chalk,0,2.987,z+.024,w+.12,.136,.228,19)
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
  box(chalk,x,y,-z-.101,.05,1.35,.05,19)
  box(chalk,x,y-.69,-z-.061,1.4,.136,.277,19)
 }
 // front: how far the door step or awning reaches out. Two outside steps may be added.
 let front=.6;for(let i=2;i<g.pos.length;i+=3)front=Math.max(front,g.pos[i]-z)
 return {id,w,d,h,front,geometry:g.geometry(),shop}
}
