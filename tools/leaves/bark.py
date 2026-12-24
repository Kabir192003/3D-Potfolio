# Packs three barks into one grey picture: rows brown, pine, birch; columns light and the two slopes.
#   python3 bark.py <folder with the scans> <repo folder>
import sys,site,os;sys.path.append(site.getusersitepackages())
from PIL import Image
import numpy as np
SCANS,REPO=sys.argv[1:3];S=512
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def scan(n):
 f=lambda k,m:np.asarray(Image.open(f'{SCANS}/{n}/{k}.jpg').convert(m).resize((S,S),Image.LANCZOS),np.float32)/255
 light=lin(f('diff','RGB'))@np.array([.2126,.7152,.0722]);return light,f('nor','RGB')[...,:2],f('arm','RGB')[...,0]
rows=[]
for n in ('bark_brown_02','pine_bark'):
 c,s,o=scan(n);c=c*(.35+.65*o);rows.append((c/c.mean()*.4,s));print(n,'contrast %.2f'%(c.std()/c.mean()))
# Birch: the cross-grained cherry bark bleached to white, with dark lenticels and black scars.
c,s,o=scan('sakura_bark');rng=np.random.default_rng(4);v,u=np.mgrid[0:S,0:S]/S;g=(c-c.mean())/c.std();white=np.clip(.62+.06*g,.3,.85);dark=np.zeros((S,S))
for _ in range(150):
 a,b,w,h=rng.random(),rng.random(),rng.uniform(.015,.075),rng.uniform(.0014,.0036);du=abs((u-a+.5)%1-.5)/w;dv=abs((v-b+.5)%1-.5)/h;dark=np.maximum(dark,np.clip(1.4-du**2-dv**2,0,1)*rng.uniform(.4,.9))
for _ in range(6):
 a,b,w,h=rng.random(),rng.random(),rng.uniform(.05,.14),rng.uniform(.018,.05);du=abs((u-a+.5)%1-.5)/w;dv=((v-b+.5)%1-.5)/h;edge=1-du-np.abs(dv+.5*du)+.22*np.sin(u*2*np.pi*23)*np.sin(v*2*np.pi*31);dark=np.maximum(dark,np.clip(edge*4,0,1))
rows.append((white*(1-dark)+.03*dark,.5+(s-.5)*.5))
sheet=np.concatenate([np.concatenate([c,s[...,0],s[...,1]],1) for c,s in rows],0)
p=REPO+'/textures/leaves/bark.webp';Image.fromarray((np.clip(sheet,0,1)*255+.5).astype(np.uint8)).save(p,quality=74,method=6);print(os.path.getsize(p)//1024,'KB')
