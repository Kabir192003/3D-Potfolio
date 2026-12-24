# Builds the twigs, fronds and flowers of the leaf pages in Blender, from photographed leaves.
#   Blender -b --factory-startup -P twigs.py -- <folder with the scans> <output folder> [cell ...]
# The scans are the leaf sheets of Poly Haven models (CC0), one folder each with diff.jpg, nor.jpg and alpha.jpg.
# Every cell is modelled in three dimensions and photographed three times: colour, direction of the surface and
# how open each leaf is to the sky. pack.py puts the pictures together.
import bpy,sys,math,random,os
from mathutils import Matrix,Vector,Euler
argv=sys.argv[sys.argv.index('--')+1:]
SCANS,OUT,ONLY=argv[0],argv[1],set(argv[2:])
os.makedirs(OUT,exist_ok=True)
sin,cos,pi=math.sin,math.cos,math.pi
scene=bpy.context.scene
for o in list(bpy.data.objects):bpy.data.objects.remove(o)

# ---- studio
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='METAL';prefs.get_devices()
for d in prefs.devices:d.use=True
scene.render.engine='CYCLES';scene.cycles.device='GPU';scene.cycles.samples=32;scene.cycles.use_denoising=False
scene.cycles.max_bounces=0;scene.cycles.transparent_max_bounces=48;scene.cycles.filter_width=1.2
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
world=bpy.data.worlds.new('w');scene.world=world;world.use_nodes=True;world.node_tree.nodes['Background'].inputs[1].default_value=0
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));scene.collection.objects.link(cam);scene.camera=cam
cam.data.type='ORTHO';cam.location=(0,0,8);cam.data.clip_end=20

# ---- surfaces: one per scan. Each keeps its three outputs ready to be photographed.
surfaces={}
def image(path,data):
 i=bpy.data.images.load(path,check_existing=True)
 if data:i.colorspace_settings.name='Non-Color'
 return i
def surface(name,masked=True,plain=None,relief=1.0):
 key=(name,masked,plain,relief)
 if key in surfaces:return surfaces[key]
 m=bpy.data.materials.new(str(key));m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;n.clear()
 def add(t,**k):
  q=n.new(t)
  for a,b in k.items():setattr(q,a,b)
  return q
 out=add('ShaderNodeOutputMaterial');emit=add('ShaderNodeEmission');mix=add('ShaderNodeMixShader');clear=add('ShaderNodeBsdfTransparent')
 l.new(clear.outputs[0],mix.inputs[1]);l.new(emit.outputs[0],mix.inputs[2]);l.new(mix.outputs[0],out.inputs[0])
 tint=add('ShaderNodeObjectInfo');geo=add('ShaderNodeNewGeometry')
 mul=add('ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY');mul.inputs[0].default_value=1
 vary=add('ShaderNodeAttribute',attribute_name='tone')
 if plain:
  # Plain parts take their colour from the corners of the mesh.
  l.new(vary.outputs['Color'],mul.inputs[6]);mix.inputs[0].default_value=1
 else:
  d=add('ShaderNodeTexImage',image=image(SCANS+'/'+name+'/diff.jpg',False));l.new(d.outputs[0],mul.inputs[6])
  if masked:
   a=add('ShaderNodeTexImage',image=image(SCANS+'/'+name+'/alpha.jpg',True));l.new(a.outputs[0],mix.inputs[0])
  else:mix.inputs[0].default_value=1
 l.new(tint.outputs['Color'],mul.inputs[7])
 # The underside of a leaf is paler and duller.
 pale=add('ShaderNodeMix',data_type='RGBA');grey=add('ShaderNodeHueSaturation');grey.inputs['Saturation'].default_value=.72;grey.inputs['Value'].default_value=1.22
 l.new(mul.outputs[2],grey.inputs['Color']);l.new(geo.outputs['Backfacing'],pale.inputs[0]);l.new(mul.outputs[2],pale.inputs[6]);l.new(grey.outputs[0],pale.inputs[7])
 if plain:colour=mul.outputs[2]
 else:colour=pale.outputs[2]
 if plain:norm=geo.outputs['Normal']
 else:
  nt=add('ShaderNodeTexImage',image=image(SCANS+'/'+name+'/nor.jpg',True));nm=add('ShaderNodeNormalMap');nm.inputs[0].default_value=relief
  l.new(nt.outputs[0],nm.inputs[1]);norm=nm.outputs[0]
 half=add('ShaderNodeVectorMath',operation='MULTIPLY_ADD');half.inputs[1].default_value=(.5,.5,.5);half.inputs[2].default_value=(.5,.5,.5);l.new(norm,half.inputs[0])
 ao=add('ShaderNodeAmbientOcclusion');ao.samples=8;ao.inputs['Distance'].default_value=.34
 m['x']=1;surfaces[key]=(m,emit,{'colour':colour,'normal':half.outputs[0],'open':ao.outputs[1]},l)
 return surfaces[key]
def expose(kind):
 for m,emit,outs,l in surfaces.values():
  for k in list(emit.inputs[0].links):l.remove(k)
  l.new(outs[kind],emit.inputs[0])
 # Colours are stored as a photograph, the other two as plain numbers.
 scene.view_settings.view_transform='Standard' if kind=='colour' else 'Raw';scene.view_settings.look='None'

# ---- parts
parts=[]
def put(mesh,matrix,tint=(1,1,1)):
 o=bpy.data.objects.new('p',mesh);scene.collection.objects.link(o);o.matrix_world=matrix;o.color=(*tint,1);parts.append(o);return o
def grid(name,mat,nu,nv,at,uv=None,tone=None):
 me=bpy.data.meshes.new(name);v=[];f=[];t=[]
 for i in range(nu+1):
  for j in range(nv+1):v.append(at(i/nu,j/nv*2-1));t.append((i/nu,j/nv*2-1))
 for i in range(nu):
  for j in range(nv):
   a=i*(nv+1)+j;f.append((a,a+1,a+nv+2,a+nv+1))
 me.from_pydata(v,[],f);me.update()
 for p in me.polygons:p.use_smooth=True
 if uv:
  layer=me.uv_layers.new(name='UVMap')
  for loop in me.loops:layer.data[loop.index].uv=uv(*t[loop.vertex_index])
 if tone:
  c=me.color_attributes.new(name='tone',type='FLOAT_COLOR',domain='POINT')
  for i,q in enumerate(t):c.data[i].color=(*tone(*q),1)
 me.materials.append(mat[0]);return me
oval=lambda u:max(0,sin(pi*min(1,.03+u*.97)))**.62*(1.06-.22*u)
# One leaf cut from a scan. base and tip in pixels of the scan, half its width too. Length 1 along +y, facing +z.
def leaf(sheet,base,tip,half,shape=None,fold=.16,droop=.22,masked=True,nu=9,wide=1.0,relief=1.0,sheetsize=1024):
 bx,by=base;tx,ty=tip;L=math.hypot(tx-bx,ty-by);ux,uy=(tx-bx)/L,(ty-by)/L;w=half/L
 def width(u):return w*(shape(u) if shape else 1)
 def at(u,v):
  x=v*width(u);return (x*wide,u*(1-.06*droop*u),abs(x)*fold*2.2-droop*u*u*.5)
 def uv(u,v):
  k=v*width(u)*L;return ((bx+ux*u*L-uy*k)/sheetsize,1-(by+uy*u*L+ux*k)/sheetsize)
 return grid(sheet,surface(sheet,masked,None,relief),nu,4,at,uv)
# A whole cut-out from a scan: a box around it, with the point where it is attached and its direction.
def cutout(sheet,box,base,tip,droop=.12,sheetsize=1024):
 bx,by=base;tx,ty=tip;L=math.hypot(tx-bx,ty-by);ux,uy=(tx-bx)/L,(ty-by)/L
 cs=[((x-bx)*ux+(y-by)*uy,-(x-bx)*uy+(y-by)*ux) for x in (box[0],box[2]) for y in (box[1],box[3])]
 a0,a1=min(c[0] for c in cs)/L,max(c[0] for c in cs)/L;b0,b1=min(c[1] for c in cs)/L,max(c[1] for c in cs)/L
 def st(u,v):return a0+(a1-a0)*u,b0+(b1-b0)*(v*.5+.5)
 def at(u,v):
  s,t=st(u,v);return (t,s,-droop*max(0,s)**2*.6-abs(t)*.10)
 def uv(u,v):
  s,t=st(u,v);return ((bx+(ux*s-uy*t)*L)/sheetsize,1-(by+(uy*s+ux*t)*L)/sheetsize)
 return grid(sheet,surface(sheet),6,6,at,uv)
def tube(points,radii,c0,c1=None,n=7):
 c1=c1 or c0;pts=[Vector(p) for p in points];m=len(pts)-1
 def at(u,v):
  i=min(m-1,int(u*m+1e-6));k=u*m-i;p=pts[i].lerp(pts[i+1],k);d=(pts[i+1]-pts[i]).normalized();s=d.cross(Vector((0,0,1))).normalized();t=s.cross(d);a=(v*.5+.5)*2*pi
  r=radii[i]*(1-k)+radii[i+1]*k;return tuple(p+s*cos(a)*r+t*sin(a)*r)
 put(grid('stem',surface('stem',plain=1),m,n,at,tone=lambda u,v:tuple(a+(b-a)*u for a,b in zip(c0,c1))),Matrix())
rnd=random.Random(7)
R=lambda a,b:a+(b-a)*rnd.random()
def aim(p,angle,size,pitch=0,roll=0):
 # angle in the plane of the picture, 0 = up; pitch lifts the tip towards the viewer.
 return Matrix.Translation(p)@Matrix.Rotation(-angle,4,'Z')@Matrix.Rotation(pitch,4,'X')@Matrix.Rotation(roll,4,'Y')@Matrix.Scale(size,4)
def tones(lo=.78,hi=1.2,warm=.08):
 k=R(lo,hi);w=R(-warm,warm);return (k*(1+w),k*(1+w*.3),k*(1-w))

# ---- leaves
K=1.28;P=480/1024
def scan8(sheet,list,**k):return [leaf(sheet,(a*K,b*K),(c*K,d*K),h*K,**k) for a,b,c,d,h in list]
def scan4(sheet,off,list,**k):return [leaf(sheet,((a-off[0])/P,(b-off[1])/P),((c-off[0])/P,(d-off[1])/P),h/P,**k) for a,b,c,d,h in list]
egg=lambda u:max(0,sin(pi*min(1,.045+u*.93)))**.66*(1.05-.24*u)
round_=lambda:scan8('leaf_tree_small_02',[(138,168,27,215,34),(160,268,50,310,33),(150,490,38,540,34),(170,598,62,640,33),(318,372,197,355,33),(332,460,212,470,36),(340,648,214,635,33),(350,738,229,745,35)],shape=egg)
grey_=lambda:scan4('leaf_searsia_lucida',(960,0),[(987,42,1048,98,24),(1170,72,1095,108,22),(1232,15,1208,92,20),(985,102,1040,184,26),(1052,115,1110,186,24),(1195,112,1138,178,24)])
soft_=lambda:scan4('leaf_shrub_04',(0,0),[(66,152,103,50,19),(275,158,263,38,20),(322,277,300,187,20),(144,438,135,308,24),(217,443,200,336,26),(295,420,280,330,21)])
glossy=lambda:scan8('leaf_island_tree_01',[(220,308,220,17,70),(476,288,480,42,54),(601,328,563,18,50),(72,772,66,505,67),(252,790,224,465,57),(78,318,70,17,52)],droop=.34,fold=.24)
willow=lambda:scan4('leaf_shrub_02',(1440,480),[(1567,885,1553,625,34),(1714,880,1711,635,24),(1812,873,1771,678,24),(1885,870,1838,655,24)],droop=.3)
saw=lambda:scan8('leaf_nettle_plant',[(390,668,388,503,84),(138,122,18,115,74),(432,312,494,458,60),(175,297,46,320,66)],droop=.3)
# An oak leaf: rounded lobes cut into a long photographed leaf.
def oaken():
 lobes=lambda u:max(0,(.30+.70*u)*sin(pi*min(1,.02+u*.955))**.42)*(1-.40*(0.5+.5*cos(u*2*pi*3.9+.5))**1.6*(1 if .06<u<.95 else 0))
 return scan8('leaf_island_tree_01',[(220,308,220,17,72),(72,772,66,505,70),(476,288,480,42,58)],shape=lobes,nu=36,droop=.2,wide=1.35)
# A maple leaf: five pointed lobes, each with its own midrib, from one stalk.
def palmate():
 def lobe(u):
  k=max(0,1-u)**.72*min(1,.42+u*2.3);return k*(1+.22*max(0,sin(u*17+.6))**2*(u>.3))*.62
 five=[]
 for sheet in [(390,668,388,503,84),(175,297,46,320,66)]:
  me=scan8('leaf_nettle_plant',[sheet],shape=lobe,nu=22,droop=.16,fold=.1)[0];five.append(me)
 return five
def put_maple(p,a,size,pitch,roll,tint,kinds):
 base=aim(p,a,size,pitch,roll);k=kinds[rnd.randrange(len(kinds))]
 for t,s in ((0,1),(.82,.86),(-.82,.86),(1.72,.5),(-1.72,.5)):put(k,base@Matrix.Translation((0,0,-.004*abs(t)))@Matrix.Rotation(-t,4,'Z')@Matrix.Scale(s,4),tint)

BARK=(.082,.062,.044);YOUNG=(.10,.105,.045)
# A leafy twig, 1 high, from the bottom centre. Leaves sit alternately on side shoots that fan out in depth.
def twig(seed,leaves,size,shoots=9,spread=.95,per=5,tint=None,bark=BARK,place=None,reach=.42,extra=0,sag=0):
 rnd.seed(seed);tint=tint or (lambda:tones())
 bend=R(-.05,.05)
 axis=[Vector((bend*sin(t*3.1),t*.84,.05*sin(t*2.2))) for t in [i/10 for i in range(11)]]
 tube(axis,[.0095*(1-.8*i/10) for i in range(11)],bark,YOUNG)
 def one(p,a,s,z=0):
  q=leaves[rnd.randrange(len(leaves))];pi_=R(-.75,.35)-sag;ro=R(-.75,.75)
  if place:place(p,a,s,pi_,ro,tint(),leaves)
  else:put(q,aim(p,a,s,pi_,ro),tint())
 for i in range(shoots):
  t=.03+.87*(i+.35*rnd.random())/shoots;s=1 if i%2 else -1
  k=t*10;j=min(9,int(k));p=axis[j].lerp(axis[j+1],k-j)
  L=reach*(sin(pi*min(1,.36+t*.62))**.8)*R(.82,1.12);a=s*spread*(1.06-.52*t)*R(.86,1.12);dz=R(-.22,.22)
  d=Vector((sin(a),cos(a),dz));bow=Vector((0,.12*L,0))
  pts=[p+d*L*q+bow*(q*q) for q in (0,.33,.66,1)]
  tube(pts,[.0055,.0042,.003,.0016],bark,YOUNG,5)
  for h in range(per):
   q=(h+.85)/per;w=q*3;c=min(2,int(w));u=pts[c].lerp(pts[min(3,c+1)],w-c);e=1 if h%2 else -1
   one(u,a+(0 if h==per-1 else e*R(.55,1.25)),size*R(.72,1.18))
 for i in range(7+extra):
  t=.12+.86*i/(6+extra);k=t*10;j=min(9,int(k));p=axis[j].lerp(axis[j+1],k-j);one(p,(1 if i%2 else -1)*R(.3,1.0)*(1-t*.8),size*R(.8,1.15))

# ---- cells: name, size in pixels, frame (width, height) in units, builder
def clear():
 while parts:bpy.data.objects.remove(parts.pop())
FIR=[((92,20,205,150),(147,148),(138,22)),((312,18,450,178),(390,177),(401,20)),((147,190,308,372),(232,371),(239,192)),((305,215,458,399),(379,398),(403,217)),((238,123,301,192),(259,190),(240,125))]
def firs():return [cutout('leaf_fir_tree_01',[c/P for c in b],[c/P for c in s],[c/P for c in t]) for b,s,t in FIR]
def bough(seed,height,pairs,width,load=1):
 rnd.seed(seed);k=firs()
 axis=[Vector((.02*sin(i*.6+seed),height*.93*i/12,-.03*(i/12)**2)) for i in range(13)]
 tube(axis,[.011*(1-.8*i/12) for i in range(13)],(.07,.052,.036),(.09,.075,.04))
 for layer in (1,0):
  for i in range(pairs):
   t=.04+.90*(i+.5*layer)/pairs
   if t>.97:continue
   q=t*12;j=min(11,int(q));p=axis[j].lerp(axis[j+1],q-j)+Vector((0,0,-.05*layer))
   for s in (-1,1):
    L=width*(1-t)**.62*min(1,.52+t*3.2)*R(.80,1.12)*(1-.12*layer);a=s*(1.12-.52*t)*R(.9,1.1)
    d=Vector((sin(a),cos(a),0));n=max(1,round(L/.085))
    tube([p,p+d*L*.5,p+d*L*.93+Vector((0,.02,-.02))],[.0052,.0035,.0015],(.075,.056,.036),(.09,.09,.04),5)
    for h in range(n):
     f=(h+.55)/n;e=1 if h%2 else -1;last=h==n-1
     put(k[rnd.randrange(5)],aim(p+d*L*f+Vector((0,0,R(-.02,.03))),a+(0 if last else e*R(.45,.95)),R(.115,.16)*(1.12-.3*f)*load,R(-.5,.25),R(-.5,.5)),tones(.72,1.2,.07))
 put(k[1],aim(axis[-1]-Vector((0,.05,0)),R(-.1,.1),.16),tones())
def cypress():
 rnd.seed(5);k=firs()
 for i in range(230):
  t=(i+.5)/230;y=t*.80;w=.235*sin(pi*min(1,.20+t*.74))**.7;x=R(-1,1)*w
  put(k[rnd.randrange(5)],aim((x,y,R(-.12,.12)*(1-abs(x)/.3)),x*1.5+R(-.28,.28),R(.12,.2),R(-.3,.2),R(-.7,.7)),tones(.66,1.16,.06))
 tube([(0,0,-.05),(0,.5,-.05),(0,.8,-.05)],[.012,.007,.002],BARK)
BLADE=[(660,828,665,595,8.5),(935,945,926,560,9.5)]
def blades():return scan4('leaf_grass_medium_02',(480,480),[(657,826,667,612,7.0),(934,930,926,600,7.2)],droop=.0,fold=.3,nu=12,shape=lambda u:max(0,sin(pi*min(1,.12+u*.86)))**.55*(1.0-.25*u))
def palm():
 rnd.seed(3);k=blades();n=54
 axis=lambda t:Vector((0,.01+1.93*t,0))
 tube([axis(i/12) for i in range(13)],[.017*(1-.82*i/12) for i in range(13)],(.30,.29,.12),(.20,.25,.07))
 for s in (-1,1):
  for i in range(n):
   t=(i+.5*(s>0))/n;L=(.13+.40*sin(pi*min(1,.13+t*.85))**.75)*R(.9,1.08);a=s*(1.22-.74*t+R(-.07,.07))
   q=k[rnd.randrange(2)].copy();put(k[rnd.randrange(2)],aim(axis(.035+t*.955),a,1,R(-.2,.12),s*R(.05,.6))@Matrix.Diagonal((L*1.15,L,L,1)),tones(.8,1.2,.06))
def fan():
 rnd.seed(4);k=blades();n=46
 for i in range(n):
  f=i/(n-1)*2-1;a=f*2.02;L=(.56-.10*abs(f)**2)*R(.93,1.05)
  put(k[i%2],aim((0,.36,.02*(i%2)),a,1,R(-.12,.06),(.55 if i%2 else -.55))@Matrix.Diagonal((L*1.55,L,L,1)),tones(.8,1.16,.05))
 tube([(0,0,0),(0,.2,0),(0,.38,0)],[.012,.011,.009],(.24,.25,.10))
# A banana leaf is one blade torn into ribbons along its side veins.
def banana():
 rnd.seed(6);k=scan4('leaf_grass_medium_02',(480,480),[(934,930,926,640,7.2)],droop=.0,fold=0,nu=8,shape=lambda u:1-.35*u**4);n=38
 for s in (-1,1):
  tear=0
  for i in range(n):
   t=(i+.5)/n;w=.232*sin(pi*min(1,.045+t*.945))**.5
   if rnd.random()<.30:tear=R(-.10,.16)
   a=s*(1.30-.30*t+tear*.55);put(k[0],aim((0,.03+t*.94,.004*i%2),a,1,R(-.25,.1),R(-.1,.1))@Matrix.Diagonal((.92*w,w/abs(sin(a))**.5,w,1)),tuple(c*q for c,q in zip(tones(.86,1.1,.03),(.88,1.18,.72))))
 tube([(0,0,.01),(0,.5,.01),(0,.985,.0)],[.011,.008,.002],(.36,.40,.14),(.30,.36,.10))
def fern(which):
 rnd.seed(which);f=[(1040,935,1046,533,37),(1145,845,1138,492,35),(1342,908,1333,533,30),(1236,942,1236,727,30)][which]
 k=scan4('leaf_fern_02',(960,480),[f],droop=0,fold=0,nu=6)[0];put(k,Matrix.Diagonal((1.12,.985,1,1)))
def agave():
 rnd.seed(8);teeth=lambda u:min(1,.70+u*1.4)*(1-u)**.62*(1+.07*max(0,sin(u*88))**6)
 k=scan4('leaf_shrub_02',(1440,480),[(1567,870,1555,640,30)],droop=0,fold=.5,nu=90,shape=teeth,relief=.5)[0]
 put(k,Matrix.Diagonal((1.55,.985,1,1)),(1.02,1.16,1.05))
def acacia():
 rnd.seed(9);b=[((625,488,957,708),(612,602),(950,588)),((596,763,897,957),(905,858),(610,862)),((495,635,688,815),(495,718),(688,738))]
 k=[cutout('leaf_jacaranda_tree',[(c-480)/P if 1 else 0 for c in q[0]],[(c-480)/P for c in q[1]],[(c-480)/P for c in q[2]],droop=.25) for q in b]
 axis=[Vector((.04*sin(i*.7),.86*i/10,0)) for i in range(11)];tube(axis,[.010*(1-.75*i/10) for i in range(11)],BARK,YOUNG)
 for i in range(21):
  t=.10+.86*i/21;j=min(9,int(t*10));s=1 if i%2 else -1
  put(k[rnd.randrange(3)],aim(axis[j].lerp(axis[j+1],t*10-j)+Vector((0,0,R(-.08,.08))),s*R(.65,1.25)*(1.1-.6*t),R(.28,.40)*(1.1-.35*t),R(-.5,.2),R(-.5,.5)),tones(.75,1.18,.08))
def bare(seed):
 b=[((1055,232,1185,480),(1092,478),(1113,240)),((965,175,1085,470),(970,180),(1062,468)),((1185,275,1245,480),(1214,478),(1222,288))]
 rnd.seed(seed);k=[cutout('leaf_searsia_lucida',[(q[0][0]-960)/P,q[0][1]/P,(q[0][2]-960)/P,q[0][3]/P],((q[1][0]-960)/P,q[1][1]/P),((q[2][0]-960)/P,q[2][1]/P)) for q in b]
 for i in range(9):
  s=1 if i%2 else -1;put(k[i%3],aim((R(-.03,.03),.02+.045*i,R(-.12,.12)),s*R(.05,.95),R(.55,.80)*(1-.03*i),R(-.2,.2),R(-.6,.6)),(1.2,1.12,.95))
# Blossom: five notched petals in loose bunches along bare young wood, with a few bronze leaves.
def petals(n,size,c0,c1,notch=.0,cup=.25,wide=1.0,steps=6):
 def at(u,v):
  w=.56*wide*sin(pi*min(1,.10+u*.80))**.8;return (v*w*size,(u*(1-notch*(1-abs(v))*u**6))*size,(cup*u*u+.12*v*v)*size)
 return [grid('petal',surface('petal',plain=1),steps,4,at,tone=lambda u,v:tuple(a+(b-a)*min(1,u*1.25)**.8 for a,b in zip(c0,c1)))]*n
def ball(size,c0,c1,flat=.6):
 def at(u,v):
  a=u*pi/2;b=v*pi;return (sin(a)*cos(b)*size,sin(a)*sin(b)*size,cos(a)*size*flat)
 return grid('eye',surface('eye',plain=1),5,12,at,tone=lambda u,v:tuple(a+(b-a)*u for a,b in zip(c0,c1)))
def flower(p,petal,eye,n,size,turn,pitch,roll,tint,tilt=.0,rings=1):
 base=aim(p,turn,size,pitch,roll)
 for r in range(rings):
  for i in range(n):put(petal,base@Matrix.Translation((0,0,.03*r))@Matrix.Rotation((i+.5*r)*2*pi/n+R(-.05,.05),4,'Z')@Matrix.Translation((0,.05,0))@Matrix.Rotation(tilt+.3*r+R(-.1,.1),4,'X')@Matrix.Scale(1-.16*r,4),tint)
 if eye:put(eye,base@Matrix.Translation((0,0,.02)))
def blossom(seed):
 rnd.seed(seed);petal=petals(1,1,(.80,.42,.47),(.90,.78,.80),notch=.16,cup=.3)[0];eye=ball(.17,(.62,.30,.08),(.55,.10,.14),1.4);young=soft_()
 axis=[Vector((.05*sin(i*.55+seed),.88*i/10,0)) for i in range(11)];tube(axis,[.013*(1-.75*i/10) for i in range(11)],(.055,.035,.03),(.09,.05,.04))
 ends=[(axis[i],0) for i in range(2,11)]
 for i in range(9):
  t=.12+.74*i/9;s=1 if i%2 else -1;j=min(9,int(t*10));p=axis[j].lerp(axis[j+1],t*10-j);a=s*(1.0-.45*t)*R(.85,1.1);L=.40*sin(pi*(.32+.62*t))*R(.85,1.1);d=Vector((sin(a),cos(a)+.1,R(-.2,.2)))
  tube([p,p+d*L*.5,p+d*L],[.006,.0045,.002],(.055,.035,.03),(.09,.05,.04),5)
  for q in range(1,5):ends.append((p+d*L*(q/4),a))
 for p,a in ends:
  for i in range(rnd.randrange(3,6)):
   o=Vector((R(-.055,.055),R(-.05,.055),R(-.02,.07)));k=R(.80,1.08);flower(p+o,petal,eye,5,R(.030,.041),R(0,6),R(-.9,.9),R(-.9,.9),(k,k*R(.90,1),k*R(.92,1.0)))
  if rnd.random()<.32:put(young[rnd.randrange(6)],aim(p,a+R(-1,1),R(.06,.10),R(-.6,.2),R(-.6,.6)),(1.05,.62,.42))
# A rosette of nettles for the floor of the woods, seen from the side.
def rosette():
 rnd.seed(12);k=saw()
 for i in range(8):
  x=R(-.24,.24);h=R(.48,.92);l=x*R(.3,.9);pts=[Vector((x*.35+l*(q/4)**1.4,h*q/4,R(-.08,.08))) for q in range(5)]
  tube(pts,[.007,.006,.005,.004,.002],(.10,.12,.045))
  for q in range(1,5):
   for s in (-1,1):put(k[rnd.randrange(4)],aim(pts[q],s*R(.75,1.7)+l,R(.16,.25)*(1.15-.12*q),R(-1.0,.1),R(-.6,.6)),tones(.8,1.2,.06))
  put(k[0],aim(pts[-1],l,.11,-.3),tones(1,1.25))
def heads():
 # Sixteen flower heads and small parts, 4 by 4, each in its own square of 1.
 def cell(i):return Vector((i%4-1.5,1.5-i//4+1.5+.5,0))
 rnd.seed(21);D='leaf_dandelion_01'
 for i,(b,c) in enumerate([((1722,10,1816,124),(1768,67)),((1829,8,1914,120),(1872,63))]):
  me=cutout(D,[(b[0]-1440)/P,b[1]/P,(b[2]-1440)/P,b[3]/P],((c[0]-1440)/P,c[1]/P),((c[0]-1440)/P,(c[1]-50)/P),droop=0);put(me,Matrix.Translation(cell(i))@Matrix.Scale(.42,4),(1.15,1.1,1))
 def bloom(i,n,c0,c1,eye,size=.42,wide=.5,rings=1,tilt=.12,notch=0,cup=.1):
  pt=petals(1,1,c0,c1,wide=wide,notch=notch,cup=cup)[0]
  for r in range(rings):flower(cell(i)-Vector((0,0,.06*(rings-r))),pt,None,n,size*(1-.18*r),R(0,1),.12,.1,(1,1,1),tilt+.22*r)
  if eye:put(ball(eye[0],eye[1],eye[2],.7),Matrix.Translation(cell(i)+Vector((0,0,.02))))
 bloom(2,19,(.74,.74,.70),(.88,.88,.86),(.115,(.80,.42,.02),(.62,.28,.01)),wide=.30)          # daisy
 bloom(3,5,(.09,.004,.004),(.62,.030,.012),(.075,(.02,.03,.01),(.008,.008,.01)),wide=1.45,cup=.35,rings=1) # poppy
 bloom(4,11,(.10,.05,.45),(.13,.16,.72),(.10,(.10,.03,.22),(.06,.03,.25)),wide=.55,notch=.3,rings=2)  # cornflower
 bloom(5,5,(.66,.42,.01),(.88,.66,.02),(.10,(.62,.50,.05),(.55,.38,.02)),wide=1.25,cup=.3)        # buttercup
 bloom(6,13,(.42,.13,.42),(.62,.34,.66),(.12,(.72,.50,.05),(.50,.26,.02)),wide=.42)                # aster
 bloom(7,24,(.78,.30,.01),(.90,.55,.015),None,size=.46,wide=.42,rings=2)                            # sunflower
 for r in range(9):
  for q in range(3+r*4):
   a=q*2*pi/(3+r*4)+r;k=.024*r;put(ball(.021,(.10,.045,.012),(.035,.014,.005),1.1) if q==0 and r<1 else seed_mesh(r),Matrix.Translation(cell(7)+Vector((cos(a)*k,sin(a)*k,.05))))
 # Side views: tulip, lavender spike, a grass seed head and a bud.
 tp=petals(1,1,(.55,.30,.05),(1,1,1),wide=1.1,cup=.0)[0]
 for i,(c,a) in enumerate([((.62,.035,.03),0),((.70,.17,.26),0)]):
  for t,z in ((-.42,-.1),(.42,-.1),(0,-.14),(-.2,.05),(.2,.05),(0,.09)):put(tp,Matrix.Translation(cell(8+i)+Vector((t*.16,-.44,z)))@Matrix.Rotation(-t*.42,4,'Z')@Matrix.Diagonal((.62,.86-.1*abs(t),.5,1)),tuple(x*R(.85,1.15) for x in c))
 bud=petals(1,1,(.20,.13,.36),(.42,.30,.72),wide=1.0,cup=.4)[0]
 for i in (10,11):
  for q in range(60):
   t=q/60;w=.11*(1-t*.55);a=R(-1,1);put(bud,aim(cell(i)+Vector((a*w,-.46+t*.88,R(-.08,.1))),a*1.0+R(-.3,.3),R(.09,.14)*(1.1-.4*t),R(-.4,.6),R(-.8,.8)),tuple(k*R(.75,1.25) for k in ((1,1,1) if i==10 else (1.25,.95,1.15))))
  tube([cell(i)+Vector((0,-.5,-.1)),cell(i)+Vector((0,.35,-.1))],[.012,.006],(.12,.16,.08))
 G='leaf_grass_medium_01'
 for i,(b,s,t) in enumerate([((425,232,462,440),(455,300),(425,250)),((680,10,712,125),(684,125),(700,15)),((738,45,766,150),(740,150),(758,50)),((764,180,783,330),(765,330),(772,185))]):
  if i==0:continue
  me=cutout(G,[c*K for c in b],(s[0]*K,s[1]*K),(t[0]*K,t[1]*K),droop=0);put(me,Matrix.Translation(cell(12+i)+Vector((0,-.47,0)))@Matrix.Scale(.93,4),(1.25,1.15,.95))
seeds={}
def seed_mesh(r):
 if r not in seeds:seeds[r]=ball(.017,(.16,.075,.018) if r<4 else (.09,.038,.010),(.03,.012,.004),1.3)
 return seeds[r]
def autumn(*stops):
 def f():
  c=stops[rnd.randrange(len(stops))];k=R(.78,1.22);return tuple(x*k*R(.94,1.06) for x in c)
 return f
S,W,H,CELLS=512,1,1,{
 'round_a':((512,512),(1,1),lambda:twig(1,round_(),.138,shoots=14,per=7,reach=.40)),
 'round_b':((512,512),(1,1),lambda:twig(2,round_(),.134,shoots=15,per=7,spread=1.1,reach=.40)),
 'lime_a':((512,512),(1,1),lambda:twig(3,grey_()+soft_(),.134,shoots=14,per=8,reach=.40)),
 'lime_b':((512,512),(1,1),lambda:twig(4,grey_()+soft_(),.130,shoots=15,per=8,spread=1.1,reach=.40)),
 'oak_a':((512,512),(1,1),lambda:twig(5,oaken(),.175,shoots=13,per=7,reach=.39)),
 'oak_b':((512,512),(1,1),lambda:twig(6,oaken(),.170,shoots=14,per=7,spread=1.1,reach=.39)),
 'maple_a':((512,512),(1,1),lambda:twig(7,palmate(),.098,shoots=13,per=6,reach=.40,tint=autumn((5.6,.92,.40),(6.6,1.45,.35),(4.2,.45,.42),(7.0,2.1,.36),(5.0,.62,.38)),place=put_maple)),
 'maple_b':((512,512),(1,1),lambda:twig(8,palmate(),.095,shoots=14,per=6,spread=1.1,reach=.40,tint=autumn((5.6,1.0,.40),(6.6,1.55,.35),(4.0,.42,.42),(6.8,2.0,.40)),place=put_maple)),
 'birch_a':((512,512),(1,1),lambda:twig(9,saw(),.088,shoots=16,per=9,reach=.42,tint=autumn((4.6,3.0,.55),(5.0,3.2,.40),(3.4,2.7,.70),(4.8,2.5,.35)),bark=(.06,.045,.04),sag=.25)),
 'acacia':((512,512),(1,1),acacia),
 'blossom_a':((512,512),(1,1),lambda:blossom(3)),
 'blossom_b':((512,512),(1,1),lambda:blossom(8)),
 'bough':((512,1024),(1,2),lambda:bough(2,2,19,.50)),
 'bough_b':((512,512),(1,1),lambda:bough(5,1,11,.44,1.1)),
 'cypress':((512,512),(1,1),cypress),
 'palm':((512,1024),(1,2),palm),
 'fan':((512,512),(1.12,1.12),fan),
 'jungle':((512,512),(1,1),lambda:twig(11,glossy(),.255,shoots=12,per=5,spread=1.05,reach=.36)),
 'fern_a':((256,512),(.5,1),lambda:fern(0)),
 'fern_b':((256,512),(.5,1),lambda:fern(1)),
 'banana':((256,512),(.5,1),banana),
 'agave':((256,512),(.5,1),agave),
 'dry':((512,512),(1,1),lambda:(bare(3),twig(14,soft_(),.085,shoots=10,per=4,reach=.38,tint=autumn((1.5,1.12,.72),(1.7,1.3,.85),(1.25,1.0,.62)),bark=(.16,.125,.09)))),
 'willow':((512,512),(1,1),lambda:twig(15,willow()+soft_()[:2],.195,shoots=14,per=7,reach=.40,spread=.8,tint=lambda:tones(.85,1.2,.05))),
 'rosette':((512,512),(1,1),rosette),
 'heads':((1024,1024),(4,4),heads),
}
for name,(px,frame,build) in CELLS.items():
 if ONLY and name not in ONLY:continue
 clear();build()
 scene.render.resolution_x,scene.render.resolution_y=px;cam.data.ortho_scale=max(frame);cam.location=(0,frame[1]/2,8)
 for kind in ('colour','normal','open'):
  expose(kind);scene.render.filepath=OUT+'/'+name+'.'+kind+'.png';bpy.ops.render.render(write_still=True)
 print('CELL',name,len(parts))
print('TWIGS DONE')
