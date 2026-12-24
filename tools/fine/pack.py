"""Makes the 4K surfaces of the Mac app, in the format its graphics chip reads directly (ASTC, 4 x 4).

  python3 tools/fine/pack.py <folder with the 4K scans> [layers at the same time] [ground,road,city]

Runs on a Mac only: the encoder is part of macOS. The recipes for the surfaces are those of tools/ground,
tools/roads and tools/city, so both versions of the game look alike. Writes app/surfaces/NAME.astc: every
size from the largest to one pixel, and within a size all layers of the stack, one after the other.
The website keeps its small pictures. The folder is too large for Git: run this once before app/build.mjs.
"""
import ctypes,json,os,sys
from concurrent.futures import ProcessPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__));OUT=os.path.join(HERE,'..','..','app','surfaces')
# name: size, whether the colour is stored as sRGB
STACKS={'groundColour':(4096,1),'groundData':(4096,0),'roadColour':(4096,1),'roadData':(4096,0),'cityColour':(2048,0),'cityData':(2048,0)}
def recipes(kind,size):
 """The packer of one kind of surface, set to a size, and its layers in order."""
 import importlib.util
 os.environ['SIZE']=str(size);path={'ground':'ground/pack.py','road':'roads/pack.py','city':'city/skins.py'}[kind]
 spec=importlib.util.spec_from_file_location('recipe_'+kind,os.path.join(HERE,'..',path));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 return m,list(m.layers if kind=='ground' else m.LAYERS)
def offsets(size,count):
 """Where each size of picture starts in the file, and how long one layer of it is."""
 out=[];at=0
 while True:
  n=max(1,(size+3)//4)**2*16;out.append((size,at,n));at+=n*count
  if size==1:return out,at
  size//=2
class Size(ctypes.Structure):_fields_=[('x',ctypes.c_uint32),('y',ctypes.c_uint32),('z',ctypes.c_uint32)]
class Texels(ctypes.Structure):_fields_=[('texels',ctypes.c_void_p),('size',Size),('row',ctypes.c_size_t),('slice',ctypes.c_size_t)]
class Blocks(ctypes.Structure):_fields_=[('blocks',ctypes.c_void_p),('row',ctypes.c_size_t),('slice',ctypes.c_size_t)]
def library():
 ate=ctypes.CDLL('/usr/lib/libate.dylib');ate.at_encoder_create.restype=ctypes.c_void_p
 ate.at_encoder_create.argtypes=[ctypes.c_ulong,ctypes.c_uint32,ctypes.c_ulong,ctypes.c_uint32,ctypes.c_void_p]
 ate.at_encoder_compress_texels.restype=ctypes.c_float;ate.at_encoder_compress_texels.argtypes=[ctypes.c_void_p,ctypes.c_void_p,ctypes.c_void_p,ctypes.c_float,ctypes.c_uint64]
 ate.at_encoder_decompress_texels.restype=ctypes.c_long;ate.at_encoder_decompress_texels.argtypes=[ctypes.c_void_p,ctypes.c_void_p,ctypes.c_void_p,ctypes.c_uint64]
 return ate,ate.at_encoder_create(5,0,1,0,None) # 8 bit RGBA in, ASTC 4 x 4 out, alpha is data of its own
def encode(pixels,check=False):
 import numpy as np
 ate,enc=library();n=pixels.shape[0];k=max(1,(n+3)//4);pixels=np.ascontiguousarray(pixels)
 raw=np.zeros(k*k*16+16,np.uint8);shift=-raw.ctypes.data%16;out=raw[shift:shift+k*k*16]
 t=Texels(pixels.ctypes.data,Size(n,n,1),n*4,n*n*4);b=Blocks(out.ctypes.data,k*16,k*k*16);EQUAL,NO_ERROR=1<<6,1<<3
 if ate.at_encoder_compress_texels(enc,ctypes.byref(t),ctypes.byref(b),0,EQUAL|NO_ERROR)<0:raise RuntimeError('encoder failed')
 loss=None
 if check:
  back=np.zeros_like(pixels);t.texels=back.ctypes.data
  if ate.at_encoder_decompress_texels(enc,ctypes.byref(b),ctypes.byref(t),0):raise RuntimeError('decoder failed')
  loss=[round(float(10*np.log10(65025/max(1e-6,((back[...,c].astype(np.float32)-pixels[...,c])**2).mean()))),1) for c in range(4)]
 return out,loss
def write(stack,index,count,rgba):
 """All sizes of one layer. rgba: 0 to 1, as stored. Light is averaged as light."""
 import numpy as np
 size,srgb=STACKS[stack];levels,_=offsets(size,count);a=rgba.astype(np.float32)
 if srgb:a[...,:3]=np.where(a[...,:3]<=.04045,a[...,:3]/12.92,((a[...,:3]+.055)/1.055)**2.4)
 with open(os.path.join(OUT,stack+'.astc'),'r+b') as f:
  for n,at,length in levels:
   if n<size:a=a.reshape(n,2,n,2,4).mean((1,3))
   v=a.copy()
   if srgb:v[...,:3]=np.where(v[...,:3]<=.0031308,v[...,:3]*12.92,1.055*np.maximum(v[...,:3],1e-9)**(1/2.4)-.055)
   blocks,loss=encode((np.clip(v,0,1)*255+.5).astype(np.uint8),n==size)
   if loss:first=loss
   f.seek(at+index*length);f.write(blocks.tobytes())
 return first
def layer(job):
 import numpy as np
 kind,index,src=job;size=STACKS[kind+'Colour'][0];m,names=recipes(kind,size);line=names[index];n=len(names);one=np.ones((size,size),np.float32)
 if kind=='ground':
  c,p,*_=m.layer(line,src);colour=np.dstack([c,p[2]]);data=np.dstack([p[0],p[1],p[3],p[4]])
 elif kind=='road':
  c,x,y,rough=m.surface(line,src);colour=np.dstack([c,one]);data=np.dstack([x,y,rough,one])
 else: # the walls are measured from the ground up
  c,x,y,rough,h=m.surface(line,src);colour=np.dstack([c,h])[::-1];data=np.dstack([x*.5+.5,y*.5+.5,rough,one])[::-1]
 name=line if isinstance(line,str) else line[0]
 return f'{kind:7}{name:20} colour {write(kind+"Colour",index,n,colour)}  data {write(kind+"Data",index,n,data)} dB'
if __name__=='__main__':
 src=sys.argv[1];crew=int(sys.argv[2]) if len(sys.argv)>2 else 3;os.makedirs(OUT,exist_ok=True);jobs=[];kinds=sys.argv[3].split(',') if len(sys.argv)>3 else ['ground','road','city'];info=json.load(open(os.path.join(OUT,'list.json'))) if len(kinds)<3 else {}
 for kind in kinds:
  count=len(recipes(kind,8)[1]);jobs+=[(kind,i,src) for i in range(count)]
  for part in ('Colour','Data'):
   size,srgb=STACKS[kind+part];_,total=offsets(size,count);info[kind+part]={'size':size,'layers':count,'srgb':srgb,'bytes':total}
   with open(os.path.join(OUT,kind+part+'.astc'),'wb') as f:f.truncate(total)
 with ProcessPoolExecutor(crew) as pool:
  for line in pool.map(layer,jobs):print(line,flush=True)
 json.dump(info,open(os.path.join(OUT,'list.json'),'w'),separators=(',',':'));print('total',sum(v['bytes'] for v in info.values())//2**20,'MB')
