# Cuts real recordings of an engine pulling through its gears into tapes the game can rev: sounds/<id>.flac and the
# place of every engine turn in it (sounds/tapes.json). The player is in src/engine.js.
# Usage: python3 -I tools/sound/tape.py <folder of recordings> [car ...]
# One pull for each car where that will do: every pull was made at another place, and a change between them is heard.
# Each pull: file, the engine order of one bright line, and that line as seconds:Hz, read off with look.py.
import sys,site;sys.path.append(site.getusersitepackages());sys.path.insert(0,__file__.rsplit('/',1)[0])
import numpy as np,json,os,subprocess
from cycles import load,lock
SR=32000
pulls={
 'm4':[('m4.opus',3,'6.75:150,9.35:352')],
 'csl':[('m3g80.opus',3,'70.8:52,71.4:82,72:120,73:215,73.6:285')],
 'mclaren':[('mc2.opus',4,'35.75:92,36.5:120,37.6:150,37.8:156,39.2:380')],
 'rs7':[('rs7.opus',2.5,'51.1:205,53.5:283'),('rs7.opus',2.5,'54.1:222,56.8:285'),('rs7.opus',2.5,'49.9:208,50.4:245,50.9:268')],
 # Its idle shows a four-cylinder (the 2.0 turbo Defender): the bright line is order 2.
 'defender':[('def2.opus',2,'78.8:143,82:180'),('def2.opus',2,'75.7:128,77.9:190')],
 # The presenter talks until 153.
 'sp3':[('sp3.opus',6,'153.9:547,157.6:960')],
 'g63':[('g63b.opus',1.5,'27.0:42,27.4:62,28.05:57,28.4:66,29:92,30.2:149')],
 'gls':[('c63.opus',1.5,'114.1:62,116:85,118:110,120:131,122:153,124.7:173')],
 # A twin-turbo V12 of the same make, in another car.
 's65':[('huayra.opus',3,'14:60,15:77,16:117,17:168,18.25:246')],
 'gt3rs':[('gt3rs2.opus',3,'96.9:275,98:310,99.75:422')],
}
# The off-roader's engine is a two-litre turbo four too, and there is no clean recording of one.
pulls['wrangler']=pulls['defender']
# Revs the game needs from each car: idle and red line. As in src/cars.js.
span={'m4':(750,7200),'csl':(800,7200),'mclaren':(900,8450),'rs7':(650,6750),'defender':(700,6500),'wrangler':(750,5800),'sp3':(950,9500),'g63':(700,6800),'gls':(680,6300),'s65':(650,6300),'gt3rs':(900,9000)}
rumble={'rs7':85}   # road noise under the engine
def high(x,hz):   # nothing below the engine: wind and handling noise
    n=len(x);X=np.fft.rfft(x);f=np.fft.rfftfreq(n,1/SR);X*=1/(1+(hz/np.maximum(f,1e-3))**6);return np.fft.irfft(X,n)
def turns(x,i0,ph,order):
    c=(ph-ph[0])/(2*order);k=np.arange(0,int(c[-1])+1);return i0+np.interp(k,c,np.arange(len(c)))
def wave(x,m,sel,per=720):   # one average engine turn
    g=np.arange(per)/per;return np.mean([np.interp(m[i]+(m[i+1]-m[i])*g,np.arange(len(x)),x)/(np.std(x[int(m[i]):int(m[i+1])])+1e-6) for i in sel],0)
B=8192;HZ=np.fft.rfftfreq(B,1/SR)
def tone(x,a,b):   # the smooth colour of a stretch of sound, dB for each of HZ: resonances, not single notes
    n=np.arange(int(a),max(int(a)+1,int(b)-B),B//4);S=np.mean([np.abs(np.fft.rfft(np.pad(x[i:i+B],(0,max(0,B-len(x[i:i+B]))))*np.hanning(B)))**2 for i in n],0)
    g=np.geomspace(25,15500,320);q=np.interp(g,HZ,S*np.maximum(HZ,1));k=np.hanning(43);k/=k.sum();l=10*np.log10(np.convolve(np.pad(q,21,'edge'),k,'valid')+1e-12);return np.interp(np.log(np.maximum(HZ,25)),np.log(g),l)
def shaped(x,gain):   # gain(i): dB for each of HZ at sample i
    w=np.sqrt(np.hanning(B+1)[:B]);h=B//4;p=np.pad(x,(B,B));o=np.zeros(len(p))
    for i in range(0,len(p)-B,h):o[i:i+B]+=np.fft.irfft(np.fft.rfft(p[i:i+B]*w)*10**(gain(i-B//2)/20))*w/2
    return o[B:-B]
def even(y):   # evens out the loudness slowly; the game sets its own
    e=np.sqrt(np.convolve(np.pad(y*y,SR//8,'reflect'),np.hanning(SR//4+1)/(SR//8),'valid')[:len(y)]+1e-9);return y/np.maximum(e,e.max()*.08)*.16
def stretch(x,m,r,lo,hi,dice):
    # The same engine at revs the recording does not reach: turns from the near end of the pull are played slower or
    # faster, and the colour of the pipes and the body, which does not move with the revs, is put back.
    n=len(r);down=lo<r.min();edge=r.min() if down else r.max();wide=1.18
    while True:
        pool=np.flatnonzero((r<edge*wide) if down else (r>edge/wide))
        if len(pool)>=min(n,40) or wide>2:break
        wide+=.04
    runs=[c for c in np.split(pool,np.flatnonzero(np.diff(pool)>1)+1) if len(c)>=5]
    want=np.exp(np.arange(np.log(lo),np.log(hi),.0055));want=np.concatenate([np.full(36 if down else 0,lo),want]);out=[];ks=[];i=None;left=0;grid=lambda t,L:m[t]+(m[t+1]-m[t])*np.arange(L)/L
    for v in want:
        L=int(round(120*SR/v));fade=None
        if left<=0 or i+1>=end:
            c=runs[dice.choice(len(runs),p=np.array([len(c) for c in runs])/sum(len(c) for c in runs))];a=int(dice.integers(0,max(1,len(c)-4)));old=i;i=int(c[a]);end=int(c[-1]);left=int(dice.integers(5,12));fade=old
        else:i+=1
        left-=1;y=np.interp(grid(i,L),np.arange(len(x)),x)
        if fade is not None and fade+1<n:w=.5-.5*np.cos(np.pi*np.arange(L)/L);y=y*w+np.interp(grid(fade+1,L),np.arange(len(x)),x)*(1-w)
        out.append(y);ks.append(v/r[i])
    at=np.concatenate([[0],np.cumsum([len(y) for y in out])]);y=np.concatenate(out);E=np.mean([tone(x,m[c[0]],m[c[-1]]) for c in runs],0);K=np.convolve(np.pad(ks,6,'edge'),np.ones(13)/13,'valid')
    def gain(p):
        k=np.interp(p+B//2,at[:-1],K);return np.clip(.75*(E-np.interp(HZ/k,HZ,E)),-20,16)
    return shaped(y,gain),at.astype(float),np.append(want,0)[:-1]
def make(folder,car):
    takes=[]
    for f,order,pts in pulls[car]:
        # An engine idling hardly changes its speed, and its lines lie close together: look longer.
        p=[tuple(map(float,q.split(':'))) for q in pts.split(',')];calm=p[0][1]==p[-1][1];x=high(load(os.path.join(folder,f),SR),rumble.get(car,38));i0,ph=lock(x,p,**({'width':.05,'wides':(.24,.16)} if calm else {}));m=turns(x,i0,ph,order);r=120*SR/np.diff(m)
        r=np.convolve(np.pad(r,3,'edge'),np.ones(7)/7,'valid');takes.append([x,m,r])
    # Later pulls take the colour of the longest one, and are turned round until the same cylinders fire together.
    lead=max(takes,key=lambda t:len(t[1]))
    for t in takes:
        if t is lead:continue
        a,b=max(t[2].min(),lead[2].min()),min(t[2].max(),lead[2].max())
        if b<a*1.03:continue
        A=[np.flatnonzero((q[2]>=a)&(q[2]<=b))[:-1] for q in (lead,t)];C=[tone(q[0],q[1][s[0]],q[1][s[-1]+1]) for q,s in zip((lead,t),A)];d=C[0]-C[1];d=np.clip(d-np.average(d,weights=1/np.maximum(HZ,60)),-12,12);lo,hi=int(t[1][0])-B,int(t[1][-1])+B;lo=max(0,lo);t[0]=t[0].copy();t[0][lo:hi]=shaped(t[0][lo:hi],lambda i:d)
        u,v=(wave(q[0],q[1],s) for q,s in zip((lead,t),A));c=np.fft.irfft(np.fft.rfft(u)*np.conj(np.fft.rfft(v)),720);shift=int(c.argmax());print('   turned by %.2f, alike %.2f'%(shift/720,c.max()/np.sqrt((u*u).sum()*(v*v).sum())))
        m=t[1];k=(1-shift/720)%1;t[1]=m[:-1]+np.diff(m)*k;t[2]=t[2][:len(t[1])-1]
    for t in takes:   # level first, so that the stretched parts start from even turns
        a,b=max(0,int(t[1][0])-64),int(t[1][-1])+64;t[0]=even(t[0][a:b]);t[1]=t[1]-a
    idle,red=span[car];dice=np.random.default_rng(7);first=min(takes,key=lambda t:t[2].min());top=max(takes,key=lambda t:t[2].max());low,high_=first[2].min(),top[2].max();parts=list(takes)
    if low>idle*1.02:parts.insert(0,list(stretch(*first,idle*.96,low*1.14,dice)))
    if high_<red*.95:parts.append(list(stretch(*top,high_*.9,red*1.04,dice)))
    out,marks,ends,at=[],[],[],0
    for x,m,r in parts:
        y=even(x) if not any(x is t[0] for t in takes) else x;marks+=list(m[:len(r)+1]+at);ends.append(len(marks));out.append(y);at+=len(y)
    y=np.concatenate(out+[np.zeros(64)]);y=np.tanh(y*1.1)/1.1;print(car,'%.1f s'%(len(y)/SR),'peak %.2f'%abs(y).max(),[(round(min(t[2])),round(max(t[2]))) for t in parts])
    p='sounds/'+car+'.flac';subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-sample_fmt','s16','-compression_level','12',p],input=y.astype(np.float32).tobytes(),check=True)
    d=np.diff(np.concatenate([[0],marks]));return {'marks':[round(float(v),1) for v in d],'ends':ends}
if __name__=='__main__':
    J='sounds/tapes.json';T=json.load(open(J)) if os.path.exists(J) else {}
    from concurrent.futures import ProcessPoolExecutor as Pool
    cars=sys.argv[2:] or list(pulls)
    with Pool(5) as pool:T.update(zip(cars,pool.map(make,[sys.argv[1]]*len(cars),cars)))
    json.dump(T,open(J,'w'),separators=(',',':'));print(os.path.getsize(J))
