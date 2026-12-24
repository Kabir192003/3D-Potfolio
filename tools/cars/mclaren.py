# "Mclaren-765lt ( With Windows ) V2" by Sloftm_Carz (SLBofficial), with its own cabin. It has no pictures, only plain
# materials that are shared by parts all over the car, so most of them are sorted by where a part sits.
credit='Mclaren-765lt ( With Windows ) V2 by Sloftm_Carz (SLBofficial), CC BY 4.0'
# The height is that of the painted wings: the roof above them is black.
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(2.67,.345,1.93,.918);hollow=True;axle='rear';owndisc=True
# The model has two million triangles, 130,000 of them in the rear window. Paint and wheels keep theirs. Smooth glass,
# lamps, the cabin and the honeycomb need far fewer, and keep the shading of the original.
most={'glass':22000,'lens':22000,'taillens':5000,'lamp':6000,'red':4000,'satin':16000,'carbon':92000,'gloss':105000};inside=115000;detail={'glass':1.6,'gloss':1.5,'carbon':1.4,'lens':.7,'lamp':1.3,'red':1.4,'satin':.9}
dark=('matte',(.012,.012,.013));soft=('matte',(.028,.028,.030));trim=('matte',(.036,.036,.039));rubber=('matte',(.010,.010,.011));under=('matte',(.013,.013,.014));alloy=('matte',(.16,.165,.17));screen=('matte',(.006,.010,.018))
rest=lambda x,y,z:True
out=lambda x,y:((abs(x)-1.335)**2+(y-.342)**2)**.5 # distance from the nearest axle
wheel=lambda x,y,z:(out(x,y)<.36)&(abs(z)>.6)&(abs(z)<.97)
limit=lambda v,x,y:(v[:,0]-x)**2+(v[:,1]-y)**2<.8**2 # in the model's own units, before it is scaled
rimtest=lambda v:(abs(v[:,2])>1.8)&(limit(v,3.513,.959)|limit(v,-4.238,.981))
table={
 'Material.003':'paint','Material.002':[(wheel,'wheel.bright'),(rest,'paint')],
 # Splitter, diffuser, corner ducts, seat shells and the spokes of the steering wheel.
 'Material.007':'carbon',
 # Sills, mirror caps and the blades behind the rear wheels are carbon too. The lamp pods, vents and ducts are black.
 'Material.009':[(lambda x,y,z:(y<.36)&(abs(z)>.55)&(abs(x)<1.1),'carbon'),(lambda x,y,z:(x>.55)&(x<.9)&(y>.78)&(abs(z)>.85),'carbon'),(lambda x,y,z:(x<-1.55)&(abs(z)>.78),'carbon'),(rest,'gloss')],
 # Window frames and the rear mesh, then the seals in the gaps between the panels.
 'Material.016':[(lambda x,y,z:(x<-1.55)|(y>.765)&(x<.95),'gloss'),(rest,rubber)],
 # Roof frame, lamp housings, silencer, and bright rings in the cabin.
 'Material.004':[(wheel,'wheel.dark'),(lambda x,y,z:(x>-.32)&(y>.765)&((y>1.03)|(abs(z)>.4)&((y>.82)|(x>.9))),'roof'),(lambda x,y,z:(x>1.55)|(x<-1.65),'satin'),(rest,alloy)],
 'Material.017':[(lambda x,y,z:wheel(x,y,z)&(abs(z)>.855),'wheel.bright'),(wheel,'wheel.dark'),(lambda x,y,z:(x<-1.05)&(x>-1.6)&(y>.78),'carbon'),(lambda x,y,z:(x<-1.95)&(y>.6)&(y<.78),'chrome'),(lambda x,y,z:(y>.8)&((x<-1.9)|(x>-.3)&(x<.6)),'gloss'),(rest,dark)],
 'Material.005':under,
 # Badges and mirrors, the lit modules of the headlamps, and small parts inside.
 'Material.012':[(lambda x,y,z:wheel(x,y,z)&(out(x,y)<.06),'wheel.dark'),(wheel,'wheel.bright'),(lambda x,y,z:(x>1.65)&(x<1.87)&(y>.555)&(abs(z)>.6),'lamp'),(lambda x,y,z:(x>1.55)&(abs(z)>.5),'gloss'),(lambda x,y,z:(abs(x)>1.9)|(abs(z)>.86),'chrome'),(rest,trim)],
 'Material.010':[(lambda x,y,z:(x<-1.5)&((y>.785)|(y<.63)),'taillens'),(rest,'lens')],
 'Material.015':[(wheel,'wheel.rim'),(rest,'gloss')],'Material.018':[(lambda x,y,z:wheel(x,y,z)&(out(x,y)>.125),'wheel.caliper'),(wheel,'wheel.bright'),(rest,alloy)],
 'Material.019':'wheel.disc','Material.020':'wheel.caliper','Material.014':'wheel.tyre',
 'model_19__0':[(lambda x,y,z:(x<-1.65)&(y>.66),'gloss'),(rest,dark)],'Material.011':'lamp','Material.021':'red',
 # The real car looks best without a plate on its nose, so only the rear one stays.
 'Material.008':[(lambda x,y,z:x<0,'plate'),(rest,'drop')],
 # Row of small lights in the third brake lamp.
 'Material.006':[(lambda x,y,z:x<-1.9,'red'),(rest,'glass')],'Material.001':'glass',
 'Material.022':dark,'Material.023':soft,'Material.024':trim,'Material.028':dark,'Material.029':dark,'Material.026':screen,'Material.027':'drop','Material.025':('matte',(.30,.008,.006)),
}
