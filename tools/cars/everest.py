# "Ford Everest Sport 2023" by Asadawut.Kaewma. Its windows are closed, so the converter builds a cabin.
credit='Ford Everest Sport 2023 by Asadawut.Kaewma, CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(2.9,.394,1.923,1.842);cabin=True
plastic=('matte',(.014,.0145,.015));wheel=lambda x,y,z:(abs(abs(x)-1.45)<.3)&(y<.72)&(abs(z)>.55)
table={
 'carpaint':'paint','windows_glass':'glass','clearglass':'lens','light':'lamp','blue':('matte',(.012,.045,.23)),
 # Pillars, mirrors and the grille shine, the lower trim is plain plastic.
 'black':[(lambda x,y,z:(y>1.1)|(x>2.1)&(y>.78),'gloss'),(lambda x,y,z:True,plastic)],
 'redglass':[(lambda x,y,z:y<.85,'taillens'),(lambda x,y,z:True,'red')],'chrome':[(wheel,'wheel.bright'),(lambda x,y,z:True,'chrome')],
 'rim_everest':'wheel.rim','tyre':'wheel.tyre','Caliper':'wheel.caliper','supra_disc':'wheel.disc',
}
