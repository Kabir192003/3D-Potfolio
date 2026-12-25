# Locks on to one bright line of a pull, straightens the pull so every turn of the engine takes equally long, and
# shows which orders sound. The smallest regular spacing between the lines is half an engine order (one full cycle).
import sys,site;sys.path.append(site.getusersitepackages())
import numpy as np,subprocess
def load(f,sr):
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,np.float32).copy()
SR=32000
def lock(x,pts,sr=SR,width=.09,wides=(.05,.03)):
    # pts: (seconds, Hz) read from the picture for one bright line.
    n=4096 if sr<=32000 else 8192;hop=sr//200;w=np.hanning(n);T=np.array([p[0] for p in pts]);F=np.log([p[1] for p in pts])
    c=np.arange(int(pts[0][0]*sr),int(pts[-1][0]*sr),hop);pad=np.pad(x,(n,n));G=np.linspace(-width,width,121);P=[]
    for i in c:
        s=np.abs(np.fft.rfft(pad[i+n-n//2:i+n+n//2]*w,4*n));f=np.exp(np.interp(i/sr,T,F)+G);v=0
        for h,k in ((1,1.),(2,.5),(3,.25)):
            q=f*h*4*n/sr;ok=q<len(s)-2;v=v+k*np.log(1e-5+np.where(ok,s[np.minimum(q,len(s)-2).astype(int)],1e-5))
        P.append(v)
    P=np.array(P);C=P[0].copy();B=np.zeros(P.shape,int)
    for t in range(1,len(P)):
        best=np.full(121,-1e9);a=np.zeros(121,int)
        for d in range(-3,4):
            v=np.roll(C,d)-.25*abs(d)
            if d>0:v[:d]=-1e9
            elif d<0:v[d:]=-1e9
            m=v>best;best[m]=v[m];a[m]=(np.arange(121)-d)[m]
        C=best+P[t];B[t]=a
    p=np.zeros(len(P),int);p[-1]=C.argmax()
    for t in range(len(P)-1,0,-1):p[t-1]=B[t][p[t]]
    f=np.exp(np.interp(c/sr,T,F)+G[p]);k=np.hanning(15);k/=k.sum();f=np.convolve(np.pad(f,7,'edge'),k,'valid')
    i0,i1=c[0],c[-1];t=np.arange(i0,i1);ph=np.cumsum(np.interp(t,c,f))/sr
    for wide in wides:   # the phase itself then says how far off the estimate was
        z=x[i0:i1]*np.exp(-2j*np.pi*ph);m=int(sr*wide);k=np.hanning(m);k/=k.sum();z=np.convolve(z,k,'same')
        d=np.unwrap(np.angle(z))/(2*np.pi);d=np.convolve(np.pad(d,m//2,'edge'),k,'valid')[:len(ph)];ph=ph+d
    return i0,ph
def straight(x,i0,ph,per=256):
    # per samples for each turn of the followed line
    g=np.arange(ph[0],ph[-1],1/per);t=np.interp(g,ph,np.arange(len(ph)));return np.interp(t+i0,np.arange(len(x)),x)
def orders(y,per=256,cycles=48):
    n=per*cycles;w=np.hanning(n);S=np.mean([np.abs(np.fft.rfft(y[i:i+n]*w)) for i in range(0,max(1,len(y)-n),n//3)],0) if len(y)>n else np.abs(np.fft.rfft(y*np.hanning(len(y)),n));return np.arange(len(S))/cycles,S
if __name__=='__main__':
    for a in sys.argv[1:]:
        f,p=a.split('=');pts=[tuple(map(float,q.split(':'))) for q in p.split(',')];x=load(f,SR);i0,ph=lock(x,pts);y=straight(x,i0,ph);o,S=orders(y)
        base=np.array([np.median(S[max(0,i-20):i+21]) for i in range(len(S))]);L=20*np.log10(S/base+1e-9);hz=np.gradient(ph)*SR
        pk=[(o[i],L[i],20*np.log10(S[i]/S.max())) for i in range(3,len(S)-1) if o[i]<5.2 and S[i]>S[i-1] and S[i]>=S[i+1] and L[i]>9]
        print(f,p,'| line %.0f -> %.0f Hz, turns %.0f'%(hz[800],hz[-800],ph[-1]-ph[0]));print('   ',' '.join('%.2f(%.0f/%.0f)'%q for q in pk))
