// CPU triangle rasterizer for browsers with hardware acceleration switched off.
// Shares the exact scene, camera, wheel transforms and contact marks with WebGL.
import * as T from 'three'
import {V,PI,TAU,min,max,cos,sin,abs,clamp,smooth,height} from './land.js'
import {lights} from './art.js'
const sun=V(-.72,.92,.44).normalize()
const N=800
export class Software{
 constructor(c){
 this.ctx=c.getContext('2d',{alpha:false})
 this.c=c;this.shadowMap={};this.shadow=new Float32Array(N*N);this.scale=1
 }
 setPixelRatio(a){this.scale=a<1?.67:1}
 setSize(w,h){this.ww=w;this.hh=h;let k=this.fast?min(.76,720/w,490/h):this.scale*min(1.1,1400/w,920/h)
 this.w=this.c.width=Math.round(w*k);this.h=this.c.height=Math.round(h*k)
 this.image=this.ctx.createImageData(this.w,this.h);this.pixels=new Uint32Array(this.image.data.buffer)
 this.depth=new Float32Array(this.w*this.h)
 }
 render(scene,camera){
 let t=this.t||0,light=this.light,night=light.moon,dusk=light.dusk
 let fast=this.fast;let w=this.w,h=this.h,buf=this.pixels,dep=this.depth
 scene.updateMatrixWorld();camera.updateMatrixWorld()
 let vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 let fr=new T.Frustum().setFromProjectionMatrix(vp),mvp=new T.Matrix4(),ctr=light.sun.target.position
 let air=scene.background.clone().convertLinearToSRGB()
 dep.fill(2);buf.fill(0xff000000|Math.round(air.b*255)<<16|Math.round(air.g*255)<<8|Math.round(air.r*255))
 let L=light.sun.position.clone().sub(ctr),shadow=this.shadow
 let rx=L.x/L.y,rz=L.z/L.y,sc=N/50,sx=N/2-ctr.x*sc,sz=N/2-ctr.z*sc
 shadow.fill(-500)
 let surfaces=[],others=[],halos=[]
 let right=camera.matrixWorld.elements
 let r0=1-dusk*.008-night*.51,g0=1-dusk*.24-night*.54,b0=1-dusk*.21-night*.05
 let p=new T.Vector3(),mat4=new T.Matrix4(),iv=new T.Matrix4(),v=V(),dir=V(1,0,0).applyQuaternion(this.car.quaternion),car=this.car.position
 const local=lights.slice(0,3)
 function shine(x,y,z){
 let sum=0
 if(night+dusk*.35<.11)return 0
 for(let l of local){let a=l.pos.x-x,b=l.pos.z-z;if(a*a+b*b<27)sum+=1.34/(1+.38*(a*a+b*b))}
 let dx=x-car.x,dz=z-car.z,l=dx*dir.x+dz*dir.z,cross=dx*dir.z-dz*dir.x
 if(l>1.92&&l<13)sum+=1.45*(1-l/13)*max(0,1-(cross/(1+.36*l))**2)
 return sum*min(1,night+dusk*.46)
 }
 scene.traverseVisible(o=>{
 if(o.isSprite){halos.push(o);return}
 if(!o.isMesh||o.isInstancedMesh)return
 let g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere()
 p.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld)
 let r=g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis()
 if(abs(p.x-ctr.x)>r+38||abs(p.z-ctr.z)>r+45)return
 if(o.castShadow&&abs(p.x-ctr.x)<r+18&&abs(p.z-ctr.z)<r+17){
 let a=g.attributes.position.array,e=o.matrixWorld.elements,idx=g.index?.array,n=idx?idx.length:a.length/3
 let f0=(e[0]-rx*e[1])*sc,f1=(e[4]-rx*e[5])*sc,f2=(e[8]-rx*e[9])*sc,f3=(e[12]-rx*e[13])*sc+sx
 let q0=(e[2]-rz*e[1])*sc,q1=(e[6]-rz*e[5])*sc,q2=(e[10]-rz*e[9])*sc,q3=(e[14]-rz*e[13])*sc+sz
 for(let j=0;j<n;j+=3){
 let i=(idx?idx[j]:j)*3,k=(idx?idx[j+1]:j+1)*3,l=(idx?idx[j+2]:j+2)*3
 let ax=a[i]*f0+a[i+1]*f1+a[i+2]*f2+f3,ay=a[i]*q0+a[i+1]*q1+a[i+2]*q2+q3
 if(ax< -25||ax>N+25||ay< -25||ay>N+25)continue
 let bx=a[k]*f0+a[k+1]*f1+a[k+2]*f2+f3,by=a[k]*q0+a[k+1]*q1+a[k+2]*q2+q3
 let cx=a[l]*f0+a[l+1]*f1+a[l+2]*f2+f3,cy=a[l]*q0+a[l+1]*q1+a[l+2]*q2+q3
 let x0=max(0,Math.ceil(min(ax,bx,cx))),x1=min(N-1,max(ax,bx,cx)),y0=max(0,Math.ceil(min(ay,by,cy))),y1=min(N-1,max(ay,by,cy))
 let a1=bx-ax,a2=by-ay,b1=cx-ax,b2=cy-ay,s=a1*b2-a2*b1
 if(abs(s)<.001)continue
 let h0=a[i]*e[1]+a[i+1]*e[5]+a[i+2]*e[9]+e[13],dh=a[k]*e[1]+a[k+1]*e[5]+a[k+2]*e[9]+e[13]-h0,dk=a[l]*e[1]+a[l+1]*e[5]+a[l+2]*e[9]+e[13]-h0
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
 let r=((x-ax)*b2-(y-ay)*b1)/s,u=((y-ay)*a1-(x-ax)*a2)/s
 if(r>=0&&u>=0&&r+u<=1){let id=y*N+x;shadow[id]=max(shadow[id],h0+dh*r+dk*u)}
 }
 }
 }
 if(!fr.intersectsObject(o))return
 if(g.attributes.depthToBed||o.material.transparent)surfaces.push(o)
 else others.push(o)
 })
 function paint(o,matrix){
 const geo=o.geometry,attributes=geo.attributes,idx=geo.index?.array,mat=Array.isArray(o.material)?o.material[0]:o.material
 let sea=attributes.depthToBed?.array,bl=attributes.blade?.array,leaf=attributes.offset?.array,texture=mat.map,tex,tw,th
 if(texture){
 let c=texture.image;tw=c.width;th=c.height
 tex=texture.cpu??=c.getContext('2d').getImageData(0,0,tw,th).data
 }
 let vtx=attributes.position.array,norm=attributes.normal.array,uv=attributes.uv?.array,col=attributes.color?.array,n=vtx.length/3
 let e=matrix.elements,proj=vp.elements,a=geo.userData.screen??=new Float32Array(n*10)
 let basic=mat.isMeshBasicMaterial,base=mat.color,ground=geo.type==='PlaneGeometry'&&!!col
 if(o.isInstancedMesh){base=colInst}
 for(let i=0;i<n;i++){
 let k=i*3,b=i*10;if(fast&&(bl&&i%6>=3||leaf&&i%8>=4)){a[b]=-10000;continue}let x=vtx[k],y=vtx[k+1],z=vtx[k+2]
 let X=x*e[0]+y*e[4]+z*e[8]+e[12],Y=x*e[1]+y*e[5]+z*e[9]+e[13],Z=x*e[2]+y*e[6]+z*e[10]+e[14]
 if(abs(X-ctr.x)>max(25,1.48*camera.position.y)||abs(Z-ctr.z)>max(31,2.1*camera.position.y)){a[b]=-10000;continue}
 if(bl){let len=bl[2*i]*bl[2*i+1],gust=.5+.5*sin(.69*X+.42*Z-t*1.85)
 X+=len*(.076+.412*gust*gust+.06*sin(3*X-t*3.2));Y+=len;Z+=len*(.08+.15*gust)}
 if(leaf){let u=leaf[i*2],v=leaf[i*2+1]
 X+=right[0]*u+right[4]*v+.038*sin(1.6*t+.69*Z+.57*X);Y+=right[1]*u+right[5]*v;Z+=right[2]*u+right[6]*v}
 let wave=0
 if(sea){wave=.045*sin(X*.93+Z*.37+t*1.6)+.018*sin(Z*1.4-t*1.81);Y+=wave}
 let iw=1/(proj[3]*X+proj[7]*Y+proj[11]*Z+proj[15])
 if(iw<=0){a[b]=-10000;continue}
 let screenX=(.5+.5*(proj[0]*X+proj[4]*Y+proj[8]*Z+proj[12])*iw)*w
 let screenY=(.5-.5*(proj[1]*X+proj[5]*Y+proj[9]*Z+proj[13])*iw)*h
 a[b]=screenX;a[b+1]=screenY;a[b+2]=-iw
 if(screenX< -250||screenX>w+250||screenY< -250||screenY>h+250)continue
 let nx=norm[k],ny=norm[k+1],nz=norm[k+2],d=0
 if(!basic){
 let vx=e[0]*nx+e[4]*ny+e[8]*nz,vy=e[1]*nx+e[5]*ny+e[9]*nz,vz=e[2]*nx+e[6]*ny+e[10]*nz
 d=max(0,(vx*sun.x+vy*sun.y+vz*sun.z)/Math.sqrt(vx*vx+vy*vy+vz*vz))
 }
 let lum=basic?1:.566+d*.584,red=col?col[k]:base.r,gr=col?col[k+1]:base.g,blue=col?col[k+2]:base.b
 if(Array.isArray(o.material)&&abs(nz)<.84){gr*=.234;blue*=.063}
 if(sea){
 let f=smooth(sea[i]+wave,0,1.94)
 red=.024+.129*(1-f)+night*.047;gr=.093+.586*(1-f);blue=.226+.388*(1-f)+night*.19
 a[b+9]=sea[i]+wave
 }
 let br=basic||sea?0:shine(X,Y,Z)
 if(basic){a[b+3]=255*Math.sqrt(red);a[b+4]=255*Math.sqrt(gr);a[b+5]=255*Math.sqrt(blue)}
 else{
 a[b+3]=255*Math.sqrt(red)*(lum*r0+br*.74)+night*12
 a[b+4]=255*Math.sqrt(gr)*(lum*g0+br*.37)+night*3
 a[b+5]=255*Math.sqrt(blue)*(lum*b0+br*.08)+night*30+9*(1-d)
 }
 a[b+6]=tex?uv[2*i]*(tw-1):(X-rx*Y)*sc+sx;a[b+7]=tex?(1-uv[2*i+1])*(th-1):(Z-rz*Y)*sc+sz;a[b+8]=Y
 }
 let count=idx?idx.length:n,power=mat.opacity??1
 for(let j=0;j<count;j+=3){
 let A=(idx?idx[j]:j)*10,B=(idx?idx[j+1]:j+1)*10,C=(idx?idx[j+2]:j+2)*10
 let x=a[A],y=a[A+1],xx=a[B],yy=a[B+1],xxx=a[C],yyy=a[C+1]
 if(min(x,xx,xxx)===-10000)continue
 let x0=max(0,Math.ceil(min(x,xx,xxx))),x1=min(w-1,max(x,xx,xxx)),y0=max(0,Math.ceil(min(y,yy,yyy))),y1=min(h-1,max(y,yy,yyy))
 if(x1<x0||y1<y0)continue
 let ux=xx-x,uy=yy-y,vx=xxx-x,vy=yyy-y,div=ux*vy-uy*vx
 if(abs(div)<(fast?1:.06))continue
 ux/=div;uy/=div;vx/=div;vy/=div
 let za=a[A+2],zb=a[B+2]-za,zc=a[C+2]-za
 for(let py=y0;py<=y1;py++){
 let u=(x0-x)*vy-(py-y)*vx,v=(py-y)*ux-(x0-x)*uy
 for(let px=x0;px<=x1;px++,u+=vy,v-=uy){
 let f=1-u-v;if(u<-.00001||v<-.00001||f<-.00001)continue
 let id=py*w+px,z=za+u*zb+v*zc;if(z>=dep[id])continue
 let r=a[A+3]*f+a[B+3]*u+a[C+3]*v,g=a[A+4]*f+a[B+4]*u+a[C+4]*v,b=a[A+5]*f+a[B+5]*u+a[C+5]*v
 let q=a[A+6]*f+a[B+6]*u+a[C+6]*v,l=a[A+7]*f+a[B+7]*u+a[C+7]*v,opacity=power
 if(tex){
 let index=((l|0)*tw+(q|0))*4
 if(tex[index+3]<4)continue
 opacity*=tex[index+3]/255;r*=tex[index]/255;g*=tex[index+1]/255;b*=tex[index+2]/255
 }else if(!basic&&q>=0&&l>=0&&q<N&&l<N){
 let y=a[A+8]*f+a[B+8]*u+a[C+8]*v
 let occlusion=shadow[(l|0)*N+(q|0)]-y
 if(occlusion>(y>.15?.68:.149)&&!Array.isArray(o.material)){r=r*.51+12;g=g*.444+5;b=b*.745+14}
 }
 if(sea){
 let wet=f*a[A+9]+u*a[B+9]+v*a[C+9],wave=sin(l*.062-t*1.48)+sin(q*.067+l*.04+t*1.27)
 if(abs(wet-.088-wave*.038)<.024&&wave>-.72||abs(wet-.302-wave*.044)<.013&&wave<.45||sin(q*.074+l*.036+t)+sin(l*.92+t*2)+sin(l*.417-q*.051-t)>2.883){r=249-125*night;g=245-103*night;b=222}
 opacity=.58+.397*smooth(wet,0,.79)
 }
 if(opacity<.999){let old=buf[id],a1=1-opacity;r=r*opacity+(old&255)*a1;g=g*opacity+((old>>8)&255)*a1;b=b*opacity+((old>>16)&255)*a1}
 buf[id]=0xff000000|min(255,b)<<16|min(255,g)<<8|min(255,r)|0
 dep[id]=z
 }
 }
 }
 }
 let colInst=new T.Color()
 for(let o of others)paint(o,o.matrixWorld)
 scene.traverseVisible(o=>{if(o.isInstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,iv);o.getColorAt(i,colInst);paint(o,mat4.multiplyMatrices(o.matrixWorld,iv))}})
 for(let o of surfaces)paint(o,o.matrixWorld)
 let ctx=this.ctx
 ctx.putImageData(this.image,0,0)
 ctx.globalCompositeOperation='lighter'
 for(let o of halos){
 p.setFromMatrixPosition(o.matrixWorld).project(camera)
 if(p.z>1||abs(p.x)>1.2||abs(p.y)>1.2||o.material.opacity<.078)continue
 let x=(p.x+1)*w/2,y=(1-p.y)*h/2,r=o.scale.y*h/(1.04*camera.position.distanceTo(v.setFromMatrixPosition(o.matrixWorld)))
 let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,163,50,.81)');g.addColorStop(.4,'rgba(255,119,51,.24)');g.addColorStop(1,'rgba(255,108,33,0)');ctx.globalAlpha=o.material.opacity;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
 }
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1
 const shade=ctx.createRadialGradient(w/2,h/2,.27*h,w/2,h/2,.596*Math.hypot(w,h));shade.addColorStop(0,'#1e163600');shade.addColorStop(1,'#29134045');ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
 }
}
