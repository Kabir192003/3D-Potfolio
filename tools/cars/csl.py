# "BMW M4csl" by Mpgs.studio3DModels, with its own cabin. Tyres, bonnet and roof share one material.
credit='BMW M4csl by Mpgs.studio3DModels (mpgs.studio), CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='+x';real=(2.857,.3395,0,0);hollow=True;floor=True;axle='rear';disc=.19;smooth=32
dark=('matte',(.012,.012,.013));soft=('matte',(.024,.024,.026));under=('matte',(.013,.013,.014));scarlet=('matte',(.55,.012,.006));blue=('matte',(.004,.07,.42));white=('matte',(.6,.6,.6))
rest=lambda x,y,z:True
wheel=lambda x,y,z:((abs(x)-1.43)**2+(y-.34)**2<.352**2)&(abs(z)>.55)
hub=lambda v,x:(v[:,0]-x)**2+(v[:,1]-.334)**2<.29**2
rimtest=lambda v:(abs(v[:,2])>.55)&(hub(v,1.66)|hub(v,-1.177))
nose=lambda x,y,z:x>1.4
table={
 'Car_Paint':'paint','Car_plastic_dark':[(wheel,'wheel.tyre'),(rest,'carbon')],'Material_2125659471':[(wheel,'wheel.rim'),(rest,'gloss')],'Material_2125684715':dark,
 'Material_111':'wheel.disc','black222':'wheel.disc','Iron_Clean_Distorted':'wheel.disc','material_34':'wheel.disc','Material_1112':'wheel.caliper','Material_2125696015':'wheel.dark','black.001':'wheel.dark',
 'Material_2125659012':'wheel.dark','black.002':'wheel.dark','Material_2125696013':'wheel.dark','Material_2125696012':'wheel.dark','Car_chrome':scarlet,
 'Glass.001':[(lambda x,y,z:x>1.6,'lens'),(lambda x,y,z:(x<-1.55)&(y<.98),'taillens'),(rest,'glass')],'material':[(lambda x,y,z:x<-1.4,scarlet),(rest,'drop')],'obj:NurbsPath.005':'red','obj:NurbsPath.001':'red','obj:Circle.035':'chrome','obj:Circle.036':'chrome','Red_Light':'red',
 'lightt':'lamp','glasss2222':'lens','Chrome1111':'chrome','steel2':'chrome','Car_Paint_.001':blue,'black':'plate','04_-_Default':'plate','logo':[(wheel,'wheel.dark'),(rest,'gloss')],'Material_2125672888':dark,
 'Material.008':white,'Material.004':scarlet,'Material.005':scarlet,'Material.006':scarlet,'Material.007':scarlet,'black2':blue,'black3':blue,'Material_21256791443':scarlet,'mirror':'chrome','red2':'drop',
}
