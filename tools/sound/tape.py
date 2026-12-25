# Cuts real recordings of an engine pulling through its gears into tapes the game can rev: sounds/<id>.flac and the
# place of every engine turn in it (sounds/tapes.json). The player is in src/engine.js.
# Usage: python3 -I tools/sound/tape.py <folder of recordings> [car ...]
# Each pull: file, the engine order of one bright line, and that line as seconds:Hz, read off with look.py.
import sys,site;sys.path.append(site.getusersitepackages());sys.path.insert(0,__file__.rsplit('/',1)[0])
import numpy as np,json,os,subprocess
from cycles import load,lock
SR=32000
pulls={
 'm4':[('m4.opus',3,'6.75:150,9.35:352'),('m4.opus',3,'10.1:255,13.9:368')],
 'csl':[('m3g80.opus',3,'70.8:52,71.4:82,72:120,73:215,73.6:285'),('m3g80.opus',3,'74.4:210,76.2:305'),('m3g80.opus',3,'76.9:222,79.3:297')],
 'mclaren':[('mc2.opus',4,'37.65:153,39.2:380'),('mc2.opus',4,'39.7:265,41.1:380')],
 'rs7':[('rs7.opus',2.5,'51.1:205,53.5:283'),('rs7.opus',2.5,'54.1:222,56.8:285')],
 # Its idle shows a four-cylinder (the 2.0 turbo Defender): the bright line is order 2.
 'defender':[('def2.opus',2,'73.9:100,74.8:148'),('def2.opus',2,'75.7:128,77.9:190'),('def2.opus',2,'78.8:143,82:180')],
 'sp3':[('sp3.opus',6,'103.3:420,108.5:800'),('sp3.opus',6,'153.7:540,157.6:960')],
 'g63':[('g63b.opus',1.5,'28.05:62,29:101,30:146,30.2:149'),('g63b.opus',1.5,'30.65:110,32.3:150')],
 'gls':[('c63.opus',1.5,'114.1:62,116:85,118:110,120:131,122:153,124.7:173')],
 # Mercedes-AMG's twin-turbo V12, here in a Pagani Huayra.
 's65':[('huayra.opus',3,'14:60,15:77,16:117,17:168,18.25:246')],
 'gt3rs':[('gt3rs2.opus',3,'88.4:230,91.3:338'),('gt3rs2.opus',3,'45:262,46.7:343'),('gt3rs2.opus',3,'96.9:275,98:310,99.75:422')],
 # A Hilux on the drive, revved gently: up to 1900 only. The same 2.8 diesel is in the Fortuner.
 'hilux':[('fs379914.mp3',2,'26.6:31,27.15:62,28.0:28,28.65:62,29.7:26')],
}
# The Jeep's engine is a two-litre turbo four too, and there is no clean recording of one.
pulls['wrangler']=pulls['defender'];pulls['fortuner']=pulls['hilux']
# The engine left to idle, where a recording has that.
idles={'m4':('m4.opus',3,'2.7:59,4.85:59'),'csl':('m4.opus',3,'2.7:59,4.85:59'),'mclaren':('mc2.opus',4,'10.4:48,14.5:48'),'defender':('def2.opus',4,'50.6:47.4,52.1:47.4'),'g63':('g63b.opus',8,'142.6:116,144:115,146.2:115'),'s65':('huayra.opus',6,'10.2:91,11:97,12:96,12.7:92'),'gls':('s63fi.opus',8,'5.5:94,9:94'),'hilux':('fs379914.mp3',2,'29.9:26,31.7:26')}
idles['wrangler']=idles['defender'];idles['fortuner']=idles['hilux']
def high(x,hz):   # nothing below the engine: wind and handling noise
    n=len(x);X=np.fft.rfft(x);f=np.fft.rfftfreq(n,1/SR);X*=1/(1+(hz/np.maximum(f,1e-3))**6);return np.fft.irfft(X,n)
def turns(x,i0,ph,order):
    c=(ph-ph[0])/(2*order);k=np.arange(0,int(c[-1])+1);return i0+np.interp(k,c,np.arange(len(c)))
def wave(x,m,sel,per=720):   # one average engine turn
    g=np.arange(per)/per;return np.mean([np.interp(m[i]+(m[i+1]-m[i])*g,np.arange(len(x)),x)/(np.std(x[int(m[i]):int(m[i+1])])+1e-6) for i in sel],0)
def make(folder,car):
    takes=[]
    for f,order,pts in ([idles[car]] if car in idles else [])+pulls[car]:
        # An engine idling hardly changes its speed, and its lines lie close together: look longer.
        calm=car in idles and not takes;x=high(load(os.path.join(folder,f),SR),20 if calm else 38);i0,ph=lock(x,[tuple(map(float,p.split(':'))) for p in pts.split(',')],**({'width':.05,'wides':(.24,.16)} if calm else {}));m=turns(x,i0,ph,order);r=120*SR/np.diff(m)
        r=np.convolve(np.pad(r,6,'edge'),np.ones(13)/13,'valid');takes.append([x,m,r])
    # Turn the later pulls round until the same cylinders fire at the same moment as in the longest one.
    own=takes[car in idles:];lead=max(own,key=lambda t:len(t[1]))
    for t in own:
        if t is lead:continue
        a,b=max(t[2].min(),lead[2].min()),min(t[2].max(),lead[2].max())
        if b<a*1.03:continue
        A=[np.flatnonzero((q[2][:-1]>a)&(q[2][:-1]<b))[:-1] for q in (lead,t)];u,v=(wave(q[0],q[1],s) for q,s in zip((lead,t),A))
        c=np.fft.irfft(np.fft.rfft(u)*np.conj(np.fft.rfft(v)),720);shift=int(c.argmax());print('   turned by %.2f, alike %.2f'%(shift/720,c.max()/np.sqrt((u*u).sum()*(v*v).sum())))
        m=t[1];k=(1-shift/720)%1;t[1]=m[:-1]+np.diff(m)*k;t[2]=t[2][:len(t[1])-1]
    out,marks,revs,ends,at=[],[],[],[],0
    for x,m,r in takes:
        a,b=int(m[0])-64,int(m[-1])+64;y=x[a:b].copy();n=len(y)
        # Even out the loudness slowly; the game sets its own.
        e=np.sqrt(np.convolve(y*y,np.ones(SR//4)/(SR//4),'same')+1e-9);y=y/np.maximum(e,e.max()*.1)*.16
        marks+=list(m[:len(r)+1]-a+at);revs+=list(r)+[0];ends.append(len(marks));out.append(y);at+=n
    y=np.concatenate(out);y=np.tanh(y*1.1)/1.1;print(car,'%.1f s'%(len(y)/SR),'peak %.2f'%abs(y).max(),[(round(min(t[2])),round(max(t[2]))) for t in takes])
    p='sounds/'+car+'.flac';subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-sample_fmt','s16','-compression_level','12',p],input=y.astype(np.float32).tobytes(),check=True)
    d=np.diff(np.concatenate([[0],marks]));return {'marks':[round(float(v),1) for v in d],'ends':ends,'idle':ends[0] if car in idles else 0}
if __name__=='__main__':
    J='sounds/tapes.json';T=json.load(open(J)) if os.path.exists(J) else {}
    for car in sys.argv[2:] or pulls:T[car]=make(sys.argv[1],car)
    json.dump(T,open(J,'w'),separators=(',',':'));print(os.path.getsize(J))
