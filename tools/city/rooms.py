"""Rooms that stand behind the windows, lit by their own lamps.

  Blender -b -P tools/city/rooms.py -- <folder for the renders> [name ...]
  python3 tools/city/pack_rooms.py <that folder>

Each room is a box W wide, H high and D deep, seen through its open front from C metres outside, so that
the front fills the picture. src/skins.js holds the same numbers and bends the picture with the viewer.
x runs right, y into the room, z up. All lengths in metres.
"""
import bpy,sys,math,random,os
import numpy as np
W=H=D=0;C=7
SHOP=(8.4,3.4,7);OFFICE=(9,3.1,9);HOME=(6.4,2.7,5)
mats={}
def mat(c,rough=.6,glow=0,metal=0,kind=None,scale=1.):
 """c: colour as 0xrrggbb. kind: plain, wood, tiles, cloth."""
 k=(c,rough,glow,metal,kind,scale)
 if k in mats:return mats[k]
 m=bpy.data.materials.new(str(k));m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];lin=lambda v:(v/255)**2.2
 rgb=[lin(c>>16),lin(c>>8&255),lin(c&255),1];b.inputs['Base Color'].default_value=rgb;b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
 if glow:b.inputs['Emission Color'].default_value=rgb;b.inputs['Emission Strength'].default_value=glow
 dark=[v*.55 for v in rgb[:3]]+[1];geo=t.nodes.new('ShaderNodeNewGeometry')
 if kind=='wood':
  mp=t.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1.1*scale,15*scale,15*scale);n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.6;n.inputs['Detail'].default_value=7;n.inputs['Distortion'].default_value=1.2
  r=t.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=dark;r.color_ramp.elements[0].position=.32;r.color_ramp.elements[1].color=[min(1,v*1.15) for v in rgb[:3]]+[1];r.color_ramp.elements[1].position=.68
  t.links.new(geo.outputs['Position'],mp.inputs[0]);t.links.new(mp.outputs[0],n.inputs['Vector']);t.links.new(n.outputs[0],r.inputs[0]);t.links.new(r.outputs[0],b.inputs['Base Color'])
 elif kind in('tiles','planks'):
  mp=t.nodes.new('ShaderNodeMapping');br=t.nodes.new('ShaderNodeTexBrick');br.inputs['Scale'].default_value=scale;br.offset=0 if kind=='tiles' else .5
  br.inputs['Color1'].default_value=rgb;br.inputs['Color2'].default_value=[v*(.93 if kind=='tiles' else .68) for v in rgb[:3]]+[1];br.inputs['Mortar'].default_value=[v*.45 for v in rgb[:3]]+[1];br.inputs['Mortar Size'].default_value=.008 if kind=='tiles' else .004
  br.inputs['Brick Width'].default_value=.5 if kind=='tiles' else 1.6;br.inputs['Row Height'].default_value=.5 if kind=='tiles' else .14
  t.links.new(geo.outputs['Position'],mp.inputs[0]);t.links.new(mp.outputs[0],br.inputs['Vector']);t.links.new(br.outputs[0],b.inputs['Base Color'])
 elif kind=='bricks':
  s=t.nodes.new('ShaderNodeSeparateXYZ');a=t.nodes.new('ShaderNodeMath');j=t.nodes.new('ShaderNodeCombineXYZ');br=t.nodes.new('ShaderNodeTexBrick');br.inputs['Scale'].default_value=1;br.inputs['Brick Width'].default_value=.24;br.inputs['Row Height'].default_value=.075;br.inputs['Mortar Size'].default_value=.008
  br.inputs['Color1'].default_value=rgb;br.inputs['Color2'].default_value=dark;br.inputs['Mortar'].default_value=(.32,.3,.27,1);t.links.new(geo.outputs['Position'],s.inputs[0]);t.links.new(s.outputs[0],a.inputs[0]);t.links.new(s.outputs[1],a.inputs[1]);t.links.new(a.outputs[0],j.inputs[0]);t.links.new(s.outputs[2],j.inputs[1]);t.links.new(j.outputs[0],br.inputs['Vector']);t.links.new(br.outputs[0],b.inputs['Base Color'])
 elif kind=='cloth':
  n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=60*scale;mx=t.nodes.new('ShaderNodeValToRGB');mx.color_ramp.elements[0].color=dark;mx.color_ramp.elements[1].color=rgb;t.links.new(geo.outputs['Position'],n.inputs['Vector']);t.links.new(n.outputs[0],mx.inputs[0]);t.links.new(mx.outputs[0],b.inputs['Base Color'])
 mats[k]=m;return m
class Soup:
 """Everything in a room is one mesh."""
 def __init__(s):s.v=[];s.f=[];s.m=[];s.names=[]
 def face(s,pts,m):
  k=len(s.v);s.v+=pts;s.f.append(list(range(k,k+len(pts))))
  if m not in s.names:s.names.append(m)
  s.m.append(s.names.index(m))
 def box(s,x0,x1,y0,y1,z0,z1,m):
  p=[(x,y,z) for x in (x0,x1) for y in (y0,y1) for z in (z0,z1)]
  for q in ((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)):s.face([p[i] for i in q],m)
 def tube(s,x,y,z0,z1,r,m,n=14,top=None,ax='z'):
  top=r if top is None else top;put=(lambda a,b,c:(x+a,y+b,c)) if ax=='z' else (lambda a,b,c:(c,y+a,x+b)) if ax=='x' else (lambda a,b,c:(x+a,c,y+b))
  A=[put(r*math.cos(i/n*6.2832),r*math.sin(i/n*6.2832),z0) for i in range(n)];B=[put(top*math.cos(i/n*6.2832),top*math.sin(i/n*6.2832),z1) for i in range(n)]
  for i in range(n):s.face([A[i],A[(i+1)%n],B[(i+1)%n],B[i]],m)
  s.face(A[::-1],m);s.face(B,m)
 def ball(s,x,y,z,r,m,flat=1,n=12):
  for i in range(n):
   for j in range(n//2):
    P=lambda i,j:(x+r*math.sin(j/(n//2)*math.pi)*math.cos(i/n*6.2832),y+r*math.sin(j/(n//2)*math.pi)*math.sin(i/n*6.2832),z+flat*r*math.cos(j/(n//2)*math.pi))
    q=[P(i,j),P(i,j+1),P(i+1,j+1),P(i+1,j)];s.face(q if 0<j<n//2-1 else q[:3] if j else q[1:],m)
 def build(s):
  me=bpy.data.meshes.new('room');me.from_pydata(s.v,[],s.f)
  for m in s.names:me.materials.append(m)
  me.polygons.foreach_set('material_index',s.m);me.shade_smooth();me.set_sharp_from_angle(angle=.7);o=bpy.data.objects.new('room',me);bpy.context.collection.objects.link(o)
R=random.Random(1)
GOODS=[0xd8392b,0xf2c230,0x2f7bc8,0xf4f1e8,0x3fa35a,0xe8762c,0x8a3fa0,0xf6f6f6,0x15171a,0xe45c8c,0x5fb8d8,0x9a6a3a,0xc9d64a,0xf0ead6]
def shell(s,wall,floor,ceil,back=None):
 e=.05;s.face([(0,0,0),(W,0,0),(W,D,0),(0,D,0)],floor);s.face([(0,0,H),(0,D,H),(W,D,H),(W,0,H)],ceil);s.face([(0,0,0),(0,D,0),(0,D,H),(0,0,H)],wall);s.face([(W,0,0),(W,0,H),(W,D,H),(W,D,0)],wall);s.face([(0,D,0),(W,D,0),(W,D,H),(0,D,H)],back or wall)
def panel(s,x0,x1,y0,y1,glow=9,c=0xfff6ea,z=None):
 z=H if z is None else z;s.box(x0,x1,y0,y1,z-.03,z-.005,mat(c,.5,glow));fr=mat(0xe8e8e6);s.box(x0-.03,x1+.03,y0-.03,y0,z-.04,z-.004,fr);s.box(x0-.03,x1+.03,y1,y1+.03,z-.04,z-.004,fr)
def lamp(x,y,z,power,c=(1,.86,.68),size=.4,spot=0):
 l=bpy.data.lights.new('l','SPOT' if spot else 'AREA');l.energy=power;l.color=c
 if spot:l.spot_size=spot;l.shadow_soft_size=.08;l.spot_blend=.6
 else:l.size=size
 o=bpy.data.objects.new('l',l);o.location=(x,y,z);bpy.context.collection.objects.link(o);return o
def goods(s,axis,a0,a1,b,z0,z1,way,palette=GOODS,deep=.24,tight=.9,big=1.):
 """One shelf of goods between z0 and z1. axis x: the shelf runs along x at depth b and faces way (-1 the window)."""
 a=a0+.02
 while a<a1-.05:
  w=R.uniform(.055,.17)*big;h=min(z1-z0-.03,R.uniform(.45,.98)*(z1-z0)*tight);n=R.randint(2,6);c=R.choice(palette);m=mat(c,.45);lab=mat(R.choice(palette),.45);style=R.random()
  for i in range(n):
   if a+w>a1:break
   if R.random()<.04:a+=w;continue
   d=R.uniform(0,.03);f0,f1=(b,b+deep) if way<0 else (b-deep,b);f0+=d;f1-=d;f=f0 if way<0 else f1;e=.004*way
   def put(p0,p1,q0,q1,h0,h1,mm):
    if axis=='x':s.box(p0,p1,min(q0,q1),max(q0,q1),h0,h1,mm)
    else:s.box(min(q0,q1),max(q0,q1),p0,p1,h0,h1,mm)
   if style<.35:
    if axis=='x':s.tube(a+w/2,(f0+f1)/2 if deep<.1 else f+w/2*-way,z0,z0+h*.72,w*.46,m,8);s.tube(a+w/2,f+w/2*-way,z0+h*.72,z0+h,w*.2,lab,6)
    else:s.tube(f+w/2*-way,a+w/2,z0,z0+h*.72,w*.46,m,8);s.tube(f+w/2*-way,a+w/2,z0+h*.72,z0+h,w*.2,lab,6)
   else:
    put(a+.004,a+w-.004,f0,f1,z0,z0+h,m);put(a+.004+w*.1,a+w-.004-w*.1,f,f+e,z0+h*.3,z0+h*R.choice([.62,.75]),lab)
   a+=w
  a+=.008
def rack(s,axis,a0,a1,b,h,rows,way,palette=GOODS,deep=.42,frame=0xe9e9e6,z0=.12,big=1.,tags=True):
 """Shelving with a back board, price strips and goods."""
 f=mat(frame,.5);q=b+deep*-way*1.0 if False else (b+deep if way<0 else b-deep);lo,hi=min(b,q),max(b,q);step=(h-z0)/rows
 def put(p0,p1,y0,y1,h0,h1,m):
  if axis=='x':s.box(p0,p1,y0,y1,h0,h1,m)
  else:s.box(y0,y1,p0,p1,h0,h1,m)
 back=(hi-.03,hi) if way<0 else (lo,lo+.03);put(a0,a1,*back,0,h,f);put(a0,a1,lo,hi,0,z0,f)
 for e in (a0,a1-.03):put(e,e+.03,lo,hi,0,h,f)
 for r in range(rows):
  z=z0+r*step;put(a0,a1,lo,hi,z-.02,z,f);edge=(lo-.012,lo) if way<0 else (hi,hi+.012)
  if tags:
   put(a0,a1,*edge,z-.035,z+.005,mat(0xffffff,.5));a=a0+.1
   while a<a1-.1:put(a,a+.07,edge[0]-.002,edge[1]+.002,z-.032,z+.002,mat(R.choice([0xffe14a,0xe33a2e,0xffffff,0xffe14a]),.5));a+=R.uniform(.14,.4)
  goods(s,axis,a0+.03,a1-.03,b,z,z+step-.03,way,palette,deep*.62,big=big)
def figure(s,x,y,c,c2,h=1.68,skin=0xc99b7c):
 """A dressed dummy."""
 k=h/1.7;m=mat(c,.8);l=mat(c2,.8)
 for e in (-.09,.09):s.tube(x+e*k,y,0,.82*k,.075*k,l,8,.09*k)
 s.tube(x,y,.80*k,1.40*k,.17*k,m,10,.2*k);s.tube(x,y,1.40*k,1.48*k,.2*k,m,10,.06*k)
 for e in (-.24,.24):s.tube(x+e*k,y-.02,.78*k,1.42*k,.045*k,m,7,.06*k)
 s.ball(x,y,1.60*k,.105*k,mat(skin,.6),1.2);pass
def mannequin(s,x,y,c,c2,white=0xe9e6e0):
 b=mat(white,.35);figure(s,x,y,c,c2,1.8,white);s.ball(x,y,1.70,.12,b,1.25);s.tube(x,y,0,.02,.22,mat(0x33363a,.3),16)
def chair(s,x,y,c,seat=.46,back=1):
 m=mat(c,.5)
 for a in (-.19,.19):
  for b in (-.19,.19):s.tube(x+a,y+b,0,seat,.016,m,6)
 s.box(x-.22,x+.22,y-.22,y+.22,seat,seat+.04,m)
 if back:s.box(x-.21,x+.21,y+.18*back,y+.22*back,seat+.12,seat+.46,m)
def plant(s,x,y,h=1.2,pot=0x8c8a84,z=0):
 s.tube(x,y,z,z+.32*h,.13*h,mat(pot,.6),12,.17*h);g=[mat(c,.6) for c in (0x3f6b34,0x567f3c,0x2f5530)]
 for i in range(9):a=R.random()*6.28;s.tube(x+.05*h*math.cos(a),y+.05*h*math.sin(a),z+.3*h,z+h*R.uniform(.5,.85),.008*h,mat(0x5a4a34),5)
 for i in range(230):
  # Pointed leaves that hang outwards from the stems.
  a=R.random()*6.28;t=R.uniform(.36,1);r=.34*h*math.sin(min(1,1.25*(t-.25))*3.0)*R.uniform(.25,1);zz=z+h*t;l=R.uniform(.05,.11)*h;w=l*.3;c,k=math.cos(a),math.sin(a);b=a+R.uniform(-.8,.8);e,f=math.cos(b)*l,math.sin(b)*l;q=R.uniform(-.7,.35)*l;X,Y=x+r*c,y+r*k
  s.face([(X,Y,zz),(X+e*.5-f/l*w,Y+f*.5+e/l*w,zz+q*.35+.01),(X+e,Y+f,zz+q),(X+e*.5+f/l*w,Y+f*.5-e/l*w,zz+q*.35+.01)],R.choice(g))
def picture(s,x,z,w,h,c,y=None):
 y=D-.03 if y is None else y;s.box(x-w/2-.03,x+w/2+.03,y-.01,y+.02,z-h/2-.03,z+h/2+.03,mat(0x1c1a18,.4));s.box(x-w/2,x+w/2,y-.016,y,z-h/2,z+h/2,mat(c,.6))
 for i in range(4):s.box(x-w/2+w*R.uniform(0,.6),x-w/2+w*R.uniform(.6,1),y-.018,y,z-h/2+h*i/4.4+.02,z-h/2+h*(i+.7)/4.4,mat(R.choice(GOODS),.6))
def board(s,x0,x1,z0,z1,y,c=0xf4f0e6,ink=0x30303a,lines=6,glow=0):
 s.box(x0,x1,y-.02,y,z0,z1,mat(c,.6,glow));n=lines
 for i in range(n):
  z=z1-(i+.8)*(z1-z0)/(n+.8);k=(z1-z0)/(n+.8)*.42;x=x0+.08*(x1-x0);e=x1-.1*(x1-x0)
  while x<e:l=R.uniform(.03,.16);s.box(x,min(e,x+l),y-.024,y,z,z+k,mat(ink,.6,glow*.05));x+=l+.03
def books(s,axis,a0,a1,b,h,way,frame=0x6b4a30,rows=6,deep=.3,z0=.1):
 pal=[0x7a2b22,0x24405e,0xd9cfb6,0x2f4a36,0xc9a04a,0x1c1d20,0xe8e4da,0x9b4a2c,0x506a7c,0xb0342c,0x6a4c78]
 f=mat(frame,.5,kind='wood');lo,hi=(b,b+deep) if way<0 else (b-deep,b)
 def put(p0,p1,y0,y1,h0,h1,m):
  if axis=='x':s.box(p0,p1,y0,y1,h0,h1,m)
  else:s.box(y0,y1,p0,p1,h0,h1,m)
 put(a0,a1,*((hi-.02,hi) if way<0 else (lo,lo+.02)),0,h,f);n=max(1,round((a1-a0)/.95))
 for i in range(n+1):a=a0+(a1-a0)*i/n;put(a-.015,a+.015,lo,hi,0,h,f)
 for r in range(rows+1):
  z=z0+(h-z0)*r/rows;put(a0,a1,lo,hi,z-.02,z,f)
  if r==rows:break
  a=a0+.02;top=(h-z0)/rows-.03
  while a<a1-.05:
   if R.random()<.05:a+=R.uniform(.05,.25);continue
   w=R.uniform(.018,.05);k=top*R.uniform(.62,.96);d=R.uniform(.02,.07);put(a,a+w-.002,*((lo+d,hi-.03) if way<0 else (lo+.03,hi-d)),z,z+k,mat(R.choice(pal),.6));a+=w
# ---- shops -------------------------------------------------------------------
def konbini(s):
 shell(s,mat(0xf2f1ec),mat(0xe9e8e2,.18,kind='tiles',scale=1),mat(0xf6f6f4))
 for x in (1.2,3.3,5.4,7.3):panel(s,x-.09,x+.09,.6,6.4,17,0xf6faff)
 rack(s,'x',.5,2.9,.55,1.05,4,-1,[0xf4f1e8,0xd8392b,0x2f7bc8,0xf2c230,0xe45c8c,0x15171a],.3,big=1.7)
 rack(s,'x',.9,5.2,2.3,1.42,4,-1);rack(s,'x',.9,5.2,4.1,1.42,4,-1)
 fr=mat(0xd9dcde,.4);s.box(0,8.4,6.35,6.98,0,.25,fr);s.box(0,8.4,6.35,6.98,2.25,2.6,mat(0x1f6fd0,.4,1.2))
 for i in range(10):
  x=.02+i*.84;s.box(x-.02,x+.02,6.34,6.42,.25,2.25,fr);s.box(x+.05,x+.07,6.4,6.9,.25,2.2,mat(0xffffff,.5,5))
  for r in range(5):goods(s,'x',x+.09,x+.8,6.5,.3+r*.39,.3+r*.39+.33,-1,[0x3fa35a,0xf4f1e8,0xd8392b,0x15171a,0xe8762c,0x2f7bc8,0xc9d64a],.25);s.box(x+.05,x+.82,6.46,6.9,.28+r*.39,.3+r*.39,fr)
 s.box(6.1,8.4,1.7,2.3,0,.98,mat(0xf0efe9,.4));s.box(6.1,8.4,1.69,1.7,.3,.7,mat(0x1f6fd0,.5));s.box(6.5,7.1,1.8,2.2,.98,1.45,mat(0xffd9a0,.4,3));goods(s,'x',6.52,7.08,1.84,1.0,1.3,-1,[0xc98a4a,0xa9682c],.2);s.box(7.5,7.9,1.85,2.1,.98,1.3,mat(0x22252a))
 rack(s,'x',6.1,8.3,3.6,2.1,5,-1,big=.8)
 for x in (1.8,4.4):s.box(x,x+1.1,3.2,3.22,2.35,2.75,mat(R.choice([0xe33a2e,0xffd21f]),.5,.5))
def fashion(s):
 shell(s,mat(0xe9e2d6),mat(0x9a7450,.3,kind='planks',scale=1),mat(0xf0ede6),mat(0xb9a58c,.7,kind='planks',scale=1))
 for y in (1.1,3.1,5.2):
  s.box(.4,8,y-.02,y+.02,H-.1,H-.06,mat(0x202224))
  for i in range(7):x=.8+i*1.13;s.tube(x,y,H-.3,H-.1,.05,mat(0x202224),8);lamp(x,y,H-.31,260,(1,.87,.7),spot=1.25)
 pal=[0x2b2f38,0xd9d0be,0x6f3b34,0x8a8f7a,0xb9bcbf,0x3f4f66,0xc4a27a,0x15171a,0xefece4,0x7a6a58]
 def rail(axis,a0,a1,b,z=1.55):
  m=mat(0xb0a68e,.25,metal=1)
  if axis=='x':s.tube(z,b,a0,a1,.014,m,8,ax='x') if False else s.box(a0,a1,b-.012,b+.012,z,z+.024,m)
  else:s.box(b-.012,b+.012,a0,a1,z,z+.024,m)
  for a in (a0,a1):
   p=(a,b) if axis=='x' else (b,a);s.tube(*p,0,z,.014,m,8)
  a=a0+.05
  while a<a1-.05:
   c=mat(R.choice(pal),.9,kind='cloth');l=R.uniform(.62,1.02);w=R.uniform(.035,.06)
   if axis=='x':s.box(a,a+w*.8,b-.2,b+.2,z-l,z-.05,c)
   else:s.box(b-.2,b+.2,a,a+w*.8,z-l,z-.05,c)
   a+=w
 rail('y',.9,3.2,.45);rail('y',3.7,6.2,.45);rail('y',.9,3.2,7.95);rail('y',3.7,6.2,7.95);rail('x',2.6,4.4,3.6,1.35);rail('x',5,6.6,4.6,1.35)
 for x in (1.9,3.3,4.7,6.1):
  for z in (.5,.95,1.4,1.85,2.3):
   s.box(x-.6,x+.6,6.62,6.98,z-.02,z,mat(0x7a5a3c,.5,kind='wood'))
   for i in range(3):
    for j in range(R.randint(2,5)):s.box(x-.54+i*.38,x-.2+i*.38,6.66,6.94,z+j*.045,z+j*.045+.04,mat(R.choice(pal),.9))
 s.box(2.9,5.5,1.9,2.8,.72,.78,mat(0x7a5a3c,.4,kind='wood'))
 for x in (3,5.4):s.box(x-.03,x+.03,1.95,2.75,0,.72,mat(0x202224))
 for i in range(6):
  for j in range(R.randint(2,6)):s.box(3.0+i*.41,3.33+i*.41,2.1,2.5,.78+j*.045,.82+j*.045,mat(R.choice(pal),.9))
 for x,a,b in ((1.3,0x6f3b34,0x2b2f38),(2.15,0xd9d0be,0x3f4f66),(6.9,0x15171a,0x8a8f7a)):mannequin(s,x,.85,a,b)
def bookshop(s):
 shell(s,mat(0xd8cdb8),mat(0x7a5a40,.35,kind='planks'),mat(0xe6dfd0))
 for x in (1.8,4.2,6.6):
  for y in (1.6,4.4):panel(s,x-.5,x+.5,y-.15,y+.15,14,0xffe6c4)
 books(s,'x',.35,8.05,6.65,2.75,-1,rows=7);books(s,'y',.4,6.5,.34,2.5,1);books(s,'y',.4,6.5,8.06,2.5,-1);books(s,'x',1.6,3.8,3.9,1.5,-1,rows=4);books(s,'x',4.8,7,3.9,1.5,-1,rows=4)
 for x0,x1,y in ((1.4,3.7,1.4),(4.6,7.0,1.5)):
  s.box(x0,x1,y,y+.9,.7,.76,mat(0x6b4a30,.4,kind='wood'));s.box(x0+.1,x1-.1,y+.1,y+.8,0,.7,mat(0x4c3423,.5,kind='wood'));a=x0+.06
  while a<x1-.2:
   for b in (y+.08,y+.36,y+.63):
    h=R.uniform(.03,.22);n=max(1,int(h/.025));c=R.choice(GOODS)
    for k in range(n):s.box(a,a+.15,b,b+.21,.76+k*.025,.76+k*.025+.023,mat(c if k<n-1 else R.choice([c,0xf4f1e8]),.5))
   a+=.19;board(s,3.4,5.0,2.85,3.2,6.6,0x24473c,0xf4f0e6,2)
def ramen(s):
 shell(s,mat(0xc79a62,.6,kind='planks'),mat(0x3c3632,.5,kind='tiles',scale=1.6),mat(0x5a4330,.7,kind='wood'),mat(0x9c6b3e,.6,kind='planks'))
 for x in (1,2.3,3.6,4.9,6.2,7.5):
  s.tube(x,2.75,2.25,2.62,.03,mat(0x1a1512),8);s.ball(x,2.75,2.3,.19,mat(0xff7a3a if int(x*10)%2 else 0xffe2b0,.6,4.6),1.15);s.tube(x,2.75,2.5,3.4,.008,mat(0x111111),5)
 for x in (1.6,4.2,6.8):panel(s,x-.45,x+.45,4.6,4.85,13,0xffe9cc)
 w=mat(0x8a5a34,.35,kind='wood');s.box(.4,8,3.0,3.55,1.0,1.06,w);s.box(.45,7.95,3.15,3.5,0,1.0,mat(0x5c3a22,.5,kind='planks'));s.box(.4,8,3.55,3.75,1.06,1.28,w)
 for i in range(8):
  x=.85+i*.96;s.tube(x,2.6,0,.66,.03,mat(0x2a2a2c,.3),8);s.tube(x,2.6,.66,.74,.17,mat(0x8e2a22,.5),14);s.tube(x,2.6,0,.02,.18,mat(0x2a2a2c,.3),12)
  s.tube(x-.1,3.2,1.06,1.13,.06,mat(0xe9e4da,.3),12,.1);s.tube(x+.14,3.42,1.06,1.22,.03,mat(R.choice([0x8e2a22,0x2c2622]),.4),8);s.box(x+.2,x+.26,3.38,3.44,1.06,1.2,mat(0xc9a868))
 st=mat(0xb8bcbe,.3,metal=1);s.box(.4,8,5.6,6.3,0,.9,st);s.box(1.2,7.2,5.3,6.6,2.1,2.5,st)
 for x in (1.6,2.5,3.4,5.6):s.tube(x,5.9,.9,1.35,.24,st,16)
 for z in (1.45,1.8):s.box(.4,8,6.6,6.95,z,z+.03,st);goods(s,'x',.5,7.9,6.66,z+.03,z+.3,-1,[0xe9e4da,0x8e2a22,0x2c4a6a,0xd8d0c0],.2)
 for i in range(15):x=.5+i*.52;s.box(x,x+.2,6.94,6.97,2.55,3.25,mat(0xf2e6c8,.7));[s.box(x+.07,x+.13,6.93,6.94,2.62+j*.1,2.69+j*.1,mat(0x1c1512)) for j in range(6)]
def cafe(s):
 shell(s,mat(0x35473f),mat(0x8f6d4a,.35,kind='planks'),mat(0x2c2f2e),mat(0x8a5a44,.8,kind='bricks'))
 for x in (1.3,2.9,4.5,6.1,7.4):s.tube(x,1.9 if int(x)%2 else 2.6,2.3,3.4,.008,mat(0x111111),5);s.ball(x,1.9 if int(x)%2 else 2.6,2.2,.13,mat(0xffdba6,.4,16))
 for x in (2,4.2,6.4):lamp(x,5.2,3.2,95,(1,.84,.64),.7)
 s.box(1.6,8.4,4.9,5.5,0,1.05,mat(0x9a7450,.5,kind='planks'));s.box(1.5,8.4,4.8,5.55,1.05,1.1,mat(0xd8d2c6,.2))
 s.box(2.2,4.2,4.86,5.4,1.1,1.5,mat(0xffe2b0,.2,1.7));goods(s,'x',2.25,4.15,4.9,1.14,1.36,-1,[0xc98a4a,0x7a4a26,0xf0e2c4,0xb8482e],.25,big=1.2);st=mat(0xc9cccd,.2,metal=1);s.box(5.2,6.2,4.95,5.45,1.1,1.6,st)
 for x in (2.0,4.4,6.6):board(s,x-.95,x+.95,2.05,2.95,6.95,0x1e2422,0xf0ead8,5)
 for z in (1.35,1.7):s.box(.4,8,6.7,6.98,z,z+.035,mat(0x7a5a3c,.4,kind='wood'));goods(s,'x',.5,7.9,6.74,z+.035,z+.28,-1,[0xf4f1e8,0x24282a,0x8a5a34,0xc9c2b0,0x5f7f70],.16)
 for x,y in ((1.3,1.7),(3.3,1.3),(5.4,1.6),(7.3,1.9),(.9,3.7)):
  s.tube(x,y,.72,.755,.34,mat(0x7a5a3c,.35,kind='wood'),20);s.tube(x,y,0,.72,.03,mat(0x1c1e20),8);s.tube(x,y,0,.02,.2,mat(0x1c1e20),12);chair(s,x-.55,y,0x2a2622,back=0);chair(s,x+.5,y+.1,0x9a6a3c,back=1);s.tube(x+.1,y,.755,.84,.035,mat(0xf4f1e8,.3),10);plant(s,.6,5.8,1.7);plant(s,8,.8,1.3);plant(s,.5,.7,1.1)
def drugs(s):
 shell(s,mat(0xf3f1ea),mat(0xe6e4dc,.15,kind='tiles',scale=1.4),mat(0xf7f7f5))
 for x in (.8,2.5,4.2,5.9,7.6):panel(s,x-.08,x+.08,.3,6.7,17,0xffffff)
 pal=[0xf4f1e8,0x2f7bc8,0xe45c8c,0x3fa35a,0xf2c230,0xd8392b,0xffffff,0x5fb8d8,0x8a3fa0]
 for x in (1.65,3.35,5.05,6.75):rack(s,'y',1.3,6.2,x-.03,1.75,6,-1,pal,.36,big=.8);rack(s,'y',1.3,6.2,x+.03,1.75,6,1,pal,.36,big=.8);rack(s,'x',x-.42,x+.42,.9,1.5,5,-1,pal,.34,big=.75)
 rack(s,'y',.3,6.7,8.02,2.1,7,-1,pal,.36,big=.8);rack(s,'y',.3,6.7,.38,2.1,7,1,pal,.36,big=.8);rack(s,'x',.4,8,6.62,2.3,7,-1,pal,.36,big=.8)
 for i in range(16):x=R.uniform(.5,7.6);y=R.uniform(.9,5.6);w=R.uniform(.35,.7);s.box(x,x+w,y,y+.006,2.2+R.uniform(0,.4),2.75,mat(R.choice([0xe33a2e,0xffd21f,0xffd21f,0xff7fb0]),.5,.25))
 s.box(.2,8.2,6.55,6.6,2.45,2.95,mat(0xe33a2e,.5,.5));board(s,1.2,7.2,2.5,2.9,6.55,0xe33a2e,0xffffff,1)
def arcade(s):
 shell(s,mat(0x241a38),mat(0x2b2338,.25,kind='tiles',scale=.8),mat(0x15131c))
 for y,c in ((.5,0xff3fa4),(2.7,0x36c8ff),(4.9,0xff3fa4)):s.box(.1,8.3,y,y+.05,3.32,3.36,mat(c,.4,16))
 for x in (.03,8.32):s.box(x,x+.05,.2,6.9,2.7,2.76,mat(0x6a5cff,.4,14))
 for y,n in ((.9,6),(3.2,6),(5.6,7)):
  for i in range(n):
   x=.55+i*(7.4/n);w=.94;c=R.choice([0xff5fa8,0xf4f4f8,0xffd23c,0x5fd0ff,0xff7a3a]);m=mat(c,.35);s.box(x,x+w,y,y+.9,0,.78,m);s.box(x,x+w,y,y+.9,1.95,2.25,m);s.box(x+.05,x+w-.05,y-.01,y,2.0,2.2,mat(R.choice([0xffffff,0xfff27a,0xff9ad0]),.4,4.5))
   for a in (x,x+w-.04):
    for b in (y,y+.86):s.box(a,a+.04,b,b+.04,.78,1.95,m)
   s.box(x+.04,x+w-.04,y+.84,y+.86,.78,1.95,mat(0xe8f4ff,.4,1.6));s.box(x+.1,x+w-.1,y+.1,y+.8,1.9,1.94,mat(0xffffff,.4,9))
   for k in range(16):s.ball(x+R.uniform(.14,w-.14),y+R.uniform(.15,.75),.84+R.uniform(0,.3),.1,mat(R.choice([0xffd23c,0xff8fb8,0x8fd8ff,0xffffff,0xa6e07a,0xc99a6a]),.8),n=8)
   s.box(x+.3,x+.64,y-.08,y,.6,.76,mat(0x1a1a20,.4));s.tube(x+.4,y-.05,.76,.84,.02,mat(0xff2020,.4,1),6)
def flowers(s):
 shell(s,mat(0xdcd8cc),mat(0x8d8a84,.5,kind='tiles',scale=.9),mat(0xe9e7e0),mat(0xa9a498,.8,kind='bricks'))
 for x in (1.6,4.2,6.8):
  for y in (1.3,4):panel(s,x-.6,x+.6,y-.07,y+.07,16,0xfff4e4)
 pal=[0xe8437a,0xf6c1d2,0xffd23c,0xf4f1ec,0xd8302c,0x9a5cc4,0xff8a3c,0xf6e27a]
 def bunch(x,y,z,c,r=.17):
  s.tube(x,y,z,z+.3,.1,mat(R.choice([0x9aa3a4,0x4d5a52,0xd9d5ca]),.4),12,.13)
  for i in range(16):s.tube(x+R.uniform(-.08,.08),y+R.uniform(-.08,.08),z+.3,z+.52,.008,mat(0x4a7a38),5)
  for i in range(22):
   a=R.random()*6.28;q=r*math.sqrt(R.random());s.ball(x+q*math.cos(a),y+q*math.sin(a),z+.56+.09*(1-q/r)+R.uniform(-.03,.04),R.uniform(.03,.055),mat(c,.7),.8,8)
  for i in range(10):
   a=R.random()*6.28;s.ball(x+r*math.cos(a),y+r*math.sin(a),z+.46,.06,mat(R.choice([0x4d8038,0x35602c]),.7),.5,8)
 w=mat(0x8a6a48,.5,kind='wood')
 for y,z in ((.9,.0),(1.45,.35),(2.0,.7)):
  if z:s.box(.4,3.8,y-.25,y+.28,z-.05,z,w);s.box(5,8,y-.25,y+.28,z-.05,z,w)
  for i in range(8):bunch(.62+i*.43,y,z,R.choice(pal))
  for i in range(7):bunch(5.2+i*.43,y,z,R.choice(pal))
 for z in (.5,1.1,1.7,2.3):
  s.box(.4,8,6.55,6.95,z-.03,z,w)
  for i in range(14):plant(s,.7+i*.53,6.75,R.uniform(.35,.5),R.choice([0xb8653f,0xe9e4da,0x55606a]),z)
 for x,h in ((.6,2.3),(7.9,2.5),(4.3,1.9),(.7,1.9)):plant(s,x,4.6 if h>2 else 3.2,h)
 s.box(3.2,6.4,4.7,5.3,0,.95,w)
def salon(s):
 shell(s,mat(0xf0eee9),mat(0xb8b2a6,.2,kind='tiles',scale=.6),mat(0xf4f3f0),mat(0x8b8f8c,.7))
 for y in (1.2,3.2,5.2):panel(s,.6,7.8,y-.05,y+.05,17,0xfffaf2)
 for i in range(4):
  x=1.2+i*2;s.box(x-.45,x+.45,6.9,6.97,.75,2.35,mat(0xcfd8dc,.03,metal=1));[s.box(*q,6.88,6.9,*z,mat(0xfff2da,.4,16)) for q,z in (((x-.5,x-.46),(.75,2.35)),((x+.46,x+.5),(.75,2.35)))]
  s.box(x-.55,x+.55,6.5,6.95,.68,.72,mat(0x6b4a30,.3,kind='wood'));goods(s,'x',x-.5,x+.5,6.7,.72,1.0,-1,[0xf4f1e8,0x15171a,0xc9a27a,0x9fb8b0],.12)
  c=mat(0x1f2124,.35);s.box(x-.3,x+.3,5.2,5.8,.45,.6,c);s.box(x-.28,x+.28,5.2,5.32,.6,1.15,c);s.tube(x,5.5,0,.45,.05,mat(0xc0c4c6,.2,metal=1),10);s.tube(x,5.5,0,.03,.3,mat(0xc0c4c6,.2,metal=1),18);s.box(5.4,7.8,1.8,2.4,0,1.05,mat(0xd9d2c4,.4));s.box(.5,2.8,1.4,2.1,.0,.42,mat(0x8a7a66,.8,kind='cloth'));s.box(.5,2.8,2.0,2.2,.42,.85,mat(0x8a7a66,.8,kind='cloth'));plant(s,3.4,1.4,1.7);plant(s,8,4,1.5)
def sneakers(s):
 shell(s,mat(0xe4e4e2),mat(0x9b9b98,.25),mat(0x3a3c3e),mat(0xc9cac8,.6))
 for y in (.9,2.9,4.9):s.box(.3,8.1,y-.04,y+.04,2.95,3.0,mat(0xffffff,.4,19))
 pal=[0xf6f6f4,0x15171a,0xe33a2e,0x2f5fd0,0xff7a2c,0x9fd640,0x8a8d90,0xf2c9a0,0x3a8f7a]
 def shoe(x,y,z,k=1,turn=0):
  a,b=mat(R.choice(pal),.5),mat(0xf4f4f2,.4);X=lambda u,v:(x+u,y+v) if not turn else (x+v*turn,y+u)
  def b2(u0,u1,v0,v1,z0,z1,m):
   p,q=X(u0,v0),X(u1,v1);s.box(min(p[0],q[0]),max(p[0],q[0]),min(p[1],q[1]),max(p[1],q[1]),z0,z1,m)
  b2(-.14*k,.14*k,-.045,.045,z,z+.03,b);b2(-.14*k,.02*k,-.042,.042,z+.03,z+.12,a);b2(.0,.13*k,-.04,.04,z+.03,z+.075,a);b2(-.10*k,-.02*k,-.046,-.043,z+.045,z+.08,mat(R.choice(pal),.5))
 for r in range(7):
  z=.45+r*.36
  for i in range(17):x=.45+i*.47;s.box(x-.17,x+.17,6.78,6.98,z-.025,z,mat(0xffffff,.4));shoe(x,6.86,z)
  for i in range(11):y=1+i*.5;[s.box(min(a,b),max(a,b),y-.17,y+.17,z-.025,z,mat(0xffffff,.4)) for a,b in ((0,.2),(8.2,8.4))];shoe(.11,y,z,1,1);shoe(8.29,y,z,1,-1)
 for x in (2.2,4.6):
  s.box(x,x+1.6,2.1,2.9,0,.45,mat(0xd0b48a,.4,kind='wood'));s.box(x+.2,x+1.4,3.9,4.7,0,.8,mat(0xf0f0ee,.4));[shoe(x+.4+i*.38,4.2,.8) for i in range(3)]
 s.box(2.2,6.2,6.72,6.76,3.02,3.34,mat(0xffffff,.4,2))
# ---- offices -----------------------------------------------------------------
def grid(s,glow=11,c=0xf8fbff,skip=.1):
 m=mat(0xd6d7d6,.7)
 for i in range(16):s.box(i*.6-.012,i*.6+.012,0,D,H-.012,H-.002,m)
 for j in range(16):s.box(0,W,j*.6-.012,j*.6+.012,H-.012,H-.002,m)
 for i in range(1,15,3):
  for j in range(1,15,4):
   if R.random()>skip:s.box(i*.6+.03,i*.6+.57,j*.6+.03,j*.6+1.17,H-.014,H-.004,mat(c,.5,glow))
def desk(s,x,y,w=1.4,way=-1,top=0xe6e2d8,on=.75):
 s.box(x,x+w,y,y+.7,.70,.73,mat(top,.4));[s.box(a,a+.03,y+.03,y+.67,0,.7,mat(0x9a9ea2,.4)) for a in (x,x+w-.03)]
 for k in ((.35,) if R.random()<.4 else (.12,.66)):
  a=x+k*w/1.4;f=y+.42;s.box(a,a+.56,f,f+.03,.88,1.21,mat(0x14161a,.4));s.box(a+.02,a+.54,f-.004,f,.9,1.19,mat(R.choice([0x9ec4ff,0xe8f0ff,0xbfe0d0,0x6a8fd8]),.3,1.9 if R.random()<on else 0));s.tube(a+.28,f+.03,.73,.9,.03,mat(0x2a2c30),8)
 for i in range(R.randint(1,4)):b=x+R.uniform(.05,w-.3);h=R.uniform(.01,.16);s.box(b,b+.21,y+.05,y+.34,.73,.73+h,mat(R.choice([0xf4f1e8,0xffffff,0xd8d0c0,0x3f6fae]),.6))
 cx=x+w/2+R.uniform(-.2,.2);cy=y-.42;m=mat(R.choice([0x24272c,0x34506a,0x55585c]),.7);s.box(cx-.24,cx+.24,cy-.24,cy+.24,.44,.52,m);s.box(cx-.22,cx+.22,cy-.28,cy-.22,.6,1.12,m);s.tube(cx,cy,.06,.44,.03,mat(0x2a2c30),8);s.tube(cx,cy,.04,.08,.28,mat(0x2a2c30),5)
def office(s):
 shell(s,mat(0xe4e2dc),mat(0x5a6068,.9,kind='tiles',scale=1),mat(0xf2f2ef));grid(s)
 for y in (1.5,3.3,5.1,6.9):
  for x in (.4,1.85,3.3,5.3,6.75):desk(s,x,y)
  if y<6:s.box(.4,4.7,y+.72,y+.75,.73,1.15,mat(0xb9c4c6,.8));s.box(5.3,8.15,y+.72,y+.75,.73,1.15,mat(0xb9c4c6,.8))
 for x in (3,6):s.box(x-.3,x+.3,4.3,4.9,0,H,mat(0xeceae4,.7))
 for i in range(9):s.box(.3+i*.9,1.16+i*.9,8.5,8.98,0,1.9,mat(0xc9cccc,.4));s.box(.7+i*.9,.76+i*.9,8.48,8.5,.9,1.1,mat(0x55585c))
 plant(s,8.6,1,1.5);plant(s,.4,8,1.6)
def meeting(s):
 shell(s,mat(0xdad6cc),mat(0x6a665e,.9),mat(0xf0efea),mat(0x8d6a48,.5,kind='planks'))
 for y in (2,4,6):s.box(1.2,7.8,y-.05,y+.05,H-.02,H-.005,mat(0xfff3e0,.4,21))
 t=mat(0x6b4a30,.3,kind='wood');s.box(2,7,2.6,4.2,.70,.75,t);[s.box(a,a+.1,3.1,3.7,0,.7,mat(0x22242a)) for a in (2.8,6.1)]
 for i in range(5):
  x=2.4+i*1.05
  for y in (2.2,4.6):m=mat(0x24272c,.6);s.box(x-.22,x+.22,y-.22,y+.22,.42,.5,m);s.box(x-.2,x+.2,y-.25 if y<3 else y+.2,y-.2 if y<3 else y+.25,.55,1.1,m);s.tube(x,y,0,.42,.03,m,6)
  if R.random()<.6:s.box(x-.15,x+.15,2.8,3.02,.75,.765,mat(0xc9ccce,.3));s.box(x-.15,x+.15,3.02,3.03,.76,.95,mat(0xa8c8ff,.3,1.2))
 s.box(2.7,6.3,8.9,8.96,1.0,2.6,mat(0x101216,.2));s.box(2.76,6.24,8.89,8.9,1.05,2.55,mat(0x7fb0f0,.3,1.5));board(s,3.1,5.0,1.3,2.3,8.89,0xf4f6fa,0x3f6fae,5,1.4)
 for y in (5.6,):
  for x in range(10):s.box(x*.99,x*.99+.04,y,y+.05,0,H,mat(0x22242a));plant(s,.6,1,1.7);plant(s,8.4,8.2,1.8)
def bureau(s):
 shell(s,mat(0xd9d4c4),mat(0x8a8574,.6,kind='tiles',scale=1.3),mat(0xe6e4dc))
 for x in (1.6,4.5,7.4):
  for y in (.9,2.9,4.9,6.9):s.box(x-.06,x+.06,y-.6,y+.6,H-.09,H-.05,mat(0xf2fbff,.4,18));s.box(x-.14,x+.14,y-.63,y+.63,H-.05,H-.004,mat(0xf0f0ee))
 for y in (1.3,3.2,5.6):
  for x in (.5,2.0,3.5,5.6,7.1):desk(s,x,y,1.4,top=0xb4b6b4,on=.5)
 for i in range(10):
  x=.1+i*.9;s.box(x,x+.86,8.45,8.95,0,2.0,mat(R.choice([0xa9ada8,0xb9b8ae]),.5));s.box(x+.05,x+.8,8.5,8.9,2.0,2.0+R.uniform(.1,.45),mat(R.choice([0xc4a071,0xd8d0c0]),.8))
 for y in (1.5,3.4,6):s.box(0,.45,y,y+1.4,0,1.5,mat(0x9ea29d,.5));s.box(.05,.4,y+.1,y+1.2,1.5,1.5+R.uniform(.1,.5),mat(0xc4a071,.8))
 board(s,3,6,1.95,2.8,8.42,0xf6f6f2,0x2f4f9a,6)
def studio(s):
 shell(s,mat(0xcfcac0),mat(0x8a8782,.3),mat(0x2a2c2e),mat(0x9a5a44,.8,kind='bricks'))
 for y in (1.4,3.8,6.2):
  s.box(.8,8.2,y-.04,y+.04,2.62,2.68,mat(0xffedd2,.4,22));[s.box(x,x+.008,y,y+.008,2.68,H,mat(0x111111)) for x in (1.5,4.5,7.5)]
 s.box(1.2,7.4,2.0,3.3,.74,.79,mat(0xb08a5c,.35,kind='wood'));[s.box(x,x+.06,2.1,3.2,0,.74,mat(0x1c1e20)) for x in (1.6,4.2,6.9)]
 for x in (1.7,3.1,4.6,6.0):s.box(x,x+.6,2.55,2.58,.95,1.3,mat(0x14161a));s.box(x+.02,x+.58,2.54,2.55,.97,1.28,mat(R.choice([0xbcd8ff,0xffd8c0,0xd0c8ff]),.3,1.9));chair(s,x+.3,1.75,0x2a2622)
 books(s,'x',1,5.4,8.6,2.4,-1,0x4c3826,6);c=mat(0x4f6a72,.8,kind='cloth');s.box(5.9,8.5,6.4,7.3,.12,.45,c);s.box(5.9,8.5,7.1,7.4,.45,.85,c);s.box(6.4,7.9,5.3,5.9,.3,.36,mat(0x6b4a30,.3,kind='wood'));plant(s,8.5,8.3,2);plant(s,.5,.9,1.6);plant(s,.6,7.6,1.8)
# ---- homes -------------------------------------------------------------------
def sofa(s,x0,x1,y,c,way=1):
 m=mat(c,.9,kind='cloth');s.box(x0,x1,y,y+.85,.1,.42,m);s.box(x0,x1,y+.65,y+.9,.42,.86,m)
 for a in (x0,x1-.18):s.box(a,a+.18,y,y+.85,.1,.62,m)
 for a in (x0+.35,x1-.75):s.box(a,a+.42,y+.48,y+.64,.44,.82,mat(R.choice([0xc9803c,0xe6dfcf,0x4c6a6a]),.9,kind='cloth'))
def standard(s,x,y,h=1.55,glow=14):s.tube(x,y,0,h-.2,.013,mat(0x2a2622),8);s.tube(x,y,0,.02,.14,mat(0x2a2622),14);s.tube(x,y,h-.25,h+.05,.19,mat(0xffd9a4,.6,glow),18,.13)
def living(s):
 shell(s,mat(0xe6ddcc),mat(0x9a7450,.4,kind='planks'),mat(0xf2efe8));panel(s,2.7,3.7,2,3,5,0xffe2b8)
 sofa(s,3.5,5.7,3.9,0x7a7f86);s.box(3.7,5.4,2.6,3.3,.32,.37,mat(0x6b4a30,.4,kind='wood'));[s.box(a,a+.05,b,b+.05,0,.32,mat(0x6b4a30,.4)) for a in (3.75,5.3) for b in (2.65,3.2)];s.box(.0,.42,1.4,3.6,0,.5,mat(0xb08a5c,.4,kind='wood'));s.box(.2,.26,1.75,3.25,.62,1.48,mat(0x101216,.2));s.box(.26,.265,1.8,3.2,.67,1.43,mat(0x6fa0e0,.3,1.4))
 books(s,'x',.5,2.6,4.7,2.1,-1,0xb8946a,5);standard(s,6.05,4.3);standard(s,3.1,4.6,1.4,9);picture(s,4.6,1.75,1.1,.75,0xd9cfc0);plant(s,.5,.7,1.4);s.box(2.8,6,2.2,4.4,.004,.012,mat(0xb0563c,.95,kind='cloth'))
def kitchen(s):
 shell(s,mat(0xe9e6dd),mat(0xb8a68a,.4,kind='planks'),mat(0xf4f2ec));panel(s,1,2,3.4,3.9,8,0xfff0d8)
 w=mat(0xf0ede6,.4);s.box(.1,4.4,4.3,4.95,0,.86,w);s.box(.05,4.45,4.25,4.95,.86,.9,mat(0x6a6660,.25));s.box(.1,4.4,4.6,4.95,1.5,2.35,w);[s.box(.1+i*.61,.11+i*.61,4.59,4.6,1.5,2.35,mat(0x9a968e)) for i in range(8)]
 s.box(.2,4.3,4.58,4.62,1.44,1.47,mat(0xfff0d8,.4,13));goods(s,'x',.3,4.2,4.55,.9,1.25,-1,[0xc9803c,0xf4f1e8,0x6a8f5a,0x24282a,0xb8bcbe],.2,big=.9);s.box(4.6,5.3,4.25,4.95,0,1.85,mat(0xb9bcbe,.3,metal=.7));s.box(5.5,6.35,4.5,4.95,0,2.0,mat(0xb08a5c,.4,kind='wood'))
 s.box(2.4,4.4,1.9,2.8,.70,.74,mat(0xa9784a,.35,kind='wood'));[s.box(a,a+.06,b,b+.06,0,.7,mat(0xa9784a,.4,kind='wood')) for a in (2.45,4.3) for b in (1.95,2.7)]
 for x,y,b in ((2.9,1.6,0),(3.9,1.6,0),(2.9,3.1,1),(3.9,3.1,1)):chair(s,x,y,0x5c4630,back=b)
 s.tube(3.4,2.35,1.62,1.88,.24,mat(0xffc98a,.5,11),18,.06);s.tube(3.4,2.35,1.88,2.7,.008,mat(0x111111),5);lamp(3.4,2.35,1.6,26,(1,.78,.52),.3);s.tube(3.3,2.3,.74,.95,.06,mat(0x4c6a6a),10);picture(s,.02,1.7,.01,.01,0xffffff);plant(s,6,.8,1.2)
def tatami(s):
 shell(s,mat(0xd8cdb0,.8),mat(0xb8b07a,.8),mat(0xc4a77a,.6,kind='planks'))
 for x in (0,1.6,3.2,4.8,6.36):s.box(x,x+.04,0,5,.002,.008,mat(0x3a4030))
 for y in (1.6,3.2):s.box(0,6.4,y,y+.04,.002,.008,mat(0x3a4030))
 w=mat(0x5c432c,.5,kind='wood')
 for i in range(4):
  x=.3+i*1.05;s.box(x,x+1.02,4.9,4.93,.05,2.0,mat(0xf4ecd8,.8,.55));s.box(x,x+.04,4.86,4.92,0,2.05,w)
  for k in range(1,4):s.box(x+k*.255,x+k*.255+.014,4.87,4.9,.4,2.0,w)
  for k in range(1,6):s.box(x,x+1.02,4.87,4.9,.4+k*.27,.414+k*.27,w)
  s.box(x,x+1.02,4.87,4.92,.0,.4,w)
 s.box(0,6.4,4.84,4.96,2.02,2.1,w);s.box(4.6,6.4,4.3,4.95,0,.14,w);s.box(5.1,5.9,4.93,4.95,.7,1.9,mat(0xf0e6cc,.8));[s.box(5.3+i*.12,5.36+i*.12,4.92,4.93,1.0,1.7,mat(0x22201c)) for i in range(4)];s.tube(5.5,4.6,.14,.4,.08,mat(0x4c6a6a),12)
 s.box(2.4,3.9,2.0,3.0,.30,.34,mat(0x5c3a22,.25,kind='wood'));[s.box(a,a+.07,b,b+.07,0,.3,w) for a in (2.45,3.78) for b in (2.05,2.88)];[s.box(a-.27,a+.27,b-.27,b+.27,.01,.08,mat(0x6a3a4a,.9,kind='cloth')) for a,b in ((3.15,1.6),(3.15,3.4),(2.0,2.5),(4.3,2.5))]
 s.box(2.85,3.45,2.2,2.8,1.95,2.15,mat(0xffe6bc,.7,8));s.box(3.14,3.16,2.49,2.51,2.15,2.7,mat(0x111111));lamp(3.15,2.5,1.9,42,(1,.8,.56),.5);s.box(.2,1.2,.3,.8,0,1.1,w)
def bedroom(s):
 shell(s,mat(0xc4cbc8),mat(0x7c7a78,.95),mat(0xf0f0ec));m=mat(0xe9e4da,.9,kind='cloth')
 s.box(2.4,4.2,2.7,4.8,.12,.4,mat(0x6b4a30,.5,kind='wood'));s.box(2.45,4.15,2.6,4.7,.4,.62,m);s.box(2.45,4.15,2.55,3.9,.6,.68,mat(0x3f566a,.9,kind='cloth'));[s.box(a,a+.7,4.2,4.65,.62,.76,mat(0xf4f2ee,.9)) for a in (2.55,3.4)];s.box(2.3,4.3,4.85,4.97,0,1.15,mat(0x7a5a3c,.5,kind='wood'))
 for x in (2.0,4.6):s.box(x-.22,x+.22,4.5,4.9,0,.5,mat(0x7a5a3c,.5,kind='wood'));s.tube(x,4.7,.5,.72,.03,mat(0x2a2622),8);s.tube(x,4.7,.72,.95,.14,mat(0xffcf94,.6,17),14,.09)
 s.box(5.2,6.38,3.8,4.98,0,2.25,mat(0xe4e0d6,.5));s.box(5.78,5.8,3.78,3.8,.1,2.2,mat(0x8a867c));books(s,'y',.4,2.2,.32,2.0,1,0xd8d0c0,5);s.box(.0,.6,2.6,4.0,.70,.74,mat(0xb08a5c,.4,kind='wood'));s.box(.1,.14,3.0,3.6,.85,1.2,mat(0x9ec4ff,.3,1.8));picture(s,3.3,1.8,1.2,.7,0x8fa4a8);panel(s,3,3.5,1.5,2,3,0xffe6c4)
def cottage(s):
 shell(s,mat(0xdccfb4,.9),mat(0x6e4c32,.5,kind='planks'),mat(0xd2c4a8,.9))
 w=mat(0x4a3322,.6,kind='wood');[s.box(x,x+.2,0,5,H-.2,H-.01,w) for x in (.7,2.2,3.7,5.2)]
 b=mat(0x9a5a40,.9,kind='bricks');s.box(2.4,4.4,4.4,4.98,0,1.5,b);s.box(2.7,4.1,4.38,4.42,0,1.0,mat(0x15100c));s.box(2.2,4.6,4.3,4.98,1.5,1.6,w);s.box(2.8,4.0,4.42,4.98,1.6,2.7,b);s.box(3.0,3.8,4.5,4.6,.05,.3,mat(0xff7a24,.6,13));[s.tube(3.05+i*.14,4.5,.02,.12,.05,w,6) for i in range(6)];lamp(3.4,4.2,.5,18,(1,.5,.2),.4)
 for x in (2.5,4.3):s.tube(x,4.6,1.6,1.8,.03,mat(0xc9a04a,.3,metal=1),8);s.ball(x,4.6,1.86,.045,mat(0xffc878,.5,40))
 picture(s,3.4,2.05,.7,.5,0x6a7a5a,4.4);books(s,'x',.3,1.9,4.65,2.0,-1,0x5c4028,5);s.box(4.9,6.2,4.4,4.95,0,.95,w);[s.box(4.95,6.15,4.6,4.95,z,z+.03,w) for z in (1.3,1.65,2.0)];[goods(s,'x',5,6.1,4.62,z+.03,z+.25,-1,[0xe9e4da,0x3f6a8a,0xf4f1e8,0x9a5a40],.12) for z in (.92,1.3,1.65)]
 sofa(s,.5,2.2,2.6,0x7a4a3c);s.box(3.6,5.4,1.6,2.5,.70,.75,mat(0x7a5638,.4,kind='wood'));[chair(s,x,y,0x5c4028,back=b_) for x,y,b_ in ((4.1,1.3,0),(5,1.3,0),(4.1,2.8,1),(5,2.8,1))];standard(s,.35,3.6,1.5,13);s.tube(4.5,2.05,1.7,1.95,.2,mat(0xffc98a,.5,9),14,.07);lamp(4.5,2.05,1.65,22,(1,.76,.5),.3)
def grocer(s):
 shell(s,mat(0xe2d6bc,.9),mat(0x8a7a66,.5,kind='tiles',scale=1.3),mat(0xd8ccb2,.9));w=mat(0x7a5638,.5,kind='wood')
 [s.box(x,x+.2,0,7,H-.22,H-.01,mat(0x4a3322,.6,kind='wood')) for x in (.9,2.9,4.9,6.9)]
 for x in (1.9,4.2,6.5):
  for y in (1.8,4.4):s.tube(x,y,2.2,2.42,.2,mat(0x2f4a44,.4),16,.05);s.ball(x,y,2.2,.09,mat(0xffd9a0,.5,38));s.tube(x,y,2.42,3.4,.008,mat(0x111111),5);lamp(x,y,2.12,42,(1,.82,.58),.25)
 rust=[0xc9803c,0xe6dfcf,0x7a8f4a,0xb0342c,0xe0b04a,0x4c3426,0xf4f1e8,0x2f5f56];rack(s,'x',.4,8,6.62,2.7,7,-1,rust,.34,0x7a5638,big=.9,tags=False);rack(s,'y',.6,6.3,.36,2.3,6,1,rust,.34,0x7a5638,tags=False);rack(s,'y',.6,6.3,8.04,2.3,6,-1,rust,.34,0x7a5638,tags=False)
 s.box(2.4,6.6,4.6,5.3,0,.95,mat(0x8a6240,.5,kind='planks'));s.box(2.3,6.7,4.5,5.35,.95,1.0,mat(0xd8d2c6,.25));s.box(2.6,4.6,4.6,5.2,1.0,1.4,mat(0xffe2b0,.2,1.0));goods(s,'x',2.65,4.55,4.62,1.03,1.25,-1,[0xc98a4a,0xa9682c,0xe6c48a],.25,big=1.5)
 for k,(x,y) in enumerate(((1.2,1.0),(2.6,1.0),(4.0,1.0),(5.6,1.0),(6.9,1.0),(3.0,2.7),(5.2,2.7))):
  s.box(x-.55,x+.55,y-.35,y+.35,0,.6,w);s.box(x-.6,x+.6,y-.4,y+.4,.6,.78,mat(0xa9825a,.6,kind='wood'));c=[0xd8492c,0xf0a02c,0x7a9a3a,0xe8d25a,0x8a3a5a,0xc9803c,0xb03a2a][k]
  for i in range(46):s.ball(x+R.uniform(-.52,.52),y+R.uniform(-.32,.32),.8+R.uniform(0,.08),.055,mat(c,.5),1,8)
ROOMS=[(konbini,SHOP),(fashion,SHOP),(bookshop,SHOP),(ramen,SHOP),(cafe,SHOP),(drugs,SHOP),(arcade,SHOP),(flowers,SHOP),(salon,SHOP),(sneakers,SHOP),
 (office,OFFICE),(meeting,OFFICE),(bureau,OFFICE),(studio,OFFICE),(living,HOME),(kitchen,HOME),(tatami,HOME),(bedroom,HOME),(cottage,HOME),(grocer,SHOP)]
if __name__=='__main__':
 args=sys.argv[sys.argv.index('--')+1:];out=args[0];only=args[1:];samples=int(os.environ.get('SPP','96'))
 for k,(make,size) in enumerate(ROOMS):
  if only and make.__name__ not in only:continue
  W,H,D=size;R=random.Random(k*7+3);mats.clear();bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
  s=Soup();make(s);s.build()
  cam=bpy.data.cameras.new('c');cam.sensor_fit='HORIZONTAL';cam.sensor_width=36;cam.lens=36*C/W;cam.clip_start=C;cam.clip_end=60;o=bpy.data.objects.new('c',cam);o.location=(W/2,-C,H/2);o.rotation_euler=(math.pi/2,0,0);sc.collection.objects.link(o);sc.camera=o
  wd=bpy.data.worlds.new('w');sc.world=wd;wd.use_nodes=True;wd.node_tree.nodes['Background'].inputs[0].default_value=(.5,.6,.8,1);wd.node_tree.nodes['Background'].inputs[1].default_value=.32
  r=sc.render;r.engine='CYCLES';r.resolution_x=1024;r.resolution_y=512;r.pixel_aspect_x=W/(2*H);r.pixel_aspect_y=1
  cy=sc.cycles;cy.samples=samples;cy.use_denoising=True;cy.max_bounces=6;cy.sample_clamp_indirect=6
  try:
   p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='METAL';p.get_devices();[setattr(d,'use',True) for d in p.devices];cy.device='GPU'
  except Exception as e:print('CPU',e)
  r.image_settings.file_format='OPEN_EXR';r.image_settings.color_depth='16';f=os.path.join(out,f'{k:02}-{make.__name__}');r.filepath=f+'.exr';bpy.ops.render.render(write_still=True)
  im=bpy.data.images.load(f+'.exr');im.colorspace_settings.name='Non-Color';a=np.empty(1024*512*4,np.float32);im.pixels.foreach_get(a);np.save(f+'.npy',a.reshape(512,1024,4)[::-1,:,:3]);print('ROOM',k,make.__name__,flush=True)
