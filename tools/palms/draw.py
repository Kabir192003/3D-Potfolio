# Draws the leaf pictures of the palms and the banana plant, and packs the bark scan.
# python3 tools/palms/draw.py <folder of the palm_tree_bark scan> [preview folder]
# Every leaflet is a folded, tapering blade of its own. Three pictures per sheet: colour (half size, bled past
# the edges), cover (full size, grey) and slope (half size: across, along, light that shines through).
import sys,os,math,random,subprocess,tempfile
import numpy as np
from PIL import Image,ImageDraw
W,H,Q=1024,2048,3
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../textures/palms')
rnd=random.Random(82)
sin,cos,pi=math.sin,math.cos,math.pi
class Sheet:
 def __init__(s):
  s.im=[Image.new('RGB',(W*Q,H*Q),c) for c in ((0,0,0),(128,128,0))]+[Image.new('L',(W*Q,H*Q),0)]
  s.d=[ImageDraw.Draw(i) for i in s.im]
 # x to the right, y up from the bottom of the sheet, in pixels
 def poly(s,pts,col,nx,ny,thin,cover=255):
  p=[(x*Q,(H-y)*Q) for x,y in pts]
  s.d[0].polygon(p,fill=tuple(int(max(0,min(255,c))) for c in col))
  if cover:
   k=max(1,math.hypot(nx,ny)/.93);s.d[1].polygon(p,fill=(int(127.5+127*nx/k),int(127.5+127*ny/k),int(255*thin)));s.d[2].polygon(p,fill=cover)
 # A folded blade along a bent line. bend: radians turned by the tip. roll: how far the whole blade leans over.
 def blade(s,x,y,a,length,width,col,bend=0,roll=0,fold=.42,tip=0,segs=15,shade=1,rib=1,split=0,stem=.12,thin=1,wide=.3,blunt=0):
  pts=[];b=a;step=length/segs
  for i in range(segs+1):
   t=i/segs;w=width*min(1,(stem+(1-stem)*min(1,t/wide)))*(1-blunt*0)*max(.02,(1-max(0,(t-wide)/(1-wide))**1.7))**.9
   pts.append((x,y,b,w,t));x+=cos(b)*step;y+=sin(b)*step;b+=bend/segs*(1+t)
  for i in range(segs):
   (x0,y0,b0,w0,t0),(x1,y1,b1,w1,t1)=pts[i],pts[i+1]
   for side in (-1,1):
    for k,(u0,u1) in enumerate(((0,.5),(.5,1))):
     f=lambda x,y,b,w,u:(x-sin(b)*side*w*u,y+cos(b)*side*w*u)
     # Shaded side darker, edge a little lighter, the last bit dry on some.
     dry=max(0,min(1,(t0-(1-tip))/.06)) if tip else 0
     g=(1.10 if side>0 else .88)*(1+.05*k)*(.72+.28*min(1,t0*5))*shade*(1+.10*t0)
     c=[(c0*g)*(1-dry)+d*dry*g for c0,d in zip(col,(150,122,78))]
     n=side*fold+roll;nx=-sin(b0)*n+cos(b0)*.32*(t0-.2);ny=cos(b0)*n+sin(b0)*.32*(t0-.2)
     s.poly([f(x0,y0,b0,w0,u0),f(x0,y0,b0,w0,u1),f(x1,y1,b1,w1,u1),f(x1,y1,b1,w1,u0)],c,nx,ny,thin*(1-dry*.5)*(.92-.2*(k==0)))
   if rib:
    r=max(.55,rib*(1-t0*.7));f=lambda x,y,b,o:(x-sin(b)*o,y+cos(b)*o)
    c=[q*1.0*shade+w for q,w in zip(col,(34,30,14))]
    s.poly([f(x0,y0,b0,-r),f(x0,y0,b0,r),f(x1,y1,b1,r),f(x1,y1,b1,-r)],c,0,0,.25)
 def stalk(s,x,y0,y1,w0,w1,col,segs=60):
  for i in range(segs):
   for k in range(6):
    a,b=y0+(y1-y0)*i/segs,y0+(y1-y0)*(i+1)/segs;wa,wb=w0+(w1-w0)*i/segs,w0+(w1-w0)*(i+1)/segs
    u,v=k/3-1,(k+1)/3-1;n=(u+v)/2;g=1.06-.30*n*n-.10*n
    s.poly([(x+wa*u,a),(x+wa*v,a),(x+wb*v,b),(x+wb*u,b)],[c*g for c in col],n*.9,0,0)
def tone(base,spread=.13,warm=.10):
 k=1+rnd.uniform(-spread,spread);w=rnd.uniform(-warm,warm)
 return [base[0]*k*(1+w),base[1]*k*(1+w*.25),base[2]*k*(1-w)]
# One feathered leaf, pointing up, its stalk on x.
def frond(s,x,y0,y1,reach,n,base,ragged,stalk,sag,thin=1):
 L=y1-y0;list_=[]
 for side in (-1,1):
  drift=0
  for i in range(n):
   t=(i+.5+rnd.uniform(-.3,.3))/n
   if rnd.random()<ragged*.35:continue
   drift=drift*.8+rnd.uniform(-.035,.035)
   # Leaflets stand out near the stalk and lie forward at the tip.
   a=math.radians(78-56*t**1.15)+drift+rnd.uniform(-.05,.05)*(1+3*ragged)
   l=reach*(.50+.50*min(1,t/.22))*(1-.62*max(0,(t-.45)/.55)**1.5)*rnd.uniform(.9,1.06)
   if rnd.random()<ragged*.4:l*=rnd.uniform(.35,.8)
   list_.append((t,side,a,l))
 rnd.shuffle(list_);list_.sort(key=lambda q:-q[0]+rnd.uniform(-.012,.012))
 for t,side,a,l in list_:
  yy=y0+L*(.115+.875*t);ang=pi/2-side*a;w=(6.1 if n>70 else 5.2)*(1-.35*t)*rnd.uniform(.86,1.12)
  bend=-side*sag*rnd.uniform(.2,1.5)*(1 if rnd.random()<.8 else -.6)
  col=tone(base);s1=rnd.uniform(.86,1.08)
  # A soft contact shadow on the neighbours below, colour only.
  for o in (3.4,):s.poly([(x,yy-o-2),(x+side*l*.55*sin(a),yy-o-6+l*.55*cos(a)),(x+side*l*.55*sin(a),yy-o+4+l*.55*cos(a)),(x,yy-o+5)],[c*.62 for c in base],0,0,0,0)
  s.blade(x,yy,ang,l,w,col,bend,rnd.uniform(-.28,.28),.40,rnd.uniform(.03,.16) if rnd.random()<.45+ragged else 0,shade=s1,rib=1.0,thin=thin)
  if ragged and rnd.random()<ragged*.5:s.blade(x+cos(ang)*l*.5,yy+sin(ang)*l*.5,ang+rnd.uniform(-.2,.2),l*.42,w*.5,tone(base),bend*2,0,.2)
 s.stalk(x,y0,y0+L*.97,9.5 if reach>300 else 6,1.6,stalk)
def fan(s,x,y,R,base,n=52,dead=False):
 order=list(range(n));order.sort(key=lambda i:abs(i-n/2),reverse=True)
 for i in order:
  f=(i+.5)/n*2-1;a=pi/2-f*2.42+rnd.uniform(-.012,.012);r=R*(1-.15*abs(f)**2)*rnd.uniform(.93,1.03)
  c=tone(base,.09,.07);mid=r*.60
  # The pleats are joined for the inner part, then split into narrow drooping tips.
  w0=mid*sin(2.42/n)*1.06
  for k in range(12):
   t0,t1=k/12,(k+1)/12
   for side in (-1,1):
    g=(1.13 if side>0 else .82)*(.70+.30*t0**.6);p=lambda t,o:(x+cos(a)*mid*t-sin(a)*o*w0*t,y+sin(a)*mid*t+cos(a)*o*w0*t)
    s.poly([p(t0,0),p(t0,side),p(t1,side),p(t1,0)],[q*g for q in c],-sin(a)*side*.5,cos(a)*side*.5,.8)
  s.blade(x+cos(a)*mid*.985,y+sin(a)*mid*.985,a,r-mid,w0,c,rnd.uniform(-.5,.5)-f*.25,rnd.uniform(-.2,.2),.45,rnd.uniform(.05,.3) if rnd.random()<.7 else 0,wide=.05,stem=1,shade=1.04)
  # Pale threads hang between the tips.
  if rnd.random()<.6:s.blade(x+cos(a)*mid,y+sin(a)*mid,a+rnd.uniform(-.2,.2),R*rnd.uniform(.1,.3),1.0,(176,164,122),rnd.uniform(-2,2),segs=8,rib=0)
 s.stalk(x,max(2,y-R*.5),y+12,9,7,(116,128,62) if not dead else (128,104,66))
def banana(s,x,y0,y1,half,base,tears):
 L=y1-y0
 for side in (-1,1):
  cuts=sorted([rnd.random() for _ in range(tears)]);gone=[(c,rnd.uniform(.35,1)) for c in cuts];n=230;shift=0
  for i in range(n):
   t=i/n;t1=(i+1.25)/n;w=half*(sin(pi*min(1,.035+t*.975)))**.50*(1+.025*sin(t*37+side)+.018*sin(t*81))
   tear=next((d for c,d in gone if abs(c-t)<.0032),0)
   if any(c<t<=c+1/n for c,_ in gone):shift=rnd.uniform(-5,5)
   u1=1-tear if tear else 1;lift=.16*w
   v=.5+.5*sin(i*1.9)*sin(i*.7)
   for k in range(8):
    a,b=k/8*u1,(k+1)/8*u1;p=lambda t,u:(x+side*w*u,y0+L*.08+L*.92*t+lift*u**1.5+shift*u*u)
    g=(.90+.16*v+.10*(a>.8))*(.80+.20*min(1,a*4))*(1.05 if side>0 else .95)
    c=[q*g for q in base]
    if a>.85 and rnd.random()<.18:c=[c[0]*.6+66,c[1]*.6+46,c[2]*.6+22]
    s.poly([p(t,a),p(t,b),p(t1,b),p(t1,a)],c,side*(.10+.35*a),.30*sin(i*1.9)+.1,.95)
 s.stalk(x,y0,y0+L*.985,8.5,1.8,(150,166,88))
def spray(s,x,y0,y1,half):
 # A flower stalk: a pale stem with many beaded strings.
 for i in range(46):
  t=(i+.5)/46;side=1 if i%2 else -1;a=pi/2-side*rnd.uniform(.35,.8);l=(y1-y0)*.42*(1-.5*t)*rnd.uniform(.7,1);yy=y0+(y1-y0)*(.22+.62*t);xx=x;b=a
  l=min(l,half*1.5)
  for j in range(26):
   nx,ny=xx+cos(b)*l/26,yy+sin(b)*l/26;b+=side*.035
   c=tone((190,170,92),.12);s.poly([(xx-1.6,yy),(xx+1.6,yy),(nx+1.4,ny),(nx-1.4,ny)],c,0,0,.4)
   if j%2:
    r=rnd.uniform(2.2,4.2);s.poly([(nx+r*cos(q*1.05),ny+r*sin(q*1.05)) for q in range(6)],tone((206,190,112),.15),rnd.uniform(-.4,.4),.2,.3)
   xx,yy=nx,ny
 s.stalk(x,y0,y0+(y1-y0)*.86,7,2,(168,158,88))
def fill(rgb,a):
 # Spread the colour of the leaf past its edge, so smaller sizes never pick up a fringe.
 lv=[(rgb*a[...,None],a)]
 while min(lv[-1][1].shape)>1:
  c,m=lv[-1];h,w=m.shape;lv.append((c.reshape(h//2,2,w//2,2,3).mean((1,3)),m.reshape(h//2,2,w//2,2).mean((1,3))))
 out=lv[-1][0]/max(1e-6,lv[-1][1].max())
 for c,m in lv[-2::-1]:
  up=out.repeat(2,0).repeat(2,1);k=np.clip(m*1.0,0,1)[...,None];out=np.where(k>1e-4,c/np.maximum(m[...,None],1e-4)*np.minimum(1,k*8)+up*(1-np.minimum(1,k*8)),up)
 return out
def shrink(im,k):
 a=np.asarray(im,dtype=np.float32);h,w=a.shape[:2];return a.reshape(h//k,k,w//k,k,-1).mean((1,3))
def webp(a,name,q,extra=()):
 f=tempfile.mktemp('.png');Image.fromarray(np.clip(a+.5,0,255).astype(np.uint8)).save(f)
 o=os.path.join(OUT,name+'.webp');subprocess.run(['cwebp','-quiet','-m','6','-sharp_yuv','-q',str(q),*extra,f,'-o',o],check=True);os.remove(f)
 if len(sys.argv)>2:Image.open(o).save(os.path.join(sys.argv[2],name+'.png'))
 print(name,os.path.getsize(o))
def save(s,i):
 m=np.asarray(s.im[2],dtype=np.float32)[...,None]/255
 cover=shrink(s.im[2],Q)[...,0]
 half=[]
 for im in s.im[:2]:
  a=np.asarray(im,dtype=np.float32)*m;h,w=a.shape[:2];k=Q*2
  a=a.reshape(h//k,k,w//k,k,3).mean((1,3));c=m.reshape(h//k,k,w//k,k).mean((1,3));half.append(fill(a/np.maximum(c[...,None],1e-6),c))
 webp(half[0],f'{i}c',74);webp(cover,f'{i}a',62);webp(half[1],f'{i}d',66)
def main():
 os.makedirs(OUT,exist_ok=True)
 s=Sheet();frond(s,512,4,2030,455,98,(94,116,50),.05,(150,156,78),.32);save(s,0)
 s=Sheet();frond(s,256,4,2030,238,74,(134,112,80),.45,(146,126,92),.55,.35)
 banana(s,768,1032,2036,232,(86,116,50),13);banana(s,768,8,1012,232,(92,116,54),30);save(s,1)
 s=Sheet();fan(s,512,1024+440,555,(98,118,62));fan(s,256,470,250,(150,122,80),34,True)
 spray(s,640,8,1010,118)
 # A solid patch for husks, stems and the pseudo-stem: fine fibres along its length.
 r=np.random.RandomState(4);col=[r.uniform(.84,1.1) for _ in range(64)]
 for i in range(64):s.poly([(768+i*4,0),(772+i*4,0),(772+i*4,1020),(768+i*4,1020)],[176*col[i],176*col[i],170*col[i]],(col[i]-.97)*2,0,.1)
 save(s,2)
 src=sys.argv[1];load=lambda n:np.asarray(Image.open(os.path.join(src,n)).convert('RGB').resize((W//2 if n!='diff.jpg' else W*3//4,H//2 if n!='diff.jpg' else H*3//4),Image.LANCZOS),dtype=np.float32)
 webp(load('diff.jpg'),'3c',62);n,arm=load('nor.jpg'),load('arm.jpg');n[...,2]=arm[...,0]*(1-0)+0;webp(n,'3d',62)
main()
