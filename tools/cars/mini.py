# "Mini Cooper S" by cenobyte. The pieces are told apart by their texture
# islands, numbered from the largest in each object. Weathered paint is dropped.
credit='Mini Cooper S by cenobyte, CC BY 4.0'
textured={'wheel.tyre'}
coloured={'matte'}
BLACK=(.022,.023,.026);DARK=(.05,.052,.056)
finish={
 'main_hull':{'side':[3,4],'accent':[1],'gloss':[13,37,38,39,42,43],'paint':[33,34,17,18],'chrome':[40,41,46,47,49,50,53,54],'red':[51,52],'amber':[59,61],'whip':[60,68,69,70]},
 'door':{'paint':[0],'accent':[4,6],'chrome':[7]},
 'front_bumper':{'paint':[2,11,17,18],'grille':[7,8],'chrome':[10],'amber':[19,20]},
 'rear_bumper':{'paint':[0,7],'grille':[5],'red':[14,15]},
 'front_hood':{'bonnet':[0],'paint':[4,5]},
 'rear_hood':{'paint':[0,4]},
 'spoiler':{'accent':[0,1,2,3,4,8]},
 'headlight':{'lamp':[4,5],'amber':[12,13],'chrome':[0,1,2,3,6,7,8,9,10,11]+list(range(14,24))},
}
def build(k):
    np=k.np
    def tint(p,c): return np.broadcast_to(np.array(c,'f4'),p.shape).copy()
    for o in [o for o in k.bpy.context.scene.objects if o.type=='MESH']:
        p,q,u,_,mats=k.soup(o);n=o.name;tri=lambda m,c:[p[m],q[m],u[m],tint(p[m],c)];every=np.ones(len(p),bool)
        if n.startswith('Tyre_'):
            if not n.startswith('Tyre_02'): continue
            if 'Tread' in n: k.put('wheel.tyre',tri(every,BLACK))
            elif 'Rim' in n: k.put('wheel.rim',tri(every,BLACK))
            else:
                isl=k.islands(p,u);k.put('wheel.disc',tri(isl==0,BLACK));k.put('wheel.caliper',tri(isl>0,BLACK))
        elif n.startswith('interior'):
            c=k.sample(mats[0],u.reshape(-1,2)).reshape(-1,3,3)**2.2*.9;k.put('matte',[p,q,u,c])
        elif n.startswith(('front_window','Rear_Side')): k.put('glass',tri(every,BLACK))
        elif n.startswith('rear_window'):
            isl=k.islands(p,u);k.put('glass',tri(isl==0,BLACK));k.put('matte',tri(isl>0,BLACK))
        elif n.startswith('Front_Glass'): k.put('lens',tri(every,BLACK))
        elif n.startswith('Object011'): k.put('taillens',tri(every,BLACK))
        else:
            table=next(v for a,v in finish.items() if n.startswith(a));isl=k.islands(p,u);left=every.copy()
            for name,ids in table.items():
                m=np.isin(isl,ids);left&=~m;t=tri(m,BLACK)
                if (n.startswith('door') and name=='paint') or name=='bonnet' or n.startswith('rear_hood'):
                    k.put('matte',k.seam(tri(isl==ids[0],BLACK),.11,.035))
                if name=='side':
                    # Everything above the belt line is gloss black, so the roof floats.
                    slope=(0,-.0085,1);d=19.05;t=k.cut(t,slope,d);up=(t[0].mean(1)@np.array(slope,'f4'))>d
                    k.put('gloss',[a[up] for a in t]);k.put('paint',[a[~up] for a in t])
                elif name=='bonnet':
                    # Twin bonnet stripes.
                    for x in (-5.5,-2.2,2.2,5.5): t=k.cut(t,(1,0,0),x)
                    c=t[0].mean(1);m=(abs(c[:,0])>2.2)&(abs(c[:,0])<5.5);k.put('accent',[a[m] for a in t]);k.put('paint',[a[~m] for a in t])
                else: k.put(name,t)
            k.put('matte',tri(left,DARK if n.startswith('main_hull') else BLACK))
    # 49.34 units between the axles are 2.495 m.
    return {'scale':2.495/49.34,'origin':(0,-1.17,0),'hub':(14.61,-25.84,6.21),'axes':((0,1,0),(0,0,1),(1,0,0))}
