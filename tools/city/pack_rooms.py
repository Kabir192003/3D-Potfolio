"""Exposes the renders of rooms.py like a camera would and stores them as textures/city/rooms/NN.webp.

  python3 tools/city/pack_rooms.py <folder>
"""
import glob,os,subprocess,sys,tempfile
import numpy as np
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','textures','city','rooms')
# Shops with white light burn brighter than the others.
BRIGHT={'00':1.8,'05':1.7,'07':1.5,'08':1.7,'09':1.6,'10':1.3,'12':1.2}
os.makedirs(OUT,exist_ok=True);total=0
for f in sorted(glob.glob(os.path.join(sys.argv[1],'*.npy'))):
 a=np.load(f).astype(float);l=a@[.2126,.7152,.0722]
 # Middle grey for the room, a soft shoulder for the lamps.
 a*=.17*BRIGHT.get(os.path.basename(f)[:2],1)/np.exp(np.log(l+.004).mean());l=(a@[.2126,.7152,.0722])[...,None];k=np.where(l<.35,l,.35+.65*(1-np.exp(-(l-.35)/.65)))/np.maximum(l,1e-6);a=a*k;a=np.minimum(a,1)
 t=tempfile.mktemp('.png');Image.fromarray(np.uint8(np.sqrt(np.clip(a,0,1))*255+.5)).save(t);o=os.path.join(OUT,os.path.basename(f)[:2]+'.webp')
 subprocess.run(['cwebp','-quiet','-m','6','-sharp_yuv','-q','80',t,'-o',o],check=True);os.remove(t);total+=os.path.getsize(o);print(os.path.basename(f),os.path.getsize(o)//1024,'KB')
print('total',total//1024,'KB')
