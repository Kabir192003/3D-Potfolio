# Draws a stretch of a recording up to a given frequency, with a scale.
import sys,site;sys.path.append(site.getusersitepackages())
import numpy as np,subprocess
from PIL import Image,ImageDraw
sys.path.insert(0,__file__.rsplit('/',1)[0])
from cycles import load
def pic(f,a,b,top=1200,w=900,h=420,n=8192,sr=16000):
    x=load(f,sr)[int(a*sr):int(b*sr)];hop=max(1,(len(x)-n)//w);W=np.hanning(n)
    S=np.array([np.abs(np.fft.rfft(x[i*hop:i*hop+n]*W)) for i in range(min(w,(len(x)-n)//hop))]).T[:int(top*n/sr)]
    L=20*np.log10(S+1e-4);L-=np.percentile(L,99.7);L=np.clip((L+48)/48,0,1)[::-1]
    im=Image.fromarray((L*255).astype(np.uint8)).resize((w,h));im=im.convert('RGB');d=ImageDraw.Draw(im)
    for hz in range(100,top,100):
        y=h-hz/top*h;d.line([(0,y),(8 if hz%200 else 22,y)],fill=(255,190,0));
        if hz%200==0:d.text((24,y-6),str(hz),fill=(255,190,0))
    dur=len(x)/sr
    for s in range(int(a)+1,int(b)+1):d.line([((s-a)/dur*w,h),((s-a)/dur*w,h-8)],fill=(0,255,255));d.text(((s-a)/dur*w+2,h-20),str(s),fill=(0,255,255))
    d.text((60,4),f.split('/')[-1],fill=(0,255,0));return im
if __name__=='__main__':
    out=sys.argv[1];J=[j.split(',') for j in sys.argv[2:]];ims=[pic(j[0],float(j[1]),float(j[2]),int(j[3]) if len(j)>3 else 1200) for j in J]
    C=2;R=(len(ims)+1)//2;s=Image.new('RGB',(900*C+6,(426)*R))
    for i,m in enumerate(ims):s.paste(m,((i%2)*906,(i//2)*426))
    s.save(out,quality=88)
