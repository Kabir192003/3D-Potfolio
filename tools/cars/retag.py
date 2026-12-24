# Puts right what the converter cannot know about a body: which panels the maker built inside out, which make
# up the roof, and which carry a finish that the real car does not have. No triangle moves and no shading changes.
#   python3 tools/cars/retag.py            mends every body in models/, or only the cars named
# convert.py does this by itself for a new body. A body that is in order already is left alone.
import os,sys
import numpy as np
here=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,here)
from carfile import read,write,points,directions,move,pieces
UP=(0,1,0)
# A panel is found by the box round it: low and high corner in metres, x forward, y up from the road, z right.
#   to     the finish it gets ('roof' is painted in the roof colour)
#   out    the way its outside looks: a panel that looks the other way was built inside out and is turned over
#   part   only the triangles that pass this test (normal, middle)
#   off    how far its sides may lie from the box, across the car (.06)
#   inside every piece that lies in one of these boxes
box=lambda x0,x1,y0,y1,z0,z1:((x0,y0,z0),(x1,y1,z1))
plans={
 'g63':[
  dict(at=box(-2.03,.46,1.82,1.97,-.75,.75),out=UP,to='roof'),
  # Both front wings with their arches were built inside out, and came out black.
  dict(at=box(.84,2.13,.52,1.20,.45,.95),out=(0,0,1)),dict(at=box(.84,2.13,.52,1.20,-.95,-.31),out=(0,0,-1)),
  # The strip between the doors and the running board is black trim.
  dict(at=box(-.96,.92,.37,.52,.55,.97),off=.2,part=lambda n,c:n[:,2]<-.5,out=(0,0,1),to='gloss'),dict(at=box(-.96,.92,.37,.52,-.96,-.46),off=.2,part=lambda n,c:n[:,2]>.5,out=(0,0,-1),to='gloss'),
  # Behind the grille it is dark, and so are the springs and struts.
  dict(at=box(1.91,2.12,.78,1.05,-.45,.45),to='matte'),dict(inside=[box(1.28,1.55,.4,1.2,.44,.66),box(1.28,1.55,.4,1.2,-.66,-.44),box(-1.55,-1.28,.4,1.2,.44,.66),box(-1.55,-1.28,.4,1.2,-.66,-.44)],to='matte')],
 'fortuner':[dict(at=box(-1.87,.40,1.67,1.80,-.54,.54),out=UP,to='roof'),dict(at=box(-2.20,-1.87,1.63,1.77,-.65,.65),to='roof'),dict(at=box(-1.82,-1.64,1.77,1.84,-.03,.03),to='roof')],
 'everest':[dict(at=box(-1.94,.27,1.72,1.84,-.58,.58),out=UP,to='roof'),dict(at=box(-2.32,-1.92,1.66,1.78,-.64,.64),to='roof')],
 # Its daytime lamps are one piece with the chrome round them in the model.
 'ranger':[dict(at=box(2.18,2.43,.853,1.129,.472,.797),frm='chrome',to='lamp'),dict(at=box(2.18,2.43,.853,1.129,-.797,-.472),frm='chrome',to='lamp'),
  dict(at=box(-1.11,.44,1.70,1.82,-.57,.57),out=UP,to='roof')],
 'hilux':[dict(at=box(-1.02,.58,1.68,1.82,-.56,.56),out=UP,to='roof')],
 # A real one leaves the factory with a black roof and spoiler, so these start out as black lacquer.
 'hondae':[dict(at=box(-1.19,.34,1.44,1.53,-.56,.56),frm='gloss',looks=UP,to='roof'),dict(at=box(-1.43,-1.19,1.33,1.49,-.59,.59),frm='gloss',to='roof')],
}
DARK=np.round(np.sqrt([.012,.012,.013])*63).astype('u1')*4 # as convert.py keeps colours
def turn(g,pick):
    # Other way round, with the shading of the other side: it looks the same, only from the outside now.
    t=g['t'][pick];used,ix=np.unique(t,return_inverse=True);d=-directions(g)[used];f=d/np.maximum(np.abs(d).sum(1,keepdims=True),1e-9);e=f[:,[0,2]].copy();u=f[:,1]<0;e[u]=(1-np.abs(f[u][:,[2,0]]))*np.where(f[u][:,[0,2]]<0,-1,1)
    n=len(g['p']);g['p']=np.concatenate([g['p'],g['p'][used]]);g['n']=np.concatenate([g['n'],np.round((e*.5+.5)*4095).astype('u2')])
    if g['c'] is not None: g['c']=np.concatenate([g['c'],g['c'][used]])
    g['t']=g['t'].copy();g['t'][pick]=(ix.reshape(-1,3)+n)[:,::-1]
def mend(car,path,say=print):
    head,groups=read(path);did=[]
    for rule in plans.get(car,[]):
        name=rule.get('frm','paint');g=next(g for g in groups if g['name']==name);P=points(g)+[0,.8,0];T=g['t'];part=pieces(P,T);n=part.max()+1
        lo=np.full((n,3),9.);hi=-lo;c=P[T];np.minimum.at(lo,part,c.min(1));np.maximum.at(hi,part,c.max(1))
        cross=np.cross(c[:,1]-c[:,0],c[:,2]-c[:,0]);area=np.linalg.norm(cross,axis=1)/2;N=cross/np.maximum(area*2,1e-12)[:,None]
        if 'inside' in rule: found=np.any([(lo>=np.array(a)-.02).all(1)&(hi<=np.array(b)+.02).all(1) for a,b in rule['inside']],0)
        else: a,b=rule['at'];off=[.06,.06,rule.get('off',.06)];found=(np.abs(lo-a)<off).all(1)&(np.abs(hi-b)<off).all(1) # simplified copies are a little smaller
        if 'looks' in rule: # of two layers, the one that looks this way
            way=N@np.array(rule['looks'],'f8');found&=np.bincount(part,way*area,n)>0
        pick=found[part]
        if 'part' in rule: pick&=rule['part'](N,c.mean(1))
        if not pick.any(): did.append('-');continue
        turned=''
        if 'out' in rule and (N[pick]@np.array(rule['out'],'f8')*area[pick]).sum()<0: turn(g,pick);turned=' turned'
        to=rule.get('to')
        if to:
            before=len(next((q for q in groups if q['name']==to),{'p':()})['p']);move(groups,name,to,pick)
            if to=='matte': next(q for q in groups if q['name']==to)['c'][before:]=DARK
        if to or turned: did.append((to or 'paint')+turned+' %d (%.2f m2)'%(pick.sum(),area[pick].sum()))
    if any(d!='-' for d in did): size=write(path,head,groups);say('MENDED',path,', '.join(did),size,'bytes')
    else: say('IN ORDER',path)
if __name__=='__main__':
    root=os.path.join(here,'..','..','models')
    for car in sys.argv[1:] or plans:
        for level in ('','lite','mid','far'): mend(car,os.path.normpath(os.path.join(root,level,car+'.car')))
