# Makes the ground and rock layers of the game from photo scans.
#   python3 tools/ground/pack.py <folder with one folder per scan> [layer ...]
# A scan is diff.jpg, nor.jpg (OpenGL, +Y up) and arm.jpg (occlusion, roughness, metal), any square size.
# Each layer becomes two pictures in textures/ground: <layer>.webp, its colour, and <layer>-data.webp, five grey
# squares below each other: slope to the right, slope upwards, height, occlusion, roughness.
# To replace a layer, name another scan in the table below (or swap the two pictures) and build again.
# Colours are stored relative to their mean, so any scan can take the tone of the place where it lies.
import sys,os,site
sys.path.append(site.getusersitepackages())
import numpy as np
from PIL import Image
N=int(os.environ.get('SIZE',1024)) # tools/fine/pack.py asks for more
here=os.path.dirname(os.path.abspath(__file__));out=os.path.join(here,'../../textures/ground')
# layer: [scan, evenness of large patches 0..1, share of the own hue 0..1, contrast, quality of colour, of data]
layers={
 'wall':['marble_cliff_04',.45,.7,1,78,56],
 'block':['marble_cliff_03',.45,.7,1,78,56],
 'beds':['cliff_side',.2,.5,1,78,56],
 'face':['rock_face_03',.5,.8,1.15,76,52],
 'moss':['mossy_rock',.4,.9,1,70,48],
 'crag':['aerial_rocks_02',.3,.8,1,72,46],
 'scree':['rocky_trail',.4,.9,1.1,72,44],
 'litter':['forest_leaves_02',.55,.6,1,70,40],
 'turf':['sparse_grass',.5,.35,1,64,38],
 'sand':['gravelly_sand',.6,.8,1,70,42],
 'dune':['aerial_beach_01',.8,.4,1,60,44],
 'snow':['snow_02',1,.2,.25,60,34],
}
def load(path):
 return np.asarray(Image.open(path).convert('RGB'),dtype=np.float32)/255
def shrink(a):
 k=a.shape[0]//N;return a.reshape(N,k,N,k,-1).mean((1,3)) if k>1 else a
linear=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
gamma=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
fy=np.fft.fftfreq(N)[:,None];fx=np.fft.rfftfreq(N)[None]
def blur(a,sigma):return np.fft.irfft2(np.fft.rfft2(a)*np.exp(-2*(np.pi*sigma)**2*(fx*fx+fy*fy)),(N,N))
def smooth(x,a,b):x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
# The height whose slopes match the normals best, which also closes over the edges of the tile.
def raise_(p,q):
 P,Q=np.fft.rfft2(p),np.fft.rfft2(q);u,v=2j*np.pi*fx,2j*np.pi*fy;d=(np.abs(u)**2+np.abs(v)**2);d[0,0]=1
 H=(np.conj(u)*P+np.conj(v)*Q)/d;H[0,0]=0;return np.fft.irfft2(H,(N,N))
# Colour, and the five measurements, of one layer.
def layer(name,src):
 scan,even,hue,contrast,qc,qd=layers[name];d=os.path.join(src,scan)
 c=shrink(linear(load(d+'/diff.jpg')));n=load(d+'/nor.jpg')*2-1;arm=shrink(load(d+'/arm.jpg'))
 nz=np.maximum(n[...,2],.16);p=shrink((-n[...,0]/nz)[...,None])[...,0];q=shrink((n[...,1]/nz)[...,None])[...,0]
 p-=p.mean();q-=q.mean();h=raise_(p,q)
 lum=c@np.array([.2126,.7152,.0722],np.float32);mask=None
 if name=='crag':
  # Rock against moss, told apart by how saturated the colour is.
  hi=c.max(2);sat=(hi-c.min(2))/np.maximum(hi,.01);mask=blur(smooth(-blur(sat,1.2*N/1024),-.80,-.60),.8*N/1024)
 w=(mask if mask is not None else np.ones_like(lum));w=w/w.sum()
 # Even out broad stains, which would give the repeat away, then centre on the mean.
 broad=blur(lum,N/14);lum2=lum*(w*lum).sum()/np.maximum(.02,broad)
 level=lum**(1-even)*lum2**even;mean=(c*w[...,None]).sum((0,1));tone=c/np.maximum(1e-4,lum[...,None])
 own=(mean/(w*lum).sum());tone=tone/own;tone=1+(tone-1)*hue
 level=level/(w*level).sum();level=np.maximum(level,1e-4)**contrast;level/=(w*level).sum()
 col=np.clip(tone*level[...,None]*.22,0,1)
 lo,hi_=np.percentile(h,[.7,99.3]);size=(hi_-lo)/N;H=np.clip((h-lo)/(hi_-lo),0,1)
 s=1/np.sqrt(1+p*p+q*q);parts=[-p*s*.5+.5,q*s*.5+.5,H if mask is None else mask,arm[...,0],arm[...,1]]
 return gamma(col),[np.clip(v,0,1) for v in parts],size,np.sqrt((p*p+q*q).mean())
def make(name,src):
 scan,*_,qc,qd=layers[name];col,parts,size,steep=layer(name,src)
 os.makedirs(out,exist_ok=True)
 a=os.path.join(out,name+'.webp');b=os.path.join(out,name+'-data.webp')
 Image.fromarray((col*255+.5).astype(np.uint8)).save(a,'WEBP',quality=qc,method=6)
 Image.fromarray((np.concatenate(parts)*255+.5).astype(np.uint8)).save(b,'WEBP',quality=qd,method=6)
 print(f"{name:7} {scan:18} colour {os.path.getsize(a)//1024:4} KB  data {os.path.getsize(b)//1024:4} KB  relief {size:.4f} of the width  steepness {steep:.2f}")
 return os.path.getsize(a)+os.path.getsize(b)
if __name__=='__main__':
 total=sum(make(n,sys.argv[1]) for n in (sys.argv[2:] or layers));print('total',total//1024,'KB')
