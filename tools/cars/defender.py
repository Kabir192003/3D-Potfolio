# "Land Rover Defender 110" by hartwelkisaka, with its own cabin. Black lacquer covers the roof, the pillars and parts
# of the wheels in the model, so it is sorted by where it sits.
credit='Land Rover Defender 110 by hartwelkisaka, CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='+x';real=(3.022,.403,0,0);hollow=True;floor=True
dark=('matte',(.012,.012,.013));soft=('matte',(.026,.026,.028));under=('matte',(.013,.013,.014))
rest=lambda x,y,z:True
wheel=lambda x,y,z:((abs(x)-1.511)**2+(y-.403)**2<.41**2)&(abs(z)>.55)
hub=lambda v,x:(v[:,0]-x)**2+(v[:,1]+.027)**2<.345**2
rimtest=lambda v:(abs(v[:,2])>.68)&(hub(v,1.842)|hub(v,-1.204))
most={'gloss':150000,'satin':60000,'chrome':50000};inside=130000
table={
 'body':'paint','body_2':[(wheel,'wheel.dark'),(lambda x,y,z:(y>1.80)&(abs(z)<.80)&(x>-2.1),'roof'),(rest,'gloss')],
 'Metalic_Paint':[(wheel,'wheel.rim'),(rest,'satin')],'chrome':[(wheel,'wheel.bright'),(rest,'chrome')],'blac':dark,'material':under,'dark':under,
 'Brake_disk':'wheel.disc','tirelr':'wheel.tyre','Glass':'lens','Glass_Red':'taillens','window':'glass','Black_Plastic':soft,'Black_metal':dark,'Black_Plastic_shine':'gloss',
 'emit_3':'lamp','emit':[(lambda x,y,z:x>0,'lamp'),(rest,'red')],'emit_2':'lamp','Rear_Light':'red','Logo':[(wheel,'wheel.dark'),(rest,'chrome')],'Mirror':'chrome','Diamond_Plate':soft,'Plate':'plate',
}
