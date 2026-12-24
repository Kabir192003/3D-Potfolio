# Turn a downloaded car model into the compact body file the game embeds.
#   Blender -b --factory-startup --python tools/cars/convert.py -- fortuner path/to/model.glb models/fortuner.car
# Add `lite` for the light version that rivals wear, kept in models/lite, or `mid` and `far` for the two
# versions without a cabin that traffic and distant rivals wear, kept in models/mid and models/far.
# Sorts every piece into a finish (paint, glass, chrome …), scales the car to
# its real wheelbase, and writes quantised triangles about the body origin.
import bpy,sys,json,struct,zlib,importlib.util,os
import numpy as np
car,src,out,*lite=sys.argv[sys.argv.index('--')+1:]
here=os.path.dirname(os.path.abspath(__file__))
def load(name):
    s=importlib.util.spec_from_file_location(name,os.path.join(here,name+'.py'));m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
plan=load(car)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
REST=.8

def picture(mat):
    for n in (mat.node_tree.nodes if mat and mat.use_nodes else []):
        if n.type=='TEX_IMAGE' and n.image and any(l.to_socket.name=='Base Color' for o in n.outputs for l in o.links): return n.image
images={}
def gloss(mat):
    for n in (mat.node_tree.nodes if mat and mat.use_nodes else []):
        if n.type=='TEX_IMAGE' and n.image and any(l.to_node.type in ('SEPARATE_COLOR','SEPRGB') for o in n.outputs for l in o.links): return n.image
def sample(mat,uv,rough=0): # rough: the picture that holds the roughness in green, instead of the colours
    im=gloss(mat) if rough else picture(mat)
    if im is None:
        base=[.5,.5,.5]
        for n in (mat.node_tree.nodes if mat and mat.use_nodes else []):
            if n.type=='BSDF_PRINCIPLED': base=list(n.inputs['Base Color'].default_value)[:3]
        return np.tile(np.array(base,'f4'),(len(uv),1))
    if im.name not in images:
        a=np.empty(len(im.pixels),'f4');im.pixels.foreach_get(a);images[im.name]=a.reshape(im.size[1],im.size[0],-1)[:,:,:3]
    a=images[im.name];h,w=a.shape[:2]
    return a[(np.floor((uv[:,1]%1)*h).astype(int))%h,(np.floor((uv[:,0]%1)*w).astype(int))%w]

# Triangle soup of one object: positions, corner normals and texture coordinates.
def soup(o,ratio=1):
    if ratio<1:
        m=o.modifiers.new('d','DECIMATE');m.ratio=ratio;m.use_collapse_triangulate=True
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());me=e.to_mesh();me.calc_loop_triangles()
    n=len(me.loop_triangles);loops=np.empty(n*3,'i4');me.loop_triangles.foreach_get('loops',loops)
    vi=np.empty(len(me.loops),'i4');me.loops.foreach_get('vertex_index',vi)
    co=np.empty(len(me.vertices)*3,'f4');me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
    nr=np.empty(len(me.loops)*3,'f4');me.corner_normals.foreach_get('vector',nr);nr=nr.reshape(-1,3)
    uv=np.zeros((len(me.loops),2),'f4')
    if me.uv_layers.active:
        a=np.empty(len(me.loops)*2,'f4');me.uv_layers.active.data.foreach_get('uv',a);uv=a.reshape(-1,2)
    slot=np.empty(n,'i4');me.loop_triangles.foreach_get('material_index',slot)
    M=np.array(o.matrix_world);N=np.linalg.inv(M[:3,:3]).T
    p=co[vi[loops]]@M[:3,:3].T+M[:3,3];q=nr[loops]@N.T;q/=np.maximum(np.linalg.norm(q,axis=1,keepdims=True),1e-9)
    if np.linalg.det(M[:3,:3])<0:
        order=np.arange(n*3).reshape(-1,3)[:,::-1].ravel();p,q,loops=p[order],q[order],loops[order]
    mats=[s.material for s in o.material_slots]
    e.to_mesh_clear()
    return p.reshape(-1,3,3),q.reshape(-1,3,3),uv[loops].reshape(-1,3,2),slot,mats

# Connected pieces of the texture layout, largest first.
def islands(p,uv):
    n=len(p);key={};parent=list(range(n))
    def find(a):
        while parent[a]!=a: parent[a]=parent[parent[a]];a=parent[a]
        return a
    K=np.concatenate([np.round(p,2),np.round(uv,3)],2)+0.
    for i in range(n):
        k=[tuple(c) for c in K[i].tolist()]
        for a,b in ((0,1),(1,2),(2,0)):
            e=(k[a],k[b]) if k[a]<k[b] else (k[b],k[a])
            j=key.setdefault(e,i)
            if j!=i: parent[find(i)]=find(j)
    root=np.array([find(i) for i in range(n)])
    area=np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1)/2
    ids=np.unique(root);order=sorted(ids,key=lambda r:-area[root==r].sum())
    out=np.empty(n,'i4')
    for k,r in enumerate(order): out[root==r]=k
    return out

# Split triangles along the plane n·p=d so finishes can change along a clean line.
def cut(tri,n,d):
    P,Q,U,C=tri;n=np.array(n,'f4');side=P@n-d
    whole=(side>=-1e-5).all(1)|(side<=1e-5).all(1);keep=[a[whole] for a in tri];new=[[],[],[],[]]
    for p,q,u,c,s in zip(P[~whole],Q[~whole],U[~whole],C[~whole],side[~whole]):
        for sign in (1,-1):
            poly=[]
            for i in range(3):
                j=(i+1)%3;a,b=s[i]*sign,s[j]*sign
                if a>=0: poly.append((p[i],q[i],u[i],c[i]))
                if (a>0>b) or (a<0<b):
                    t=a/(a-b);poly.append(tuple(x[i]+(x[j]-x[i])*t for x in (p,q,u,c)))
            for k in range(1,len(poly)-1):
                for store,vals in zip(new,zip(poly[0],poly[k],poly[k+1])): store.append(vals)
    return [np.concatenate([k,np.array(v,'f4').reshape(-1,*k.shape[1:])]) for k,v in zip(keep,new)]

# A thin ribbon along the outer rim of a panel, laid just above it: the shut line.
def seam(tri,width,lift,skip=lambda a,b:False):
    P,Q,_,_=tri;count={};K=np.round(P,2)+0.
    for i in range(len(P)):
        k=[tuple(c) for c in K[i].tolist()]
        for a,b in ((0,1),(1,2),(2,0)):
            e=(k[a],k[b]) if k[a]<k[b] else (k[b],k[a]);count.setdefault(e,[]).append((i,a,b))
    out=[[],[]]
    for hits in count.values():
        if len(hits)>1: continue
        i,a,b=hits[0];p,q=P[i][a],P[i][b];u,v=Q[i][a],Q[i][b]
        if skip(p,q) or np.linalg.norm(q-p)<1e-6: continue
        along=(q-p)/np.linalg.norm(q-p);r=[]
        for point,n in ((p,u),(q,v)):
            side=np.cross(n,along);side/=max(np.linalg.norm(side),1e-9);r.append([point+n*lift-side*width,point+n*lift+side*width])
        out[0]+=[(r[0][0],r[1][0],r[1][1]),(r[0][0],r[1][1],r[0][1])];out[1]+=[(u,v,v),(u,v,u)]
    p=np.array(out[0],'f4').reshape(-1,3,3);return [p,np.array(out[1],'f4').reshape(-1,3,3),np.zeros((len(p),3,2),'f4'),np.zeros((len(p),3,3),'f4')+.004]
groups={}
def put(name,tri):
    if len(tri[0]): groups.setdefault(name,[]).append([a.astype('f4') for a in tri])
class Tools: pass
kit=Tools();kit.np=np;kit.bpy=bpy;kit.soup=soup;kit.islands=islands;kit.cut=cut;kit.put=put;kit.sample=sample;kit.seam=seam;kit.lite=bool(lite);kit.level=lite[0] if lite else ''
frame=load('table').run(kit,plan) if hasattr(plan,'table') else plan.build(kit)          # {'scale','origin':(x,y,z of the road point midway between the axles),'axes'}
A=np.array(frame['axes'],'f4') # rows: model directions of game x (forward), y (up), z (right)
s=frame['scale'];O=np.array(frame['origin'],'f4');hub=frame.get('hub')
head={'groups':[],'credit':plan.credit,**frame.get('head',{})};blob=b''
flip=np.linalg.det(A)<0
parts={}
for name,list_ in groups.items():
    P,Q,U,C=[np.concatenate([t[i] for t in list_]) for i in range(4)]
    wheel=name.startswith('wheel.')
    P=((P-(np.array(hub,'f4') if wheel else O))@A.T)*s;Q=Q@A.T
    if not wheel: P[...,1]-=REST
    if flip: P,Q,U,C=[a[:,::-1] for a in (P,Q,U,C)]
    parts[name]=(P,Q,U,C)
for name,(P,Q,U,C) in sorted(parts.items()):
    P=P.reshape(-1,3);Q=Q.reshape(-1,3);U=U.reshape(-1,2);C=C.reshape(-1,3)
    lo=P.min(0);span=max(float((P.max(0)-lo).max()),1e-6)
    qp=np.round((P-lo)/span*65535).astype('u2');Q/=np.maximum(np.linalg.norm(Q,axis=1,keepdims=True),1e-9);# Directions are folded onto a square (octahedral) and kept to 1/4095: coarser steps show as breaks in reflections.
    f=Q/np.maximum(np.abs(Q).sum(1,keepdims=True),1e-9);e=f[:,[0,2]].copy();under=f[:,1]<0;e[under]=(1-np.abs(f[under][:,[2,0]]))*np.where(f[under][:,[0,2]]<0,-1,1);qn=np.round((e*.5+.5)*4095).astype('u2')
    keys=[qp.astype('i4'),qn.astype('i4')]
    uv=name in plan.textured;colour=name in plan.coloured
    if uv: ub=U.min(0);us=max(float((U.max(0)-ub).max()),1e-6);qu=np.round((U-ub)/us*65535).astype('u2');keys.append(qu.astype('i4'))
    if colour: qc=np.round(np.sqrt(np.clip(C,0,1))*63).astype('u1')*4;keys.append(qc.astype('i4'))
    _,first,index=np.unique(np.concatenate(keys,1),axis=0,return_index=True,return_inverse=True);index=index.ravel()
    tri=index.reshape(-1,3);tri=tri[(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,0]!=tri[:,2])]
    # Number the vertices in drawing order: neighbours then compress well.
    used,where=np.unique(tri.ravel(),return_index=True);order=used[np.argsort(where)]
    remap=np.empty(len(first),'i4');remap[order]=np.arange(len(order));tri=remap[tri];pick=first[order]
    g={'name':name,'fold':1,'v':len(pick),'t':len(tri),'lo':[round(float(x),5) for x in lo],'span':round(span,6)}
    delta=lambda a:np.diff(a.astype('i4'),axis=0,prepend=0).astype(a.dtype).T.copy(order='C')
    split=lambda a:np.frombuffer(a.tobytes(),'u1').reshape(-1,2).T.tobytes()
    blob+=split(delta(qp[pick]))+split(delta(qn[pick]))
    if uv: g['uv']=[float(ub[0]),float(ub[1]),us];blob+=split(delta(qu[pick]))
    if colour: g['c']=1;blob+=delta(qc[pick]).tobytes()
    big=len(pick)>65535;ix=tri.ravel().astype('i4');d=np.diff(ix,prepend=0);z=((d<<1)^(d>>31)).astype('u4');g['wide']=int(big)
    blob+=np.frombuffer(z.tobytes(),'u1').reshape(-1,4).T[:3].tobytes()
    head['groups'].append(g)
    print('GROUP %-14s %6d verts %6d tris  x %.2f..%.2f y %.2f..%.2f z %.2f..%.2f'%(name,len(pick),len(tri),*[v for i in range(3) for v in (P[:,i].min(),P[:,i].max())]))
h=json.dumps(head,separators=(',',':')).encode();h+=b' '*(-len(h)%4)
data=zlib.compress(struct.pack('<I',len(h))+h+blob,9)
open(out,'wb').write(data);print('WROTE',out,len(data),'bytes',sum(g['t'] for g in head['groups']),'tris')
load('retag').mend(car,out) # the roof gets its own finish, and panels that were built inside out are turned over
