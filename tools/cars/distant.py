# Builds the bodies for a distance (models/mid, models/far) from the finished body in models/. For models whose
# panels have an inner skin: convert.py cannot thin those far enough from the maker's file.
#   blender -b --factory-startup --python tools/cars/distant.py -- mclaren
# The wheels stay as convert.py made them, unless their rims or discs are still too heavy.
import os,sys
import bpy,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform as bary
here=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,here)
from carfile import read,write,points,directions,pieces
from table import hollow
# Smallest piece that is kept, in metres, and most triangles of each finish.
levels={'mid':(.05,dict(paint=4600,glass=700,gloss=1700,carbon=2000,matte=2200,roof=600,taillens=300,satin=300,chrome=100,lamp=250,red=94)),
        'far':(.2,dict(paint=1500,glass=260,gloss=450,carbon=560,matte=350,roof=170,taillens=90,satin=40,lamp=42,red=23))}
# Every connected piece gets its own share, by its area. Otherwise a flat window would be thinned away for a curved one.
def thin(P,T,n):
    part=pieces(P,T);k=part.max()+1;q=P[T];area=np.bincount(part,np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1),k)**.6;count=np.bincount(part,minlength=k);co=[];tr=[];at=0
    for i in np.argsort(-area):
        want=int(n*area[i]/area.sum())
        if want<2: continue
        a,b=collapse(P,T[part==i],max(want,8))
        if len(b): co.append(a);tr.append(b+at);at+=len(a)
    return np.concatenate(co),np.concatenate(tr)
# Corners that only nearly meet hold a surface apart, so they are joined more and more freely until it gives way.
def collapse(P,T,n):
    for gap in (1e-4,1e-3,4e-3,1e-2,2e-2,4e-2,7e-2):
        out=press(P,T,n,gap)
        if len(out[1])<=n*1.4+8: break
    return out
def press(P,T,n,gap):
    _,first,ix=np.unique(np.round(P/gap).astype('i8'),axis=0,return_index=True,return_inverse=True);v=P[first];t=ix.ravel()[T];t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    me=bpy.data.meshes.new('x');me.from_pydata(v.tolist(),[],t.tolist());me.validate();o=bpy.data.objects.new('x',me);bpy.context.scene.collection.objects.link(o)
    m=o.modifiers.new('d','DECIMATE');m.ratio=min(1,n/max(len(t),1));m.use_collapse_triangulate=True
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();e.calc_loop_triangles()
    co=np.array([tuple(q.co) for q in e.vertices]).reshape(-1,3);tr=np.array([tuple(q.vertices) for q in e.loop_triangles],'i4').reshape(-1,3);bpy.data.objects.remove(o);return co,tr
def fold(n):
    n=n/np.abs(n).sum(1,keepdims=True);x,y,z=n.T;u=y<0;s=lambda a:np.where(a<0,-1,1)
    return np.round((np.stack([np.where(u,(1-abs(z))*s(x),x),np.where(u,(1-abs(x))*s(z),z)],1)+1)*2047.5).astype('u2')
def build(car,level):
    least,most=levels[level];head,full=read(f'models/{car}.car');old,was=read(f'models/{level}/{car}.car');new=[g for g in was if g['name'].startswith('wheel.')]
    body={g['name']:g for g in full if g['name'] in most};out={}
    for name,g in body.items():
        P=points(g);T=g['t'];part=pieces(P,T);n=part.max()+1;lo=np.full((n,3),9.);hi=-lo;np.minimum.at(lo,part,P[T].min(1));np.maximum.at(hi,part,P[T].max(1))
        g['t']=T=T[((hi-lo).max(1)>=(least*.5 if name in ('lamp','red','taillens') else least))[part]];out[name,0]=[(P[T],directions(g)[T])]
    # Dark windows hide the cabin, so what cannot be seen from outside goes.
    P,T=points(body['matte']),body['matte']['t'];seen=dict(out);hollow(seen,{},np.zeros(3),[],np,True);key=lambda t:np.round(t.reshape(len(t),9)*1e4).astype('i8')
    kept={tuple(k) for k in key(seen['matte',0][0][0]).tolist()};seen=np.array([tuple(k) in kept for k in key(P[T]).tolist()]);part=pieces(P,T);share=np.bincount(part,seen)/np.bincount(part);body['matte']['t']=T[share[part]>.3]
    # Rims and discs of loose pieces that convert.py could not thin enough.
    most=dict(most)
    for g in list(new):
        limit={'mid':1500,'far':360}[level]
        if g['name'] in ('wheel.rim','wheel.disc') and len(g['t'])>limit*1.3: new=[o for o in new if o is not g];body[g['name']]=g;most[g['name']]=limit
    for name,g in body.items():
        P=points(g);T=g['t'];N=directions(g)
        if not len(T): continue
        v,t=thin(P,T,most[name]);tree=BVHTree.FromPolygons(P.tolist(),T.tolist());q=v[t];mid=q.mean(1,keepdims=True);face=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);size=np.linalg.norm(face,axis=1);ok=size>1e-10;t=t[ok];q=q[ok];mid=mid[ok];face=face[ok]/size[ok][:,None]
        at=q*.9+mid*.1;rows={};pos=[];nor=[];col=[];tri=[]
        for i in range(len(t)):
            f=Vector(face[i])
            for j in range(3):
                spot=Vector(at[i,j]);best=None
                # The nearest surface that looks the same way: behind every panel there is another one.
                for loc,_,k,d in tree.find_nearest_range(spot,.02) or [tree.find_nearest(spot)]:
                    a=T[k];n=bary(loc,*[Vector(P[x]) for x in a],*[Vector(N[x]) for x in a]).normalized();score=d+.04*(1-n@f)
                    if best is None or score<best[0]: best=(score,n,a[0])
                n=best[1]
                if n@f<.3: n=f
                same=next((r for r in rows.get(t[i,j],[]) if nor[r]@n>.94),None) # corners share a direction unless there is an edge
                if same is None: same=len(pos);rows.setdefault(t[i,j],[]).append(same);pos.append(v[t[i,j]]);nor.append(n);col.append(None if g['c'] is None else g['c'][best[2]])
                tri.append(same)
        pos=np.array(pos);lo=np.round(pos.min(0),5)-1e-5;span=round(float((pos.max(0)-lo).max())+1e-5,6)
        new.append({'name':name,'lo':lo,'span':span,'p':np.round((pos-lo)/span*65535).astype('u2'),'n':fold(np.array([tuple(n) for n in nor])),'uv':None,'q':None,'c':None if g['c'] is None else np.array(col,'u1'),'t':np.array(tri).reshape(-1,3)})
        print('GROUP',name,len(tri)//3)
    print('WROTE',level,write(f'models/{level}/{car}.car',old,new),sum(len(g['t']) for g in new))
car,*only=sys.argv[sys.argv.index('--')+1:]
for level in only or levels: build(car,level)
