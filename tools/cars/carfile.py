# Reads and writes the .car files that convert.py makes, without touching a triangle that is not moved.
# A group is {'name','lo','span','p' (whole steps of 1/65535 of the span),'n' (folded directions),'c' (colours or None),'uv','q','t','head'}.
import json,struct,zlib
import numpy as np
def read(path):
    b=zlib.decompress(open(path,'rb').read());n=struct.unpack('<I',b[:4])[0];head=json.loads(b[4:4+n]);at=4+n;a=np.frombuffer(b,'u1');out=[]
    def wide(count,parts):
        nonlocal at
        m=count*parts;v=a[at:at+m].astype('u2')|(a[at+m:at+2*m].astype('u2')<<8);at+=2*m;return np.cumsum(v.reshape(parts,count),1,dtype='u2').T
    def slim(count,parts):
        nonlocal at
        v=np.cumsum(a[at:at+count*parts].reshape(parts,count),1,dtype='u1').T;at+=count*parts;return v
    for g in head['groups']:
        assert g.get('fold'),'old file'
        o={'name':g['name'],'lo':np.array(g['lo']),'span':g['span'],'p':wide(g['v'],3),'n':wide(g['v'],2),'uv':None,'q':None,'c':None}
        if 'uv' in g: o['uv']=g['uv'];o['q']=wide(g['v'],2)
        if g.get('c'): o['c']=slim(g['v'],3)
        m=g['t']*3;z=a[at:at+m].astype('i4')|a[at+m:at+2*m].astype('i4')<<8|a[at+2*m:at+3*m].astype('i4')<<16;at+=3*m
        o['t']=np.cumsum((z>>1)^-(z&1)).reshape(-1,3);out.append(o)
    assert at==len(b),'length';return head,out
def write(path,head,groups):
    blob=b'';head={**head,'groups':[]};delta=lambda v:np.diff(v.astype('i4'),axis=0,prepend=0).astype(v.dtype).T.copy(order='C');split=lambda v:np.frombuffer(v.tobytes(),'u1').reshape(-1,2).T.tobytes()
    for g in sorted(groups,key=lambda g:g['name']):
        if not len(g['t']): continue
        # Only the corners that are used, numbered in drawing order.
        t=g['t'].ravel();used,where=np.unique(t,return_index=True);order=used[np.argsort(where)];new=np.empty(len(g['p']),'i4');new[order]=np.arange(len(order));t=new[t]
        h={'name':g['name'],'fold':1,'v':len(order),'t':len(g['t']),'lo':[round(float(x),5) for x in g['lo']],'span':g['span']};blob+=split(delta(g['p'][order]))+split(delta(g['n'][order]))
        if g['uv'] is not None: h['uv']=g['uv'];blob+=split(delta(g['q'][order]))
        if g['c'] is not None: h['c']=1;blob+=delta(g['c'][order]).tobytes()
        h['wide']=int(len(order)>65535);d=np.diff(t.astype('i4'),prepend=0);z=((d<<1)^(d>>31)).astype('u4');blob+=np.frombuffer(z.tobytes(),'u1').reshape(-1,4).T[:3].tobytes();head['groups'].append(h)
    h=json.dumps(head,separators=(',',':')).encode();h+=b' '*(-len(h)%4);data=zlib.compress(struct.pack('<I',len(h))+h+blob,9);open(path,'wb').write(data);return len(data)
points=lambda g:g['lo']+g['p']*(g['span']/65535)
def directions(g):
    f=g['n']/2047.5-1;y=1-np.abs(f).sum(1);x,z=f[:,0].copy(),f[:,1].copy();u=y<0;a=x[u].copy();x[u]=(1-np.abs(z[u]))*np.where(a<0,-1,1);z[u]=(1-np.abs(a))*np.where(z[u]<0,-1,1);n=np.stack([x,y,z],1);return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
# Moves the triangles marked in `pick` from one group to another, which is made when it is not there yet.
def move(groups,frm,to,pick):
    a=next(g for g in groups if g['name']==frm);b=next((g for g in groups if g['name']==to),None);t=a['t'][pick]
    if not len(t): return
    used,ix=np.unique(t,return_inverse=True);ix=ix.reshape(-1,3);a['t']=a['t'][~pick]
    if b is None: groups.append({**a,'name':to,'p':a['p'][used],'n':a['n'][used],'c':None if a['c'] is None else a['c'][used],'t':ix});return
    p=(points(a)[used]-b['lo'])/b['span']*65535
    if p.min()<-.5 or p.max()>65535.5: # the other group is smaller: give it a new frame that holds both
        w=np.concatenate([points(b),points(a)[used]]);lo=np.round(w.min(0),5)-1e-5;span=round(float((w.max(0)-lo).max())+1e-5,6);b['p']=np.round((points(b)-lo)/span*65535).astype('u2');b['lo']=lo;b['span']=span;p=(points(a)[used]-lo)/span*65535
    b['t']=np.concatenate([b['t'],ix+len(b['p'])]);b['p']=np.concatenate([b['p'],np.clip(np.round(p),0,65535).astype('u2')]);b['n']=np.concatenate([b['n'],a['n'][used]])
    if b['c'] is not None: b['c']=np.concatenate([b['c'],a['c'][used] if a['c'] is not None else np.zeros((len(used),3),'u1')])
# Numbers the connected pieces of a mesh (corners at the same place count as one).
def pieces(P,T,step=1e-4):
    _,v=np.unique(np.round(P/step).astype('i8'),axis=0,return_inverse=True);v=v.ravel()[T];low=np.arange(v.max()+1)
    while True:
        m=low[v].min(1);new=low.copy()
        for i in range(3): np.minimum.at(new,v[:,i],m);np.minimum.at(new,low[v[:,i]],m)
        new=new[new]
        if (new==low).all(): return np.unique(low[v[:,0]],return_inverse=True)[1].ravel()
        low=new
