"""Packs the wall, roof and pavement surfaces of the city and the villages.

  python3 tools/city/skins.py <folder with the scans>

Every surface becomes two square images in textures/city: NAME.webp holds the colour, NAME-d.webp the
measurements as four grey quarters (normal x | normal y / roughness | height), so that no colour
compression touches them. src/skins.js puts them together on the graphics card. To swap a surface,
change its line in LAYERS and run this again: the order here is the order of the layers.
"""
import json,subprocess,sys,os,tempfile
import numpy as np
from PIL import Image
SIZE=int(os.environ.get('SIZE',1024)) # tools/fine/pack.py asks for more
HERE=os.path.dirname(os.path.abspath(__file__));OUT=os.path.join(HERE,'..','..','textures','city')
# name, scan (None: made here), metres covered, share of large blotches to take out, colour quality,
# quality of the measurements and their size
LAYERS=[
 ('concrete','concrete_wall_008',2.71,.5,76,60,1024),
 ('board','concrete_layers_02',2,.4,72,50,1024),
 ('render','painted_plaster_wall',2,.6,64,46,512),
 ('plaster','white_plaster_02',1,.55,70,50,512),
 ('brick','red_brick',1.4,.25,72,50,1024),
 ('slate','grey_roof_tiles_02',1.5,.3,70,50,1024),
 ('clay','clay_roof_tiles_02',2.5,.25,68,50,1024),
 ('pavers','concrete_pavement',1.8,.5,62,34,1024),
 ('flags','large_grey_tiles',3,.1,70,50,1024),
 ('ashlar','sandstone_blocks_05',3,.15,64,36,1024),
 ('planks','weathered_planks',2,.2,74,56,1024),
 ('shutter','painted_metal_shutter',2,.4,70,60,1024),
 ('ribs','container_side',1.94,.3,70,60,1024),
 ('wave','corrugated_iron',1.12,.8,60,60,512),
 ('granite','granite_tile',2.3,.4,72,54,1024),
 ('ceramic',None,1.8,0,74,60,1024),
 ('gravel','gravel_floor_02',2,.6,50,40,512),
]
def soft(a,sigma):
 """Blur that wraps round the edges. sigma in pixels."""
 f=np.fft.fftfreq(a.shape[0])[:,None]**2+np.fft.fftfreq(a.shape[1])[None]**2
 return np.fft.ifft2(np.fft.fft2(a)*np.exp(-2*np.pi**2*sigma**2*f)).real
def relief(nx,ny):
 """Height from the slopes. Image rows run down, the green of a normal map points up."""
 n=nx.shape[0];nz=np.sqrt(np.clip(1-nx*nx-ny*ny,.05,1));p,q=-nx/nz,ny/nz
 u=2*np.pi*np.fft.fftfreq(n)[None];v=2*np.pi*np.fft.fftfreq(n)[:,None];d=u*u+v*v;d[0,0]=1
 h=np.fft.ifft2((-1j*u*np.fft.fft2(p)-1j*v*np.fft.fft2(q))/d).real
 h-=soft(h,n/24)
 lo,hi=np.percentile(h,[1,99]);return np.clip((h-lo)/(hi-lo),0,1)
def noise(n,scale,seed,octaves=4):
 """Fractal noise that repeats after n pixels; scale: cells across the picture."""
 r=np.random.default_rng(seed);out=np.zeros((n,n));amp=1
 for _ in range(octaves):
  g=r.random((scale,scale));y,x=np.mgrid[0:n,0:n]*scale/n;i,j=y.astype(int),x.astype(int);f,e=y-i,x-j;f=f*f*(3-2*f);e=e*e*(3-2*e);I,J=(i+1)%scale,(j+1)%scale
  out+=amp*((g[i,j]*(1-e)+g[i,J]*e)*(1-f)+(g[I,j]*(1-e)+g[I,J]*e)*f);amp*=.5;scale=min(n,scale*2)
 return (out-out.min())/(out.max()-out.min())
def ceramic(n):
 """Glazed wall tiles of 225 x 60 mm in running bond with grey joints, as on half the flats in Japan."""
 r=np.random.default_rng(8);cols,rows=8,30;y,x=np.mgrid[0:n,0:n]+.5;v=y/n*rows;row=v.astype(int);u=x/n*cols+.5*(row%2);col=np.floor(u).astype(int)%cols
 mm=1800/n;du=(.5-np.abs(u%1-.5))*1800/cols;dv=(.5-np.abs(v%1-.5))*1800/rows
 wob=(noise(n,64,3)-.5)*1.1;d=np.minimum(du,dv)+wob;edge=np.clip((d-2.6)/2.2,0,1);edge=edge*edge*(3-2*edge)
 tone=r.normal(1,.05,(rows,cols))[row,col];hue=r.normal(0,.012,(rows,cols))[row,col];fire=noise(n,24,5)
 glaze=(tone*(.94+.12*fire))[...,None]*np.stack([.62+hue,.60+0*hue,.575-hue],-1);speck=(noise(n,512,9,1)>.93)*.05
 grout=(.40+.16*noise(n,96,11))[...,None]*np.array([1,.98,.94]);dirt=np.clip(1-d/9,0,1)*.10
 rgb=grout*(1-edge[...,None])+(glaze-speck[...,None]-dirt[...,None])*edge[...,None]
 tilt=r.normal(0,.35,(2,rows,cols));h=edge*2.4+(noise(n,40,13)-.5)*.35+edge*(tilt[0][row,col]*(u%1-.5)+tilt[1][row,col]*(v%1-.5))+(1-edge)*(noise(n,256,15)-.5)*.6
 h=soft(h,.7*n/1024);gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*mm);gy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*mm);l=np.sqrt(gx*gx+gy*gy+1)
 rough=.86*(1-edge)+(.24+.16*fire+.05*tone)*edge
 return np.clip(rgb,0,1),-gx/l,gy/l,rough,np.clip(h/2.8,0,1)
def scan(folder):
 pic=lambda f:np.asarray(Image.open(os.path.join(folder,f)).convert('RGB').resize((SIZE,SIZE),Image.LANCZOS),float)/255
 c,n,arm=pic('diff.jpg'),pic('nor.jpg')*2-1,pic('arm.jpg');nx,ny=n[...,0]-n[...,0].mean(),n[...,1]-n[...,1].mean()
 return c*(1-.55*(1-arm[...,:1]))**(1/2.2),nx,ny,arm[...,1],relief(nx,ny)
def webp(a,path,quality,grey=False):
 a=np.uint8(np.clip(a,0,1)*255+.5);t=tempfile.mktemp('.png');Image.fromarray(a,'L' if grey else 'RGB').save(t)
 subprocess.run(['cwebp','-quiet','-m','6','-sharp_yuv','-q',str(quality),t,'-o',path],check=True);os.remove(t);return os.path.getsize(path)
# Colour, lean, roughness and height of one line of the table.
def surface(line,src):
 name,scanned,metres,flat,*_=line;c,nx,ny,rough,h=ceramic(SIZE) if scanned is None else scan(os.path.join(src,scanned))
 l=c.mean(-1);wide=soft(l,SIZE/14);return np.clip(c*((l.mean()/wide)**flat)[...,None],0,1),nx,ny,rough,h
if __name__=='__main__':
 src=sys.argv[1];os.makedirs(OUT,exist_ok=True);info=[];total=0
 for line in LAYERS:
  name,scanned,metres,flat,qc,qd,size=line;c,nx,ny,rough,h=surface(line,src)
  if size<SIZE:
   k=SIZE//size;half=lambda v:v.reshape(size,k,size,k).mean((1,3));nx,ny,rough,h=map(half,(nx,ny,rough,h))
  data=np.block([[nx*.5+.5,ny*.5+.5],[rough,h]])
  a=webp(c,os.path.join(OUT,name+'.webp'),qc);b=webp(data,os.path.join(OUT,name+'-d.webp'),qd,True);total+=a+b
  lin=(np.asarray(Image.open(os.path.join(OUT,name+'.webp')).convert('RGB'),float)/255)**2
  info.append({'name':name,'size':metres,'mean':[round(float(v),4) for v in lin.mean((0,1))],'rough':round(float(rough.mean()),3)})
  print(f'{name:9} {a//1024:4} + {b//1024:4} KB  mean {info[-1]["mean"]} rough {info[-1]["rough"]} slope {np.hypot(nx,ny).mean():.3f}')
 json.dump(info,open(os.path.join(OUT,'skins.json'),'w'),separators=(',',':'));print('total',total//1024,'KB')
