// Steam from the kitchens of Akari Lane and from gratings in the pavement: soft puffs that rise, spread and fade,
// tinted by the lamps around them. One draw for all of them.
import {overlay} from './overlay.js'
import * as T from 'three'
import {scene} from './art.js'
import {air,skyGLSL} from './sky.js'
import {moving} from './districts.js'
const PUFFS=9
export function steam(vents){
 if(!vents.length)return
 const g=new T.InstancedBufferGeometry(),n=vents.length*PUFFS;g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3])
 const from=new Float32Array(n*4),kind=new Float32Array(n*4);let x=0,z=0
 vents.forEach(([a,b,c,size,r=1,g_=.62,bl=.34],i)=>{x+=a/vents.length;z+=c/vents.length;for(let k=0;k<PUFFS;k++){const o=(i*PUFFS+k)*4;from.set([a,b,c,size],o);kind.set([k/PUFFS+i*.37%1,r,g_,bl],o)}})
 g.setAttribute('from',new T.InstancedBufferAttribute(from,4));g.setAttribute('kind',new T.InstancedBufferAttribute(kind,4));g.instanceCount=n
 const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{...air},transparent:true,depthWrite:false,
  vertexShader:`attribute vec4 from,kind;uniform float clockTime;varying vec2 at;varying vec3 tint;varying float life,id;
   void main(){life=fract(clockTime*.17+kind.x);id=kind.x*17.+from.x;at=position.xy;tint=kind.yzw;float s=from.w*(.28+1.05*life);
    vec3 p=from.xyz+vec3(.35*sin(life*3.1+id)+.25*life,1.9*life*from.w*1.3,.3*sin(life*2.3+id*2.));
    vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*s;v.z+=s*.4;gl_Position=projectionMatrix*v;}`,
  fragmentShader:skyGLSL+`varying vec2 at;varying vec3 tint;varying float life,id;
   void main(){float r=length(at);if(r>1.)discard;vec2 q=at*.5+id+vec2(0.,-clockTime*.10);float n=noiseAt(q*2.3)*.6+noiseAt(q*5.1)*.4,evening=smoothstep(.12,.62,moonlight+dusk*.62);
    float a=(1.-r)*(1.-r)*smoothstep(.22,.75,n)*smoothstep(0.,.12,life)*(1.-life)*mix(.13,.5,evening);gl_FragColor=vec4(mix(horizon*.9,tint*.55+horizon*.2,evening),a);}`}))
 overlay(m.material);m.frustumCulled=false;m.userData.unfaded=true;m.renderOrder=6;scene.add(m)
 moving.push({x:330,z:1450,reach:1e5,step(t,pos){m.visible=!!pos&&Math.hypot(pos.x-x,pos.z-z)<420}})
}
