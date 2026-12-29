# Takes the maker's badges and lettering off the bodies, so that a car carries no mark but the game's own name for it.
#   python3 tools/cars/plain.py            works on every body in models/, or only the cars named
# A badge is the pieces of the mesh that lie wholly inside a box: x forward, y up from the road, z right, in metres.
# Letters pressed into a panel are part of it: there the panel is smoothed over instead. Where the badge
# had its own seat in the grille, a smooth blank cap covers that. A body that has been done carries a mark and is left alone.
import os,sys
import numpy as np
here=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,here)
from carfile import read,write,points,pieces
F=(1.2,3);R=(-3,-1.2)
# at the nose or the tail: middle z, y, half width, half height
def spot(end,z,y,w,h,**k): return dict(at=((end[0],y-h,z-w),(end[1],y+h,z+w)),**k)
def sides(x0,x1,y0,y1,**k): return [dict(at=((x0,y0,s[0]),(x1,y1,s[1])),**k) for s in ((.5,1.2),(-1.2,-.5))]
# On the steering wheel.
wheel=lambda z,y: spot((0,1),z,y,.055,.045)
# hub: the cap in the middle of a wheel, a radius
marks={
 'g63':[spot(F,0,.912,.125,.125,only=('chrome',)),spot(R,.162,1.188,.075,.075)],
 'gls':[spot(F,0,.833,.125,.125,only=('chrome',)),spot(R,0,1.26,.07,.06),wheel(-0.374,1.162)],
 's65':[spot(F,0,.88,.06,.09),spot(R,0,.998,.06,.06),spot(R,.513,.97,.08,.04),spot(R,-.456,.97,.12,.04),*sides(.9,1.2,.70,.79),dict(hub=.05),wheel(-0.384,0.862)],
 'm4':[spot(F,0,.714,.06,.05),spot(F,-.23,.65,.05,.04),spot(R,0,.945,.06,.06),spot(R,.40,.95,.08,.04),*sides(.86,.96,.66,.75),wheel(-0.392,0.88)],
 'csl':[spot(F,-.2,.583,.06,.03),spot(R,.36,.92,.11,.035),*sides(.86,.96,.65,.74)],
 'rs7':[spot(F,.0,.55,.16,.075),spot(F,.448,.533,.05,.03),spot(R,0,.806,.12,.05),*sides(.87,.97,.60,.66),dict(hub=.04),dict(cap=(.552,.138,.062))],
 'gt3rs':[spot(F,0,.583,.05,.05),spot(R,0,.70,.32,.03,only=('chrome',)),spot(R,.17,.95,.09,.04,only=('chrome',)),dict(hub=.03)],
 'sp3':[spot(F,0,.493,.04,.04),spot(R,0,.75,.05,.06),*sides(.77,.92,.50,.64),wheel(0.328,0.729)],
 'mclaren':[spot(F,0,.52,.08,.02),spot(R,0,.536,.13,.03),wheel(0.334,0.73)],
 'fortuner':[spot(F,0,1.0,.12,.10,only=('chrome',)),spot(R,0,1.264,.09,.06),spot(R,0,1.183,.34,.03),dict(hub=.045),dict(cap=(1.002,.130,.090)),wheel(0.378,1.236)],
 'hilux':[spot(F,0,1.012,.12,.10,only=('chrome',)),spot(R,.553,1.148,.13,.04),spot(R,-.582,1.148,.10,.03),spot(R,.57,.914,.12,.04),*sides(.77,1.06,1.05,1.13),dict(hub=.045),dict(cap=(1.005,.117,.081)),wheel(0.374,1.248)],
 'everest':[spot(F,0,1.205,.40,.05,only=('gloss','satin','matte','chrome')),spot(F,0,1.017,.12,.06,only=('chrome',)),spot(R,0,1.34,.08,.05,only=('chrome',)),spot(R,-.51,.886,.14,.04),*sides(.45,.74,.65,.71),dict(hub=.045),dict(dark=spot(F,0,1.0,.14,.09)),dict(dark=spot(R,0,1.2,.16,.22))],
 'ranger':[spot(F,0,.995,.12,.06,only=('chrome',)),spot(R,0,1.08,.14,.07,only=('chrome',)),spot(R,.56,1.164,.13,.04),*sides(1.0,1.16,1.03,1.09),dict(hub=.045),dict(press=((-2.8,.765,-.60),(-2.2,.865,.60))),dict(dark=spot(F,0,1.0,.14,.09)),dict(dark=spot(R,0,1.2,.16,.22))],
 'hondae':[spot(F,0,.745,.06,.05,only=('chrome',)),spot(R,0,.84,.06,.05,only=('chrome',)),spot(R,-.43,.988,.12,.03),dict(hub=.045),wheel(-0.331,0.998)],
 'defender':[spot(F,0,1.148,.40,.04,only=('gloss','satin','matte','chrome')),spot(F,-.245,1.028,.06,.04),spot(R,.474,.881,.06,.04),spot(R,-.436,.885,.14,.04)],
 'wrangler':[spot(F,0,1.05,.05,.03),*sides(.58,.85,.69,.82),*sides(.62,.70,1.03,1.10),dict(at=((1.3,1.25,-.8),(1.62,1.35,.8)))],
}
# Smooths a panel over: its outer skin inside the box follows a gently curved surface laid through the strip round the letters.
def press(g,a,b):
    P=points(g)+[0,.8,0];rim=.02;near=(P[:,1]>a[1]-rim)&(P[:,1]<b[1]+rim)&(np.abs(P[:,2])<b[2]+rim)&(P[:,0]>a[0])&(P[:,0]<b[0]);skin=near&(P[:,0]<P[near,0].min()+.09)
    inner=skin&(P[:,1]>a[1])&(P[:,1]<b[1])&(np.abs(P[:,2])<b[2]);form=lambda q:np.stack([np.ones(len(q)),q[:,1]-.8,q[:,2],(q[:,1]-.8)**2,q[:,2]**2,(q[:,1]-.8)*q[:,2]],1)
    edge=skin&~inner;keep=np.ones(edge.sum(),bool)
    for _ in range(6): k=np.linalg.lstsq(form(P[edge][keep]),P[edge][keep][:,0],rcond=None)[0];off=np.abs(form(P[edge])@k-P[edge][:,0]);keep=off<max(.004,np.median(off)*2.5)
    want=form(P)@k;move=inner&(np.abs(want-P[:,0])<.03);y,z=P[move][:,1]-.8,P[move][:,2]
    n=-np.stack([np.ones(len(y)),-(k[1]+2*k[3]*y+k[5]*z),-(k[2]+2*k[4]*z+k[5]*y)],1);f=n/np.abs(n).sum(1,keepdims=True);e=f[:,[0,2]].copy();u=f[:,1]<0;e[u]=(1-np.abs(f[u][:,[2,0]]))*np.where(f[u][:,[0,2]]<0,-1,1)
    g['p']=g['p'].copy();g['n']=g['n'].copy();g['p'][move,0]=np.round((want[move]-g['lo'][0])/g['span']*65535).clip(0,65535);g['n'][move]=np.round((e*.5+.5)*4095).astype('u2')
    return '%d corners, up to %.1f mm, edge fits within %.1f mm'%(move.sum(),1000*np.abs(want-P[:,0])[move].max(initial=0),1000*off[keep].max(initial=0))
# A domed oval on the grille: middle height, half width, half height. It leans as the grille does.
def cap(groups,far,y,w,h):
    P=np.concatenate([points(g)+[0,.8,0] for g in groups if g['name'] in ('gloss','satin','chrome') and len(g['t'])]);P=P[(P[:,0]>1.8)&(np.abs(P[:,2])<w*1.25)&(np.abs(P[:,1]-y)<h*1.4)]
    b=np.linspace(y-h*1.4,y+h*1.4,8);rows=[(P[k,1].mean(),P[k,0].max()) for a,c in zip(b,b[1:]) if (k:=(P[:,1]>=a)&(P[:,1]<c)).sum()>5];a=np.array(rows) if len(rows)>2 else np.array([(y-h,P[:,0].max()),(y+h,P[:,0].max())])
    lean=np.clip(np.polyfit(a[:,0],a[:,1],1)[0],-.6,.6);x=(a[:,1]-lean*(a[:,0]-y)).max()+.001
    n,m=(16,2) if far else (64,8);ang=np.arange(n)/n*2*np.pi;V=[(0,0,1)]+[(r*np.cos(u),r*np.sin(u),(1-r**4)) for r in np.arange(1,m+1)/m for u in ang]+[(np.cos(u),np.sin(u),-1.5) for u in ang];V=np.array(V);dome=.007
    Q=np.stack([x+lean*V[:,1]*h+dome*V[:,2],y+V[:,1]*h,V[:,0]*w],1);r=np.hypot(V[:,0],V[:,1]);N=np.stack([np.ones(len(V)),dome*4*r**2*V[:,1]/h-lean,dome*4*r**2*V[:,0]/w],1);N[-n:]=np.stack([np.zeros(n),np.sin(ang)/h,np.cos(ang)/w],1);N/=np.linalg.norm(N,axis=1,keepdims=True)
    T=[(0,1+(i+1)%n,1+i) for i in range(n)]
    for k in range(m): T+=[q for i in range(n) for a0,a1,b0,b1 in [(1+k*n+i,1+k*n+(i+1)%n,1+(k+1)*n+i,1+(k+1)*n+(i+1)%n)] for q in ((a0,a1,b0),(a1,b1,b0))]
    T=np.array(T,'i4');c=Q[T];turn=(np.cross(c[:,1]-c[:,0],c[:,2]-c[:,0])*N[T].mean(1)).sum(1)<0;T[turn]=T[turn][:,::-1]
    g=next(g for g in groups if g['name']=='gloss');Q=Q-[0,.8,0];q=(Q-g['lo'])/g['span']*65535
    if q.min()<0 or q.max()>65535: # a new frame that holds the cap as well
        all_=np.concatenate([points(g),Q]);lo=np.round(all_.min(0),5)-1e-5;span=round(float((all_.max(0)-lo).max())+1e-5,6);g['p']=np.round((points(g)-lo)/span*65535).astype('u2');g['lo']=lo;g['span']=span;q=(Q-lo)/span*65535
    f=N/np.abs(N).sum(1,keepdims=True);e=f[:,[0,2]].copy();u=f[:,1]<0;e[u]=(1-np.abs(f[u][:,[2,0]]))*np.where(f[u][:,[0,2]]<0,-1,1)
    g['t']=np.concatenate([g['t'],T+len(g['p'])]);g['p']=np.concatenate([g['p'],np.round(q).astype('u2')]);g['n']=np.concatenate([g['n'],np.round((e+1)*2047.5).astype('u2')]);assert g['c'] is None and g['uv'] is None
    return 'capped at x %.3f, lean %.2f'%(x,lean)
# The copy for far away has too few corners to show letters.
level_far=lambda path:os.sep+'far'+os.sep in path
def plain(car,path,say=print,test=False):
    head,groups=read(path);did=[]
    if head.get('plain') and not test: say(car,'done before');return did
    for m in marks.get(car,[]):
        if 'dark' in m:
            for g in groups:
                if g['c'] is None: continue
                P=points(g)+[0,.8,0];a,b=m['dark']['at'];c=g['c'].astype(int);k=(P>a).all(1)&(P<b).all(1)&(c[:,2]>c[:,0]+12);g['c']=g['c'].copy();g['c'][k]=(14,15,17);did.append('%s darkened %d'%(g['name'],k.sum()))
            continue
        if 'cap' in m: did.append(cap(groups,level_far(path),*m['cap']) if not test else 'cap');continue
        if 'press' in m:
            if level_far(path): did.append('-')
            else: did.append('pressed '+(press(next(g for g in groups if g['name']=='paint'),*m['press']) if not test else ''))
            continue
        got=[]
        for g in groups:
            wheel=g['name'].startswith('wheel')
            if not len(g['t']) or wheel!=('hub' in m) or 'only' in m and g['name'] not in m['only']: continue
            P=points(g)+[0,0 if wheel else .8,0];part=pieces(P,g['t']);n=part.max()+1;lo=np.full((n,3),9.);hi=-lo;c=P[g['t']];np.minimum.at(lo,part,c.min(1));np.maximum.at(hi,part,c.max(1))
            if wheel: found=(np.abs(lo[:,:2])<m['hub']).all(1)&(np.abs(hi[:,:2])<m['hub']).all(1)
            else: a,b=m['at'];found=(lo>a).all(1)&(hi<b).all(1)
            if not found.any(): continue
            got.append('%s %d of %s'%(g['name'],found.sum(),np.round(hi[found].max(0)-lo[found].min(0),2)));
            if not test: g['t']=g['t'][~found[part]]
        did.append(' + '.join(got) or '-')
    # Who made the model stays with the file; the title of the original does not.
    if 'credit' in head: head['credit']='3D model by '+head['credit'].split(' by ',1)[-1]
    if not test: head['plain']=1;write(path,head,groups)
    say(car,path.split('models/')[-1],*['\n   '+d for d in did]);return did
if __name__=='__main__':
    root=os.path.normpath(os.path.join(here,'..','..','models'));test='--test' in sys.argv
    for car in [a for a in sys.argv[1:] if a[0]!='-'] or marks:
        for level in ('','lite','mid','far'): plain(car,os.path.join(root,level,car+'.car'),test=test)
