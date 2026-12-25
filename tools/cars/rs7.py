# "Audi Rs7 Keyvany (Free)" by Ermakov. It has dark windows and no cabin, so the converter builds seats. Its wheels
# lean inwards on lowered springs; they are stood upright, or they would wobble as they turn.
credit='Audi Rs7 Keyvany (Free) by Ermakov, CC BY-NC 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(2.93,.372,0,0);cabin=True;inner=.66;hollow=True;floor=True;axle='rear';yaw=-1.8;upright=True;owndisc=True
dark=('matte',(.012,.012,.013));under=('matte',(.013,.013,.014))
rest=lambda x,y,z:True
wheel=lambda x,y,z:((abs(x)-1.465)**2+(y-.372)**2<.40**2)&(abs(z)>.5)
most={'gloss':170000,'carbon':190000,'chrome':40000,'lamp':20000,'taillens':20000,'red':12000};inside=60000
table={
 'Material':'paint','Material.001':'wheel.rim','Material.003':'wheel.tyre','Material.004':'wheel.tyre','Material.006':[(wheel,'wheel.tyre'),(rest,'carbon')],
 'glanez':[(lambda x,y,z:(y>1.15)&(abs(x)<1.6),'roof'),(rest,'gloss')],'Material.014':'wheel.bright','black_metal':dark,'chrome':'chrome',
 'Material.010':[(lambda x,y,z:(x>-1.0)&(x<.25)&(y>1.22),'roof'),(rest,'glass')],
 'Soft_Neon_Lamp.001':'lamp','Soft_Neon_Lamp':'red','Material.008':'red','bleck_fara':'gloss','Material.009':'chrome','Material.007':'taillens','glaas':'lens','fara':'chrome',
 'Material.005':'wheel.disc','Material.002':'wheel.caliper','Plastics.001':dark,'Plastics':dark,'glanez_1':dark,'car_paint':'chrome','car_paint.001':'chrome',
}
