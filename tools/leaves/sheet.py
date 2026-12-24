# Lays the twigs from twigs.py out on the two sheets the game loads.
#   python3 sheet.py <folder with the cells> <repo folder>
# sprays.webp: 4 x 4 cells of 512. needles.webp: one bough of spruce. meadow.webp: two fern fronds, then 4 x 4 flower heads.
# Colours are stored relative to the average of their cell, so the game can give each tree its own tone. They are
# bled far into the empty parts: distant, blurred leaves then keep their colour, without a pale or dark rim.
import sys,site,os;sys.path.append(site.getusersitepackages())
from PIL import Image
import numpy as np
CELLS,REPO=sys.argv[1:3];S=512
ORDER=['round_a','round_b','lime_a','lime_b','oak_a','oak_b','maple_a','maple_b','blossom_a','blossom_b','birch_a','acacia','jungle','cypress','rosette','willow']
lin=lambda a:np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
srgb=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-9,None)**(1/2.4)-.055)
def bleed(img,a):
 levels=[(img*a[...,None],a)]
 while levels[-1][0].shape[0]>1:
  c,w=levels[-1];h=c.shape[0]//2;levels.append((c.reshape(h,2,h,2,-1).mean((1,3)),w.reshape(h,2,h,2).mean((1,3))))
 out=levels[-1][0]/max(levels[-1][1].sum(),1e-6)
 for c,w in reversed(levels[:-1]):
  k=np.clip(w*1.6,0,1)[...,None];out=out.repeat(2,0).repeat(2,1)*(1-k)+c/np.maximum(w,1e-6)[...,None]*k
 return out
def cell(name):
 f=lambda k:np.asarray(Image.open(f'{CELLS}/{name}.{k}.png').convert('RGBA'),np.float32)/255
 c,o=[np.pad(q,((0,0),(0,q.shape[0]-q.shape[1]),(0,0))) for q in (f('colour'),f('open')[...,:1])];a=c[...,3].copy();a[:3]=a[:,:3]=a[:,-3:]=0
 # Leaves in the heart of a twig get less sky.
 rgb=lin(c[...,:3])*(.45+.55*o);mean=(rgb*a[...,None]).sum((0,1))/a.sum();print(name,'mean',mean.round(3),'cover %.2f'%a.mean())
 W=np.array([.2126,.7152,.0722]);light=(rgb@W)/(mean@W);hue=rgb/np.maximum(rgb@W,1e-5)[...,None]/(mean/(mean@W))
 # Only part of the hue: a brown stem must not turn purple on a green tree.
 rel=light[...,None]*np.clip(1+(hue-1)*.5,.72,1.30)
 return np.concatenate([srgb(np.clip(bleed(rel*.25,a),0,1)),a[...,None]],-1)
def save(img,name,q):
 p=f'{REPO}/textures/leaves/{name}.webp';Image.fromarray((np.clip(img,0,1)*255+.5).astype(np.uint8),'RGBA').save(p,quality=q,alpha_quality=80,method=6,exact=True);print(name,os.path.getsize(p)//1024,'KB')
sheet=np.zeros((S*4,S*4,4),np.float32)
for i,n in enumerate(ORDER):y,x=i//4*S,i%4*S;sheet[y:y+S,x:x+S]=cell(n)
save(sheet,'sprays',72);save(cell('bough_b'),'needles',80)
# Low plants. Ferns are cut out along their edges and fill their cell; flower heads keep their own colours.
meadow=np.zeros((512,1024,4),np.float32)
for i,n in enumerate(('fern_a','fern_b')):
 q=cell(n);solid=q[...,3]>.3;y,x=np.where(solid.any(1))[0],np.where(solid.any(0))[0];q=q[y[0]:y[-1]+1,x[0]:x[-1]+1]
 q=np.asarray(Image.fromarray((q*255+.5).astype(np.uint8),'RGBA').resize((248,508),Image.LANCZOS),np.float32)/255;print(n,'width / length %.2f'%((x[-1]-x[0])/(y[-1]-y[0])))
 meadow[2:510,i*256+4:i*256+252]=q;meadow[2:510,i*256:i*256+256,:3]=np.where(meadow[2:510,i*256:i*256+256,3:]>0,meadow[2:510,i*256:i*256+256,:3],.5)
h=np.asarray(Image.open(f'{CELLS}/heads.colour.png').convert('RGBA').resize((512,512),Image.LANCZOS),np.float32)/255
for i in range(16):
 y,x=i//4*128,i%4*128;c=h[y:y+128,x:x+128].copy();a=c[...,3];a[:2]=a[-2:]=0;a[:,:2]=a[:,-2:]=0
 meadow[y:y+128,512+x:640+x]=np.concatenate([srgb(np.clip(bleed(lin(c[...,:3]),a),0,1)),a[...,None]],-1)
save(meadow,'meadow',80)
