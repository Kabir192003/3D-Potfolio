# Converts a car from a table that says which finish each material of the model gets.
# Used by convert.py for plan files that define `table` instead of `build`.
#   front   direction the car faces in the model: '-y', '+y', '-x' or '+x'
#   real    wheelbase, tyre radius, width without mirrors and height of the real car in metres; a width or
#           height of 0 keeps that of the model
#   table   {material or 'obj:start of object name': finish}. A finish is a group name,
#           'drop', (group, colour), or a list of (test(x,y,z), finish) tried in order.
#           A test with whole=True takes loose parts that pass completely, never a piece of a panel. A test with an
#           edge(x,y,z) function has the triangles cut where it passes zero.
#           A function of (red, green, blue, roughness) picks the finish by colour, for models
#           that keep many finishes in one small picture.
#           Tests get metres: x forward from the middle of the wheelbase, y up from the road, z right.
#   only    optional test(object name, low corner, high corner) in model units: pieces to use
#   axle    'front' or 'rear': which right-hand wheel to copy (use one that is not steered)
#   cabin   True builds seats and a dashboard for models without an interior
#   inner   half the width of the cabin that is built, where mirrors of glass mislead the measuring
#   hollow  True drops every triangle that cannot be seen from outside, looking through the windows
#   detail  {finish or (finish, colour): how much more or less of the triangles it gets}
#   disc    radius of the brake discs, for models whose discs are missing or plain
#   owndisc True keeps the model's own brake discs
#   yaw     degrees to turn the model to the left, for one that stands askew in its file
#   smooth  work out new shading, for models exported with flat faces; edges sharper than this many degrees stay
#   upright True stands the wheel straight, for models whose wheels lean
#   most    {finish: most triangles it may keep in the full body}
#   inside  most triangles of cabin and underside together
import math,json
import os
import numpy as np
BLACK=(.022,.023,.026);DARK=(.05,.052,.056)
weight={'paint':2.6,'accent':2,'roof':2,'carbon':1.5,'gloss':1.2,'chrome':1,'satin':1,'glass':1.5,'matte':1,'lens':1,'taillens':1,'lamp':.9,'red':.9,'amber':.8,'whip':1}

# Most triangles of the light body, of the full one outside and inside, and of one full rim.
SKIN,INSIDE,RIM=900000,220000,45000
# WHOLE=1 keeps every triangle of the original, for the Mac app.
WHOLE=bool(os.environ.get('WHOLE'))
if WHOLE: SKIN=INSIDE=RIM=10**9
LITE={'lite':56000,'mid':15000,'far':3400}
WHEEL={'lite':(3200,300,500,72),'mid':(1100,90,160,30),'far':(150,1,40,12)} # rim, caliper, other parts, steps round the tyre
def run(k,plan):
    bpy=k.bpy;import mathutils;from mathutils.bvhtree import BVHTree;Vec=mathutils.Vector;bary=mathutils.geometry.barycentric_transform;lite=k.lite;level=k.level;crowd=level in ('mid','far')
    f={'-y':(0,-1,0),'+y':(0,1,0),'-x':(-1,0,0),'+x':(1,0,0)}[plan.front];A=np.array([f,(0,0,1),np.cross(f,(0,0,1))],'f4');askew=np.radians(getattr(plan,'yaw',0));A=(np.array([[np.cos(askew),0,-np.sin(askew)],[0,1,0],[np.sin(askew),0,np.cos(askew)]])@A).astype('f4')
    base,tyre,width,height=plan.real;only=getattr(plan,'only',None);table=plan.table
    soups=[]
    for o in [o for o in bpy.context.scene.objects if o.type=='MESH']:
        corners=np.array([list(o.matrix_world@mathutils.Vector(c)) for c in o.bound_box])
        if only and not only(o.name,corners.min(0),corners.max(0)): continue
        p,q,uv,slot,mats=k.soup(o)
        for i in range(max(1,len(mats))):
            m=slot==i;name=mats[i].name if i<len(mats) and mats[i] else '-'
            if not m.any(): continue
            key=next((t for t in table if t.startswith('obj:') and o.name.startswith(t[4:])),name)
            if key in table and callable(table[key]):
                rule=table[key];tone=np.round(np.concatenate([k.sample(mats[i],uv[m].mean(1)),k.sample(mats[i],uv[m].mean(1),1)[:,1:2]],1),2)
                kinds,which=np.unique(tone,axis=0,return_inverse=True);which=which.ravel()
                for n,t in enumerate(kinds.tolist()):
                    g=rule(*t);key='packed:'+str(g);table[key]=g;w=which==n;soups.append((key,p[m][w]@A.T,q[m][w]@A.T))
                continue
            if key not in table: print('NOT IN TABLE',name,o.name,int(m.sum()));continue
            soups.append((key,p[m]@A.T,q[m]@A.T))
    if hasattr(plan,'smooth'): soups=[(key,p,rounded(p,q,plan.smooth,np)) for key,p,q in soups]
    has=lambda rule,g:rule==g or isinstance(rule,tuple) and rule[0]==g or isinstance(rule,list) and any(has(r,g) for _,r in rule)
    # The wheels: four clusters of rim triangles.
    rim=np.concatenate([p for key,p,_ in soups if has(table[key],'wheel.rim')]).reshape(-1,3)
    limit=getattr(plan,'rimtest',None)
    if limit: rim=rim[limit(rim)]
    midx=(rim[:,0].min()+rim[:,0].max())/2;midz=(rim[:,2].min()+rim[:,2].max())/2;c={}
    for a in (0,1):
        for s in (0,1):
            m=((rim[:,0]>midx)==bool(a))&((rim[:,2]>midz)==bool(s));v=rim[m];c[a,s]=(v.min(0)+v.max(0))/2
    print('HUBS',{k_:[round(float(x),3) for x in v] for k_,v in c.items()})
    scale=base/((c[1,0][0]+c[1,1][0]-c[0,0][0]-c[0,1][0])/2)
    hubx=(c[1,0][0]+c[1,1][0]+c[0,0][0]+c[0,1][0])/4
    rubber=np.concatenate([p for key,p,_ in soups if has(table[key],'wheel.tyre')]).reshape(-1,3)
    pick=c[1 if getattr(plan,'axle','front')=='front' else 0,1]
    if getattr(plan,'upright',False): # turn everything in this wheel about its hub until the axle is level
        v=rim[(np.hypot(rim[:,0]-pick[0],rim[:,1]-pick[1])*scale<tyre)&(abs(rim[:,2]-pick[2])*scale<.3)];a=np.linalg.eigh(np.cov((v-v.mean(0)).T))[1][:,0];a=a*np.sign(a[2]);print('LEANS %.1f and %.1f degrees'%tuple(np.degrees(a[1::-1])))
        c_=np.cross(a,(0,0,1));K=np.array([[0,-c_[2],c_[1]],[c_[2],0,-c_[0]],[-c_[1],c_[0],0]]);turn=(np.eye(3)+K+K@K/(1+a[2])).astype('f4')
        for i,(key,p,q) in enumerate(soups):
            if not any(has(table[key],'wheel.'+n) for n in ('rim','tyre','dark','bright','disc','caliper')): continue
            d=p.mean(1)-pick;m=(np.hypot(d[:,0],d[:,1])*scale<tyre*1.08)&(abs(d[:,2])*scale<.3)
            if m.any(): p=p.copy();q=q.copy();p[m]=(p[m]-pick)@turn.T+pick;q[m]=q[m]@turn.T;soups[i]=(key,p,q)
        rim=np.concatenate([p for key,p,_ in soups if has(table[key],'wheel.rim')]).reshape(-1,3);rubber=np.concatenate([p for key,p,_ in soups if has(table[key],'wheel.tyre')]).reshape(-1,3)
        if limit: rim=rim[limit(rim)]
    # Tyre size: the outermost points round the hub, near its middle.
    d=rubber-pick;r=np.hypot(d[:,0],d[:,1])*scale;near=(r<tyre*1.25)&(abs(d[:,2])*scale<.22);R=float(np.percentile(r[near],99.7))
    # The hub is the middle of the tyre, so the game's track is the real one.
    for a in c: v=rubber[np.hypot(rubber[:,0]-c[a][0],rubber[:,1]-c[a][1])*scale<tyre*1.1];v=v[(v[:,2]>midz)==(a[1]==1)];c[a][2]=np.percentile(v[:,2],[.5,99.5]).mean()
    # The road lies one real tyre radius below the hubs, so the wheels sit where the game puts them.
    O=np.array([hubx,pick[1]-tyre/scale,midz],'f4')
    # Width and height are matched to the real car too. The width is taken low down, below the mirrors.
    shell=(np.concatenate([p for key,p,_ in soups if has(table[key],'paint')]).reshape(-1,3)-O)*scale
    tall=shell[:,1].max();low=np.abs(shell[shell[:,1]<tall*.5][:,2]).max()*2
    fit=lambda real,have:float(np.clip(real/have,.92,1.08)) if real else 1.;scale=np.array([scale,scale*fit(height,tall),scale*fit(width,low)],'f4')
    print('SCALE',scale,'tyre %.3f (real %.3f) width %.3f (%.3f) height %.3f (%.3f) track %.3f'%(R,tyre,low,width,tall,height,(c[0,1][2]-c[0,0][2])*scale[2]))
    # Rim radius: everything between it and the tread is tyre, everything inside is wheel.
    e=(rim-pick)*scale;e=e[(np.hypot(e[:,0],e[:,1])<R)&(abs(e[:,2])<.26)];lip=float(np.percentile(np.hypot(e[:,0],e[:,1]),99.8));print('RIM %.3f'%lip)
    hub=(pick-O)*scale;out={};wheel={};plate={}
    def colour(rule): return rule if isinstance(rule,tuple) else (rule,BLACK)
    for key,p,q in soups:
        P=(p-O)*scale;q=q/scale;q/=np.maximum(np.linalg.norm(q,axis=2,keepdims=True),1e-9)
        rule=table[key];parts=[]
        if isinstance(rule,list):
            for test,_ in rule:
                if hasattr(test,'edge'): P,q=sliced(P,q,test.edge,np)
        C=P.mean(1)
        if isinstance(rule,list):
            left=np.ones(len(P),bool)
            for test,g in rule:
                m=np.broadcast_to(np.asarray(test(C[:,0],C[:,1],C[:,2])),left.shape)
                if getattr(test,'whole',False): # only loose parts that pass with every face
                    part=pieces(P,np);m=(np.bincount(part,~m)==0)[part]
                m=left&m;left&=~m;parts.append((colour(g),m))
        else: parts=[(colour(rule),np.ones(len(P),bool))]
        for (g,col),m in parts:
            if g=='drop' or not m.any(): continue
            if g=='plate':
                for s in (0,1):
                    w=m&((C[:,0]>0)==bool(s))
                    if w.any(): plate.setdefault(s,[]).append(P[w])
                continue
            if g.startswith('wheel.'):
                d=C-hub;near=(np.hypot(d[:,0],d[:,1])<R*1.03)&(abs(d[:,2])<.26)&m
                if g=='wheel.tyre': # hub caps often share the tyre's material
                    core=near&(np.hypot(d[:,0],d[:,1])<lip*.55)&(d[:,2]>-.02)
                    if core.any(): wheel.setdefault('wheel.dark',[]).append((P[core]-hub,q[core]));near&=~core
                if near.any(): wheel.setdefault(g,[]).append((P[near]-hub,q[near]))
                # Whatever else shares the material, such as wheel arch liners, is dark plastic.
                far=m.copy()
                for a in c.values():
                    e=C-(a-O)*scale;far&=~((np.hypot(e[:,0],e[:,1])<R*1.06)&(abs(e[:,2])<.3))
                if far.any(): out.setdefault(('matte',BLACK),[]).append((P[far],q[far]))
            else: out.setdefault((g,col),[]).append((P[m],q[m]))
    if getattr(plan,'floor',False): floor(out,[(a-O)*scale for a in c.values()],tyre,np)
    if crowd: # badges, bolts and buttons are smaller than a pixel from across the street
        least={'mid':.05,'far':.2}[level]
        for g,l in [*out.items(),*[(g,l) for g,l in wheel.items() if g!='wheel.tyre']]:
            for i,(P,Q) in enumerate(l):
                part=pieces(P,np);n=part.max()+1;lo=np.full((n,3),9.);hi=-lo;np.minimum.at(lo,part,P.min(1));np.maximum.at(hi,part,P.max(1))
                keep=((hi-lo).max(1)>=(least*.5 if g[0] in ('lamp','red','taillens','lens') else least))[part];l[i]=(P[keep],Q[keep])
            l[:]=[t for t in l if len(t[0])]
        for d in (out,wheel):
            for g in [g for g in d if not d[g]]: del d[g]
    if getattr(plan,'hollow',False) or crowd: hollow(out,wheel,hub,[(a-O)*scale for a in c.values()],np,crowd)
    def thin(P,Q,n,even=0):
        # Weld, collapse to n triangles, then take the shading from the nearest point of the original.
        v,ix=np.unique(np.round(P.reshape(-1,3)*2e4).astype('i8'),axis=0,return_inverse=True);v=v/2e4;t=ix.reshape(-1,3)
        ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2]);t=t[ok];P=P[ok];Q=Q[ok]
        tree=BVHTree.FromPolygons(P.reshape(-1,3).tolist(),np.arange(len(P)*3).reshape(-1,3).tolist())
        if len(t)<=n and not even: return P,Q
        me=bpy.data.meshes.new('x');me.from_pydata(v.tolist(),[],t.tolist());me.validate();o=bpy.data.objects.new('x',me);bpy.context.scene.collection.objects.link(o)
        mod=o.modifiers.new('d','DECIMATE');mod.ratio=min(1,n/len(t));mod.use_collapse_triangulate=True
        ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();ev.calc_loop_triangles()
        co=np.empty(len(ev.vertices)*3,'f4');ev.vertices.foreach_get('co',co);co=co.reshape(-1,3);tr=np.empty(len(ev.loop_triangles)*3,'i4');ev.loop_triangles.foreach_get('vertices',tr);tr=tr.reshape(-1,3)
        bpy.data.objects.remove(o)
        if even: co,tr=evenly(co,tr,even,tree,np)
        N=co[tr];fn=np.cross(N[:,1]-N[:,0],N[:,2]-N[:,0]);good=np.linalg.norm(fn,axis=1)>1e-12;N=N[good];fn=fn[good]
        if not len(N): return P[:0],Q[:0]
        fn/=np.linalg.norm(fn,axis=1,keepdims=True)
        # A sliver's own direction means little, so it goes by the faces around it.
        e=np.stack([N[:,1]-N[:,0],N[:,2]-N[:,1],N[:,0]-N[:,2]],1);big=np.linalg.norm(np.cross(e[:,0],e[:,1]),axis=1);thinness=big/np.maximum(np.linalg.norm(e,axis=2).max(1),1e-9)
        _,at=np.unique(np.round(N.reshape(-1,3)*2e4).astype('i8'),axis=0,return_inverse=True);at=at.ravel();sum_=np.stack([np.bincount(at,np.repeat(fn[:,i]*big,3)) for i in range(3)],1)
        near=sum_[at].reshape(-1,3,3).sum(1);near/=np.maximum(np.linalg.norm(near,axis=1,keepdims=True),1e-9);face=np.where((thinness<.003)[:,None],near,fn)
        mid=N.mean(1,keepdims=True);at=(N*.94+mid*.06).reshape(-1,3)
        def normal(loc,j): return bary(loc,*map(Vec,P[j]),*map(Vec,Q[j])).normalized()
        def work(first,last):
            part=np.empty((last-first,3),'f4');ways=face[first//3:(last+2)//3].tolist()
            for i,point in enumerate(at[first:last].tolist()):
                loc,_,j,far=tree.find_nearest(point);n=normal(loc,j);f=Vec(ways[i//3]);fit=abs(n@f)
                # At the edge of a panel the folded metal behind it can be nearer than the panel. Take the surface that faces the same way.
                if fit<.8:
                    best=far+.02*(1-fit)
                    for loc,_,j,d in tree.find_nearest_range(point,far+.01):
                        if d>=best: continue
                        m=normal(loc,j);score=d+.02*(1-abs(m@f))
                        if score<best: best=score;n=m
                part[i]=n
            return part
        S=shared(len(at),work,np)
        S=S.reshape(-1,3,3)
        # Panels have two sides close together: keep the side this face looks to.
        turn=(S*face[:,None]).sum(2);S=np.where((turn<-.2)[...,None],-S,S);S=np.where((abs(turn)<.2)[...,None],face[:,None]*np.sign(turn+1e-9)[...,None],S)
        N=N.astype('f4');S=share_normals(N,S.astype('f4'),np);return N,polish(N,S,np) if even else S
    def sheet(P,cell=.012,close=3):
        # A mesh grille becomes one smooth panel in its place, and the game draws the holes.
        pts=[P[:,0],P[:,1],P[:,2],P.mean(1)];pts=np.concatenate(pts);side=np.sign(np.median(pts[:,0]));lo=pts[:,1:].min(0)-cell*4;g=np.floor((pts[:,1:]-lo)/cell).astype(int);h,w=g.max(0)+6
        top=np.full((h,w),-9.,'f4');np.maximum.at(top,(g[:,0],g[:,1]),pts[:,0]*side);on=top>-8
        def grow(a,n,op):
            for _ in range(n):
                b=a.copy()
                for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)): b=op(b,np.roll(a,(dy,dx),(0,1)))
                a=b
            return a
        full=grow(grow(on,close,np.logical_or),close,np.logical_and)
        z=np.where(on,top,0);n=on.astype('f4')
        for _ in range(close*3): # spread the depth into the holes and smooth it
            zz=z.copy();nn=n.copy()
            for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)): zz+=np.roll(z,(dy,dx),(0,1));nn+=np.roll(n,(dy,dx),(0,1))
            z=np.where(nn>0,zz/np.maximum(nn,1e-6),0);n=(nn>0).astype('f4')
        step=2;T=[]
        ys,xs=np.nonzero(full[:-step,:-step]&full[step:,:-step]&full[:-step,step:]&full[step:,step:])
        keep=(ys%step==0)&(xs%step==0);ys,xs=ys[keep],xs[keep];V=lambda y,x:np.stack([z[y,x]*side-.004*side,lo[0]+(y+.5)*cell,lo[1]+(x+.5)*cell],1)
        a,b,c_,d=V(ys,xs),V(ys,xs+step),V(ys+step,xs+step),V(ys+step,xs);T=np.concatenate([np.stack([a,b,c_],1),np.stack([a,c_,d],1)]).astype('f4')
        n_=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);n_/=np.maximum(np.linalg.norm(n_,axis=1,keepdims=True),1e-9);n_*=np.sign(n_[:,:1]*side+1e-9);return T,np.repeat(n_[:,None],3,1)
    # The full body keeps the model's own triangles and shading outside, and simplifies the cabin and underside
    # if they are very heavy. The light one, for rivals and shadows, is simplified throughout.
    count={g:sum(len(p) for p,_ in l) for g,l in out.items() if g[0]!='grille'};detail=getattr(plan,'detail',{})
    share={g:n**.62*weight.get(g[0],1)*detail.get(g,detail.get(g[0],1)) for g,n in count.items()};quota={}
    for inside in (False,True):
        todo={g:v for g,v in share.items() if lite or (g[0]=='matte')==inside};left=LITE[level] if lite else INSIDE if WHOLE else getattr(plan,'inside',INSIDE) if inside else SKIN
        if lite and inside: break
        while todo: # parts with fewer triangles than their share leave the rest to the others
            total=sum(todo.values());full=[g for g in todo if count[g]<=left*todo[g]/total]
            if not full: quota.update({g:int(left*v/total) for g,v in todo.items()});break
            for g in full: quota[g]=count[g];left-=count[g];del todo[g]
    if not lite and not WHOLE: quota={g:min(n,getattr(plan,'most',{}).get(g[0],n)) for g,n in quota.items()}
    print('QUOTA',{str(g):[count[g],quota[g]] for g in quota})
    put=lambda g,P,Q,col=BLACK,U=None:k.put(g,[P,Q,np.zeros((len(P),3,2),'f4') if U is None else U,np.broadcast_to(np.array(col,'f4'),P.shape).copy()])
    for (g,col),l in sorted(out.items(),key=lambda x:str(x[0])):
        P=np.concatenate([a for a,_ in l]);Q=np.concatenate([b for _,b in l])
        if g=='grille':
            for part in split(P,np): put('grille',*sheet(part))
        else: put(g,*thin(P,Q,quota[g,col],{'paint':.075,'accent':.075,'roof':.075,'carbon':.09,'gloss':.09,'glass':.11}.get(g,0) if level=='lite' else 0),col)
    around={'mid':24,'far':10}.get(level,56)
    for g,l in wheel.items():
        P=np.concatenate([a for a,_ in l]);Q=np.concatenate([b for _,b in l])
        if g=='wheel.tyre': *t,tread=lathe(P,R,tyre,lip,np,WHEEL.get(level,(0,0,0,72))[3]);put(g,*t);continue
        P=P*tyre/R
        if g=='wheel.disc' and not getattr(plan,'owndisc',False): put(g,*disc(P,np,around));continue
        put(g,*thin(P,Q,({'wheel.rim':WHEEL[level][0],'wheel.caliper':WHEEL[level][1]} if lite else {'wheel.rim':RIM,'wheel.caliper':6000}).get(g,WHEEL[level][2] if lite else 12000)))
    if getattr(plan,'disc',0):
        at=np.median(np.concatenate([p for p,_ in wheel['wheel.caliper']]).reshape(-1,3)[:,2])*tyre/R if 'wheel.caliper' in wheel else -.05
        a=np.linspace(0,2*np.pi,40);ring=np.stack([np.cos(a)*plan.disc,np.sin(a)*plan.disc,np.full(40,at)],1).astype('f4');put('wheel.disc',*disc(ring[None,:39].reshape(-1,3,3),np,around))
    if getattr(plan,'cabin',False) and not crowd: cabin(k,out,put,base*.5,np,getattr(plan,'inner',9))
    # Where the model carries its number plates, for the game's own.
    plates=[]
    for P in [np.concatenate(l) for l in plate.values()]:
        v=P.reshape(-1,3);lo,hi=np.percentile(v,1,axis=0),np.percentile(v,99,axis=0);s=1 if lo[0]>0 else -1
        n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]).sum(0);n*=np.sign(n[0]*s) if n[0] else 1;tilt=float(np.arctan2(n[1],abs(n[0]))) if abs(n[0])>1e-9 else 0
        plates.append([round(float(x),4) for x in ((hi[0] if s>0 else lo[0])+s*.006,(lo[1]+hi[1])/2-.8,min(hi[2]-lo[2],.52),min(hi[1]-lo[1],.16),-max(-.6,min(.6,tilt)),s)])
    print('PLATES',plates)
    return {'scale':1,'origin':(0,0,0),'hub':(0,0,0),'axes':np.eye(3),'head':{'plates':plates,'tread':tread,'slim':getattr(plan,'slim',1)}}

# A dark floor and the inside of each wheel arch, for models whose own underbody is left out. The floor
# follows the outline and the lower edge of the body, a little inside both, so no corner of it comes into view.
def floor(out,hubs,tyre,np,n=14):
    body=np.concatenate([p for (g,_),l in out.items() if g=='paint' for p,_ in l]).reshape(-1,3)
    skin=np.concatenate([np.concatenate([p,p.mean(1,keepdims=True)],1) for (g,_),l in out.items() if g not in ('glass','lens','taillens','lamp','whip') for p,_ in l]).reshape(-1,3)
    side=max(abs(h[2]) for h in hubs)-.02;sill=float(np.percentile(body[abs(body[:,0])<.6][:,1],.5))+.05;R=tyre*1.17;inner=side-.24;T=[];N=[]
    def quad(a,b,c,d,way): T.extend([(a,b,c),(a,c,d)]);N.extend([(way,)*3]*2)
    low=skin[skin[:,1]<sill+.42];front,back=np.percentile(low[:,0],99.7)-.10,np.percentile(low[:,0],.3)+.10
    beside=lambda x:any(abs(x-h[0])<R for h in hubs)
    ends=[v for h in hubs for v in (h[0]-R,h[0]+R)];cuts=sorted({round(float(v),3) for v in [*np.linspace(back,front,64),*ends] if back<=v<=front})
    def edge(x): # half the width and the height of the lower edge of the body here
        near=low[abs(low[:,0]-x)<.05];
        if len(near)<8: return 0,sill
        w=np.percentile(abs(near[:,2]),98)-.07;mid=near[abs(near[:,2])<max(w,.2)]
        # Between the axles the sills set the height. Beyond them the bumpers curve up.
        y=sill if abs(x)<max(abs(h[0]) for h in hubs)+R*.6 or len(mid)<8 else max(sill,float(np.percentile(mid[:,1],3))+.03)
        return max(0,min(side,w)),y
    rows=[(x,*edge(x)) for x in cuts]
    for (x0,w0,y0),(x1,w1,y1) in zip(rows,rows[1:]):
        if beside((x0+x1)/2): w0=min(w0,inner);w1=min(w1,inner)
        if min(w0,w1)>.05: quad((x0,y0,-w0),(x1,y1,-w1),(x1,y1,w1),(x0,y0,w0),(0,-1,0))
    for h in hubs:
        s=np.sign(h[2]);out_=side*s;in_=inner*s;a=np.linspace(-.12,np.pi+.12,n+1);ring=[(h[0]+np.cos(t)*R,max(sill,h[1]+np.sin(t)*R)) for t in a]
        for (x0,y0),(x1,y1),t in zip(ring,ring[1:],(a[1:]+a[:-1])/2):
            quad((x0,y0,in_),(x1,y1,in_),(x1,y1,out_),(x0,y0,out_),(-np.cos(t),-np.sin(t),0));quad((x0,sill,in_),(x1,sill,in_),(x1,y1,in_),(x0,y0,in_),(0,0,s))
    print('FLOOR sill %.3f from %.2f to %.2f, ends %s %s'%(sill,back,front,np.round(rows[1],2),np.round(rows[-2],2)))
    P=np.array(T,'f4');Q=np.array(N,'f4');turn=(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0])*Q[:,0]).sum(1)<0;P[turn]=P[turn][:,::-1];out.setdefault(('matte',(.013,.013,.014)),[]).append((P,Q))

# Drops what cannot be seen from outside. Points spread over every surface are drawn into depth pictures
# from all round the car, with the glass left out. Small cells stay when any point in or next to them shows.
# For traffic the windows are dark, and hide the cabin too.
def hollow(out,wheel,hub,hubs,np,dark=False,step=.011,cell=.03):
    rng=np.random.default_rng(1);pts=[];own=[];n=0;order=[]
    clear={'lens','taillens'} if dark else {'glass','lens','taillens'};items=[(g,i,p) for g,l in out.items() for i,(p,_) in enumerate(l)]
    for g,i,p in items:
        area=np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1)/2;m=np.maximum(1,np.ceil(area/step**2)).astype(int);t=np.repeat(np.arange(len(p)),m)
        u,v=rng.random((2,len(t)));f=u+v>1;u[f],v[f]=1-u[f],1-v[f];q=p[t,0]+(p[t,1]-p[t,0])*u[:,None]+(p[t,2]-p[t,0])*v[:,None]
        order.append((g,i,n,len(p)));pts.append(q.astype('f4'));own.append(t+n);n+=len(p)
    for g,l in wheel.items(): # the wheels hide things too
        for h in hubs: pts+=[(p.reshape(-1,3)*[1,1,np.sign(h[2])]+h).astype('f4') for p,_ in l];own+=[np.full(len(p)*3,-1) for p,_ in l]
    blind=np.zeros(n,bool)
    for g,i,a,m in order: blind[a:a+m]=g[0] in clear
    P=np.concatenate(pts);own=np.concatenate(own);solid=(own<0)|~blind[own];P=P[solid];own=own[solid];seen=np.zeros(n,bool);seen|=blind
    for up in (-14,3,14,28,50,82):
        for a in np.arange(0,360,15 if up<50 else 45 if up<80 else 180)+up:
            az,el=np.radians(a),np.radians(up);d=np.array([np.cos(az)*np.cos(el),np.sin(el),np.sin(az)*np.cos(el)]);r=np.cross(d,[0,1,0]);r/=np.linalg.norm(r);w=np.cross(r,d)
            x,y,z=(P@r.astype('f4')),(P@w.astype('f4')),(P@d.astype('f4'));px=step*1.5;ix=((x-x.min())/px).astype(int);iy=((y-y.min())/px).astype(int);W=ix.max()+1;k=iy*W+ix
            top=np.full(W*(iy.max()+1),-99.,'f4');np.maximum.at(top,k,z);hit=own[z>top[k]-.012];seen[hit[hit>=0]]=True
    gone=kept=0;around=np.array([(x,y,z) for x in (-1,0,1) for y in (-1,0,1) for z in (-1,0,1)]);code=lambda c:c[:,0]*1000000+c[:,1]*1000+c[:,2]
    for g,i,a,m in order:
        p,q=out[g][i];c=np.floor(p.mean(1)/cell).astype(int)+500;s=np.unique(c[seen[a:a+m]],axis=0)
        # Neighbouring cells stay too, so no torn edge comes into view. Small pieces stay or go whole.
        keep=np.isin(code(c),np.unique(code((s[:,None]+around).reshape(-1,3)))) if len(s) else np.zeros(m,bool);part=pieces(p,np);n=part.max()+1
        lo=np.full((n,3),9.);hi=-lo;np.minimum.at(lo,part,p.min(1));np.maximum.at(hi,part,p.max(1));small=(hi-lo).max(1)<.3;share=np.bincount(part,seen[a:a+m],n)/np.maximum(np.bincount(part,minlength=n),1)
        keep=np.where(small[part],share[part]>.06,keep);out[g][i]=(p[keep],q[keep]);gone+=int((~keep).sum());kept+=int(keep.sum())
    for g in list(out):
        out[g]=[t for t in out[g] if len(t[0])]
        if not out[g]: del out[g]
    print('HOLLOW kept',kept,'dropped',gone)

# Splits slow work on many points between processes: work(first,last) returns that part of the result.
def shared(n,work,np,most=6):
    import os,tempfile
    if n<30000: return work(0,n)
    step=-(-n//most//3)*3;jobs=[]
    for first in range(0,n,step):
        path=tempfile.mktemp('.npy');pid=os.fork()
        if not pid:
            try: np.save(path,work(first,min(n,first+step)));os._exit(0)
            except BaseException as e: print(e);os._exit(1)
        jobs.append((pid,path))
    out=[]
    for pid,path in jobs:
        assert os.waitpid(pid,0)[1]==0;out.append(np.load(path));os.remove(path)
    return np.concatenate(out)

# Numbers the connected pieces of a triangle soup.
def sliced(P,Q,edge,np):
    # Cuts triangles where edge(x,y,z) changes sign, so that a finish can end on a clean line inside a panel.
    # Large ones are quartered first, or a curve would turn into long straight chords.
    f=lambda p:np.asarray(edge(p[...,0],p[...,1],p[...,2]),float)
    for size in (.24,.12,.06,.03):
        wide=np.stack([np.linalg.norm(P[:,i]-P[:,i-1],axis=1) for i in range(3)],1).max(1);near=(abs(f(P)).min(1)<wide)&(wide>size)
        if not near.any(): continue
        def quarter(A):
            a,b,c=A[near,0],A[near,1],A[near,2];ab,bc,ca=(a+b)/2,(b+c)/2,(c+a)/2
            return np.concatenate([A[~near]]+[np.stack(t,1) for t in ((a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca))])
        P,Q=quarter(P),quarter(Q)
    v=f(P);up=(v>0).sum(1);cut=(up==1)|(up==2);keepP,keepQ=[P[~cut]],[Q[~cut]];P,Q,v=P[cut],Q[cut],v[cut]
    if len(P):
        lone=np.where((up[cut]==1)[:,None],v>0,v<=0).argmax(1);n=np.arange(len(P));i,j,k=lone,(lone+1)%3,(lone+2)%3
        s=(v[n,i]/(v[n,i]-v[n,j]))[:,None];t=(v[n,i]/(v[n,i]-v[n,k]))[:,None]
        for A,keep in ((P,keepP),(Q,keepQ)):
            a,b,c=A[n,i],A[n,j],A[n,k];ab,ac=a+(b-a)*s,a+(c-a)*t;keep+=[np.stack(x,1) for x in ((a,ab,ac),(ab,b,c),(ab,c,ac))]
    P,Q=np.concatenate(keepP).astype('f4'),np.concatenate(keepQ);Q=(Q/np.maximum(np.linalg.norm(Q,axis=2,keepdims=True),1e-9)).astype('f4');return P,Q
def pieces(P,np):
    _,v=np.unique(np.round(P.reshape(-1,3)*2e4).astype('i8'),axis=0,return_inverse=True);v=v.ravel().reshape(-1,3);n=v.max()+1;low=np.arange(n)
    while True:
        m=low[v].min(1);new=low.copy()
        for i in range(3): np.minimum.at(new,v[:,i],m);np.minimum.at(new,low[v[:,i]],m)
        new=new[new]
        if (new==low).all(): break
        low=new
    return np.unique(low[v[:,0]],return_inverse=True)[1].ravel()

# Splits every edge longer than `size` and puts the new points on the original surface. Smooth panels
# shrink to a few large triangles when simplified, and reflections would zigzag across those.
def evenly(co,tr,size,tree,np):
    for _ in range(5):
        e=np.stack([tr[:,[0,1]],tr[:,[1,2]],tr[:,[2,0]]],1);e.sort(2);span=np.linalg.norm(co[e[...,0]]-co[e[...,1]],axis=2)
        # Narrow strips stay as they are: only edges of broad triangles count, for both sides alike.
        broad=np.linalg.norm(np.cross(co[tr[:,1]]-co[tr[:,0]],co[tr[:,2]]-co[tr[:,0]]),axis=1)/np.maximum(span.max(1),1e-9)>size*.3
        key=e[...,0].astype('i8')*len(co)+e[...,1];long=(span>size)&np.isin(key,key[broad])
        if not long.any(): break
        pairs,back=np.unique(e[long],axis=0,return_inverse=True);mid=(co[pairs[:,0]]+co[pairs[:,1]])/2;reach=np.linalg.norm(co[pairs[:,0]]-co[pairs[:,1]],axis=1)*.05+.001
        for i,p in enumerate(mid.tolist()):
            hit=tree.find_nearest(p,float(reach[i]))
            if hit[0] is not None: mid[i]=hit[0]
        m=np.full(long.shape,-1);m[long]=len(co)+back.ravel();co=np.concatenate([co,mid.astype('f4')]);new=[tr[~long.any(1)]]
        for turn in range(3): # rotate each case so the first edge is split
            a,b,c=[tr[:,(turn+i)%3] for i in range(3)];x,y,z=[m[:,(turn+i)%3] for i in range(3)];one=(x>=0)&(y<0)&(z<0);two=(x>=0)&(y>=0)&(z<0)
            f=lambda k,*v:np.stack([w[k] for w in v],1)
            new+=[f(one,a,x,c),f(one,x,b,c),f(two,x,b,y),f(two,a,x,y),f(two,a,y,c)]
        k=(m>=0).all(1);a,b,c=tr.T;x,y,z=m.T;new+=[np.stack([w[k] for w in v],1) for v in ((a,x,z),(x,b,y),(z,y,c),(x,y,z))]
        tr=np.concatenate(new)
    return co,tr

# Evens out small ripples in the shading of smooth panels, across every edge that is not a crease.
def polish(P,Q,np,rounds=60,crease=.97):
    _,at=np.unique(np.concatenate([np.round(P.reshape(-1,3)*2e4),np.round(Q.reshape(-1,3)*400)],1).astype('i8'),axis=0,return_inverse=True);at=at.ravel();n=at.max()+1;q=np.zeros((n,3));q[at]=Q.reshape(-1,3)
    t=at.reshape(-1,3);e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);e.sort(1);e=np.unique(e,axis=0);e=e[e[:,0]!=e[:,1]];a,b=e.T
    v=np.zeros((n,3));v[at]=P.reshape(-1,3);near=1/np.maximum(np.linalg.norm(v[a]-v[b],axis=1),.004) # close neighbours count for more
    for _ in range(rounds):
        w=((q[a]*q[b]).sum(1)>crease)*near;sum_=np.stack([np.bincount(a,w*q[b,i],n)+np.bincount(b,w*q[a,i],n) for i in range(3)],1);m=np.bincount(a,w,n)+np.bincount(b,w,n)
        q+=np.where(m[:,None]>0,sum_/np.maximum(m,1e-9)[:,None]-q,0)*.6;q/=np.maximum(np.linalg.norm(q,axis=1,keepdims=True),1e-9)
    return q[at].reshape(Q.shape).astype('f4')

# New shading: at every corner the mean of the faces that meet there, leaving out those across a sharp edge.
def rounded(P,Q,sharp,np):
    face=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);face*=np.where((face*Q.mean(1)).sum(1)<0,-1,1)[:,None];size=np.linalg.norm(face,axis=1,keepdims=True);way=face/np.maximum(size,1e-12);far=np.cos(np.radians(sharp))
    reach=np.abs(P).max();_,at=np.unique(np.round(P.reshape(-1,3)/reach*4e4).astype('i8'),axis=0,return_inverse=True);order=np.argsort(at.ravel(),kind='stable');k=at.ravel()[order];w=way[order//3];f=face[order//3].astype('f8');total=f.copy()
    for s in range(1,24):
        i=np.nonzero((k[s:]==k[:-s])&((w[s:]*w[:-s]).sum(1)>far))[0]
        if len(i): np.add.at(total,i,f[i+s]);np.add.at(total,i+s,f[i])
    out=np.empty_like(total);out[order]=total/np.maximum(np.linalg.norm(total,axis=1,keepdims=True),1e-15);out=out.reshape(Q.shape);return np.where((size>1e-12)[:,None],out,Q).astype('f4')

# Corners that meet at a point with nearly the same normal get exactly the same one, so they can share a vertex.
def share_normals(P,Q,np):
    p=np.round(P.reshape(-1,3)*2e4).astype('i8');q=Q.reshape(-1,3);_,key=np.unique(p,axis=0,return_inverse=True);key=key.ravel();order=np.argsort(key,kind='stable');k=key[order];n=q[order].copy()
    for _ in range(2):
        total=n.copy()
        for s in range(1,14):
            m=(k[s:]==k[:-s])&((n[s:]*n[:-s]).sum(1)>.86);i=np.nonzero(m)[0]
            if not len(i): continue
            np.add.at(total,i,n[i+s]);np.add.at(total,i+s,n[i])
        n=total/np.maximum(np.linalg.norm(total,axis=1,keepdims=True),1e-9)
    out=np.empty_like(q);out[order]=n;return out.reshape(Q.shape)

# Front and rear pieces of one material are separate panels.
def split(P,np):
    m=P[:,:,0].mean(1)>0;return [a for a in (P[m],P[~m]) if len(a)>20]

# The tyre is turned from its own cross-section. u runs round it, v across from the outer to the inner bead.
def lathe(P,R,real,lip,np,around=72):
    v=P.reshape(-1,3);r=np.hypot(v[:,0],v[:,1]);z=v[:,2];lo,hi=np.percentile(z,.5),np.percentile(z,99.5);w=(hi-lo)
    bead=lip*.965;edge=[]
    n=15;zs=np.linspace(lo,hi,n)
    for a in zs:
        m=abs(z-a)<w/n*.75;edge.append(np.percentile(r[m],98) if m.sum()>8 else 0)
    edge=np.array(edge);mid=edge[n//2];edge=np.where(edge<bead,bead,edge);edge=np.minimum(edge,R);edge[3:-3]=np.maximum(edge[3:-3],R*.985)
    prof=[(bead,lo+w*.10),(bead+(edge[0]-bead)*.45,lo+w*.02)]+[(float(e),float(a)) for e,a in zip(edge,zs)]+[(bead+(edge[-1]-bead)*.45,hi-w*.02),(bead,hi-w*.10)]
    prof=np.array(prof);prof[:,0]*=real/R;prof=prof[::-1] # outer side (z right) first
    d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(prof,axis=0),axis=1))];d/=d[-1]
    a=np.linspace(0,2*np.pi,around+1);X=np.stack([prof[:,0][None]*np.cos(a)[:,None],prof[:,0][None]*np.sin(a)[:,None],np.broadcast_to(prof[:,1],(around+1,len(prof)))],2)
    t=np.gradient(prof,axis=0);nr,nz=-t[:,1],t[:,0];s=np.sign(nr[len(prof)//2]);nr,nz=nr*s,nz*s;N=np.stack([nr[None]*np.cos(a)[:,None],nr[None]*np.sin(a)[:,None],np.broadcast_to(nz,(around+1,len(prof)))],2);N/=np.maximum(np.linalg.norm(N,axis=2,keepdims=True),1e-9)
    U=np.stack(np.meshgrid(np.linspace(0,1,around+1),d,indexing='ij'),2);I,J=np.meshgrid(np.arange(around),np.arange(len(prof)-1),indexing='ij');I,J=I.ravel(),J.ravel()
    q=lambda B:np.concatenate([np.stack([B[I,J],B[I+1,J],B[I+1,J+1]],1),np.stack([B[I,J],B[I+1,J+1],B[I,J+1]],1)]).astype('f4')
    on=np.nonzero(prof[:,0]>real*.965)[0];return q(X),q(N),BLACK,q(U),[round(float(d[on[0]]),3),round(float(d[on[-1]]),3)]

# A plain ventilated brake disc in the place of the model's.
def disc(P,np,n=56):
    v=P.reshape(-1,3);r=np.hypot(v[:,0],v[:,1]);R=float(np.percentile(r,99));z=float(np.median(v[r>R*.8][:,2]));w=.014;a=np.linspace(0,2*np.pi,n+1);T=[];N=[]
    def ring(r0,z0,r1,z1,normal):
        for i in range(n):
            c0,s0,c1,s1=np.cos(a[i]),np.sin(a[i]),np.cos(a[i+1]),np.sin(a[i+1]);A,B,C,D=(r0*c0,r0*s0,z0),(r0*c1,r0*s1,z0),(r1*c1,r1*s1,z1),(r1*c0,r1*s0,z1)
            m0,m1=[(c*normal[0],s*normal[0],normal[1]) for c,s in ((c0,s0),(c1,s1))];T.extend([(A,B,C),(A,C,D)]);N.extend([(m0,m1,m1),(m0,m1,m0)])
    ring(R*.55,z+w,R,z+w,(0,1));ring(R*.55,z-w,R,z-w,(0,-1));ring(R,z-w,R,z+w,(1,0));ring(R*.55,z+w,R*.5,z+.045,(.9,.4));ring(0,z+.045,R*.5,z+.045,(0,1))
    return np.array(T,'f4'),np.array(N,'f4')

# Seats, dashboard, wheel and floor, fitted between the windows. Glass ahead of the front axle (nose) is a lamp.
def cabin(k,out,put,nose,np,inner=9):
    glass=np.concatenate([p for (g,_),l in out.items() if g=='glass' for p,_ in l]).reshape(-1,3);glass=glass[(abs(glass[:,2])>.3)&(glass[:,0]<nose)]
    lo,hi=np.percentile(glass,2,axis=0),np.percentile(glass,98,axis=0);belt=lo[1];top=hi[1];back,front=lo[0],hi[0];wide=min(-lo[2],hi[2],inner+.08)-.08
    def box(x,y,z,l,h,w,tilt=0,soft=.03,col=DARK):
        P=[];Q=[]
        for ax in range(3):
            for s in (-1,1):
                n=np.zeros(3);n[ax]=s;a,b=[i for i in range(3) if i!=ax];c=[]
                for i,j in ((-1,-1),(1,-1),(1,1),(-1,1)): v=np.zeros(3);v[ax]=s;v[a]=i;v[b]=j;c.append(v*np.array([l,h,w])/2)
                P+=[[c[0],c[1],c[2]],[c[0],c[2],c[3]]];Q+=[[n]*3]*2
        P=np.array(P,'f4');Q=np.array(Q,'f4');Q=Q*.8+P/np.linalg.norm(P,axis=2,keepdims=True)*.35;c,s=np.cos(tilt),np.sin(tilt);M=np.array([[c,s,0],[-s,c,0],[0,0,1]],'f4');P=P@M+np.array([x,y,z],'f4');Q=Q@M;put('matte',P,Q/np.linalg.norm(Q,axis=2,keepdims=True),col)
    # Low cars have low, reclined seats, and nothing may touch the roof.
    room=top-belt;low=room<.42;lean=.42 if low else .2;head=min(.34,room-.2);long=front-back;dash=front-long*.24;seat=dash-(.7 if low else .78);floor=max(.16-.8,belt-.62);deep=.44 if low else .36
    box((front+back)/2,floor,0,long*1.02,.05,wide*2);box(dash+.12,belt-.12,0,.42,.26,wide*1.9,.12);box((dash+seat)/2,belt-.36,0,.9,.22,.2)
    rows=[seat]+([seat-.86] if long>2.3 else [])
    for i,x in enumerate(rows):
        for z in ((-.37,.37) if i==0 else (-.42,0,.42)):
            w=.48 if i==0 else .4;box(x,belt-deep,z,.5,.15,w,-.12,col=BLACK);box(x-.26,belt+(head-deep)*.5,z,.13,head+deep-.04,w,lean,col=BLACK);box(x-.27-lean*.4,belt+head,z,.09,.15,.26,lean*.6,col=BLACK)
    # Steering wheel on the left.
    a=np.linspace(0,2*np.pi,21)[:-1]
    for t in a: box(dash-.2+np.sin(t)*.05,belt-.02+np.sin(t)*.17,-.37+np.cos(t)*.18,.03,.05,.06,.3,col=BLACK)
