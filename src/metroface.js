// One material for the whole modern city. Every face carries its position in metres,
// a finish and a seed. Windows are true recesses with rooms behind them, glass
// reflects the sky and the skyline opposite, and streets draw their own markings.
import * as T from 'three'
import {air,skyGLSL} from './sky.js'
import {pavement} from './pavement.js'
import {metro,AVENUE,STREET} from './metromap.js'

export const GLASS=1,PUNCHED=2,RIBBON=3,BALCONY=4,SHOP=5,CONCRETE=6,LOUVRE=7,ROOF=8,PAVING=9,ASPHALT=10,SIGN=11,SCREEN=12,LIGHT=13,PAINT=14,BARS=15,STONE=16,DECKROAD=17,LATTICE=18,PANE=19,TILE=20,CANAL=21,LAWN=22,STEEL=23,SEAT=24,BODYWORK=25
// Window module and storey height of each façade, in metres.
export const moduleOf={[GLASS]:[1.5,3.9],[PUNCHED]:[3.2,3.5],[RIBBON]:[3.2,3.7],[BALCONY]:[6.4,3],[SHOP]:[4.2,4.6]}

export const tall=['居酒屋','ラーメン','カラオケ','喫茶室','書店','焼肉','寿司','ホテル','くすり','歯科','麺処','酒場','美容室','時計','写真館','ゲーム','古着','花屋','音楽','整体','天ぷら','餃子','不動産','英会話','楽器','珈琲','定食','銭湯','眼鏡','質屋','占い','星見']
export const wide=['HOSHIMI','KUMO COFFEE','TORA RAMEN','24H MART','NEON ARCADE','STARVIEW HOTEL','MIZU SPA','ほしみ駅','LUCKY LOUNGE','YORU RECORDS','SORA BOOKS','くすり DRUGS','コンビニ 24','カラオケ ムーン','BLUE KITE','UMI SUSHI','NAMI NOODLES','ORBIT TOYS','PIXEL PALACE','駐車場 PARKING','ICHI-NI BAR','TSUKI FILMS','KAZE SPORTS','MOMO SWEETS','RIN FASHION','AKARI LIGHTING','地下鉄 METRO','GREEN TEA 茶','星見中央 CENTRAL','湾岸通り BAYSIDE','北大橋 NORTH BRIDGE','出口 EXIT 2']
const inks=[['#e8264a','#fff4e2'],['#fff3df','#d3202f'],['#0f2a63','#7fe3ff'],['#ffcf2e','#1b1612'],['#101418','#ff4fa3'],['#0d6b4e','#fff6dc'],['#f4f7fa','#1f4fd0'],['#5a1fa8','#ffe25e'],['#ff6a1f','#fff8e8'],['#111418','#58f0c4']]
export const tallUV=i=>[(i%16)/16,1-(1+Math.floor(i/16)%2)*.25,1/16,.25]
export const wideUV=i=>[(i%4)/4,.5-(1+Math.floor(i/4)%8)*.0625,.25,.0625]
function atlas(){
 const size=2048,canvas=document.createElement('canvas');canvas.width=canvas.height=size
 const c=canvas.getContext('2d')
 if(typeof window!=='undefined'&&c.strokeRect){
  c.textAlign='center';c.textBaseline='middle'
  const face='"Hiragino Sans","Yu Gothic","Noto Sans CJK JP","Noto Sans JP",Meiryo,sans-serif'
  tall.forEach((s,i)=>{
   const x=i%16*128,y=Math.floor(i/16)*512,[bg,fg]=inks[(i*7+3)%inks.length]
   c.fillStyle=bg;c.fillRect(x,y,128,512);c.strokeStyle=fg;c.lineWidth=5;c.strokeRect(x+9,y+9,110,494)
   c.fillStyle=fg;const k=Math.min(104,440/s.length);c.font=`900 ${k*.92}px ${face}`
   ;[...s].forEach((q,j)=>{const cy=y+256+(j-(s.length-1)/2)*k;if(q==='ー'){c.save();c.translate(x+64,cy);c.rotate(Math.PI/2);c.fillText(q,0,0);c.restore()}else c.fillText(q,x+64,cy)})
  })
  wide.forEach((s,i)=>{
   const x=i%4*512,y=1024+Math.floor(i/4)*128,[bg,fg]=i>27?['#08694a','#f7fff9']:inks[(i*3+1)%inks.length]
   c.fillStyle=bg;c.fillRect(x,y,512,128)
   if(i>27){c.strokeStyle=fg;c.lineWidth=5;c.strokeRect(x+9,y+9,494,110)}
   c.fillStyle=fg;c.font=`900 74px ${face}`;c.fillText(s,x+256,y+68,470)
  })
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 return t
}

const f=n=>n.toFixed(3)
export function metroMaterial(){
 const signs={value:atlas()}
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,air,{signs,tarMap:pavement.tarMap,tarNormal:pavement.tarNormal})
  s.vertexShader='attribute vec4 face; varying vec4 fc; varying vec3 at,facing;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   fc=face;at=(modelMatrix*vec4(position,1.)).xyz;facing=mat3(modelMatrix)*normal;facing=dot(facing,facing)>1e-6?normalize(facing):vec3(0.,1.,0.);
  `)
  s.fragmentShader=skyGLSL+`
   uniform sampler2D signs;uniform highp sampler2DArray tarMap,tarNormal;
   varying vec4 fc;varying vec3 at,facing;
   float gRough,gMetal,gGlass,gFres,gAO,gCoat;vec3 gGlow,gTilt,gInside;
   // What a curved car body mirrors: the sky, a soft line of buildings and the road.
   vec3 kerbside(vec3 R,float evening){
    float a=atan(R.z,R.x),edge=.30+.13*sin(a*3.+1.)+.07*sin(a*7.);
    vec3 sky=horizon*mix(1.05,.62,clamp(R.y,0.,1.)),wall=horizon*.16+vec3(1.,.72,.42)*evening*.10*(.6+.4*sin(a*11.));
    vec3 c=mix(wall,sky,smoothstep(edge-.10,edge+.12,R.y));return mix(horizon*.07,c,smoothstep(-.10,.05,R.y));
   }
   float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float stripe(float d,float w,float aa){return clamp((w-d)/max(aa,.0005)+.5,0.,1.);}
   float box2(vec2 q,vec2 a,vec2 b,vec2 aa){vec2 s=clamp((q-a)/aa+.5,0.,1.)*clamp((b-q)/aa+.5,0.,1.);return s.x*s.y;}
   // Trace the view ray into a furnished box behind the glass.
   vec3 room(vec2 c,vec2 size,float depth,vec3 d,float id,float lit,float shop){
    vec2 wall=vec2(d.x>0.?size.x-c.x:c.x,d.y>0.?size.y-c.y:c.y)/max(abs(d.xy),vec2(.0001));
    float back=depth/max(d.z,.001),t=min(back,min(wall.x,wall.y));
    vec3 h=vec3(c+d.xy*t,d.z*t),tone=mix(vec3(.62,.58,.52),vec3(.40,.44,.48),hash(vec2(id,3.)));
    float near=exp(-h.z*.20),lamps=0.;
    vec3 col;
    if(t==back){
     // Shops have shelves of small goods sorted by colour, offices have cabinets.
     vec2 unit_=shop>.5?vec2(.15,.40):vec2(.9,.75),g=floor(h.xy/unit_),q=fract(h.xy/unit_);float rack=floor(h.x/1.2);
     float n=hash(g+id*7.);
     vec3 goods=mix(vec3(.60,.55,.47),.5+.5*cos(6.28*(hash(vec2(rack,g.y)+id*3.)+.18*n+vec3(0.,.33,.67))),.30);
     float shelf=step(q.y,.42+.40*n)*smoothstep(.04,.12,q.x)*smoothstep(1.,.92,q.x)*step(.06,fract(h.x/1.2))*step(.12,n);
     col=shop>.5?mix(tone*.55,goods*(.35+.65*hash(g+4.)),shelf*step(h.y,2.5)):mix(tone,tone*(.25+.5*n),step(h.y,1.4)*step(.35,n));
    }else if(t==wall.y){
     col=d.y>0.?tone*1.1:tone*.42;
     if(d.y>0.)lamps=step(.55,fract(h.x*.55+.2))*step(.25,fract(h.z*.42+.1))*step(fract(h.z*.42+.1),.72);
    }else col=tone*(.62+.2*step(.5,fract(h.z*.6)));
    vec3 bulb=mix(vec3(1.,.72,.42),vec3(.86,.95,1.),step(.42,hash(vec2(id,9.))));
    vec3 inside=col*(mix(.035,.26,1.-moonlight)*near*(horizon*.6+.25)+lit*bulb*(.55+.45*near));
    return inside+lit*lamps*bulb*2.1;
   }
   vec3 opposite(vec3 R,vec3 p,float seed){
    vec3 sky=atmosphere(vec3(R.x,max(R.y,.012),R.z));
    vec2 cp=R.xz/(max(R.y,0.)+.16);
    float cl=noiseAt(cp*2.3+clockTime*.012)*.57+noiseAt(cp*5.7+3.)*.29+noiseAt(cp*13.)*.14;
    sky=mix(sky,horizon*.72+radiance*.16,smoothstep(.50,.71,cl)*smoothstep(.02,.24,R.y)*(1.-moonlight)*.78);
    float az=atan(R.z,R.x)*4.6+seed*3.+(p.x-p.z)*.012,k=floor(az),rise=clamp((118.-p.y)/118.,.06,1.);
    float top=(.10+.62*hash(vec2(k,5.)))*rise,mask=1.-smoothstep(top-.006,top+.006,R.y);
    vec2 g=vec2(fract(az)*9.,(R.y-top)*34./rise);
    float pane=step(.25,fract(g.x))*step(.34,fract(g.y)),h=hash(floor(g)+k*17.);
    vec3 tower=mix(vec3(.30,.31,.32),vec3(.15,.19,.23),hash(vec2(k,2.)))*(horizon*.55+radiance*.10)*(1.-.45*pane);
    tower+=pane*step(.56,h)*mix(vec3(1.2,.72,.34),vec3(.62,.82,1.),step(.8,h))*moonlight*.75;
    return mix(sky,tower,mask);
   }
   // Half the width of the streets that meet at crossing k: every fourth is an avenue.
   vec2 streetHalf(vec2 k){return vec2(mod(k.x,4.)==0.?${f(AVENUE)}:${f(STREET)},k.y==0.||k.y==4.?${f(AVENUE)}:${f(STREET)});}
   vec3 lampGlow(vec2 p){
    // Pools below the lamp columns, which stand every 27 m along both kerbs.
    vec2 c=vec2(fract((p.x+13.7)/27.333)-.5,fract((p.y+7.)/29.667)-.5)*vec2(27.333,29.667);
    vec2 k=floor(p/vec2(82.,89.)+.5),hw=streetHalf(k),off=abs(p-k*vec2(82.,89.));
    float du=abs(off.x-hw.x-.9),dv=abs(off.y-hw.y-.9);
    float e=exp(-(du*du+c.y*c.y)*.018)+exp(-(dv*dv+c.x*c.x)*.018);
    vec2 south=(p-vec2(-41.,340.))*vec2(1.,.62);float core=max(exp(-dot(p,p)/9000.),.8*exp(-dot(south,south)/11000.));
    vec3 neon=mix(vec3(.95,.24,.62),vec3(.16,.62,1.),smoothstep(.35,.65,noiseAt(p*.047)));
    return vec3(1.,.83,.62)*(.16+.92*min(e,1.25))+neon*core*1.05;
   }
   void surface(inout vec3 col){
    float kind=floor(fc.z+.5),seed=fc.w;
    vec2 p=fc.xy,fw=max(fwidth(p),vec2(.0008));
    vec3 N=normalize(facing+vec3(0.,1e-5,0.)),V_=normalize(at-cameraPosition);
    vec3 right=normalize(cross(vec3(0.,1.,0.),N)+vec3(.00001,0.,0.));
    vec3 d=vec3(dot(V_,right),V_.y,max(.02,-dot(V_,N)));
    float grime=noiseAt(vec2(at.x+at.z,at.y*.35)*.55),fine=texture2D(noiseMap,(at.xz+at.yy*vec2(.7,.3))*.11).g;
    float evening=smoothstep(.12,.62,moonlight+dusk*.62);
    gAO=1.;gRough=.82;
    if(kind<4.5&&kind>.5){
     vec2 m=kind<1.5?vec2(${moduleOf[GLASS]}):kind<2.5?vec2(${moduleOf[PUNCHED]}):kind<3.5?vec2(${moduleOf[RIBBON]}):vec2(${moduleOf[BALCONY]});
     vec2 cell=floor(p/m),c=p-cell*m;float id=hash(cell+seed*91.),blur=smoothstep(.22,.8,max(fw.x/m.x,fw.y/m.y));
     vec3 slope=d/d.z;
     if(kind<1.5){
      // Unitised curtain wall: clear vision glass over a fritted spandrel.
      float sp=stripe(c.y,.92,fw.y),mull=max(stripe(min(c.x,m.x-c.x),.035,fw.x),max(stripe(abs(c.y-.92),.03,fw.y),stripe(min(c.y,m.y-c.y),.03,fw.y)));
      mull=mix(mull,.07,blur);sp=mix(sp,.235,blur);
      vec3 tint=seed<.25?vec3(.34,.50,.56):seed<.5?vec3(.30,.42,.54):seed<.75?vec3(.46,.48,.47):vec3(.50,.42,.33);
      vec2 rc=vec2(floor(cell.x/3.),cell.y);float office=hash(rc+seed*31.),floor_=hash(vec2(cell.y,seed*53.));
      float lit=step(mix(.78,.44,evening),office*.62+floor_*.38);
      vec3 in_=room(vec2(p.x-rc.x*m.x*3.,c.y),vec2(m.x*3.,m.y),7.,d,office*37.,lit*(.22+.62*evening),0.);
      float blind=step(.72,id)*step(mix(1.2,3.,hash(cell+2.)),c.y);
      in_=mix(in_,vec3(.42,.41,.38)*(horizon*.35+.1+lit*.35*evening),blind);
      gInside=mix(in_*tint*1.35,tint*.13*(horizon+.1),sp);
      gGlass=1.-mull;gFres=mix(.24,.30,seed);col=mix(vec3(.05),col,.45)*.8;gMetal=.55;gRough=.38;
      gTilt=vec3((id-.5)*.022,(hash(cell+9.)-.5)*.020,0.)*(1.-blur)+vec3(sin(c.x*2.1+id*6.),cos(c.y*1.3+id*9.),0.)*.0028;
     }else if(kind<3.5){
      bool band=kind>2.5;
      vec2 lo=band?vec2(-.01,.95):vec2(.5+.35*seed,.82),hi=band?vec2(m.x+.01,2.95):vec2(m.x-.5-.35*seed,2.72);
      float hole=box2(c,lo,hi,fw),depth=band?.16:.30;
      vec2 e=c+slope.xy*depth;float deep=box2(e,lo,hi,fw*1.4);
      if(band)deep=clamp((e.y-lo.y)/fw.y+.5,0.,1.)*clamp((hi.y-e.y)/fw.y+.5,0.,1.);
      vec2 g=band?vec2(mod(e.x,1.6),e.y):e;
      float frame=band?stripe(min(g.x,1.6-g.x),.035,fw.x):1.-box2(e,lo+.055,hi-.055,fw);
      if(!band)frame=max(frame,stripe(abs(e.x-m.x*.5),.03,fw.x));
      float lit=step(mix(.86,.50,evening),hash(cell+seed*17.));
      vec3 in_=room(vec2(e.x,e.y),m,5.,d,id*41.,lit*(.18+.60*evening),0.);
      float curtain=step(.5,id)*smoothstep(.02,.05,abs(e.x-m.x*.5)-.22-.4*hash(cell+3.));
      in_=mix(in_,vec3(.60,.56,.49)*(.8+.2*sin(e.x*42.))*(horizon*.26+.05+vec3(1.,.72,.45)*lit*.55*evening),curtain*(band?.35:1.));
      gInside=in_;gGlass=hole*deep*(1.-frame);gFres=.075;
      gTilt=vec3((id-.5)*.012,(hash(cell+5.)-.5)*.012,0.)*(1.-blur);
      // Finish of the wall itself: small ceramic tile, board-marked concrete or panels.
      if(seed<.45){vec2 t=p/vec2(.235,.065);t.x+=.5*mod(floor(t.y),2.);vec2 j=abs(fract(t)-.5);float far=smoothstep(.12,.5,max(fw.x/.235,fw.y/.065));
       float joint=max(smoothstep(.46,.49,j.x),smoothstep(.42,.47,j.y));col*=mix((.86+.26*hash(floor(t)))*(1.-.30*joint),.95,far);gRough=.42;}
      else if(seed<.72){vec2 t=p/vec2(1.8,.9),j=abs(fract(t)-.5);col*=.86+.2*fine;col*=1.-.32*max(stripe(.5-j.x,.008,fw.x/1.8),stripe(.5-j.y,.014,fw.y/.9));
       vec2 h=abs(fract(t*vec2(3.,1.))-.5);col*=1.-.5*stripe(length(h*vec2(.6,.9)),.022,fw.x);gRough=.86;}
      else{vec2 j=abs(fract(p/vec2(m.x*.5,m.y))-.5);col*=(.93+.1*hash(floor(p/vec2(m.x*.5,m.y))))*(1.-.45*max(stripe(.5-j.x,.006,fw.x/1.6),stripe(.5-j.y,.004,fw.y/3.6)));gRough=.5;}
      col*=1.-.30*smoothstep(.50,.85,noiseAt(vec2((at.x+at.z)*1.7,at.y*.10)))*(.35+.65*grime);
      // Reveals sit in shade, the sill catches the light.
      col=mix(col,col*mix(.34,.20,float(band)),hole*(1.-deep));
      col=mix(col,vec3(.055,.06,.065),hole*deep*frame);
      col=mix(col,mix(col,vec3(.80),.4),(1.-hole)*box2(c,vec2(lo.x-.06,lo.y-.09),vec2(hi.x+.06,lo.y),fw));
     }else{
      // Apartment balconies 1.4 m deep with a parapet, partitions and sliding doors.
      float slab=stripe(c.y,.16,fw.y),rail=stripe(c.y,1.22,fw.y)*(1.-slab),style=fract(seed*7.);
      vec2 size=vec2(m.x,m.y);vec2 wl=vec2(d.x>0.?size.x-.08-c.x:c.x-.08,d.y>0.?size.y-c.y:c.y-.16)/max(abs(d.xy),vec2(.0001));
      float bk=1.4/d.z,t=min(bk,min(wl.x,wl.y));vec2 h=c+d.xy*t;float dz=d.z*t;
      vec3 shade=col*(t==bk?.50:t==wl.y?(d.y>0.?.30:.42):.38)*(1.-.32*dz/1.4);
      float door=t==bk?box2(h,vec2(1.,.2),vec2(3.1,2.35),fw)+box2(h,vec2(3.9,.2),vec2(5.6,2.35),fw):0.;
      float fr=stripe(abs(h.x-2.05),.035,fw.x)+stripe(abs(h.x-4.75),.03,fw.x);
      float lit=step(mix(.88,.42,evening),hash(cell+seed*23.+step(3.5,h.x)));
      float ac=t==bk?box2(h,vec2(.18,.18),vec2(.92,.80),fw):0.;
      shade=mix(shade,vec3(.52,.52,.49)*(.62-.38*smoothstep(.2,.24,length(h-vec2(.50,.48)))),ac);
      vec3 cloth=mix(vec3(.62,.55,.45),vec3(.42,.47,.52),id)*(.78+.22*sin(h.x*39.));
      vec3 pane=cloth*(horizon*.20+.03+vec3(1.05,.70,.40)*lit*evening*.95);
      float clear=1.;
      if(style<.4)clear=.5*step(.035,mod(c.x,1.6));else if(style<.7)clear=step(.022,abs(mod(c.x,.12)-.06));else clear=0.;
      clear=mix(clear,style<.4?.5:style<.7?.6:0.,smoothstep(.3,.9,fw.x/.12));
      gInside=pane;gGlass=door*(1.-min(fr,1.))*(1.-slab)*(1.-rail*(1.-clear*.75));gFres=.07;
      vec3 out_=col*(.92+.12*fine)*(1.-.22*smoothstep(.55,.85,noiseAt(vec2((at.x+at.z)*2.,at.y*.12))));
      vec3 guard=style<.4?mix(vec3(.30,.38,.40),shade,clear):style<.7?mix(vec3(.10,.11,.12),shade,clear):out_;
      col=mix(mix(shade,guard,rail),out_,slab);
      col=mix(col,vec3(.72,.73,.72),box2(c,vec2(0.,1.19),vec2(m.x,1.25),fw));
      gAO=mix(.62,1.,max(slab,rail*(1.-clear)));
     }
    }else if(kind<5.5){
     // Street level: glazed shop bays with lit shelves, a fascia and the odd shutter.
     vec2 m=vec2(${moduleOf[SHOP]});vec2 cell=floor(p/m),c=p-cell*m;float id=hash(cell+seed*71.);
     float shut=step(.90,id),depth=.35;vec2 e=c+d.xy/d.z*depth;
     float hole=box2(c,vec2(.12,.02),vec2(m.x-.12,3.35),fw),deep=box2(e,vec2(.12,.02),vec2(m.x-.12,3.35),fw);
     float frame=max(1.-box2(e,vec2(.17,.10),vec2(m.x-.17,3.28),fw),max(stripe(abs(e.y-2.45),.03,fw.y),stripe(abs(mod(e.x,1.36)-.05),.025,fw.x)));
     float open_=.30+.95*evening;
     vec3 in_=room(vec2(e.x,e.y),vec2(m.x,3.4),5.5,d,id*63.,open_,1.);
     float poster=step(.62,hash(cell+7.))*box2(e,vec2(.35,1.1),vec2(1.15,2.2),fw);
     in_=mix(in_,mix(vec3(.74,.70,.62),.5+.5*cos(6.28*(id*3.+vec3(0.,.3,.6))),step(1.55+.3*id,e.y)*.8)*(.22+.45*evening),poster);
     gInside=in_*1.25;gGlass=hole*deep*(1.-frame)*(1.-shut);gFres=.065;gTilt=vec3((id-.5)*.008,0.,0.);
     vec3 fascia=mix(vec3(.10,.11,.12),.30+.30*cos(6.28*(hash(vec2(cell.x,seed))+vec3(0.,.33,.67))),step(.45,id));
     vec3 roll=vec3(.50,.51,.50)*(.78+.22*sin(c.y*62.));
     col=mix(col*(.85+.25*fine),fascia,step(3.5,c.y)*step(c.y,4.45));
     col=mix(col,mix(col*.28,mix(vec3(.07,.075,.08),roll,shut),deep),hole);gRough=.5;
     gGlow+=fascia*step(3.5,c.y)*step(c.y,4.45)*evening*.5;
     // An awning light washes the bay below it.
     gGlow+=col*(1.-gGlass)*vec3(1.,.82,.6)*evening*.55*exp(-abs(c.y-3.1));
    }else if(kind<6.5){
     vec2 t=p/vec2(1.8,.9),j=abs(fract(t)-.5);col*=.78+.34*fine;
     col*=1.-.26*max(stripe(.5-j.x,.007,fw.x/1.8),stripe(.5-j.y,.012,fw.y/.9))*(1.-smoothstep(.1,.4,fw.x));
     col*=1.-.42*smoothstep(.52,.86,noiseAt(vec2((at.x+at.z)*1.5,at.y*.11)))*(1.-abs(N.y));gRough=.88;
    }else if(kind<7.5){float w=fract(p.y/.16);float far=smoothstep(.2,.7,fw.y/.16);col*=mix(.35+.75*w,.72,far);gMetal=.5;gRough=.5;}
    else if(kind<8.5){col*=.72+.5*fine+.2*(noiseAt(at.xz*.4)-.5);vec2 j=abs(fract(at.xz/vec2(1.05,8.))-.5);col*=1.-.18*stripe(.5-j.x,.02,fw.x);gRough=.95;}
    else if(kind<9.5){
     // Pavement: ground-face pavers, a granite kerb and the raised yellow guide strip.
     vec2 t=p/vec2(.6,.3);t.x+=.5*mod(floor(t.y),2.);vec2 j=abs(fract(t)-.5),ft=floor(t);float far=smoothstep(.15,.55,max(fw.x/.6,fw.y/.3));
     float joint=max(smoothstep(.482,.495,j.x),smoothstep(.465,.49,j.y));
     vec3 slab=mix(vec3(.335,.325,.310),vec3(.245,.242,.238),step(.62,hash(ft+3.)))*(.86+.24*hash(ft));
     slab*=mix(1.-.45*joint,.95,far)*(.80+.38*fine);
     float kerb=step(p.y,.18),tact=step(.95,p.y)*step(p.y,1.25);
     vec2 b=fract(p/.06)-.5;float bump=1.-smoothstep(.22,.36,length(b));bump*=1.-smoothstep(.2,.6,fw.x/.06);
     slab=mix(slab,vec3(.62,.41,.045)*(.80+.30*bump+.2*fine)*(1.-.35*stripe(min(mod(p.x,.3),.3-mod(p.x,.3)),.006,fw.x)),tact);
     slab=mix(slab,vec3(.40,.395,.385)*(.8+.35*fine)*(1.-.4*stripe(min(mod(p.x,.6),.6-mod(p.x,.6)),.007,fw.x)),kerb);
     slab*=1.-.30*smoothstep(.62,.80,noiseAt(at.xz*.31))*fine*1.6;
     col=slab*col;gRough=.80-.12*fine;gTilt=vec3(0.);
    }else if(kind<10.5||kind>16.5&&kind<17.5){
     bool deck=kind>16.;
     vec2 q=deck?p:at.xz-vec2(${f(metro.x)},${f(metro.z)});
     vec2 w=at.xz;
     // Fresh dark tarmac with the stains and cracks of a scan 30 m wide over it.
     vec3 tar=vec3(.060,.062,.066)*mix(vec3(1.),texture(tarMap,vec3(w*.5,0.)).rgb*5.556,.8)*mix(vec3(1.),vec3(dot(texture(tarMap,vec3(mat2(.94,.342,-.342,.94)*w*.0334,1.)).rgb,vec3(1.85))),.5);tar*=.86+.22*noiseAt(w*.09)+.08*noiseAt(w*.7);
     float patchy=step(.70,hash(floor(w/vec2(7.,5.))))*step(.12,fract(w.x/7.))*step(fract(w.x/7.),.62)*step(.2,fract(w.y/5.))*step(fract(w.y/5.),.78);
     tar*=1.-.22*patchy;
     float paint=0.,amber=0.,near=99.,halfW=${f(STREET)};
     if(deck){
      float x=abs(q.x),edge=seed;
      // The main deck carries the lanes of the highway, the arched bridges one each way.
      bool wide=edge>7.;
      paint=stripe(abs(x-edge+(wide?.35:.53)),.08,fw.x);
      if(wide){paint=max(paint,stripe(abs(x-4.35),.075,fw.x)*step(fract(q.y/12.),.33));amber=stripe(abs(x-.3),.07,fw.x);}
      else if(edge>5.)amber=stripe(x,.075,fw.x)*step(fract(q.y/12.),.33);
      float lane_=wide?min(abs(x-2.35),abs(x-6.15)):abs(x-(edge>5.?2.7:0.)),polish=exp(-pow(abs(lane_-.78),2.)*7.);tar*=1.-.14*polish;
      tar*=1.-.55*stripe(abs(mod(q.y,40.)-20.),.10,fw.y);
      col=tar;
     }else{
      vec2 aa=vec2(max(fwidth(q.x),fwidth(q.y)));vec2 a2=abs(q);
      // Distance along and across the closest street in each direction.
      vec2 L=vec2(82.,89.),k=floor(q/L+.5),off=q-k*L;
      vec2 hw=streetHalf(k);
      bool ns=abs(off.x)<hw.x&&a2.x<575.&&abs(q.y-267.)<451.,ew=abs(off.y)<hw.y&&abs(q.y-267.)<451.;
      // The arched bridges arrive from the north, the ramps close one block each.
      if(abs(k.x)==6.&&q.y< -183.)ns=abs(off.x)<hw.x;
      if(abs(k.x)==2.&&q.y>95.&&q.y<172.3||abs(k.x)==5.&&q.y>629.&&q.y<706.3)ns=false;
      vec2 corner=max(vec2(a2.x,abs(q.y-267.))-vec2(548.,419.),0.);float ring=length(corner)-26.;bool loop=min(corner.x,corner.y)>0.;
      if(loop){float x=abs(ring);paint=max(stripe(x,.07,aa.x)*step(fract(atan(corner.y,corner.x)*3.3),.5),stripe(abs(x-${f(STREET-.42)}),.075,aa.x));near=x;}
      else if(ns!=ew){
       float x=ns?off.x:off.y,s=ns?off.y:off.x,H=ns?hw.x:hw.y,O=ns?hw.y:hw.x,run=ns?q.y:q.x;
       float ax=abs(x),gone=abs(s)-O;near=ax;halfW=H;
       // Zebra crossings and stop lines before every junction.
       float zebra=box2(vec2(gone,0.),vec2(1.3,-1.),vec2(5.1,1.),aa)*step(ax,H-.3)*stripe(abs(mod(x,.9)-.45),.225,aa.x);
       float stop=box2(vec2(gone,0.),vec2(6.6,-1.),vec2(7.05,1.),aa)*step(ax,H-.3)*step(0.,x*sign(s)*(ns?1.:-1.));
       float free=step(7.05,gone);
       paint=max(zebra,stop);
       paint=max(paint,free*stripe(abs(ax-H+.42),.075,aa.x));
       if(H>7.){
        paint=max(paint,free*stripe(abs(ax-4.75),.07,aa.x)*step(fract(run/10.),.55));
        amber=free*stripe(abs(ax-.16),.07,aa.x);
       }else paint=max(paint,free*stripe(ax,.07,aa.x)*(gone<22.?1.:step(fract(run/10.),.55)));
       float lane=H>7.?abs(mod(ax,4.75)-2.4):abs(ax-2.75),polish=exp(-pow(abs(lane-.78),2.)*7.);
       tar*=1.-.15*polish;tar*=1.-.20*exp(-lane*lane*6.)*(.5+noiseAt(vec2(x,run*.2)));
      }else if(ns&&ew&&k.x==0.&&k.y==0.){
       // The scramble: two diagonals across the central junction.
       vec2 r=vec2(q.x+q.y,q.x-q.y)*.70711;
       float A=step(abs(r.x),2.2)*step(abs(r.y),12.2)*stripe(abs(mod(r.y,.95)-.475),.235,aa.x);
       float B=step(abs(r.y),2.2)*step(abs(r.x),12.2)*stripe(abs(mod(r.x,.95)-.475),.235,aa.x);
       paint=max(A,B*step(2.2,abs(r.x)));
      }
      // Covers, gullies and the dark gutter along the kerb.
      vec2 mc=vec2(near-1.35,mod(ns?q.y:q.x,41.)-17.);float r=length(mc);
      float lid=stripe(r,.33,aa.x);tar=mix(tar,vec3(.10,.10,.10)*(.7+.6*step(.5,fract(r*14.))),lid*step(ns!=ew?0.:1.,0.));
      tar*=1.-.36*smoothstep(halfW-.55,halfW-.05,near);
      col=tar;
     }
     float worn=.60+.55*texture2D(noiseMap,w*.35).r;worn*=.72+.4*fine;
     col=mix(col,vec3(.66,.655,.63),clamp(paint*worn,0.,.94));col=mix(col,vec3(.74,.46,.06),clamp(amber*worn,0.,.94));
     vec3 scan=texture(tarNormal,vec3(w*.5,0.)).xyz,n=scan*2.-1.;gTilt=vec3(n.x,n.y,0.)*.57;
     gRough=clamp(.24+.62*scan.z-.12*paint,.35,.95)-.42*evening*smoothstep(.35,.75,noiseAt(w*.13));
    }else if(kind<11.5){
     vec4 t=texture2D(signs,p);col=t.rgb*.75;gRough=.35;
     float flick=seed>.93?.55+.45*step(.12,fract(sin(floor(clockTime*13.))*91.7)):1.;
     gGlow=pow(t.rgb,vec3(1.25))*(.10+1.75*evening)*flick;
    }else if(kind<12.5){
     // LED wall: broad moving colour, a rising sun, waves and a pixel grid close up.
     float time=clockTime*.22+seed*40.;vec2 q=p/9.;float scene_=floor(mod(time*.18+seed*5.,3.)),mixer=fract(time*.18+seed*5.);
     // Scene one is a name card: big type sliding over two flat colours.
     float word=floor(hash(vec2(seed,floor(time*.18+seed*5.)))*28.);vec2 tq=vec2(fract((p.x-1.+time*3.)/16.),(p.y-4.2)/3.7);
     vec3 a=mix(vec3(.05,.10,.30),vec3(.92,.22,.30),step(p.y-p.x*.35,3.+2.*sin(time)));
     if(tq.y>0.&&tq.y<1.){vec4 ink=texture2D(signs,vec2((mod(word,4.)+.02+.96*tq.x)*.25,.5-(floor(word/4.)+1.-tq.y)*.0625));a=ink.rgb;}
     vec2 r=p-vec2(9.,6.+3.*sin(time*.4));float sun_=1.-smoothstep(3.9,4.1,length(r));
     float wave=step(p.y,3.4+.9*sin(p.x*.55+time*3.)+.4*sin(p.x*1.3-time*2.));
     vec3 b=mix(mix(vec3(.98,.36,.42),vec3(.18,.08,.42),clamp(p.y/16.,0.,1.)),vec3(1.,.86,.42),sun_);b=mix(b,vec3(.05,.32,.62)+.2*sin(p.x*3.+time*5.)*.3,wave);
     float ringy=step(.5,fract(length(p-vec2(9.,7.))*.35-time*.7));vec3 e=mix(vec3(.96,.93,.86),vec3(.90,.10,.24),ringy);
     vec3 pic=scene_<.5?a:scene_<1.5?b:e;pic*=smoothstep(0.,.06,mixer)*smoothstep(1.,.94,mixer);
     vec2 px=abs(fract(p/.05)-.5);float dots=mix(1.-smoothstep(.30,.48,max(px.x,px.y)),.62,smoothstep(.15,.6,fw.x/.05));
     col=vec3(.02);gRough=.4;gGlow=pic*pic*dots*(.95+1.6*evening);
    }else if(kind<13.5){gGlow=col*(.30+3.2*evening);gRough=.4;}
    else if(kind<14.5){col*=.92+.12*fine;gRough=mix(.22,.6,seed);gMetal=.12;}
    else if(kind<15.5){vec2 g=abs(fract(p/vec2(.14,1.))-.5);if(g.x>.09&&abs(p.y-1.04)>.03&&p.y>.08)discard;gMetal=.5;gRough=.45;}
    else if(kind<16.5){vec2 t=p/vec2(1.2,.6);t.x+=.5*mod(floor(t.y),2.);vec2 j=abs(fract(t)-.5);col*=(.86+.2*hash(floor(t)))*(.82+.34*fine);
     col*=1.-.40*max(stripe(.5-j.x,.005,fw.x/1.2),stripe(.5-j.y,.009,fw.y/.6))*(1.-smoothstep(.1,.4,fw.x));gRough=.48;}
    else if(kind<18.5){vec2 g=p/2.4;vec2 j=fract(g);float w_=.045;float on=min(abs(j.x-j.y),abs(j.x+j.y-1.));on=min(on,min(min(j.x,1.-j.x),min(j.y,1.-j.y))*1.2);if(on>w_+.6*fw.x/2.4)discard;gRough=.5;gMetal=.2;}
    else if(kind<19.5){gInside=vec3(.012,.015,.018)*(horizon+.2);gGlass=1.;gFres=.07;gCoat=1.;}
    else if(kind<20.5){
     // Glazed roof tiles: rounded columns, each row casting a line on the next.
     vec2 t=p/vec2(.30,.27);float far=smoothstep(.2,.7,max(fw.x/.30,fw.y/.27)),bow=sin(fract(t.x)*3.14159),lap=smoothstep(.0,.22,fract(t.y));
     col*=mix((.46+.62*bow)*(.60+.40*lap)*(.88+.24*hash(floor(t))),.80,far)*(.84+.32*fine);col=mix(col,col*vec3(.86,.95,.80),.5*smoothstep(.55,.8,noiseAt(at.xz*.6)));gRough=.46;
    }else if(kind<21.5){
     // Canal water: dark green, wind ripples and a broken reflection.
     vec2 w=at.xz;float calm=1.-smoothstep(.02,.35,max(fw.x,fw.y));vec2 drift=vec2(clockTime*.16,-clockTime*.11);
     vec2 big=vec2(noiseAt(w*.21+drift),noiseAt(w.yx*.23-drift))-.5,small=vec2(noiseAt(w*.83-drift*2.),noiseAt(w.yx*.91+drift*2.+4.))-.5;
     gTilt=vec3(big*.055+small*.045*calm,0.);
     gInside=vec3(.016,.034,.028)*(horizon*.9+radiance*.12+.1);gGlass=1.;gFres=.10;col=vec3(.02);
    }else if(kind<22.5){
     // Mown lawn, striped on the pitch.
     float s=seed>.5?step(.5,fract(at.z/10.4)):.5,n=noiseAt(at.xz*.11),k=noiseAt(at.xz*1.7);
     col*=(.62+.42*n+.35*(k-.5)+.5*(fine-.5))*(.86+.28*s);col=mix(col,col*vec3(1.25,1.12,.8),.6*smoothstep(.5,.8,noiseAt(at.xz*.05+3.)));gRough=.95;
    }else if(kind<23.5){
     // Corrugated steel with faded paint, rust and a stencilled block of type.
     float far=smoothstep(.2,.7,fw.x/.28),r=fract(p.x/.28),web=smoothstep(.08,.18,abs(r-.5))-.0;
     col*=mix(.70+.34*web,.95,far)*(.80+.34*fine);float rust=smoothstep(.68,.86,noiseAt(vec2((at.x+at.z)*.9+seed*40.,at.y*.8))+.18*fine);col=mix(col,vec3(.20,.085,.035),rust*.55);
     gTilt=vec3((step(.5,r)-.5)*step(abs(abs(r-.5)-.13),.05)*.9*(1.-far),0.,0.);gRough=.56;gMetal=.15;
    }else if(kind>24.5){
     // Car paint under clear lacquer.
     gRough=.42;gMetal=.0;gCoat=1.;
    }else{
     // Rows of folding seats.
     vec2 t=vec2(p.x/.52,p.y);float far=smoothstep(.2,.7,fw.x/.52),x=abs(fract(t.x)-.5);float on=stripe(x,.40,fw.x/.52)*step(.45,p.y)*step(p.y,1.05);
     col=mix(mix(vec3(.30,.30,.29),col,on),mix(vec3(.30),col,.6),far)*(.82+.3*fine);gRough=.6;
    }
   }
  `+s.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    gMetal=0.;gGlass=0.;gCoat=0.;gFres=.06;gGlow=vec3(0.);gTilt=vec3(0.);gInside=vec3(0.);
    surface(diffuseColor.rgb);
   `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(mix(gRough,.12,gGlass),.08,1.);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=gMetal*(1.-gGlass);diffuseColor.rgb*=1.-gGlass;')
   .replace('#include <normal_fragment_maps>',`
    vec3 worldN=normalize(facing+vec3(0.,1e-5,0.))*(gl_FrontFacing?1.:-1.);
    if(abs(worldN.y)>.7)worldN=normalize(worldN+vec3(gTilt.x,0.,gTilt.y));
    else worldN=normalize(worldN+gTilt.x*normalize(cross(vec3(0.,1.,0.),worldN))+vec3(0.,gTilt.y,0.));
    normal=normalize(mat3(viewMatrix)*worldN);
   `)
   .replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    // Less sky is visible down in the street.
    float canyon=mix(.50,1.,smoothstep(2.,46.,at.y));
    if(${f(metro.halfV)}-abs(at.z-${f(metro.z+metro.cv)})<18.||${f(metro.halfU)}-abs(at.x-${f(metro.x)})<20.)canyon=mix(canyon,1.,.7);
    reflectedLight.indirectDiffuse*=canyon*gAO;reflectedLight.indirectSpecular*=canyon;
   `)
   .replace('#include <opaque_fragment>',`
    float cover=sunCover(at);
    outgoingLight*=cover;
    vec3 eyeV=normalize(cameraPosition-at),R=reflect(-eyeV,worldN);
    float face_=clamp(dot(eyeV,worldN),0.,1.);
    float street=exp(-max(0.,at.y-3.2)/7.5);
    outgoingLight+=diffuseColor.rgb*lampGlow(at.xz-vec2(${f(metro.x)},${f(metro.z)}))*street*smoothstep(.12,.62,moonlight+dusk*.4)*.62;
    if(gGlass>.003){
     float F=gFres+(1.-gFres)*pow(1.-face_,5.);
     vec3 pane=gInside*(1.-F)+(gCoat>.5?kerbside(R,smoothstep(.12,.62,moonlight+dusk*.4))*1.3:opposite(R,at,fc.w))*F;
     pane+=radiance*F*pow(max(0.,dot(R,solar)),1400.)*26.*(1.-moonlight);
     outgoingLight=mix(outgoingLight,pane,gGlass);
    }
    else if(gCoat>.5){
     float F=.045+.955*pow(1.-face_,5.);
     outgoingLight=outgoingLight*(1.-F)+(kerbside(R,smoothstep(.12,.62,moonlight+dusk*.4))+radiance*pow(max(0.,dot(R,solar)),900.)*30.*(1.-moonlight)*cover)*F;
    }
    outgoingLight+=gGlow;
    #include <opaque_fragment>
   `)
 }
 mat.customProgramCacheKey=()=>'metro'
 return mat
}
